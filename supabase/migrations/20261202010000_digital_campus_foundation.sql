-- NACOS UDUS Digital Campus foundation.
-- Run only after reviewing the schema and with authorization for the Supabase project.
-- This migration does not insert real student records or assign privileged roles.

alter table public.profiles
  add column if not exists current_level text,
  add column if not exists academic_session text,
  add column if not exists account_status text not null default 'pending'
    check (account_status in ('pending', 'active', 'suspended', 'archived')),
  add column if not exists academy_approved boolean not null default false,
  add column if not exists leaderboard_opt_in boolean not null default false;

alter table public.profiles
  alter column admission_number drop not null,
  alter column department drop not null,
  alter column entry_year drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_student_identity_all_or_none'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_student_identity_all_or_none
      check (
        (admission_number is null and department is null and entry_year is null)
        or (admission_number is not null and department is not null and entry_year is not null)
      );
  end if;
end;
$$;

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in (
    'Super Admin',
    'NACOS Executive',
    'Student',
    'Class Representative',
    'Software Director',
    'Assistant Software Director'
  )),
  assigned_by uuid references auth.users(id),
  assignment_reason text not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table if not exists public.role_delegations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  permission text not null,
  granted_by uuid not null references auth.users(id),
  reason text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, permission)
);

create table if not exists public.academy_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track_slug text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'revoked')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id),
  decision_reason text,
  unique (user_id, track_slug)
);

create table if not exists public.academic_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  session text not null,
  semester text not null,
  course_code text not null,
  course_title text not null,
  credit_units smallint not null check (credit_units between 1 and 30),
  grade_point numeric(3, 2) check (grade_point between 0 and 5),
  created_at timestamptz not null default now(),
  unique (student_id, session, semester, course_code)
);

create table if not exists public.promotion_history (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete restrict,
  previous_level text,
  new_level text,
  previous_session text,
  new_session text,
  changed_by uuid not null references auth.users(id),
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.portal_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('page', 'announcement', 'event')),
  slug text not null,
  title text not null,
  body text not null default '',
  category text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  publish_at timestamptz,
  created_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (content_type, slug)
);

create table if not exists public.campus_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  department text check (department in ('Computer Science', 'Software Engineering', 'Cybersecurity')),
  course_code text,
  academic_level text,
  session text,
  category text not null,
  storage_path text not null,
  visibility text not null default 'restricted' check (visibility in ('public', 'restricted')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null,
  target_type text,
  target_id text,
  outcome text not null check (outcome in ('success', 'denied', 'failure')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.admission_sequences (
  intake_year smallint not null check (intake_year between 2023 and 2099),
  department_code text not null check (department_code in ('12101', '12106', '12107')),
  last_sequence smallint not null default 0 check (last_sequence between 0 and 999),
  primary key (intake_year, department_code)
);

create or replace function public.has_portal_role(requested_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = requested_role
  );
$$;

create or replace function public.has_portal_permission(requested_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_portal_role('Super Admin')
    or exists (
      select 1
      from public.role_delegations rd
      where rd.user_id = (select auth.uid())
        and rd.permission = requested_permission
        and (rd.expires_at is null or rd.expires_at > now())
    );
$$;

revoke all on function public.has_portal_role(text) from public;
revoke all on function public.has_portal_permission(text) from public;
grant execute on function public.has_portal_role(text) to authenticated;
grant execute on function public.has_portal_permission(text) to authenticated;

create or replace function public.guard_profile_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.xp_points is distinct from old.xp_points then
    raise exception 'XP awards are disabled until grading is handled by a trusted server';
  end if;

  if new.account_status is distinct from old.account_status
     and old.account_status = 'active'
     and new.account_status <> 'active'
     and old.id in (
       select ur.user_id from public.user_roles ur where ur.role = 'Super Admin'
     ) then
    perform 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.role = 'Super Admin'
      and p.account_status = 'active'
    having count(*) > 1;
    if not found then
      raise exception 'The last active Super Admin cannot be suspended';
    end if;
  end if;

  if new.admission_number is distinct from old.admission_number
     or new.department is distinct from old.department
     or new.entry_year is distinct from old.entry_year then
    raise exception 'Student identity fields are immutable';
  end if;

  if new.account_status is distinct from old.account_status
     and not public.has_portal_role('Super Admin') then
    raise exception 'Only an authorized administrator can change account status';
  end if;

  if new.current_level is distinct from old.current_level
     or new.academic_session is distinct from old.academic_session then
    if not public.has_portal_role('Super Admin')
       and not public.has_portal_permission('students.promote') then
      raise exception 'Promotion permission is required';
    end if;
  end if;

  if new.academy_approved is distinct from old.academy_approved
     and not public.has_portal_role('Super Admin')
     and not public.has_portal_role('Software Director')
     and not public.has_portal_permission('academy.enrollments.review') then
    raise exception 'Academy approval permission is required';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_identity on public.profiles;
create trigger profiles_guard_identity
before update on public.profiles
for each row execute function public.guard_profile_identity();

create or replace function public.prevent_last_super_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_admin_count integer;
begin
  if old.role = 'Super Admin' then
    if tg_op = 'DELETE' then
      select count(*) into active_admin_count
      from public.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.role = 'Super Admin'
        and p.account_status = 'active';
    elsif new.role is distinct from old.role or new.user_id is distinct from old.user_id then
      select count(*) into active_admin_count
      from public.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.role = 'Super Admin'
        and p.account_status = 'active';
    end if;

    if active_admin_count <= 1 then
      raise exception 'The last active Super Admin cannot be removed';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists user_roles_prevent_last_admin_delete on public.user_roles;
drop trigger if exists user_roles_prevent_last_admin_update on public.user_roles;
create trigger user_roles_prevent_last_admin_delete
before delete or update on public.user_roles
for each row execute function public.prevent_last_super_admin_removal();

create or replace function public.audit_role_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  audit_actor uuid;
begin
  if tg_op = 'DELETE' then
    audit_actor := coalesce(auth.uid(), old.assigned_by);
    insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      audit_actor, 'role.removed', 'user', old.user_id::text, 'success',
      jsonb_build_object('role', old.role)
    );
    return old;
  end if;

  audit_actor := coalesce(auth.uid(), new.assigned_by);
  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    audit_actor, 'role.assigned', 'user', new.user_id::text, 'success',
    jsonb_build_object('role', new.role)
  );
  return new;
end;
$$;

drop trigger if exists user_roles_audit on public.user_roles;
create trigger user_roles_audit
after insert or update or delete on public.user_roles
for each row execute function public.audit_role_assignment();

create or replace function public.record_student_promotion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.current_level is distinct from old.current_level
     or new.academic_session is distinct from old.academic_session then
    insert into public.promotion_history (
      student_id, previous_level, new_level, previous_session, new_session, changed_by, reason
    )
    values (
      new.id, old.current_level, coalesce(new.current_level, old.current_level),
      old.academic_session, coalesce(new.academic_session, old.academic_session),
      auth.uid(), 'Recorded through authorized profile promotion workflow'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_record_promotion on public.profiles;
create trigger profiles_record_promotion
after update on public.profiles
for each row execute function public.record_student_promotion();

create or replace function public.sync_academy_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.track_slug = 'academy-access' and new.status is distinct from old.status then
    update public.profiles
    set academy_approved = (new.status = 'approved')
    where id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists academy_access_sync_profile on public.academy_enrollments;
create trigger academy_access_sync_profile
after update on public.academy_enrollments
for each row execute function public.sync_academy_approval();

create or replace function public.allocate_admission_number(
  requested_intake_year smallint,
  requested_department_code text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  allocated_sequence smallint;
begin
  if not public.has_portal_role('Super Admin') then
    raise exception 'Only a Super Admin may allocate admission numbers';
  end if;
  if requested_intake_year < 2023 or requested_intake_year > 2099 then
    raise exception 'Intake year is outside the supported range';
  end if;
  if requested_department_code not in ('12101', '12106', '12107') then
    raise exception 'Unknown department code';
  end if;

  insert into public.admission_sequences (intake_year, department_code, last_sequence)
  values (requested_intake_year, requested_department_code, 1)
  on conflict (intake_year, department_code)
  do update set last_sequence = public.admission_sequences.last_sequence + 1
  returning last_sequence into allocated_sequence;

  if allocated_sequence > 999 then
    raise exception 'Admission number sequence is exhausted for this cohort and department';
  end if;

  return right(requested_intake_year::text, 2)
    || requested_department_code
    || lpad(allocated_sequence::text, 3, '0');
end;
$$;

revoke all on function public.allocate_admission_number(smallint, text) from public;
grant execute on function public.allocate_admission_number(smallint, text) to authenticated;

create or replace function public.provision_student_profile(
  target_user_id uuid,
  student_full_name text,
  requested_intake_year smallint,
  requested_department_code text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_admission_number text;
  department_name text;
begin
  if not public.has_portal_role('Super Admin') then
    raise exception 'Only a Super Admin may provision student profiles';
  end if;
  if length(trim(student_full_name)) < 2 or length(trim(student_full_name)) > 120 then
    raise exception 'Enter a student name between 2 and 120 characters';
  end if;
  if not exists (
    select 1
    from auth.users u
    where u.id = target_user_id
      and u.email_confirmed_at is not null
  ) then
    raise exception 'The invited account must exist and have a confirmed email address';
  end if;

  department_name := case requested_department_code
    when '12101' then 'Computer Science'
    when '12106' then 'Software Engineering'
    when '12107' then 'Cybersecurity'
    else null
  end;
  if department_name is null then
    raise exception 'Unknown NACOS UDUS department code';
  end if;

  generated_admission_number := public.allocate_admission_number(
    requested_intake_year,
    requested_department_code
  );

  insert into public.profiles (
    id, full_name, admission_number, department, entry_year, account_status
  )
  values (
    target_user_id, trim(student_full_name), generated_admission_number,
    department_name, requested_intake_year, 'active'
  );

  insert into public.user_roles (user_id, role, assigned_by, assignment_reason)
  values (
    target_user_id, 'Student', auth.uid(),
    'Student account provisioned after verified invitation'
  );

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'student.provisioned', 'user', target_user_id::text, 'success',
    jsonb_build_object('department', department_name, 'entry_year', requested_intake_year)
  );

  return generated_admission_number;
end;
$$;

revoke all on function public.provision_student_profile(uuid, text, smallint, text) from public;
grant execute on function public.provision_student_profile(uuid, text, smallint, text) to authenticated;

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.user_roles enable row level security;
alter table public.role_delegations enable row level security;
alter table public.academy_enrollments enable row level security;
alter table public.academic_records enable row level security;
alter table public.promotion_history enable row level security;
alter table public.portal_content enable row level security;
alter table public.campus_resources enable row level security;
alter table public.notifications enable row level security;
alter table public.security_events enable row level security;
alter table public.admission_sequences enable row level security;

drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Profiles are private" on public.profiles;
create policy "Profiles are private"
  on public.profiles for select to authenticated
  using (auth.uid() = id or public.has_portal_role('Super Admin'));

drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can update own safe profile fields" on public.profiles;
create policy "Users can update own safe profile fields"
  on public.profiles for update to authenticated
  using (auth.uid() = id or public.has_portal_role('Super Admin'))
  with check (auth.uid() = id or public.has_portal_role('Super Admin'));

drop policy if exists "Users can view own progress" on public.progress;
create policy "Users can view own progress"
  on public.progress for select to authenticated
  using (
    auth.uid() = user_id
    or public.has_portal_role('Super Admin')
    or public.has_portal_role('Software Director')
    or public.has_portal_permission('academy.progress.review')
  );

drop policy if exists "Users can insert own progress" on public.progress;
drop policy if exists "Students can save approved Academy progress" on public.progress;
create policy "Students can save approved Academy progress"
  on public.progress for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.account_status = 'active'
        and p.academy_approved = true
    )
  );

drop policy if exists "Users can read own roles" on public.user_roles;
create policy "Users can read own roles"
  on public.user_roles for select to authenticated
  using (auth.uid() = user_id or public.has_portal_role('Super Admin'));
drop policy if exists "Super Admin assigns roles" on public.user_roles;
create policy "Super Admin assigns roles"
  on public.user_roles for insert to authenticated
  with check (
    public.has_portal_role('Super Admin')
    and assigned_by = auth.uid()
    and length(trim(assignment_reason)) >= 8
  );
drop policy if exists "Super Admin updates roles" on public.user_roles;
create policy "Super Admin updates roles"
  on public.user_roles for update to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));
drop policy if exists "Super Admin removes roles" on public.user_roles;
create policy "Super Admin removes roles"
  on public.user_roles for delete to authenticated
  using (public.has_portal_role('Super Admin'));

drop policy if exists "Users can view own delegations" on public.role_delegations;
create policy "Users can view own delegations"
  on public.role_delegations for select to authenticated
  using (auth.uid() = user_id or public.has_portal_role('Super Admin'));
drop policy if exists "Directors can grant delegated permissions" on public.role_delegations;
create policy "Directors can grant delegated permissions"
  on public.role_delegations for insert to authenticated
  with check (
    granted_by = auth.uid()
    and (
      public.has_portal_role('Super Admin')
      or (
        public.has_portal_role('Software Director')
        and permission in (
          'academy.enrollments.review',
          'academy.progress.review',
          'academy.courses.manage'
        )
        and exists (
          select 1 from public.user_roles ur
          where ur.user_id = role_delegations.user_id
            and ur.role = 'Assistant Software Director'
        )
      )
    )
    and length(trim(reason)) >= 8
  );
drop policy if exists "Administrators can revoke delegations" on public.role_delegations;
create policy "Administrators can revoke delegations"
  on public.role_delegations for delete to authenticated
  using (public.has_portal_role('Super Admin') or public.has_portal_role('Software Director'));

drop policy if exists "Users can view own Academy enrollments" on public.academy_enrollments;
create policy "Users can view own Academy enrollments"
  on public.academy_enrollments for select to authenticated
  using (
    auth.uid() = user_id
    or public.has_portal_role('Super Admin')
    or public.has_portal_role('Software Director')
    or public.has_portal_permission('academy.enrollments.review')
  );
drop policy if exists "Students can request Academy enrollment" on public.academy_enrollments;
create policy "Students can request Academy enrollment"
  on public.academy_enrollments for insert to authenticated
  with check (
    auth.uid() = user_id
    and status = 'pending'
    and public.has_portal_role('Student')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_status = 'active'
    )
  );
drop policy if exists "Authorized staff review Academy enrollment" on public.academy_enrollments;
create policy "Authorized staff review Academy enrollment"
  on public.academy_enrollments for update to authenticated
  using (
    public.has_portal_role('Super Admin')
    or public.has_portal_role('Software Director')
    or public.has_portal_permission('academy.enrollments.review')
  )
  with check (
    public.has_portal_role('Super Admin')
    or public.has_portal_role('Software Director')
    or public.has_portal_permission('academy.enrollments.review')
  );

drop policy if exists "Students view own academic records" on public.academic_records;
create policy "Students view own academic records"
  on public.academic_records for select to authenticated
  using (student_id = auth.uid() or public.has_portal_role('Super Admin'));
drop policy if exists "Administrators view promotion history" on public.promotion_history;
create policy "Administrators view promotion history"
  on public.promotion_history for select to authenticated
  using (public.has_portal_role('Super Admin') or public.has_portal_permission('students.promote'));

drop policy if exists "Published content is public" on public.portal_content;
create policy "Published content is public"
  on public.portal_content for select to anon, authenticated
  using (
    status = 'published'
    and (publish_at is null or publish_at <= now())
  );
drop policy if exists "Administrators manage portal content" on public.portal_content;
create policy "Administrators manage portal content"
  on public.portal_content for all to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));

drop policy if exists "Published public resources are visible" on public.campus_resources;
create policy "Published public resources are visible"
  on public.campus_resources for select to anon, authenticated
  using (
    status = 'published'
    and visibility = 'public'
  );
drop policy if exists "Approved students can view restricted resources" on public.campus_resources;
create policy "Approved students can view restricted resources"
  on public.campus_resources for select to authenticated
  using (
    status = 'published'
    and visibility = 'restricted'
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.account_status = 'active'
    )
  );
drop policy if exists "Administrators manage resources" on public.campus_resources;
create policy "Administrators manage resources"
  on public.campus_resources for all to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));

drop policy if exists "Users view own notifications" on public.notifications;
create policy "Users view own notifications"
  on public.notifications for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read"
  on public.notifications for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Administrators view security events" on public.security_events;
create policy "Administrators view security events"
  on public.security_events for select to authenticated
  using (public.has_portal_role('Super Admin'));

drop view if exists public.leaderboard_public;

create index if not exists idx_user_roles_user_role on public.user_roles(user_id, role);
create index if not exists idx_enrollments_user_track_status on public.academy_enrollments(user_id, track_slug, status);
create index if not exists idx_progress_user_track on public.progress(user_id, track_slug);
create index if not exists idx_academic_records_student_session on public.academic_records(student_id, session);
create index if not exists idx_portal_content_published on public.portal_content(content_type, status, publish_at);
create index if not exists idx_notifications_user_created on public.notifications(user_id, created_at desc);
create index if not exists idx_security_events_created on public.security_events(created_at desc);
