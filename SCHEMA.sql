-- Personal OS — Canonical PostgreSQL Schema (Supabase)
-- Unified single-user schema for tasks, quick captures, structured notes, checklists, and folders.

create extension if not exists pgcrypto;

-- Preserve client-supplied UTC updated_at for offline last-write-wins sync;
-- auto-update in UTC when updated_at was not explicitly bumped.
create or replace function public.handle_items_updated_at()
returns trigger
language plpgsql
as $$
begin
  if new.updated_at is not distinct from old.updated_at then
    new.updated_at := timezone('utc', now());
  end if;
  return new;
end;
$$;

-- Hierarchical folders table (supports nested trees for Notes and Checklists)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  section text not null default 'notes' check (section in ('notes', 'checklists')),
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

comment on table public.folders is 'Hierarchical folders/subfolders for Notes and Checklists.';

drop trigger if exists trg_folders_updated_at on public.folders;
create trigger trg_folders_updated_at
  before update on public.folders
  for each row
  execute function public.handle_items_updated_at();

create index if not exists idx_folders_user_section_active
  on public.folders (user_id, section, name asc)
  where deleted_at is null;

create index if not exists idx_folders_user_delta_sync
  on public.folders (user_id, updated_at desc);

alter table public.folders enable row level security;
alter table public.folders force row level security;

drop policy if exists "folders_select_own" on public.folders;
create policy "folders_select_own"
  on public.folders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "folders_insert_own" on public.folders;
create policy "folders_insert_own"
  on public.folders
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "folders_update_own" on public.folders;
create policy "folders_update_own"
  on public.folders
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "folders_delete_own" on public.folders;
create policy "folders_delete_own"
  on public.folders
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Unified items table
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('quick', 'note', 'task', 'shopping')),
  title text not null default '',
  body text not null default '',
  is_completed boolean not null default false,
  priority smallint not null default 0 check (priority between 0 and 3),
  folder text,
  folder_id uuid references public.folders(id) on delete set null,
  tags text[] not null default '{}',
  attachments jsonb not null default '[]'::jsonb,
  due_at timestamptz,
  sync_to_gcal boolean not null default false,
  gcal_event_id text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz
);

-- Safe migration if public.items already existed before Slice 2/3
alter table public.items
  add column if not exists folder_id uuid references public.folders(id) on delete set null;

alter table public.items
  add column if not exists attachments jsonb not null default '[]'::jsonb;

comment on table public.items is 'Unified personal productivity items: quick captures, structured notes, tasks, and checklists.';

drop trigger if exists trg_items_updated_at on public.items;
create trigger trg_items_updated_at
  before update on public.items
  for each row
  execute function public.handle_items_updated_at();

-- Indexes for fast active views, delta sync, agenda queries, tags, folders, and GCal deduplication
create index if not exists idx_items_user_type_active
  on public.items (user_id, type, updated_at desc)
  where deleted_at is null;

create index if not exists idx_items_user_folder_id
  on public.items (user_id, folder_id, updated_at desc)
  where deleted_at is null;

create index if not exists idx_items_user_delta_sync
  on public.items (user_id, updated_at desc);

create index if not exists idx_items_user_due_at
  on public.items (user_id, due_at asc)
  where deleted_at is null and due_at is not null;

create unique index if not exists idx_items_user_gcal_event_unique
  on public.items (user_id, gcal_event_id)
  where gcal_event_id is not null and deleted_at is null;

create index if not exists idx_items_tags_gin
  on public.items using gin (tags);

-- Single-user Row-Level Security (RLS)
alter table public.items enable row level security;
alter table public.items force row level security;

drop policy if exists "items_select_own" on public.items;
create policy "items_select_own"
  on public.items
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "items_insert_own" on public.items;
create policy "items_insert_own"
  on public.items
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "items_update_own" on public.items;
create policy "items_update_own"
  on public.items
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "items_delete_own" on public.items;
create policy "items_delete_own"
  on public.items
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Table grants for authenticated Supabase users
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.items, public.folders to authenticated;

-- Private Storage bucket & single-user RLS for Cmd+V note attachments
insert into storage.buckets (id, name, public)
values ('note-attachments', 'note-attachments', false)
on conflict (id) do nothing;

drop policy if exists "note_attachments_select_own" on storage.objects;
create policy "note_attachments_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'note-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "note_attachments_insert_own" on storage.objects;
create policy "note_attachments_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'note-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "note_attachments_update_own" on storage.objects;
create policy "note_attachments_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'note-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'note-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "note_attachments_delete_own" on storage.objects;
create policy "note_attachments_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'note-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Enable Supabase Realtime replication when running inside Supabase
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'items'
    ) then
      execute 'alter publication supabase_realtime add table public.items';
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'folders'
    ) then
      execute 'alter publication supabase_realtime add table public.folders';
    end if;
  end if;
end
$$;

-- Tester feedback table (for 20+ beta tester responses)
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  tester_name text not null default 'Anonymous',
  email text,
  platform text not null default 'Web',
  rating smallint not null default 5 check (rating between 1 and 5),
  message text not null,
  created_at timestamptz not null default timezone('utc', now())
);


-- Standalone user profiles (private by default, case-insensitive unique handle)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null check (char_length(handle) between 2 and 32),
  display_name text,
  title text,
  avatar_seed text not null default '',
  is_public boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.handle_items_updated_at();

create unique index if not exists idx_profiles_handle_lower
  on public.profiles (lower(handle));

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

drop policy if exists "profiles_select_own_or_public" on public.profiles;
create policy "profiles_select_own_or_public"
  on public.profiles
  for select
  to authenticated, anon
  using (is_public = true or (select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- Per-user daily AI request counter (50/day limit enforced by /api/ai/copilot)
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default (timezone('utc', now())::date),
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
alter table public.ai_usage force row level security;

drop policy if exists "ai_usage_select_own" on public.ai_usage;
create policy "ai_usage_select_own"
  on public.ai_usage
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ai_usage_insert_own" on public.ai_usage;
create policy "ai_usage_insert_own"
  on public.ai_usage
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_usage_update_own" on public.ai_usage;
create policy "ai_usage_update_own"
  on public.ai_usage
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.ai_usage_increment(p_day date, p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  if (select auth.uid()) is distinct from p_user_id then
    raise exception 'unauthorized';
  end if;

  insert into public.ai_usage (user_id, day, count)
  values (p_user_id, p_day, 1)
  on conflict (user_id, day)
  do update set count = public.ai_usage.count + 1
  returning count into new_count;

  return new_count;
end;
$$;

grant execute on function public.ai_usage_increment(date, uuid) to authenticated;
