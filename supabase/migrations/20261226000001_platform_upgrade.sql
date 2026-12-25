-- Platform upgrade: listing expiry and renewal, notifications, tighter write paths, upload checks,
-- honest view counts, faster search, and more admin figures.
-- The website version from before this migration keeps working on top of it, so this goes first.

create extension if not exists pg_trgm with schema extensions;

-------------------------------------------------------------------------------
-- Restore point: a copy of the rows this migration changes. Unreachable through the API.
-------------------------------------------------------------------------------
create table private.backup_20261226_listings as table public.listings;
create table private.backup_20261226_site_settings as table public.site_settings;

-------------------------------------------------------------------------------
-- Settings the admin can change without touching code
-------------------------------------------------------------------------------
alter table public.site_settings
  add column listing_days int not null default 30 check (listing_days between 2 and 365),
  add column renew_days int not null default 30 check (renew_days between 2 and 365),
  add column notice_days int not null default 3 check (notice_days between 1 and 30),
  add column user_storage_mb int not null default 50 check (user_storage_mb between 5 and 500),
  add constraint notice_shorter_than_life check (notice_days < listing_days and notice_days < renew_days);

-------------------------------------------------------------------------------
-- Listing expiry
-------------------------------------------------------------------------------
-- Every listing that exists today gets a fresh 30 days.
alter table public.listings
  add column expires_at timestamptz not null default now() + interval '30 days',
  add column renewed_count int not null default 0,
  add column last_renewed_at timestamptz;
alter table public.listings alter column expires_at drop default;
create index listings_expiry on public.listings (seller_id, expires_at) where status = 'active';

-- Expiry is a comparison with the clock, not a stored status: nothing has to run for a listing to disappear.
alter policy "visible listings" on public.listings
  using ((status = 'active' and not is_hidden and expires_at > now())
    or seller_id = (select auth.uid()) or (select private.is_admin()));

create or replace view public.listing_cards with (security_invoker = true) as
select l.id, l.seller_id, l.title, l.price, l.is_negotiable, l.condition, l.status, l.is_hidden, l.removal_reason,
       l.category_id, c.slug as category_slug, c.name_ar as category_name,
       l.governorate_id, g.name_ar as governorate_name, l.area_id, a.name_ar as area_name,
       l.views_count, l.featured_until, coalesce(l.featured_until > now(), false) as is_featured,
       l.created_at, l.search_text,
       (select i.path from public.listing_images i where i.listing_id = l.id order by i.position limit 1) as cover_path,
       l.expires_at, l.renewed_count, l.last_renewed_at,
       case when l.status <> 'active' then l.status::text
            when l.expires_at <= now() then 'expired'
            when l.expires_at <= now() + make_interval(days => (select notice_days from public.site_settings)) then 'expiring'
            else 'active' end as state
from public.listings l
join public.categories c on c.id = l.category_id
join public.governorates g on g.id = l.governorate_id
join public.areas a on a.id = l.area_id;

-------------------------------------------------------------------------------
-- Notifications. Only database code writes them; people read their own.
-------------------------------------------------------------------------------
create type public.notification_kind as enum (
  'message', 'listing_expiring', 'listing_expired', 'listing_renewed', 'listing_removed', 'listing_restored',
  'admin_notice', 'new_report');

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  listing_id uuid references public.listings (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete cascade,
  title text not null default '',
  body text not null default '',
  -- The same event for the same person is stored once.
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_recent on public.notifications (user_id, created_at desc);
create index notifications_unread on public.notifications (user_id) where read_at is null;
create index notifications_listing on public.notifications (listing_id);
create index notifications_conversation on public.notifications (conversation_id);
-- Ten messages in one conversation make one unread notification; the same goes for reports.
create unique index notifications_one_unread_message on public.notifications (user_id, conversation_id)
  where kind = 'message' and read_at is null;
create unique index notifications_one_unread_report on public.notifications (user_id)
  where kind = 'new_report' and read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
create policy "own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

-- Expiry notices are written when their owner next opens the site, which is the first time they could be seen.
create function private.sync_expiry_notices(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, listing_id, title, dedupe_key, created_at)
  select l.seller_id, n.kind, l.id, l.title, n.kind || ':' || l.id || ':' || extract(epoch from l.expires_at)::bigint, n.due
  from public.listings l
  cross join public.site_settings s
  cross join lateral (values
    ('listing_expiring'::public.notification_kind, l.expires_at - make_interval(days => s.notice_days), l.expires_at),
    ('listing_expired'::public.notification_kind, l.expires_at, l.expires_at + interval '60 days')
  ) as n (kind, due, until)
  where l.seller_id = p_user and l.status = 'active' and not l.is_hidden
    and l.expires_at < now() + interval '31 days' and n.due <= now() and n.until > now()
  on conflict (user_id, dedupe_key) do nothing
$$;

create function public.my_badges() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('messages', 0, 'notifications', 0); end if;
  perform private.sync_expiry_notices(uid);
  return jsonb_build_object(
    'messages', (select count(*) from public.conversations c
      where (c.buyer_id = uid and c.last_message_at > c.buyer_last_read_at)
         or (c.seller_id = uid and c.last_message_at > c.seller_last_read_at)),
    'notifications', (select count(*) from public.notifications where user_id = uid and read_at is null));
end $$;

-- Marks one notification, or all of them when no id is given.
create function public.mark_notifications_read(p_id bigint default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_id is null or id = p_id)
$$;

create or replace function private.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.conversations;
begin
  update public.conversations set
    last_message = left(new.body, 120),
    last_message_at = new.created_at,
    buyer_last_read_at = case when buyer_id = new.sender_id then new.created_at else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = new.sender_id then new.created_at else seller_last_read_at end
  where id = new.conversation_id returning * into c;
  insert into public.notifications (user_id, kind, listing_id, conversation_id, title, body)
  values (case when c.buyer_id = new.sender_id then c.seller_id else c.buyer_id end, 'message', c.listing_id, c.id,
    c.listing_title, (select display_name from public.profiles where id = new.sender_id))
  on conflict (user_id, conversation_id) where kind = 'message' and read_at is null
    do update set created_at = now(), body = excluded.body;
  return new;
end $$;

create or replace function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set
    buyer_last_read_at = case when buyer_id = auth.uid() then now() else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = auth.uid() then now() else seller_last_read_at end
  where id = p_conversation and auth.uid() in (buyer_id, seller_id);
  update public.notifications set read_at = now()
  where user_id = auth.uid() and conversation_id = p_conversation and kind = 'message' and read_at is null;
end $$;

create function private.notify_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, kind, title)
  select user_id, 'new_report', new.subject from public.user_accounts where role = 'admin' and not is_banned
  on conflict (user_id) where kind = 'new_report' and read_at is null
    do update set created_at = now(), title = excluded.title;
  return null;
end $$;
create trigger notify_report after insert on public.reports
  for each row execute function private.notify_report();

-------------------------------------------------------------------------------
-- Renewal
-------------------------------------------------------------------------------
-- created_at stays as it was, so renewing never moves a listing up the results.
create function public.renew_listing(p_listing uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  s public.site_settings;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  select * into l from public.listings where id = p_listing and seller_id = auth.uid() for update;
  if l.id is null or l.status <> 'active' or l.is_hidden then raise exception 'LOGTA:not_renewable'; end if;
  select * into s from public.site_settings;
  if l.expires_at > now() + make_interval(days => s.notice_days) then raise exception 'LOGTA:renew_early'; end if;
  update public.listings set
    expires_at = greatest(expires_at, now()) + make_interval(days => s.renew_days),
    renewed_count = renewed_count + 1, last_renewed_at = now()
  where id = l.id returning * into l;
  update public.notifications set read_at = now()
    where user_id = l.seller_id and listing_id = l.id and read_at is null and kind in ('listing_expiring', 'listing_expired');
  insert into public.notifications (user_id, kind, listing_id, title, dedupe_key)
    values (l.seller_id, 'listing_renewed', l.id, l.title, 'renewed:' || l.id || ':' || l.renewed_count)
    on conflict (user_id, dedupe_key) do nothing;
  return l.expires_at;
end $$;

-------------------------------------------------------------------------------
-- Posting. Listings and photos can only be written through save_listing, so nobody can
-- call the API to post without photos or skip a rule.
-------------------------------------------------------------------------------
create function private.hit_new_account_limit(p_action text, p_new int, p_max int) returns void
language sql security definer set search_path = '' as $$
  select private.hit_limit(p_action,
    case when (select created_at from public.profiles where id = auth.uid()) > now() - interval '1 day' then p_new else p_max end,
    interval '1 day')
$$;

create or replace function private.guard_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  content_changed boolean := tg_op = 'INSERT' or
    (new.title, new.description, new.price, new.is_negotiable, new.condition, new.category_id,
     new.governorate_id, new.area_id, new.allow_whatsapp)
    is distinct from
    (old.title, old.description, old.price, old.is_negotiable, old.condition, old.category_id,
     old.governorate_id, old.area_id, old.allow_whatsapp);
  cat public.categories;
begin
  if tg_op = 'INSERT' then
    new.expires_at := coalesce(new.expires_at,
      now() + make_interval(days => (select listing_days from public.site_settings)));
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and 'removed' in (new.status, old.status)
     and auth.uid() is not null and not private.is_admin() then
    raise exception 'LOGTA:forbidden';
  end if;

  if not content_changed then return new; end if;

  new.title := btrim(regexp_replace(new.title, '\s+', ' ', 'g'));
  new.description := btrim(new.description);
  new.updated_at := now();

  select * into cat from public.categories where id = new.category_id;
  if (tg_op = 'INSERT' or new.category_id <> old.category_id) and not coalesce(cat.is_active, false) then
    raise exception 'LOGTA:invalid_category';
  end if;
  if not cat.requires_condition then
    new.condition := null;
  elsif new.condition is null then
    raise exception 'LOGTA:condition_required';
  end if;
  perform private.assert_clean(new.title || ' ' || new.description);

  -- An edit must not turn one listing into a copy of another either.
  if tg_op = 'INSERT' or (new.title, new.price) is distinct from (old.title, old.price) then
    if exists (
      select 1 from public.listings
      where seller_id = new.seller_id and id <> new.id and status in ('active', 'paused')
        and public.normalize_ar(title) = public.normalize_ar(new.title) and price = new.price
    ) then
      raise exception 'LOGTA:duplicate_listing';
    end if;
  end if;
  if tg_op = 'INSERT' then
    perform private.hit_new_account_limit('listing', 8, 15);
  else
    perform private.hit_limit('listing_edit', 60, interval '1 day');
  end if;
  return new;
end $$;

create or replace function public.save_listing(
  p_id uuid, p_category int, p_title text, p_description text, p_price numeric, p_negotiable boolean,
  p_condition public.listing_condition, p_governorate int, p_area int, p_whatsapp boolean, p_images text[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  if coalesce(cardinality(p_images), 0) not between 1 and 8 then
    raise exception 'LOGTA:invalid_image';
  end if;
  if p_id is null then
    insert into public.listings (seller_id, category_id, title, description, price, is_negotiable, condition,
                                 governorate_id, area_id, allow_whatsapp)
    values (auth.uid(), p_category, p_title, p_description, p_price, p_negotiable, p_condition, p_governorate, p_area, p_whatsapp)
    returning id into v_id;
  else
    update public.listings set category_id = p_category, title = p_title, description = p_description,
      price = p_price, is_negotiable = p_negotiable, condition = p_condition,
      governorate_id = p_governorate, area_id = p_area, allow_whatsapp = p_whatsapp
    where id = p_id and seller_id = auth.uid() and status <> 'removed' returning id into v_id;
    if v_id is null then raise exception 'LOGTA:forbidden'; end if;
    delete from public.listing_images where listing_id = v_id;
  end if;
  insert into public.listing_images (listing_id, path, position)
    select v_id, path, (ord - 1)::smallint from unnest(p_images) with ordinality as t(path, ord);
  return v_id;
end $$;

revoke insert, update on public.listings from authenticated;
revoke insert (category_id, title, description, price, is_negotiable, condition, governorate_id, area_id, allow_whatsapp),
       update (category_id, title, description, price, is_negotiable, condition, governorate_id, area_id, allow_whatsapp)
  on public.listings from authenticated;
grant update (status) on public.listings to authenticated;
drop policy "owner creates" on public.listings;
revoke insert, delete on public.listing_images from authenticated;
revoke insert (listing_id, path, position) on public.listing_images from authenticated;
drop policy "owner adds images" on public.listing_images;
drop policy "owner removes images" on public.listing_images;

create function private.guard_favorite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.hit_limit('favorite', 300, interval '1 day');
  return new;
end $$;
create trigger guard_favorite before insert on public.favorites
  for each row execute function private.guard_favorite();

create function private.guard_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.hit_limit('block', 50, interval '1 day');
  return new;
end $$;
create trigger guard_block before insert on public.blocks
  for each row execute function private.guard_block();

-- Contact stops when a listing expires. Conversations that already exist carry on.
create or replace function public.listing_has_whatsapp(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.listings l join public.profile_contacts c on c.user_id = l.seller_id
    where l.id = p_listing and l.status = 'active' and not l.is_hidden and l.expires_at > now()
      and l.allow_whatsapp and c.share_whatsapp)
$$;

create or replace function public.get_seller_whatsapp(p_listing uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  phone text;
  seller uuid;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  select c.whatsapp_phone, l.seller_id into phone, seller
  from public.listings l join public.profile_contacts c on c.user_id = l.seller_id
  where l.id = p_listing and l.status = 'active' and not l.is_hidden and l.expires_at > now()
    and l.allow_whatsapp and c.share_whatsapp;
  if phone is null or private.is_blocked_between(auth.uid(), seller) then
    raise exception 'LOGTA:not_available';
  end if;
  perform private.hit_new_account_limit('whatsapp', 15, 30);
  return phone;
end $$;

create or replace function public.start_conversation(p_listing uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  v_id uuid;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  select * into l from public.listings where id = p_listing and status = 'active' and not is_hidden and expires_at > now();
  if l.id is null then raise exception 'LOGTA:not_available'; end if;
  if l.seller_id = auth.uid() then raise exception 'LOGTA:own_listing'; end if;
  if private.is_blocked_between(auth.uid(), l.seller_id) then raise exception 'LOGTA:blocked'; end if;

  select id into v_id from public.conversations where listing_id = l.id and buyer_id = auth.uid();
  if v_id is null then
    perform private.hit_new_account_limit('conversation', 15, 30);
    insert into public.conversations (listing_id, listing_title, buyer_id, seller_id)
      values (l.id, l.title, auth.uid(), l.seller_id)
      on conflict (listing_id, buyer_id) do update set listing_title = excluded.listing_title
      returning id into v_id;
  end if;
  insert into public.messages (conversation_id, body) values (v_id, p_body);
  return v_id;
end $$;

-------------------------------------------------------------------------------
-- Views: one per listing, per person, per day
-------------------------------------------------------------------------------
create table private.view_salt (id boolean primary key default true check (id), salt text not null);
insert into private.view_salt (salt) values (gen_random_uuid()::text || gen_random_uuid()::text);

create table private.listing_views (
  listing_id uuid not null references public.listings (id) on delete cascade,
  day date not null default current_date,
  viewer text not null,
  primary key (listing_id, day, viewer)
);
create index listing_views_viewer on private.listing_views (viewer, day);

-- Visitors are told apart by a salted hash of their address; the address itself is never stored.
create or replace function public.record_view(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  address text := btrim(coalesce(headers ->> 'cf-connecting-ip', split_part(headers ->> 'x-forwarded-for', ',', 1), ''));
  who text;
begin
  select encode(sha256(convert_to(salt || coalesce(auth.uid()::text, address), 'UTF8')), 'hex') into who from private.view_salt;
  if (select count(*) from private.listing_views where viewer = who and day = current_date) >= 300 then return; end if;
  if not exists (select 1 from public.listings where id = p_listing and status = 'active' and not is_hidden
                 and expires_at > now() and seller_id is distinct from auth.uid()) then return; end if;
  insert into private.listing_views (listing_id, viewer) values (p_listing, who) on conflict do nothing;
  if found then
    update public.listings set views_count = views_count + 1 where id = p_listing;
  end if;
  -- Occasional tidying keeps these tables small without a scheduled job.
  if random() < 0.01 then
    delete from private.listing_views where day < current_date - 1;
    delete from private.rate_events where created_at < now() - interval '2 days';
    delete from public.notifications where created_at < now() - interval '90 days' and read_at is not null;
  end if;
end $$;

-------------------------------------------------------------------------------
-- Uploads. The website's server rebuilds every photo (which strips its metadata) and vouches for it
-- with a key only it knows. The first upload made with the key switches the check on for good.
-------------------------------------------------------------------------------
create table private.upload_guard (
  id boolean primary key default true check (id),
  key_hash bytea not null,
  enforced boolean not null default false
);
create table private.upload_tickets (
  name text primary key,
  user_id uuid not null,
  bucket text not null,
  expires_at timestamptz not null default now() + interval '2 minutes'
);

create function private.stored_bytes(p_user uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects
  where bucket_id in ('listing-images', 'avatars') and name like p_user::text || '/%'
$$;

create or replace function private.can_upload(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active_user()
    and p_name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}(_t)?\.(webp|jpg)$')
    and (select count(*) from storage.objects
         where bucket_id = p_bucket and name like auth.uid()::text || '/%')
        < case p_bucket when 'avatars' then 5 else 400 end
    and private.stored_bytes(auth.uid()) < (select user_storage_mb from public.site_settings) * 1048576::bigint
    and (not exists (select 1 from private.upload_guard where enforced)
      or exists (select 1 from private.upload_tickets
                 where name = p_name and bucket = p_bucket and user_id = auth.uid() and expires_at > now()))
$$;

create function public.open_upload(p_bucket text, p_names text[], p_key text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g private.upload_guard;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  if private.stored_bytes(auth.uid()) >= (select user_storage_mb from public.site_settings) * 1048576::bigint then
    raise exception 'LOGTA:storage_full';
  end if;
  select * into g from private.upload_guard;
  if g.id and sha256(convert_to(coalesce(p_key, ''), 'UTF8')) <> g.key_hash then
    if g.enforced then raise exception 'LOGTA:forbidden'; end if;
    return;
  end if;
  perform private.hit_limit('upload', 250, interval '1 day');
  if not g.id is true then return; end if;
  if not g.enforced then update private.upload_guard set enforced = true where id; end if;
  delete from private.upload_tickets where expires_at < now();
  insert into private.upload_tickets (name, user_id, bucket) select n, auth.uid(), p_bucket from unnest(p_names) n
    on conflict (name) do nothing;
end $$;

create function public.close_upload(p_names text[]) returns void
language sql security definer set search_path = '' as $$
  delete from private.upload_tickets where user_id = auth.uid() and name = any (p_names)
$$;

-- Run in the SQL editor: select private.new_upload_key(); then put the result in the host's LOGTA_UPLOAD_KEY.
create function private.new_upload_key() returns text
language plpgsql security definer set search_path = '' as $$
declare
  k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into private.upload_guard (key_hash) values (sha256(convert_to(k, 'UTF8')))
    on conflict (id) do update set key_hash = excluded.key_hash, enforced = false;
  return k;
end $$;

create function private.file_in_use(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listing_images where path = regexp_replace(p_name, '_t\.(webp|jpg)$', '.\1'))
$$;
alter policy "owner or admin deletes files" on storage.objects
  using (bucket_id in ('listing-images', 'avatars')
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
    and not (bucket_id = 'listing-images' and private.file_in_use(name)));

-- Files that no listing or profile uses. A day's grace leaves uploads in progress alone.
create function private.unused_files(p_user uuid, p_limit int) returns table (bucket text, name text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
  where o.bucket_id in ('listing-images', 'avatars') and o.created_at < now() - interval '1 day'
    and (p_user is null or o.name like p_user::text || '/%')
    and not (o.bucket_id = 'listing-images' and private.file_in_use(o.name))
    and not (o.bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.avatar_path = o.name))
  order by o.created_at limit least(p_limit, 500)
$$;
create function public.my_unused_files() returns table (bucket text, name text)
language sql stable security definer set search_path = '' as $$
  select * from private.unused_files(auth.uid(), 100) where auth.uid() is not null
$$;
create function public.admin_unused_files(p_limit int default 200) returns table (bucket text, name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query select * from private.unused_files(null, p_limit);
end $$;

-------------------------------------------------------------------------------
-- Search
-------------------------------------------------------------------------------
create index listings_search_text on public.listings using gin (search_text extensions.gin_trgm_ops);
drop index public.listings_price;
create index listings_public_price on public.listings (price) where status = 'active' and not is_hidden;
create index reports_listing on public.reports (listing_id);
create index reports_user on public.reports (reported_user_id);

-- One page of public results with the total. Filters and sorts bare ids first and builds cards only for the
-- page shown. Runs as owner so the text index can be used; the visibility rule is written out below instead.
create function public.search_page(
  p_query text default null, p_category int default null, p_governorate int default null, p_area int default null,
  p_min numeric default null, p_max numeric default null, p_condition public.listing_condition default null,
  p_sort text default 'best', p_limit int default 24, p_offset int default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' set plan_cache_mode = 'force_custom_plan' as $$
declare
  patterns text[];
  longest text;
  result jsonb;
begin
  select array_agg('%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%' order by char_length(w) desc)
  into patterns
  from (select case when char_length(x) > 4 then regexp_replace(x, '^ال', '') else x end as w
        from regexp_split_to_table(public.normalize_ar(left(p_query, 100)), '\s+') as x where x <> '') as words;
  longest := coalesce(patterns[1], '%');

  with hits as materialized (
    select l.id, l.price, l.created_at, coalesce(l.featured_until > now(), false) as featured,
      patterns is not null and p_sort = 'best' and public.normalize_ar(l.title) like all (patterns) as in_title
    from public.listings l
    where l.status = 'active' and not l.is_hidden and l.expires_at > now()
      and (patterns is null or (l.search_text like longest and l.search_text like all (patterns)))
      and (p_category is null or l.category_id = p_category)
      and (p_governorate is null or l.governorate_id = p_governorate)
      and (p_area is null or l.area_id = p_area)
      and (p_min is null or l.price >= p_min)
      and (p_max is null or l.price <= p_max)
      and (p_condition is null or l.condition = p_condition)
  ), page as (
    select h.id, row_number() over (order by
      case when p_sort in ('best', 'newest') then h.featured end desc,
      case when p_sort = 'best' then h.in_title end desc,
      case when p_sort = 'price_asc' then h.price end,
      case when p_sort = 'price_desc' then h.price end desc,
      h.created_at desc, h.id) as n
    from hits h
    order by n limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
  )
  select jsonb_build_object('total', (select count(*) from hits),
    'listings', coalesce((select jsonb_agg(to_jsonb(c) - 'search_text' order by p.n)
      from page p join public.listing_cards c on c.id = p.id), '[]'))
  into result;
  return result;
end $$;

-------------------------------------------------------------------------------
-- Sign-up without a username: people pick a name later, and a real name is never published unasked.
-------------------------------------------------------------------------------
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
  shown text := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
begin
  if wanted !~ '^[a-zA-Z0-9_]{3,20}$' or private.is_reserved_username(wanted)
     or exists (select 1 from public.profiles where lower(username::text) = lower(wanted)) then
    wanted := 'user_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  end if;
  if char_length(shown) not between 2 and 40 or public.normalize_ar(shown) ~ '(logta|لقطه|الاداره)' then
    shown := 'مستخدم ' || (1000 + floor(random() * 9000))::int;
  end if;
  insert into public.profiles (id, username, display_name) values (new.id, wanted, shown);
  insert into public.user_accounts (user_id) values (new.id);
  insert into public.profile_contacts (user_id) values (new.id);
  return new;
end $$;

-------------------------------------------------------------------------------
-- Administration
-------------------------------------------------------------------------------
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  notice interval;
begin
  perform private.require_admin();
  select make_interval(days => notice_days) into notice from public.site_settings;
  return (select jsonb_build_object(
      'listings', count(*),
      'active', count(*) filter (where status = 'active' and not is_hidden and expires_at > now()),
      'expiring', count(*) filter (where status = 'active' and not is_hidden and expires_at > now() and expires_at <= now() + notice),
      'expired', count(*) filter (where status = 'active' and not is_hidden and expires_at <= now()),
      'renewed', count(*) filter (where renewed_count > 0),
      'renewals_week', count(*) filter (where last_renewed_at > now() - interval '7 days'),
      'listings_week', count(*) filter (where created_at > now() - interval '7 days'),
      'paused', count(*) filter (where status = 'paused'),
      'sold', count(*) filter (where status = 'sold'),
      'removed', count(*) filter (where status = 'removed'))
    from public.listings)
  || jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'users_today', (select count(*) from public.profiles where created_at > now() - interval '1 day'),
    'users_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'banned', (select count(*) from public.user_accounts where is_banned),
    'conversations', (select count(*) from public.conversations),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'storage_bytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects),
    'storage_files', (select count(*) from storage.objects),
    'database_bytes', pg_database_size(current_database()),
    'photo_check', coalesce((select enforced from private.upload_guard), false),
    'by_category', (select coalesce(jsonb_agg(jsonb_build_object('name', name_ar, 'count', n, 'week', week, 'views', views)
        order by n desc, week desc, sort_order), '[]')
      from (select c.name_ar, c.sort_order, count(l.id) as n, coalesce(sum(l.views_count), 0) as views,
              count(l.id) filter (where l.created_at > now() - interval '7 days') as week
            from public.categories c left join public.listings l
              on l.category_id = c.id and l.status = 'active' and not l.is_hidden and l.expires_at > now()
            group by c.id) s));
end $$;

create or replace function public.admin_set_listing_removed(p_listing uuid, p_removed boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings;
begin
  perform private.require_admin();
  update public.listings set status = case when p_removed then 'removed' else 'active' end::public.listing_status,
    removal_reason = case when p_removed then nullif(btrim(p_reason), '') end
  where id = p_listing and (status = 'removed') <> p_removed returning * into l;
  if not found then raise exception 'LOGTA:not_available'; end if;
  insert into public.notifications (user_id, kind, listing_id, title, body)
    values (l.seller_id, case when p_removed then 'listing_removed' else 'listing_restored' end::public.notification_kind,
      l.id, l.title, coalesce(l.removal_reason, ''));
  perform private.log_admin(case when p_removed then 'remove_listing' else 'restore_listing' end, p_listing::text,
    jsonb_build_object('title', l.title, 'reason', p_reason));
end $$;

create or replace function public.admin_delete_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings;
begin
  perform private.require_admin();
  delete from public.listings where id = p_listing returning * into l;
  if not found then raise exception 'LOGTA:not_available'; end if;
  insert into public.notifications (user_id, kind, title, body)
    values (l.seller_id, 'listing_removed', l.title, coalesce(l.removal_reason, ''));
  perform private.log_admin('delete_listing', p_listing::text, jsonb_build_object('title', l.title));
end $$;

-- To one person, or to everyone when no user is given.
create function public.admin_send_notice(p_body text, p_user uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.require_admin();
  if char_length(btrim(coalesce(p_body, ''))) not between 3 and 300 then raise exception 'LOGTA:invalid_input'; end if;
  insert into public.notifications (user_id, kind, body)
    select id, 'admin_notice', btrim(p_body) from public.profiles where p_user is null or id = p_user;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'LOGTA:not_available'; end if;
  perform private.log_admin('send_notice', coalesce(p_user::text, 'all'), jsonb_build_object('body', btrim(p_body), 'count', n));
  return n;
end $$;

-- The policies must describe what the site now does. Adds a section; the admin's own text stays.
update public.site_pages set updated_at = now(), body = body || E'\n\n## عداد المشاهدات والإشعارات\n- نحسب المشاهدة مرة واحدة يومياً لكل زائر باستخدام رمز مشفر، ولا نحفظ عنوان الإنترنت نفسه. تُحذف هذه الرموز بعد يومين تقريباً.\n- نحفظ إشعارات حسابك داخل الموقع، ولا نشاركها مع أحد.\n- يعيد خادم الموقع بناء كل صورة ترفعها، فتزول منها بيانات الموقع الجغرافي والجهاز.'
  where slug = 'privacy' and body not like '%عداد المشاهدات والإشعارات%';
update public.site_pages set updated_at = now(), body = body || E'\n\n## مدة الإعلان\n- لكل إعلان مدة صلاحية تظهر لك في صفحة إعلاناتك. بعد انتهائها يختفي الإعلان من الموقع ويبقى في حسابك.\n- يمكنك تجديد الإعلان مجاناً قبل انتهائه بأيام قليلة أو بعد انتهائه.\n- لا يمكن تجديد إعلان أزالته الإدارة.'
  where slug = 'terms' and body not like '%## مدة الإعلان%';

-------------------------------------------------------------------------------
-- Who may call what
-------------------------------------------------------------------------------
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.is_active_user(), private.is_blocked_between(uuid, uuid)
  to anon, authenticated;
grant execute on function private.can_upload(text, text), private.file_in_use(text) to authenticated;
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'private' loop
    execute format('alter table private.%I enable row level security', t);
  end loop;
end $$;

revoke execute on function public.my_badges(), public.mark_notifications_read(bigint), public.renew_listing(uuid),
  public.open_upload(text, text[], text), public.close_upload(text[]), public.my_unused_files(),
  public.admin_unused_files(int), public.admin_send_notice(text, uuid),
  public.search_page(text, int, int, int, numeric, numeric, public.listing_condition, text, int, int)
  from public, anon, authenticated;
grant execute on function public.search_page(text, int, int, int, numeric, numeric, public.listing_condition, text, int, int)
  to anon, authenticated;
grant execute on function public.my_badges(), public.mark_notifications_read(bigint), public.renew_listing(uuid),
  public.open_upload(text, text[], text), public.close_upload(text[]), public.my_unused_files(),
  public.admin_unused_files(int), public.admin_send_notice(text, uuid)
  to authenticated;
