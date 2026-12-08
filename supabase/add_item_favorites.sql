-- Add favorite support for wardrobe items.
-- Paste this into Supabase Dashboard -> SQL Editor -> New query -> Run.

alter table public.items
  add column if not exists is_favorite boolean not null default false;
