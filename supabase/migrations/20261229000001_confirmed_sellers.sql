-- Selling needs a confirmed account ------------------------------------------------------------------
-- Auth already refuses to sign in an account whose email is not confirmed. This is a second lock, in the
-- database itself, so that a setting changed by mistake there does not open selling to such accounts.
-- Browsing and searching stay open to everyone. No data is changed.

create function private.is_confirmed_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null)
$$;
revoke execute on function private.is_confirmed_user() from public;

create function private.require_confirmed_seller() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Without auth.uid() it is the project owner, in the SQL editor.
  if auth.uid() is not null and not private.is_confirmed_user() then raise exception 'LOGTA:unconfirmed'; end if;
  return new;
end $$;
revoke execute on function private.require_confirmed_seller() from public;

create trigger confirmed_seller before insert on public.listings
  for each row execute function private.require_confirmed_seller();

create or replace function private.can_upload(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active_user()
    and (p_bucket <> 'listing-images' or private.is_confirmed_user())
    and p_name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}(_t)?\.(webp|jpg)$')
    and (select count(*) from storage.objects
         where bucket_id = p_bucket and name like auth.uid()::text || '/%')
        < case p_bucket when 'avatars' then 5 else 400 end
    and private.stored_bytes(auth.uid()) < (select user_storage_mb from public.site_settings) * 1048576::bigint
    and (not exists (select 1 from private.upload_guard where enforced)
      or exists (select 1 from private.upload_tickets
                 where name = p_name and bucket = p_bucket and user_id = auth.uid() and expires_at > now()))
$$;
