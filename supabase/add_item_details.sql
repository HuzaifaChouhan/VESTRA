  -- Add optional item detail columns and expand allowed categories on public.items.
-- Safe to re-run in Supabase Dashboard -> SQL Editor -> New query -> Run.

alter table public.items
  add column if not exists type text,
  add column if not exists secondary_color text,
  add column if not exists style text,
  add column if not exists season text,
  add column if not exists brand text,
  add column if not exists size text,
  add column if not exists notes text;

-- Replace the legacy 5-category check constraint so both the new lowercase
-- category values and any existing legacy rows remain valid.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    join pg_class t on c.conrelid = t.oid
    join pg_namespace n on t.relnamespace = n.oid
    where n.nspname = 'public'
      and t.relname = 'items'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%category%'
  loop
    execute format('alter table public.items drop constraint if exists %I', constraint_name);
  end loop;
end $$;

alter table public.items
  add constraint items_category_check
  check (
    category in (
      'tops',
      'bottoms',
      'dresses',
      'ethnic',
      'outerwear',
      'footwear',
      'bags',
      'accessories',
      'Tops',
      'Bottoms',
      'Outerwear',
      'Shoes',
      'Accessories',
      'shoes'
    )
  );

-- Existing table grants and RLS policies on public.items apply automatically to new columns.
grant select, insert, update, delete on public.items to authenticated;
