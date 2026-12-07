-- Starfty Lunar Blue Music — Supabase PostgreSQL Schema
-- Run this SQL in your Supabase Project -> SQL Editor

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique,
  name text not null check (char_length(name) between 1 and 40),
  handle text not null unique check (char_length(handle) between 2 and 34),
  bio text not null default '' check (char_length(bio) <= 140),
  avatar_url text not null default '',
  email text unique,
  phone text unique,
  role text not null default 'user' check (role in ('user', 'admin')),
  password_hash text,
  auth_provider text not null default 'email' check (auth_provider in ('google', 'email', 'phone')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.user_playlists (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  thumbnail text not null default '',
  is_public boolean not null default true,
  tracks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.user_liked_songs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id text not null,
  track jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  background_keep_alive boolean not null default true,
  auto_radio boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.user_follows enable row level security;
alter table public.user_playlists enable row level security;
alter table public.user_liked_songs enable row level security;
alter table public.user_settings enable row level security;

-- Basic RLS Policies (Server uses service_role key; clients can only read/manage their own rows)
drop policy if exists "Public profiles are viewable" on public.profiles;
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = auth_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = auth_id);

drop policy if exists "Follows are viewable" on public.user_follows;
create policy "Follows are viewable" on public.user_follows
  for select using (
    follower_id in (select id from public.profiles where auth_id = auth.uid())
    or following_id in (select id from public.profiles where auth_id = auth.uid())
  );

drop policy if exists "Users manage own follows" on public.user_follows;
create policy "Users manage own follows" on public.user_follows
  for all using (
    follower_id in (select id from public.profiles where auth_id = auth.uid())
  );

drop policy if exists "Users manage own playlists" on public.user_playlists;
drop policy if exists "Public or own playlists are viewable" on public.user_playlists;
create policy "Public or own playlists are viewable" on public.user_playlists
  for select using (
    is_public = true or user_id in (select id from public.profiles where auth_id = auth.uid())
  );

create policy "Users manage own playlists" on public.user_playlists
  for all using (
    user_id in (select id from public.profiles where auth_id = auth.uid())
  );

drop policy if exists "Users manage own liked songs" on public.user_liked_songs;
create policy "Users manage own liked songs" on public.user_liked_songs
  for all using (
    user_id in (select id from public.profiles where auth_id = auth.uid())
  );

drop policy if exists "Users manage own settings" on public.user_settings;
create policy "Users manage own settings" on public.user_settings
  for all using (
    user_id in (select id from public.profiles where auth_id = auth.uid())
  );
