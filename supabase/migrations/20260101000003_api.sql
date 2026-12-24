-- Views and functions called by the website.

create view public.listing_cards with (security_invoker = true) as
select l.id, l.seller_id, l.title, l.price, l.is_negotiable, l.condition, l.status, l.is_hidden, l.removal_reason,
       l.category_id, c.slug as category_slug, c.name_ar as category_name,
       l.governorate_id, g.name_ar as governorate_name, l.area_id, a.name_ar as area_name,
       l.views_count, l.featured_until, coalesce(l.featured_until > now(), false) as is_featured,
       l.created_at, l.search_text,
       (select i.path from public.listing_images i where i.listing_id = l.id order by i.position limit 1) as cover_path
from public.listings l
join public.categories c on c.id = l.category_id
join public.governorates g on g.id = l.governorate_id
join public.areas a on a.id = l.area_id;
grant select on public.listing_cards to anon, authenticated;

-- Filters only; the caller orders and pages. Every word must match somewhere in the text.
create function public.search_listings(
  p_query text default null, p_category int default null, p_governorate int default null, p_area int default null,
  p_min numeric default null, p_max numeric default null, p_condition public.listing_condition default null
) returns setof public.listing_cards
language sql stable security invoker set search_path = '' as $$
  select * from public.listing_cards l
  where l.status = 'active' and not l.is_hidden
    and (p_category is null or l.category_id = p_category)
    and (p_governorate is null or l.governorate_id = p_governorate)
    and (p_area is null or l.area_id = p_area)
    and (p_min is null or l.price >= p_min)
    and (p_max is null or l.price <= p_max)
    and (p_condition is null or l.condition = p_condition)
    and not exists (
      select 1 from regexp_split_to_table(public.normalize_ar(left(p_query, 100)), '\s+') as w
      where w <> '' and l.search_text not like
        '%' || replace(replace(replace(
          case when char_length(w) > 4 then regexp_replace(w, '^ال', '') else w end,
          '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
$$;

-- Saves a listing and its photos in one transaction. Runs as the caller, so RLS applies.
create function public.save_listing(
  p_id uuid, p_category int, p_title text, p_description text, p_price numeric, p_negotiable boolean,
  p_condition public.listing_condition, p_governorate int, p_area int, p_whatsapp boolean, p_images text[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if coalesce(cardinality(p_images), 0) not between 1 and 8 then
    raise exception 'LOGTA:invalid_image';
  end if;
  if p_id is null then
    insert into public.listings (category_id, title, description, price, is_negotiable, condition,
                                 governorate_id, area_id, allow_whatsapp)
    values (p_category, p_title, p_description, p_price, p_negotiable, p_condition, p_governorate, p_area, p_whatsapp)
    returning id into v_id;
  else
    update public.listings set category_id = p_category, title = p_title, description = p_description,
      price = p_price, is_negotiable = p_negotiable, condition = p_condition,
      governorate_id = p_governorate, area_id = p_area, allow_whatsapp = p_whatsapp
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'LOGTA:forbidden'; end if;
    delete from public.listing_images where listing_id = v_id;
  end if;
  insert into public.listing_images (listing_id, path, position)
    select v_id, path, (ord - 1)::smallint from unnest(p_images) with ordinality as t(path, ord);
  return v_id;
end $$;

create function public.record_view(p_listing uuid) returns void
language sql security definer set search_path = '' as $$
  update public.listings set views_count = views_count + 1
  where id = p_listing and status = 'active' and not is_hidden and seller_id is distinct from auth.uid()
$$;

create function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_username ~ '^[a-zA-Z0-9_]{3,20}$' and not private.is_reserved_username(p_username)
    and not exists (select 1 from public.profiles where lower(username::text) = lower(p_username))
$$;

-- WhatsApp: whether the button shows is public, the number itself needs a signed-in, rate-limited call.
create function public.listing_has_whatsapp(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.listings l join public.profile_contacts c on c.user_id = l.seller_id
    where l.id = p_listing and l.status = 'active' and not l.is_hidden and l.allow_whatsapp and c.share_whatsapp)
$$;

create function public.get_seller_whatsapp(p_listing uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  phone text;
  seller uuid;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  select c.whatsapp_phone, l.seller_id into phone, seller
  from public.listings l join public.profile_contacts c on c.user_id = l.seller_id
  where l.id = p_listing and l.status = 'active' and not l.is_hidden and l.allow_whatsapp and c.share_whatsapp;
  if phone is null or private.is_blocked_between(auth.uid(), seller) then
    raise exception 'LOGTA:not_available';
  end if;
  perform private.hit_limit('whatsapp', 30, interval '1 day');
  return phone;
end $$;

-- Messaging --------------------------------------------------------------------
create function public.start_conversation(p_listing uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  v_id uuid;
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  select * into l from public.listings where id = p_listing and status = 'active' and not is_hidden;
  if l.id is null then raise exception 'LOGTA:not_available'; end if;
  if l.seller_id = auth.uid() then raise exception 'LOGTA:own_listing'; end if;
  if private.is_blocked_between(auth.uid(), l.seller_id) then raise exception 'LOGTA:blocked'; end if;

  select id into v_id from public.conversations where listing_id = l.id and buyer_id = auth.uid();
  if v_id is null then
    perform private.hit_limit('conversation', 30, interval '1 day');
    insert into public.conversations (listing_id, listing_title, buyer_id, seller_id)
      values (l.id, l.title, auth.uid(), l.seller_id)
      on conflict (listing_id, buyer_id) do update set listing_title = excluded.listing_title
      returning id into v_id;
  end if;
  insert into public.messages (conversation_id, body) values (v_id, p_body);
  return v_id;
end $$;

create function public.mark_conversation_read(p_conversation uuid) returns void
language sql security definer set search_path = '' as $$
  update public.conversations set
    buyer_last_read_at = case when buyer_id = auth.uid() then now() else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = auth.uid() then now() else seller_last_read_at end
  where id = p_conversation and auth.uid() in (buyer_id, seller_id)
$$;

create function public.my_conversations() returns table (
  id uuid, listing_id uuid, listing_title text, last_message text, last_message_at timestamptz,
  other_id uuid, other_username text, other_name text, other_avatar text, unread boolean
)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.listing_id, c.listing_title, c.last_message, c.last_message_at,
         p.id, p.username::text, p.display_name, p.avatar_path,
         c.last_message_at > case when c.buyer_id = auth.uid() then c.buyer_last_read_at else c.seller_last_read_at end
  from public.conversations c
  join public.profiles p on p.id = case when c.buyer_id = auth.uid() then c.seller_id else c.buyer_id end
  where auth.uid() in (c.buyer_id, c.seller_id)
  order by c.last_message_at desc
  limit 200
$$;

create function public.unread_conversations() returns int
language sql stable security invoker set search_path = '' as $$
  select count(*)::int from public.conversations c
  where (c.buyer_id = auth.uid() and c.last_message_at > c.buyer_last_read_at)
     or (c.seller_id = auth.uid() and c.last_message_at > c.seller_last_read_at)
$$;

-- Banned accounts are kept, so a ban cannot be shaken off by deleting and signing up again.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active_user() then raise exception 'LOGTA:forbidden'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Administration: each function checks the role itself and writes to the log. ----
create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'LOGTA:forbidden' using errcode = '42501'; end if;
end $$;

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'users_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'banned', (select count(*) from public.user_accounts where is_banned),
    'listings', (select count(*) from public.listings),
    'active', (select count(*) from public.listings where status = 'active' and not is_hidden),
    'listings_week', (select count(*) from public.listings where created_at > now() - interval '7 days'),
    'sold', (select count(*) from public.listings where status = 'sold'),
    'removed', (select count(*) from public.listings where status = 'removed'),
    'conversations', (select count(*) from public.conversations),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'storage_bytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects),
    'by_category', (select coalesce(jsonb_agg(jsonb_build_object('name', name_ar, 'count', n) order by n desc, sort_order), '[]')
      from (select c.name_ar, c.sort_order, count(l.id) as n from public.categories c
            left join public.listings l on l.category_id = c.id and l.status = 'active' group by c.id) s)
  );
end $$;

create function public.admin_list_users(p_query text default '', p_banned boolean default false, p_limit int default 25, p_offset int default 0)
returns table (id uuid, username text, display_name text, email text, role public.user_role, is_banned boolean,
               ban_reason text, listings_count bigint, reports_count bigint, created_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
  select p.id, p.username::text, p.display_name, u.email::text, a.role, a.is_banned, a.ban_reason,
    (select count(*) from public.listings l where l.seller_id = p.id),
    (select count(*) from public.reports r where r.reported_user_id = p.id),
    p.created_at, count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  join public.user_accounts a on a.user_id = p.id
  where (not p_banned or a.is_banned)
    and (coalesce(p_query, '') = '' or position(lower(p_query) in lower(p.username::text || ' ' || p.display_name || ' ' || coalesce(u.email, ''))) > 0)
  order by p.created_at desc
  limit least(p_limit, 100) offset greatest(p_offset, 0);
end $$;

create function public.admin_set_ban(p_user uuid, p_banned boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.user_accounts set is_banned = p_banned,
    ban_reason = case when p_banned then nullif(btrim(p_reason), '') end,
    banned_at = case when p_banned then now() end
  where user_id = p_user and role <> 'admin';
  if not found then raise exception 'LOGTA:forbidden'; end if;
  perform private.log_admin(case when p_banned then 'ban_user' else 'unban_user' end, p_user::text,
    jsonb_build_object('reason', p_reason));
end $$;

create function public.admin_set_listing_removed(p_listing uuid, p_removed boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_title text;
begin
  perform private.require_admin();
  update public.listings set status = case when p_removed then 'removed' else 'active' end::public.listing_status,
    removal_reason = case when p_removed then nullif(btrim(p_reason), '') end
  where id = p_listing and (status = 'removed') <> p_removed returning title into v_title;
  if not found then raise exception 'LOGTA:not_available'; end if;
  perform private.log_admin(case when p_removed then 'remove_listing' else 'restore_listing' end, p_listing::text,
    jsonb_build_object('title', v_title, 'reason', p_reason));
end $$;

create function public.admin_delete_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_title text;
begin
  perform private.require_admin();
  delete from public.listings where id = p_listing returning title into v_title;
  if not found then raise exception 'LOGTA:not_available'; end if;
  perform private.log_admin('delete_listing', p_listing::text, jsonb_build_object('title', v_title));
end $$;

create function public.admin_set_featured(p_listing uuid, p_days int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_days not between 0 and 90 then raise exception 'LOGTA:invalid_input'; end if;
  update public.listings set featured_until = case when p_days > 0 then now() + make_interval(days => p_days) end
    where id = p_listing;
  if not found then raise exception 'LOGTA:not_available'; end if;
  if p_days > 0 then
    insert into public.listing_promotions (listing_id, ends_at) values (p_listing, now() + make_interval(days => p_days));
  end if;
  perform private.log_admin('feature_listing', p_listing::text, jsonb_build_object('days', p_days));
end $$;

create function public.admin_close_report(p_report bigint, p_status public.report_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_status = 'open' then raise exception 'LOGTA:invalid_input'; end if;
  update public.reports set status = p_status, admin_note = nullif(btrim(p_note), ''),
    handled_by = auth.uid(), handled_at = now() where id = p_report and status = 'open';
  if not found then raise exception 'LOGTA:not_available'; end if;
  perform private.log_admin('close_report', p_report::text, jsonb_build_object('status', p_status));
end $$;

-- Only callable from the Supabase SQL editor: select private.make_admin('you@example.com');
create function private.make_admin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  update public.user_accounts set role = 'admin'
  where user_id = (select id from auth.users where lower(email) = lower(p_email));
  if not found then raise exception 'No account uses this email. Sign up on the website first.'; end if;
  return 'OK';
end $$;
revoke execute on function private.require_admin(), private.make_admin(text) from public;

-- Grants ------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.normalize_ar(text),
  public.search_listings(text, int, int, int, numeric, numeric, public.listing_condition),
  public.record_view(uuid), public.username_available(text), public.listing_has_whatsapp(uuid)
  to anon, authenticated;
grant execute on function
  public.save_listing(uuid, int, text, text, numeric, boolean, public.listing_condition, int, int, boolean, text[]),
  public.get_seller_whatsapp(uuid), public.start_conversation(uuid, text), public.mark_conversation_read(uuid),
  public.my_conversations(), public.unread_conversations(), public.delete_my_account(),
  public.admin_stats(), public.admin_list_users(text, boolean, int, int), public.admin_set_ban(uuid, boolean, text),
  public.admin_set_listing_removed(uuid, boolean, text), public.admin_delete_listing(uuid),
  public.admin_set_featured(uuid, int), public.admin_close_report(bigint, public.report_status, text)
  to authenticated;
