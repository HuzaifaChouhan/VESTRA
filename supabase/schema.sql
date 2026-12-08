-- VESTRA Supabase Schema
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> New query -> Run.

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Profiles table (1 row per auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default '',
  username text not null default '',
  phone text not null default '',
  dob date,
  gender text not null default '',
  location text not null default '',
  bio text not null default '',
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists avatar_path text;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Your name'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Wardrobe items table
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Tops', 'Bottoms', 'Outerwear', 'Shoes', 'Accessories')),
  color text not null,
  color_name text not null,
  image_path text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.items
  add column if not exists is_favorite boolean not null default false;

create index if not exists items_user_id_created_at_idx
  on public.items (user_id, created_at);

drop trigger if exists items_set_updated_at on public.items;
create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

-- 5. Outfits table
create table if not exists public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  occasion text not null,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.items
  add column if not exists is_favorite boolean not null default false;

create index if not exists outfits_user_id_created_at_idx
  on public.outfits (user_id, created_at);

drop trigger if exists outfits_set_updated_at on public.outfits;
create trigger outfits_set_updated_at
  before update on public.outfits
  for each row execute function public.set_updated_at();

-- 6. Join table linking outfits <-> items
create table if not exists public.outfit_items (
  outfit_id uuid not null references public.outfits(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  position integer not null default 0,
  primary key (outfit_id, item_id)
);

create index if not exists outfit_items_outfit_id_idx
  on public.outfit_items (outfit_id, position);

create index if not exists outfit_items_item_id_idx
  on public.outfit_items (item_id);

-- 7. Table privileges & Row Level Security (RLS)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update, delete on public.outfits to authenticated;
grant select, insert, update, delete on public.outfit_items to authenticated;

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

-- Profiles policies
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can delete their own profile" on public.profiles;
create policy "Users can delete their own profile"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- Items policies
drop policy if exists "Users can view their own items" on public.items;
create policy "Users can view their own items"
  on public.items for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own items" on public.items;
create policy "Users can insert their own items"
  on public.items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own items" on public.items;
create policy "Users can update their own items"
  on public.items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own items" on public.items;
create policy "Users can delete their own items"
  on public.items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Outfits policies
drop policy if exists "Users can view their own outfits" on public.outfits;
create policy "Users can view their own outfits"
  on public.outfits for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own outfits" on public.outfits;
create policy "Users can insert their own outfits"
  on public.outfits for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own outfits" on public.outfits;
create policy "Users can update their own outfits"
  on public.outfits for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own outfits" on public.outfits;
create policy "Users can delete their own outfits"
  on public.outfits for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Outfit items policies (must own the parent outfit and item)
drop policy if exists "Users can view their own outfit items" on public.outfit_items;
create policy "Users can view their own outfit items"
  on public.outfit_items for select
  to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can insert their own outfit items" on public.outfit_items;
create policy "Users can insert their own outfit items"
  on public.outfit_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.items i
      where i.id = item_id and i.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can update their own outfit items" on public.outfit_items;
create policy "Users can update their own outfit items"
  on public.outfit_items for update
  to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.items i
      where i.id = item_id and i.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete their own outfit items" on public.outfit_items;
create policy "Users can delete their own outfit items"
  on public.outfit_items for delete
  to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = (select auth.uid())
    )
  );

-- 8. Private Storage bucket for item photos and profile avatars
insert into storage.buckets (id, name, public)
values ('item-photos', 'item-photos', false)
on conflict (id) do update set public = false;

-- Storage policies: users can only access files inside their own "<user_id>/" folder
drop policy if exists "Users can view their own item photos" on storage.objects;
create policy "Users can view their own item photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "Users can upload their own item photos" on storage.objects;
create policy "Users can upload their own item photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "Users can update their own item photos" on storage.objects;
create policy "Users can update their own item photos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "Users can delete their own item photos" on storage.objects;
create policy "Users can delete their own item photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- 9. Account Deletion Function
-- The mobile app only uses the public anon key, so it cannot directly delete from auth.users.
-- This function runs with SECURITY DEFINER and a locked search_path, verifies auth.uid(),
-- and only ever deletes the currently signed-in user's own account.
-- Profiles, items, outfits, and outfit_items use ON DELETE CASCADE, so deleting the
-- auth.users row removes all database rows for that user (the app deletes storage files first).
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
