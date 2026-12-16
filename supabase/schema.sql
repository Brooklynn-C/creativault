-- CreatiVaulty database setup.
-- Paste this whole file into Supabase: Dashboard > SQL Editor > New query > Run.
-- Safe to run more than once.

-- Supplies the user owns (product ids come from data/catalog.json)
create table if not exists public.library_items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  product_id text not null,
  quantity integer not null default 1 check (quantity > 0),
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Folders such as "Favorites" to group library supplies
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.folder_items (
  folder_id uuid not null references public.folders on delete cascade,
  product_id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (folder_id, product_id)
);

-- A user's own correction of a supply's color
create table if not exists public.color_overrides (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  product_id text not null,
  color text not null,
  primary key (user_id, product_id)
);

-- Card projects, upcoming or finished
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (length(trim(title)) > 0),
  card_type text not null default '',
  status text not null default 'Upcoming' check (status in ('Upcoming', 'In progress', 'Finished')),
  day date,
  tags text not null default '',
  notes text not null default '',
  supplies text[] not null default '{}',
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- People you make cards for
create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) > 0),
  birthday text not null default '', -- "MM-DD" or empty
  colors text not null default '',
  project_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Occasions on the calendar
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  person text not null default '',
  occasion text not null check (length(trim(occasion)) > 0),
  day date not null,
  due date,
  project_id uuid references public.projects on delete set null,
  removed_title text not null default '',
  status text not null default 'Planned' check (status in ('Planned', 'Finished', 'Given')),
  created_at timestamptz not null default now()
);

-- Row Level Security: every user sees and changes only their own rows
do $$
declare t text;
begin
  foreach t in array array['library_items','folders','folder_items','color_overrides','projects','people','events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Folder items must point at the user's own folder
drop policy if exists "own folder" on public.folder_items;
create policy "own folder" on public.folder_items as restrictive for all to authenticated
  using (exists (select 1 from public.folders f where f.id = folder_id and f.user_id = auth.uid()))
  with check (exists (select 1 from public.folders f where f.id = folder_id and f.user_id = auth.uid()));

-- Every new account starts with a Favorites folder
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.folders (user_id, name) values (new.id, 'Favorites') on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Private storage for project photos, one folder per user
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-photos', 'project-photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "own photos read" on storage.objects;
drop policy if exists "own photos insert" on storage.objects;
drop policy if exists "own photos delete" on storage.objects;
create policy "own photos read" on storage.objects for select to authenticated
  using (bucket_id = 'project-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'project-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Let signed-in users reach these tables through the Supabase API (RLS above still limits them to their own rows)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.library_items, public.folders, public.folder_items,
  public.color_overrides, public.projects, public.people, public.events to authenticated;
