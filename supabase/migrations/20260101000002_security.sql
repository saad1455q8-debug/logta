-- Everything the browser can reach is decided here. The publishable key is public,
-- so these rules hold even when someone skips the website and calls the API directly.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.is_active_user(), private.is_blocked_between(uuid, uuid)
  to anon, authenticated;
grant execute on function public.normalize_ar(text) to anon, authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
alter table private.rate_events enable row level security;

-- Profiles ------------------------------------------------------------------
grant select on public.profiles to anon, authenticated;
grant update (username, display_name, bio, avatar_path) on public.profiles to authenticated;
create policy "profiles are public" on public.profiles for select using (true);
create policy "owner edits profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active_user()))
  with check (id = (select auth.uid()));

grant select on public.user_accounts to authenticated;
create policy "own account or admin" on public.user_accounts for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

grant select, update (whatsapp_phone, share_whatsapp) on public.profile_contacts to authenticated;
create policy "owner reads contact" on public.profile_contacts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "owner edits contact" on public.profile_contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Reference data and content: public read, admin write -----------------------
do $$
declare t text;
begin
  foreach t in array array['categories', 'governorates', 'areas', 'site_pages', 'site_settings', 'plans'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy "public read" on public.%I for select using (true)', t);
  end loop;
  foreach t in array array['categories', 'governorates', 'areas', 'banned_terms', 'site_pages', 'site_settings',
                           'plans', 'listing_promotions', 'seller_subscriptions'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "admin write" on public.%I for all to authenticated
      using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;
create policy "own subscriptions" on public.seller_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

-- Listings --------------------------------------------------------------------
grant select on public.listings to anon, authenticated;
grant insert (category_id, title, description, price, is_negotiable, condition, governorate_id, area_id, allow_whatsapp),
      update (category_id, title, description, price, is_negotiable, condition, governorate_id, area_id, allow_whatsapp, status),
      delete on public.listings to authenticated;
create policy "visible listings" on public.listings for select
  using ((status = 'active' and not is_hidden) or seller_id = (select auth.uid()) or (select private.is_admin()));
create policy "owner creates" on public.listings for insert to authenticated
  with check (seller_id = (select auth.uid()) and (select private.is_active_user()));
create policy "owner edits" on public.listings for update to authenticated
  using (seller_id = (select auth.uid()) and status <> 'removed' and (select private.is_active_user()))
  with check (seller_id = (select auth.uid()) and status <> 'removed');
create policy "owner deletes" on public.listings for delete to authenticated
  using (seller_id = (select auth.uid()) and (select private.is_active_user()));

grant select on public.listing_images to anon, authenticated;
grant insert (listing_id, path, position), delete on public.listing_images to authenticated;
create policy "images follow listing" on public.listing_images for select
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "owner adds images" on public.listing_images for insert to authenticated
  with check ((select private.is_active_user()) and exists (
    select 1 from public.listings l
    where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status <> 'removed'));
create policy "owner removes images" on public.listing_images for delete to authenticated
  using ((select private.is_active_user()) and exists (
    select 1 from public.listings l
    where l.id = listing_id and l.seller_id = (select auth.uid()) and l.status <> 'removed'));

grant select, insert (listing_id), delete on public.favorites to authenticated;
create policy "own favorites" on public.favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.listings l where l.id = listing_id));

-- Messaging: participants only. Admins get no access to private conversations. --
grant select on public.conversations to authenticated;
create policy "participants read" on public.conversations for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

grant select, insert (conversation_id, body) on public.messages to authenticated;
create policy "participants read messages" on public.messages for select to authenticated
  using (exists (select 1 from public.conversations c
    where c.id = conversation_id and (select auth.uid()) in (c.buyer_id, c.seller_id)));
create policy "participants send" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and (select private.is_active_user()) and exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (select auth.uid()) in (c.buyer_id, c.seller_id)
      and not private.is_blocked_between(c.buyer_id, c.seller_id)));

grant select, insert (blocked_id), delete on public.blocks to authenticated;
create policy "own blocks" on public.blocks for all to authenticated
  using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));

-- Moderation -------------------------------------------------------------------
grant select, insert (listing_id, reported_user_id, reason, details) on public.reports to authenticated;
create policy "file a report" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and (select private.is_active_user()));
create policy "admin reads reports" on public.reports for select to authenticated
  using ((select private.is_admin()));

grant select on public.admin_log to authenticated;
create policy "admin reads log" on public.admin_log for select to authenticated
  using ((select private.is_admin()));

-- Storage ------------------------------------------------------------------------
-- SVG is left out on purpose: it can carry scripts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('listing-images', 'listing-images', true, 2097152, array['image/webp', 'image/jpeg']),
  ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Caps stored files per user, so one account cannot use up the free 1 GB.
create function private.can_upload(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active_user()
    and p_name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}(_t)?\.(webp|jpg)$')
    and (select count(*) from storage.objects
         where bucket_id = p_bucket and name like auth.uid()::text || '/%')
        < case p_bucket when 'avatars' then 5 else 400 end
$$;
revoke execute on function private.can_upload(text, text) from public;
grant execute on function private.can_upload(text, text) to authenticated;

create policy "users upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('listing-images', 'avatars') and private.can_upload(bucket_id, name));
create policy "owner or admin lists files" on storage.objects for select to authenticated
  using (bucket_id in ('listing-images', 'avatars')
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));
create policy "owner or admin deletes files" on storage.objects for delete to authenticated
  using (bucket_id in ('listing-images', 'avatars')
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));

-- Realtime honours the select policies above.
alter publication supabase_realtime add table public.messages;
