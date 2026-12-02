-- NACOS UDUS Digital Campus: Academy base schema.
-- For setup order and current security limitations, see README.md.
-- Run this only in a new/test Supabase project before the portal migration.

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  admission_number text unique,
  department text check (department in ('Software Engineering', 'Cybersecurity', 'Computer Science')),
  entry_year integer,
  xp_points integer default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.progress (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  track_slug text not null,
  lesson_slug text not null,
  quiz_score integer not null,
  completed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, track_slug, lesson_slug)
);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;

drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Profiles are private" on public.profiles;
create policy "Profiles are private"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can view own progress" on public.progress;
drop policy if exists "Users can insert own progress" on public.progress;
create policy "Users can view own progress"
  on public.progress for select to authenticated
  using (auth.uid() = user_id);
