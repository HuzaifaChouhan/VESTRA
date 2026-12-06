-- VESTRA Account Deletion Function
-- Paste this into Supabase Dashboard -> SQL Editor -> New query -> Run.
--
-- Why this exists:
-- The mobile app only uses the public anon key, so it cannot directly delete from auth.users.
-- This function runs with SECURITY DEFINER and a locked search_path, verifies auth.uid(),
-- and only ever deletes the currently signed-in user's own account.
--
-- Cascading deletes:
-- In supabase/schema.sql, profiles, items, outfits, and outfit_items all use
-- ON DELETE CASCADE, so deleting the auth.users row removes all database rows for that user.
-- Note: The app deletes the user's files in the "item-photos" storage bucket FIRST,
-- while the user's JWT is still valid for storage RLS policies.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
