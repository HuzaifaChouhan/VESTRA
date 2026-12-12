-- Add nullable color_hex column to public.items so exact custom or detected
-- hex colors are preserved alongside the canonical color name in color_name.
-- Safe to re-run in Supabase Dashboard -> SQL Editor -> New query -> Run.

alter table public.items
  add column if not exists color_hex text;

grant select, insert, update, delete on public.items to authenticated;
