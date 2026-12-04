-- NACOS UDUS Digital Campus: Student verification, roster, class rep hub,
-- complaints routing, direct messaging, CBT targeting and immutable audit logs.
-- Apply after 20261204030000_resource_centre_versioning_and_text_preview.sql.

-- ============================================================
-- 1. Official Student Roster & 7-Day Pending Verification
-- ============================================================

-- Verification tracking on student profiles.
alter table public.profiles
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'pending_verification', 'expired')),
  add column if not exists verification_deadline timestamptz;

-- Official roster of admitted students (Super Admin managed).
create table if not exists public.official_student_roster (
  id uuid primary key default gen_random_uuid(),
  session text not null check (length(trim(session)) between 4 and 20),
  department text not null check (department in (
    'Computer Science', 'Software Engineering', 'Cybersecurity'
  )),
  level text not null check (level in ('100', '200', '300', '400', '500')),
  admission_number text not null,
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (admission_number)
);

alter table public.official_student_roster enable row level security;

drop policy if exists "Authenticated users can view official roster" on public.official_student_roster;
create policy "Authenticated users can view official roster"
  on public.official_student_roster for select to authenticated
  using (true);

drop policy if exists "Only Super Admins manage official roster" on public.official_student_roster;
create policy "Only Super Admins manage official roster"
  on public.official_student_roster for all to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));
create or replace function public.match_official_roster(
  p_admission_number text,
  p_full_name text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.official_student_roster roster
    where roster.admission_number = p_admission_number
      and lower(trim(roster.full_name)) = lower(trim(p_full_name))
    limit 1
  );
$$;

revoke all on function public.match_official_roster(text, text) from public;
grant execute on function public.match_official_roster(text, text) to authenticated;

create or replace function public.approve_student_verification(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
  declare
    caller_profile public.profiles%rowtype;
    target_profile public.profiles%rowtype;
    is_class_rep boolean;
  begin
    select * into caller_profile
    from public.profiles
    where id = auth.uid();

    if not found then
      raise exception 'Sign in to approve student verification';
    end if;

    select * into target_profile
    from public.profiles
    where id = target_user_id;

    if not found then
      raise exception 'Student profile not found';
    end if;

    if caller_profile.account_status <> 'active' then
      raise exception 'Your account must be active to approve verifications';
    end if;

    if public.has_portal_role('Super Admin') then
    elsif public.has_portal_role('Class Representative') then
      select exists (
        select 1
        from public.class_representatives cr
        where cr.student_id = auth.uid()
          and cr.is_active
          and cr.department = target_profile.department
          and cr.academic_level = target_profile.current_level
          and cr.academic_session = target_profile.academic_session
      ) into is_class_rep;

      if not is_class_rep then
        raise exception 'You may only verify students in your own department, level and session';
      end if;
    else
      raise exception 'Only a Super Admin or assigned Class Rep may approve student verification';
    end if;

    update public.profiles
    set verification_status = 'verified',
        verification_deadline = null
    where id = target_user_id;

    insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), 'student.verification_approved', 'user', target_user_id::text, 'success',
      jsonb_build_object(
        'department', target_profile.department,
        'level', target_profile.current_level,
        'session', target_profile.academic_session
      )
    );
  end;
$$;

revoke all on function public.approve_student_verification(uuid) from public;
grant execute on function public.approve_student_verification(uuid) to authenticated;

create or replace function public.student_verification_blocked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.account_status = 'active'
      and p.verification_status = 'pending_verification'
      and p.verification_deadline is not null
      and now() > p.verification_deadline
  );
$$;

revoke all on function public.student_verification_blocked() from public;
grant execute on function public.student_verification_blocked() to authenticated;
create or replace function public.create_student_profile_after_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_name text;
  admission_number text;
  number_department text;
  number_entry_year integer;
  roster_match boolean;
begin
  if new.raw_user_meta_data->>'signup_flow' is distinct from 'student-portal' then
    return new;
  end if;

  signup_name := nullif(pg_catalog.btrim(new.raw_user_meta_data->>'full_name'), '');
  admission_number := nullif(pg_catalog.btrim(new.raw_user_meta_data->>'admission_number'), '');
  if signup_name is null or pg_catalog.char_length(signup_name) not between 2 and 120 then
    raise exception 'Enter a student name between 2 and 120 characters';
  end if;
  if admission_number is null or admission_number !~ '^[0-9]{2}(12101|12106|12107)[0-9]{3}$' then
    raise exception 'Enter a valid 10-digit admission number';
  end if;

  number_department := case substring(admission_number from 3 for 5)
    when '12101' then 'Computer Science'
    when '12106' then 'Software Engineering'
    when '12107' then 'Cybersecurity'
  end;
  number_entry_year := 2000 + substring(admission_number from 1 for 2)::integer;

  roster_match := public.match_official_roster(admission_number, signup_name);

  insert into public.profiles (
    id, full_name, admission_number, department, entry_year, account_status,
    academy_approved, verification_status, verification_deadline
  )
  values (
    new.id, signup_name, admission_number, number_department, number_entry_year, 'active',
    false,
    case when roster_match then 'verified' else 'pending_verification' end,
    case when roster_match then null else now() + interval '7 days' end
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role, assignment_reason)
  values (new.id, 'Student', 'Self-service student registration')
  on conflict (user_id, role) do nothing;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    new.id,
    case when roster_match then 'student.verified' else 'student.pending_verification' end,
    'user', new.id::text, 'success',
    jsonb_build_object('department', number_department, 'roster_match', roster_match)
  );

  return new;
end;
$$;

drop policy if exists "Class reps can view their class verification list" on public.profiles;
create policy "Class reps can view their class verification list"
  on public.profiles for select to authenticated
  using (
    auth.uid() = id
    or public.has_portal_role('Super Admin')
    or (
      public.has_portal_role('Class Representative')
      and exists (
        select 1
        from public.class_representatives cr
        where cr.student_id = auth.uid()
          and cr.is_active
          and cr.department = profiles.department
          and cr.academic_level = profiles.current_level
          and cr.academic_session = profiles.academic_session
      )
    )
-- ============================================================
-- 2. Delegated Profile Editing vs. Super Admin Deletion
-- ============================================================

-- Allow the profile.edit delegated permission key.
drop policy if exists "Authorized administrators grant implemented tool permissions" on public.role_delegations;
create policy "Authorized administrators grant implemented tool permissions"
  on public.role_delegations for insert to authenticated
  with check (
    granted_by = auth.uid()
    and permission in (
      'manage_homepage',
      'invite_academy_learners',
      'appoint_class_reps',
      'academy.courses.manage',
      'academy.enrollments.review',
      'academy.progress.review',
      'students.promote',
      'profile.edit',
      'direct_messages.initiate'
    )
    and length(trim(reason)) >= 8
    and exists (
      select 1 from public.profiles target
      where target.id = role_delegations.user_id
        and target.account_status = 'active'
    )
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
          select 1 from public.user_roles assignment
          where assignment.user_id = role_delegations.user_id
            and assignment.role = 'Assistant Software Director'
        )
      )
    )
  );
-- Delegate profile corrections: name, department, level, mistyped admission number.
create or replace function public.delegate_edit_profile(
  target_user_id uuid,
  new_full_name text,
  new_admission_number text,
  new_department text,
  new_current_level text,
  change_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  number_entry_year integer;
begin
  if auth.uid() is null
     or not public.has_portal_permission('profile.edit')
     or not exists (
       select 1 from public.profiles profile
       where profile.id = auth.uid() and profile.account_status = 'active'
     ) then
    raise exception 'You must hold the profile.edit delegation to correct student profiles';
  end if;
  if length(trim(new_full_name)) not between 2 and 120 then
    raise exception 'Enter a name between 2 and 120 characters';
  end if;
  if length(trim(change_reason)) not between 8 and 240 then
    raise exception 'Enter an audit reason between 8 and 240 characters';
  end if;
  if new_current_level is not null and new_current_level not in ('100', '200', '300', '400', '500', 'alumni') then
    raise exception 'Choose a valid student level';
  end if;
  if new_admission_number is not null then
    if new_admission_number !~ '^[0-9]{2}(12101|12106|12107)[0-9]{3}$' then
      raise exception 'Enter a valid 10-digit admission number';
    end if;
    number_entry_year := 2000 + substring(new_admission_number from 1 for 2)::integer;
  end if;

  update public.profiles
  set full_name = trim(new_full_name),
      admission_number = coalesce(new_admission_number, admission_number),
      department = coalesce(new_department, department),
      entry_year = case when new_admission_number is not null then number_entry_year else entry_year end,
      current_level = coalesce(new_current_level, current_level)
  where id = target_user_id;

  if not found then
    raise exception 'Portal profile not found';
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'profile.delegate_edited', 'user', target_user_id::text, 'success',
    jsonb_build_object('reason', trim(change_reason))
  );
end;
$$;

revoke all on function public.delegate_edit_profile(uuid, text, text, text, text, text) from public;
grant execute on function public.delegate_edit_profile(uuid, text, text, text, text, text) to authenticated;
-- Only Super Admins may suspend or delete accounts.
create or replace function public.admin_suspend_or_delete_user(
  target_user_id uuid,
  action text,
  change_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (
       select 1 from public.profiles profile
       where profile.id = auth.uid() and profile.account_status = 'active'
     ) then
    raise exception 'Only a Super Admin may suspend or delete user accounts';
  end if;
  if action not in ('suspend', 'reactivate', 'delete') then
    raise exception 'Choose a valid account action';
  end if;
  if length(trim(change_reason)) not between 8 and 240 then
    raise exception 'Enter an audit reason between 8 and 240 characters';
  end if;

  if action in ('delete', 'suspend') then
    perform 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.role = 'Super Admin'
      and p.account_status = 'active'
    having count(*) > 1;

    if action = 'delete' and not found then
      perform 1
      from public.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.role = 'Super Admin'
        and p.account_status = 'active'
        and p.id <> target_user_id
      having count(*) > 0;
      if not found then
        raise exception 'The last active Super Admin cannot be deleted';
      end if;
    end if;

    if action = 'suspend' and not found then
      raise exception 'The last active Super Admin cannot be suspended';
    end if;
  end if;

  if action = 'delete' then
    delete from public.profiles where id = target_user_id;
  else
    update public.profiles
    set account_status = case when action = 'suspend' then 'suspended' else 'active' end
    where id = target_user_id;
  end if;

  if not found then
    raise exception 'Portal profile not found';
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'user.' || action, 'user', target_user_id::text, 'success',
    jsonb_build_object('reason', trim(change_reason))
  );
end;
$$;

revoke all on function public.admin_suspend_or_delete_user(uuid, text, text) from public;
grant execute on function public.admin_suspend_or_delete_user(uuid, text, text) to authenticated;
-- ============================================================
-- 3. Executive Council Privileges & Manual Handover
-- ============================================================

-- Auto-assign the NACOS Executive role and default capabilities when a user is
-- appointed to an active executive office.
create or replace function public.sync_executive_appointment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.holder_user_id is distinct from old.holder_user_id then
      -- Clear the previous holder's executive role if they have no other active office.
      if old.holder_user_id is not null then
        if not exists (
          select 1 from public.executive_positions ep
          where ep.holder_user_id = old.holder_user_id
            and ep.is_active
            and ep.id <> new.id
        ) then
          delete from public.user_roles
          where user_id = old.holder_user_id and role = 'NACOS Executive';
        end if;
      end if;

      -- Assign the NACOS Executive role to the new holder.
      if new.holder_user_id is not null and new.is_active then
        insert into public.user_roles (user_id, role, assigned_by, assignment_reason)
        values (
          new.holder_user_id, 'NACOS Executive', auth.uid(),
          'Appointed to executive office: ' || new.title
        )
        on conflict (user_id, role) do nothing;
      end if;
    end if;

    -- Revocation at handover: office deactivated.
    if old.is_active and not new.is_active and old.holder_user_id is not null then
      if not exists (
        select 1 from public.executive_positions ep
        where ep.holder_user_id = old.holder_user_id
          and ep.is_active
          and ep.id <> new.id
      ) then
        delete from public.user_roles
        where user_id = old.holder_user_id and role = 'NACOS Executive';
      end if;
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if new.holder_user_id is not null and new.is_active then
      insert into public.user_roles (user_id, role, assigned_by, assignment_reason)
      values (
        new.holder_user_id, 'NACOS Executive', auth.uid(),
        'Appointed to executive office: ' || new.title
      )
      on conflict (user_id, role) do nothing;
    end if;
  end if;

  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists executive_positions_sync_appointment on public.executive_positions;
create trigger executive_positions_sync_appointment
before insert or update on public.executive_positions
for each row execute function public.sync_executive_appointment();
-- ============================================================
-- 4. Multiple Class Reps, Cascade Cleanup & Alumni Promotions
-- ============================================================

-- Allow multiple Class Reps per class: remove the one-active-per-class unique index.
drop index if exists public.class_representatives_one_active_per_class;
create unique index if not exists class_representatives_one_active_role_per_student
  on public.class_representatives(student_id, academic_session)
  where is_active;

-- Class Rep Hub: multiple WhatsApp group links per class.
create table if not exists public.class_whatsapp_links (
  id uuid primary key default gen_random_uuid(),
  class_representative_id uuid not null references public.class_representatives(id) on delete cascade,
  label text not null default 'Class group' check (length(trim(label)) between 2 and 80),
  url text not null check (length(url) <= 2048 and url ~ '^https://[^[:space:]]+$'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Class Rep direct phone / WhatsApp contact numbers.
create table if not exists public.class_rep_contacts (
  id uuid primary key default gen_random_uuid(),
  class_representative_id uuid not null references public.class_representatives(id) on delete cascade,
  phone_number text not null check (length(trim(phone_number)) between 5 and 40),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

-- Class announcements (department + level + session).
create table if not exists public.class_announcements (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in (
    'Computer Science', 'Software Engineering', 'Cybersecurity'
  )),
  academic_level text not null check (academic_level in ('100', '200', '300', '400', '500')),
  academic_session text not null check (length(trim(academic_session)) between 4 and 20),
  title text not null check (length(trim(title)) between 3 and 160),
  body text not null check (length(trim(body)) between 5 and 5000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- Class timetables (department + level + session).
create table if not exists public.class_timetables (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in (
    'Computer Science', 'Software Engineering', 'Cybersecurity'
  )),
  academic_level text not null check (academic_level in ('100', '200', '300', '400', '500')),
  academic_session text not null check (length(trim(academic_session)) between 4 and 20),
  title text not null check (length(trim(title)) between 3 and 160),
  storage_path text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.class_whatsapp_links enable row level security;
alter table public.class_rep_contacts enable row level security;
alter table public.class_announcements enable row level security;
alter table public.class_timetables enable row level security;
create or replace function public.can_view_class_hub(
  p_department text,
  p_level text,
  p_session text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.account_status = 'active'
      and p.department = p_department
      and p.current_level = p_level
      and p.academic_session = p_session
  )
  or public.has_portal_role('Super Admin')
  or public.has_portal_role('NACOS Executive')
  or exists (
    select 1 from public.class_representatives cr
    where cr.student_id = (select auth.uid())
      and cr.is_active
      and cr.department = p_department
      and cr.academic_level = p_level
      and cr.academic_session = p_session
  );
$$;

revoke all on function public.can_view_class_hub(text, text, text) from public;
grant execute on function public.can_view_class_hub(text, text, text) to authenticated;

create or replace function public.can_manage_class_hub(p_class_representative_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles current_profile
    where current_profile.id = (select auth.uid())
      and current_profile.account_status = 'active'
      and (
        public.has_portal_role('Super Admin')
        or exists (
          select 1 from public.class_representatives cr
          where cr.id = p_class_representative_id
            and cr.student_id = (select auth.uid())
            and cr.is_active
        )
      )
  );
$$;

revoke all on function public.can_manage_class_hub(uuid) from public;
grant execute on function public.can_manage_class_hub(uuid) to authenticated;
drop policy if exists "Class hub links visible to cohort and leaders" on public.class_whatsapp_links;
create policy "Class hub links visible to cohort and leaders"
  on public.class_whatsapp_links for select to authenticated
  using (
    public.can_view_class_hub(
      (select department from public.class_representatives where id = class_representative_id),
      (select academic_level from public.class_representatives where id = class_representative_id),
      (select academic_session from public.class_representatives where id = class_representative_id)
    )
  );

drop policy if exists "Class reps manage their hub links" on public.class_whatsapp_links;
create policy "Class reps manage their hub links"
  on public.class_whatsapp_links for all to authenticated
  using (public.can_manage_class_hub(class_representative_id))
  with check (public.can_manage_class_hub(class_representative_id) and created_by = auth.uid());

drop policy if exists "Class rep contacts visible to cohort and leaders" on public.class_rep_contacts;
create policy "Class rep contacts visible to cohort and leaders"
  on public.class_rep_contacts for select to authenticated
  using (
    public.can_view_class_hub(
      (select department from public.class_representatives where id = class_representative_id),
      (select academic_level from public.class_representatives where id = class_representative_id),
      (select academic_session from public.class_representatives where id = class_representative_id)
    )
  );

drop policy if exists "Class reps manage their contacts" on public.class_rep_contacts;
create policy "Class reps manage their contacts"
  on public.class_rep_contacts for all to authenticated
  using (public.can_manage_class_hub(class_representative_id))
  with check (public.can_manage_class_hub(class_representative_id) and created_by = auth.uid());
drop policy if exists "Class announcements visible to cohort and leaders" on public.class_announcements;
create policy "Class announcements visible to cohort and leaders"
  on public.class_announcements for select to authenticated
  using (
    (expires_at is null or expires_at > now())
    and public.can_view_class_hub(department, academic_level, academic_session)
  );

drop policy if exists "Class reps and admins manage announcements" on public.class_announcements;
create policy "Class reps and admins manage announcements"
  on public.class_announcements for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    or exists (
      select 1 from public.class_representatives cr
      where cr.student_id = auth.uid() and cr.is_active
        and cr.department = class_announcements.department
        and cr.academic_level = class_announcements.academic_level
        and cr.academic_session = class_announcements.academic_session
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    or exists (
      select 1 from public.class_representatives cr
      where cr.student_id = auth.uid() and cr.is_active
        and cr.department = class_announcements.department
        and cr.academic_level = class_announcements.academic_level
        and cr.academic_session = class_announcements.academic_session
    )
    and created_by = auth.uid()
  );

drop policy if exists "Class timetables visible to cohort and leaders" on public.class_timetables;
create policy "Class timetables visible to cohort and leaders"
  on public.class_timetables for select to authenticated
  using (public.can_view_class_hub(department, academic_level, academic_session));

drop policy if exists "Class reps and admins manage timetables" on public.class_timetables;
create policy "Class reps and admins manage timetables"
  on public.class_timetables for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    or exists (
      select 1 from public.class_representatives cr
      where cr.student_id = auth.uid() and cr.is_active
        and cr.department = class_timetables.department
        and cr.academic_level = class_timetables.academic_level
        and cr.academic_session = class_timetables.academic_session
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    or exists (
      select 1 from public.class_representatives cr
      where cr.student_id = auth.uid() and cr.is_active
        and cr.department = class_timetables.department
        and cr.academic_level = class_timetables.academic_level
        and cr.academic_session = class_timetables.academic_session
    )
    and created_by = auth.uid()
  );
create or replace function public.purge_class_rep_hub()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or (old.is_active and not new.is_active) then
    delete from public.class_whatsapp_links
    where class_representative_id = old.id;
    delete from public.class_rep_contacts
    where class_representative_id = old.id;
    delete from public.class_announcements
    where created_by = old.student_id
      and department = old.department
      and academic_level = old.academic_level
      and academic_session = old.academic_session;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists class_representatives_purge_hub on public.class_representatives;
create trigger class_representatives_purge_hub
after insert or update or delete on public.class_representatives
for each row execute function public.purge_class_rep_hub();

create or replace function public.promote_student_cohort(
  requested_department text,
  requested_current_level text,
  requested_current_session text,
  next_session text,
  promotion_reason text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_level text;
  promoted_count integer;
begin
  if not public.has_portal_role('Super Admin')
     and not public.has_portal_permission('students.promote') then
    raise exception 'Student promotion permission is required';
  end if;
  if requested_department not in ('Computer Science', 'Software Engineering', 'Cybersecurity') then
    raise exception 'Choose a valid NACOS department';
  end if;
  next_level := case requested_current_level
    when '100' then '200'
    when '200' then '300'
    when '300' then '400'
    when '400' then 'alumni'
    else null
  end;
  if next_level is null then
    raise exception 'Only 100, 200, 300 and 400 level cohorts can be promoted';
  end if;
  if length(trim(requested_current_session)) < 4
     or length(trim(next_session)) < 4
     or requested_current_session = next_session then
    raise exception 'Enter distinct current and next academic sessions';
  end if;
  if length(trim(promotion_reason)) < 8 then
    raise exception 'Enter an authorized promotion review reason';
  end if;

  perform pg_catalog.set_config('nacos.promotion_reason', trim(promotion_reason), true);
  update public.profiles p
  set current_level = next_level,
      academic_session = trim(next_session)
  where p.department = requested_department
    and p.current_level = requested_current_level
    and p.academic_session = trim(requested_current_session)
    and p.account_status = 'active'
    and exists (
      select 1 from public.user_roles ur
      where ur.user_id = p.id and ur.role = 'Student'
    );
  get diagnostics promoted_count = row_count;
  if promoted_count = 0 then
    raise exception 'No active students matched the selected department, level and session';
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'student.cohort_promoted', 'user', null, 'success',
    jsonb_build_object(
      'department', requested_department,
      'previous_level', requested_current_level,
      'new_level', next_level,
      'previous_session', requested_current_session,
      'new_session', next_session,
      'promoted_count', promoted_count,
      'reason', trim(promotion_reason)
    )
  );

  return promoted_count;
end;
$$;

revoke all on function public.promote_student_cohort(text, text, text, text, text) from public;
grant execute on function public.promote_student_cohort(text, text, text, text, text) to authenticated;
-- ============================================================
-- 5. Complaints Triage & Super Admin Routing
-- ============================================================

alter table public.student_service_items
  add column if not exists routing_group text
    check (routing_group in ('Welfare', 'Academic Affairs', 'Disciplinary', 'General'));

create table if not exists public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.student_service_items(id) on delete cascade,
  executive_group text not null check (executive_group in ('Welfare', 'Academic Affairs', 'Disciplinary', 'General')),
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  unique (complaint_id)
);

alter table public.complaint_assignments enable row level security;

drop policy if exists "Super Admins and assigned executives view complaint routing" on public.complaint_assignments;
create policy "Super Admins and assigned executives view complaint routing"
  on public.complaint_assignments for select to authenticated
  using (
    public.has_portal_role('Super Admin')
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.account_status = 'active'
        and (
          public.has_portal_role('NACOS Executive')
          or exists (
            select 1 from public.class_representatives cr
            where cr.student_id = (select auth.uid()) and cr.is_active
          )
        )
    )
  );

drop policy if exists "Super Admins manage complaint routing" on public.complaint_assignments;
create policy "Super Admins manage complaint routing"
  on public.complaint_assignments for all to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));
create or replace function public.can_access_complaint(p_complaint_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.student_service_items item
    where item.id = p_complaint_id
      and item.service_slug = 'complaints'
      and (
        item.created_by = (select auth.uid())
        or public.has_portal_role('Super Admin')
        or exists (
          select 1
          from public.complaint_assignments ca
          where ca.complaint_id = p_complaint_id
            and ca.status in ('open', 'in_progress')
            and (
              exists (
                select 1 from public.profiles p
                where p.id = (select auth.uid())
                  and p.account_status = 'active'
                  and public.has_portal_role('NACOS Executive')
              )
              or exists (
                select 1 from public.profiles p
                where p.id = (select auth.uid())
                  and p.account_status = 'active'
                  and p.id = ca.assigned_by
              )
            )
        )
      )
  );
$$;

revoke all on function public.can_access_complaint(uuid) from public;
grant execute on function public.can_access_complaint(uuid) to authenticated;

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

drop policy if exists "Complaint replies restricted to Super Admin and assigned executives" on public.student_service_items;
create policy "Complaint replies restricted to Super Admin and assigned executives"
  on public.student_service_items for update to authenticated
  using (
    service_slug = 'complaints'
    and public.can_access_complaint(id)
  )
  with check (
    service_slug = 'complaints'
    and public.can_access_complaint(id)
  );

create or replace function public.route_complaint(
  p_complaint_id uuid,
  p_executive_group text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (
       select 1 from public.profiles p
       where p.id = auth.uid() and p.account_status = 'active'
     ) then
    raise exception 'Only a Super Admin may route complaints';
  end if;
  if length(trim(p_reason)) < 8 then
    raise exception 'Enter a routing reason';
  end if;

  update public.student_service_items
  set routing_group = p_executive_group,
      updated_at = now()
  where id = p_complaint_id and service_slug = 'complaints';

  if not found then
    raise exception 'Complaint not found';
  end if;

  insert into public.complaint_assignments (complaint_id, executive_group, assigned_by, status)
  values (p_complaint_id, p_executive_group, auth.uid(), 'open')
  on conflict (complaint_id) do update
  set executive_group = p_executive_group,
      assigned_by = auth.uid(),
      assigned_at = now(),
      status = 'open';

  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'complaint.routed', 'complaint', p_complaint_id::text, 'success',
    jsonb_build_object('executive_group', p_executive_group, 'reason', trim(p_reason))
  );
end;
$$;

revoke all on function public.route_complaint(uuid, text, text) from public;
grant execute on function public.route_complaint(uuid, text, text) to authenticated;
-- ============================================================
-- 6. Direct Executive-to-Learner Messaging (Leaderboard)
-- ============================================================

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 5000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.direct_messages enable row level security;

create or replace function public.is_academy_learner(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and p.account_status = 'active'
      and (
        p.academy_approved
        or exists (
          select 1 from public.academy_enrollments e
          where e.user_id = p_user_id
            and e.track_slug = 'academy-access'
            and e.status = 'approved'
        )
      )
  );
$$;

revoke all on function public.is_academy_learner(uuid) from public;
grant execute on function public.is_academy_learner(uuid) to authenticated;

drop policy if exists "Learners and executives view their message threads" on public.direct_messages;
create policy "Learners and executives view their message threads"
  on public.direct_messages for select to authenticated
  using (
    sender_id = auth.uid()
    or recipient_id = auth.uid()
  );

drop policy if exists "Executives initiate messages to learners" on public.direct_messages;
create policy "Executives initiate messages to learners"
  on public.direct_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_academy_learner(recipient_id)
    and (
      public.has_portal_role('Super Admin')
      or public.has_portal_permission('direct_messages.initiate')
    )
  );

drop policy if exists "Learners reply in their threads" on public.direct_messages;
create policy "Learners reply in their threads"
  on public.direct_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_academy_learner(sender_id)
    and exists (
      select 1 from public.direct_messages thread
      where thread.recipient_id = auth.uid()
        and thread.sender_id = direct_messages.recipient_id
    )
  );
-- ============================================================
-- 7. CBT Department/Level Targeting
-- ============================================================

alter table public.cbt_assessments
  add column if not exists target_departments text[]
    check (target_departments is null or array_length(target_departments, 1) > 0),
  add column if not exists target_levels text[]
    check (target_levels is null or array_length(target_levels, 1) > 0);

drop policy if exists "Users view published CBT assessments" on public.cbt_assessments;
create policy "Users view published CBT assessments"
  on public.cbt_assessments for select to authenticated
  using (
    status = 'published'
    and (
      target_departments is null and target_levels is null
      or (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid()
            and p.account_status = 'active'
            and p.admission_number is not null
            and public.has_portal_role('Student')
            and (
              target_departments is null
              or p.department = any(target_departments)
            )
            and (
              target_levels is null
              or p.current_level = any(target_levels)
            )
        )
      )
    )
    or (
      public.has_portal_role('Super Admin')
      and exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.account_status = 'active'
      )
    )
  );
-- ============================================================
-- 8. Strict Immutable Audit Logs
-- ============================================================

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null check (length(trim(action)) between 1 and 120),
  target_type text not null check (length(trim(target_type)) between 1 and 60),
  target_id text,
  outcome text not null check (outcome in ('success', 'denied', 'failure')) default 'success',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

drop policy if exists "Super Admins view audit logs" on public.audit_logs;
create policy "Super Admins view audit logs"
  on public.audit_logs for select to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_status = 'active'
    )
  );

drop policy if exists "System inserts audit log entries" on public.audit_logs;
create policy "System inserts audit log entries"
  on public.audit_logs for insert to authenticated
  with check (true);

create or replace function public.write_audit_log(
  p_action text,
  p_target_type text,
  p_target_id text default null,
  p_outcome text default 'success',
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_action is null or length(trim(p_action)) = 0 then
    raise exception 'Audit action is required';
  end if;
  if p_outcome not in ('success', 'denied', 'failure') then
    raise exception 'Invalid audit outcome';
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), trim(p_action), trim(p_target_type), p_target_id, p_outcome, p_metadata
  );
end;
$$;

revoke all on function public.write_audit_log(text, text, text, text, jsonb) from public;
grant execute on function public.write_audit_log(text, text, text, text, jsonb) to authenticated;
create or replace function public.audit_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'profile.created', 'user', new.id::text, 'success',
    jsonb_build_object('full_name', new.full_name, 'account_status', new.account_status)
  );
  return new;
end;
$$;

create or replace function public.audit_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'profile.updated', 'user', new.id::text, 'success',
    jsonb_build_object(
      'previous_status', old.account_status, 'new_status', new.account_status,
      'previous_level', old.current_level, 'new_level', new.current_level,
      'previous_verification', old.verification_status, 'new_verification', new.verification_status
    )
  );
  return new;
end;
$$;

create or replace function public.audit_profile_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'profile.deleted', 'user', old.id::text, 'success',
    jsonb_build_object('full_name', old.full_name)
  );
  return old;
end;
$$;

drop trigger if exists profiles_audit_insert on public.profiles;
create trigger profiles_audit_insert
after insert on public.profiles
for each row execute function public.audit_profile_insert();

drop trigger if exists profiles_audit_update on public.profiles;
create trigger profiles_audit_update
after update on public.profiles
for each row execute function public.audit_profile_update();

drop trigger if exists profiles_audit_delete on public.profiles;
create trigger profiles_audit_delete
after delete on public.profiles
for each row execute function public.audit_profile_delete();
create or replace function public.audit_roster_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  action_name := case
    when tg_op = 'INSERT' then 'roster.uploaded'
    when tg_op = 'DELETE' then 'roster.deleted'
    else 'roster.updated'
  end;
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'official_roster', coalesce(new.id, old.id)::text, 'success',
    jsonb_build_object(
      'admission_number', coalesce(new.admission_number, old.admission_number),
      'full_name', coalesce(new.full_name, old.full_name),
      'department', coalesce(new.department, old.department),
      'level', coalesce(new.level, old.level),
      'session', coalesce(new.session, old.session)
    )
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists official_roster_audit on public.official_student_roster;
create trigger official_roster_audit
after insert or update or delete on public.official_student_roster
for each row execute function public.audit_roster_change();

create or replace function public.audit_student_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.verification_status is distinct from old.verification_status then
    insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), 'student.verification_changed', 'user', new.id::text, 'success',
      jsonb_build_object(
        'previous_status', old.verification_status,
        'new_status', new.verification_status,
        'department', new.department,
        'level', new.current_level,
        'session', new.academic_session
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_verification_audit on public.profiles;
create trigger profiles_verification_audit
after update on public.profiles
for each row execute function public.audit_student_verification();

create or replace function public.audit_user_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    coalesce(auth.uid(), new.assigned_by), case
      when tg_op = 'INSERT' then 'role.assigned'
      when tg_op = 'DELETE' then 'role.removed'
      else 'role.updated'
    end, 'user_role', new.user_id::text, 'success',
    jsonb_build_object('role', new.role)
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists user_roles_audit_logs on public.user_roles;
create trigger user_roles_audit_logs
after insert or update or delete on public.user_roles
for each row execute function public.audit_user_role_change();

create or replace function public.audit_complaint_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), case
      when tg_op = 'INSERT' then 'complaint.assigned'
      when tg_op = 'DELETE' then 'complaint.unassigned'
      else 'complaint.assignment_updated'
    end, 'complaint_assignment', new.id::text, 'success',
    jsonb_build_object(
      'complaint_id', new.complaint_id,
      'executive_group', new.executive_group,
      'status', new.status
    )
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists complaint_assignments_audit on public.complaint_assignments;
create trigger complaint_assignments_audit
after insert or update or delete on public.complaint_assignments
for each row execute function public.audit_complaint_assignment();

create or replace function public.audit_cohort_promotion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.current_level is distinct from old.current_level
     or new.academic_session is distinct from old.academic_session then
    insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), 'student.cohort_promoted', 'user', new.id::text, 'success',
      jsonb_build_object(
        'previous_level', old.current_level, 'new_level', new.current_level,
        'previous_session', old.academic_session, 'new_session', new.academic_session
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_promotion_audit on public.profiles;
create trigger profiles_promotion_audit
after update on public.profiles
for each row execute function public.audit_cohort_promotion();
create or replace function public.audit_portal_content_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  if tg_op = 'DELETE' then
    action_name := 'content.deleted';
    insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), action_name, 'portal_content', old.id::text, 'success',
      jsonb_build_object('title', old.title, 'slug', old.slug)
    );
    return old;
  end if;
  action_name := case
    when tg_op = 'INSERT' then 'content.created'
    else 'content.updated'
  end;
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'portal_content', new.id::text, 'success',
    jsonb_build_object('title', new.title, 'slug', new.slug, 'status', new.status)
  );
  return new;
end;
$$;

drop trigger if exists portal_content_audit_logs on public.portal_content;
create trigger portal_content_audit_logs
after insert or update or delete on public.portal_content
for each row execute function public.audit_portal_content_change();

create or replace function public.audit_student_service_item_logs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  if tg_op = 'DELETE' then
    action_name := 'listing.deleted';
    insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), action_name, 'student_service_item', old.id::text, 'success',
      jsonb_build_object('service_slug', old.service_slug, 'title', old.title)
    );
    return old;
  end if;
  action_name := case
    when tg_op = 'INSERT' then 'listing.created'
    else 'listing.updated'
  end;
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'student_service_item', new.id::text, 'success',
    jsonb_build_object('service_slug', new.service_slug, 'title', new.title, 'status', new.status)
  );
  return new;
end;
$$;

drop trigger if exists student_service_items_audit_logs on public.student_service_items;
create trigger student_service_items_audit_logs
after insert or update or delete on public.student_service_items
for each row execute function public.audit_student_service_item_logs();

create or replace function public.audit_direct_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), 'message.sent', 'direct_message', new.id::text, 'success',
    jsonb_build_object('recipient_id', new.recipient_id)
  );
  return new;
end;
$$;

drop trigger if exists direct_messages_audit on public.direct_messages;
create trigger direct_messages_audit
after insert on public.direct_messages
for each row execute function public.audit_direct_message();

create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs(actor_id, created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs(action, created_at desc);
create index if not exists idx_cbt_assessments_target on public.cbt_assessments(target_departments, target_levels);
create index if not exists idx_class_whatsapp_links_rep on public.class_whatsapp_links(class_representative_id);
create index if not exists idx_class_rep_contacts_rep on public.class_rep_contacts(class_representative_id);
create index if not exists idx_class_announcements_class on public.class_announcements(department, academic_level, academic_session);
create index if not exists idx_class_timetables_class on public.class_timetables(department, academic_level, academic_session);
create index if not exists idx_direct_messages_recipient on public.direct_messages(recipient_id, created_at desc);
create index if not exists idx_direct_messages_sender on public.direct_messages(sender_id, created_at desc);
  );