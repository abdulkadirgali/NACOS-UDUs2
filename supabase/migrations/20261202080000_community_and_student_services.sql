-- Authenticated community content and student-owned service workflows.

create table if not exists public.student_service_items (
  id uuid primary key default gen_random_uuid(),
  service_slug text not null check (service_slug in (
    'calendar', 'careers', 'competitions', 'complaints', 'lost-found', 'marketplace'
  )),
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 160),
  body text not null check (length(trim(body)) between 10 and 3000),
  category text not null default '',
  location text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'pending'
    check (status in ('pending', 'published', 'resolved', 'closed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at),
  check (service_slug <> 'complaints' or status <> 'published')
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 5 and 160),
  body text not null check (length(trim(body)) between 10 and 5000),
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) between 2 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.student_timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_code text not null check (length(trim(course_code)) between 2 and 30),
  course_title text not null check (length(trim(course_title)) between 2 and 160),
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  venue text not null default '' check (length(venue) <= 120),
  academic_session text not null check (length(trim(academic_session)) between 4 and 20),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.competition_registrations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.student_service_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (item_id, user_id)
);

alter table public.student_service_items enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.student_timetable_entries enable row level security;
alter table public.competition_registrations enable row level security;

drop policy if exists "Users read service items" on public.student_service_items;
create policy "Users read service items"
  on public.student_service_items for select to authenticated
  using (
    (
      status = 'published'
      and service_slug <> 'complaints'
      and exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.account_status = 'active'
      )
    )
    or created_by = auth.uid()
    or (
      public.has_portal_role('Super Admin')
      and exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.account_status = 'active'
      )
    )
  );

drop policy if exists "Students submit service requests" on public.student_service_items;
create policy "Students submit service requests"
  on public.student_service_items for insert to authenticated
  with check (
    created_by = auth.uid()
    and status = 'pending'
    and service_slug in ('complaints', 'lost-found', 'marketplace')
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  );

drop policy if exists "Users update own pending service requests" on public.student_service_items;
create policy "Users update own pending service requests"
  on public.student_service_items for update to authenticated
  using (
    created_by = auth.uid()
    and status = 'pending'
    and service_slug in ('complaints', 'lost-found', 'marketplace')
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  )
  with check (
    created_by = auth.uid()
    and status = 'pending'
    and service_slug in ('complaints', 'lost-found', 'marketplace')
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  );

drop policy if exists "Users remove own pending service requests" on public.student_service_items;
create policy "Users remove own pending service requests"
  on public.student_service_items for delete to authenticated
  using (
    created_by = auth.uid()
    and status = 'pending'
    and service_slug in ('complaints', 'lost-found', 'marketplace')
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  );

drop policy if exists "Active Super Admins manage service items" on public.student_service_items;
create policy "Active Super Admins manage service items"
  on public.student_service_items for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Students read community posts" on public.community_posts;
create policy "Students read community posts"
  on public.community_posts for select to authenticated
  using (
    exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
    and (status = 'published' or user_id = auth.uid())
  );

drop policy if exists "Students create community posts" on public.community_posts;
create policy "Students create community posts"
  on public.community_posts for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'published'
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  );

drop policy if exists "Active Super Admins moderate community posts" on public.community_posts;
create policy "Active Super Admins moderate community posts"
  on public.community_posts for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Students read comments on visible posts" on public.community_comments;
create policy "Students read comments on visible posts"
  on public.community_comments for select to authenticated
  using (
    exists (
      select 1
      from public.community_posts post
      join public.profiles profile on profile.id = auth.uid()
      where post.id = post_id
        and post.status = 'published'
        and profile.account_status = 'active'
        and profile.admission_number is not null
        and public.has_portal_role('Student')
    )
  );

drop policy if exists "Students comment on visible posts" on public.community_comments;
create policy "Students comment on visible posts"
  on public.community_comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.community_posts post
      join public.profiles profile on profile.id = auth.uid()
      where post.id = post_id
        and post.status = 'published'
        and profile.account_status = 'active'
        and profile.admission_number is not null
        and public.has_portal_role('Student')
    )
  );

drop policy if exists "Active Super Admins moderate community comments" on public.community_comments;
create policy "Active Super Admins moderate community comments"
  on public.community_comments for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Users manage own timetable" on public.student_timetable_entries;
create policy "Users manage own timetable"
  on public.student_timetable_entries for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  );

drop policy if exists "Students manage own competition registrations" on public.competition_registrations;
create policy "Students manage own competition registrations"
  on public.competition_registrations for all to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.student_service_items item
      where item.id = item_id
        and item.service_slug = 'competitions'
        and item.status = 'published'
        and (item.starts_at is null or item.starts_at > now())
    )
    and exists (
      select 1
      from public.profiles profile
      join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
    )
  );

drop policy if exists "Active Super Admins view competition registrations" on public.competition_registrations;
create policy "Active Super Admins view competition registrations"
  on public.competition_registrations for select to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

create or replace function public.get_opt_in_leaderboard(requested_limit integer default 20)
returns table (rank bigint, display_name text, completed_lessons bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    row_number() over (order by count(progress.id) desc, profile.full_name asc) as rank,
    profile.full_name as display_name,
    count(progress.id) as completed_lessons
  from public.profiles profile
  join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
  left join public.progress progress on progress.user_id = profile.id
  where profile.account_status = 'active'
    and profile.admission_number is not null
    and profile.academy_approved
    and profile.leaderboard_opt_in
    and exists (
      select 1
      from public.profiles viewer
      where viewer.id = auth.uid()
        and viewer.account_status = 'active'
        and (
          (
            viewer.admission_number is not null
            and public.has_portal_role('Student')
          )
          or public.has_portal_role('Super Admin')
        )
    )
  group by profile.id, profile.full_name
  order by count(progress.id) desc, profile.full_name asc
  limit least(greatest(coalesce(requested_limit, 20), 1), 50);
$$;

revoke all on function public.get_opt_in_leaderboard(integer) from public;
grant execute on function public.get_opt_in_leaderboard(integer) to authenticated;

create or replace function public.audit_student_service_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item_row public.student_service_items%rowtype;
  action_name text;
begin
  if tg_op = 'DELETE' then
    item_row := old;
    action_name := 'student_service.deleted';
  else
    item_row := new;
    action_name := case
      when tg_op = 'INSERT' then 'student_service.created'
      when new.status is distinct from old.status then 'student_service.status_changed'
      else 'student_service.updated'
    end;
  end if;
  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    action_name,
    item_row.service_slug,
    item_row.id::text,
    'success',
    jsonb_build_object('status', item_row.status)
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists student_service_items_audit on public.student_service_items;
create trigger student_service_items_audit
after insert or update or delete on public.student_service_items
for each row execute function public.audit_student_service_item();

create index if not exists idx_service_items_slug_status_start on public.student_service_items(service_slug, status, starts_at);
create index if not exists idx_community_posts_created on public.community_posts(created_at desc);
create index if not exists idx_community_comments_post_created on public.community_comments(post_id, created_at);
create index if not exists idx_student_timetable_user_day on public.student_timetable_entries(user_id, weekday, starts_at);

insert into public.portal_feature_settings (feature_slug, is_visible)
values
  ('forum', true),
  ('leaderboard', true),
  ('competitions', true),
  ('calendar', true),
  ('careers', true),
  ('timetable', true),
  ('academic-forecast', true),
  ('membership', true),
  ('lost-found', true),
  ('complaints', true),
  ('marketplace', true)
on conflict (feature_slug) do update
set is_visible = excluded.is_visible, updated_at = now();
