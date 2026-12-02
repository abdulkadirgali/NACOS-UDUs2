-- Require an Academy application and authorized director approval before learner access.

alter table public.academy_enrollments
  add column if not exists application_details jsonb not null default '{}'::jsonb;

update public.academy_enrollments enrollment
set application_details = jsonb_build_object(
  'fullName', coalesce(nullif(trim(profile.full_name), ''), nullif(trim(auth_user.raw_user_meta_data->>'full_name'), ''), 'Legacy account'),
  'email', coalesce(nullif(trim(auth_user.email), ''), 'legacy-' || auth_user.id::text || '@no-email.invalid'),
  'applicantType', case
    when profile.admission_number is not null
      and profile.department in ('Computer Science', 'Software Engineering', 'Cybersecurity')
      and profile.current_level in ('100', '200', '300', '400', '500')
      then 'nacos-student'
    else 'external-learner'
  end,
  'department', case
    when profile.department in ('Computer Science', 'Software Engineering', 'Cybersecurity') then profile.department
    else 'External learner'
  end,
  'admissionNumber', case
    when profile.admission_number ~ '^[0-9]{10}$' then profile.admission_number
    else ''
  end,
  'currentLevel', case
    when profile.current_level in ('100', '200', '300', '400', '500') then profile.current_level
    else 'External learner'
  end,
  'academicSession', coalesce(profile.academic_session, ''),
  'statement', 'Application recorded before the updated application form.'
)
from auth.users auth_user
left join public.profiles profile on profile.id = auth_user.id
where enrollment.user_id = auth_user.id
  and enrollment.track_slug = 'academy-access'
  and enrollment.application_details = '{}'::jsonb;

alter table public.academy_enrollments
  add constraint academy_access_application_details_valid
  check (
    track_slug <> 'academy-access'
    or (
      jsonb_typeof(application_details) = 'object'
      and length(trim(coalesce(application_details->>'fullName', ''))) between 2 and 120
      and length(trim(coalesce(application_details->>'email', ''))) between 5 and 254
      and coalesce(application_details->>'email', '') ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      and coalesce(application_details->>'applicantType', '') in ('nacos-student', 'external-learner')
      and coalesce(application_details->>'department', '') in (
        'Computer Science', 'Software Engineering', 'Cybersecurity', 'External learner'
      )
      and (
        coalesce(application_details->>'admissionNumber', '') = ''
        or coalesce(application_details->>'admissionNumber', '') ~ '^[0-9]{10}$'
      )
      and coalesce(application_details->>'currentLevel', '') in (
        '100', '200', '300', '400', '500', 'External learner', 'Not applicable'
      )
      and length(coalesce(application_details->>'academicSession', '')) <= 20
      and length(trim(coalesce(application_details->>'statement', ''))) between 20 and 1000
      and (
        coalesce(application_details->>'applicantType', '') <> 'nacos-student'
        or (
          application_details->>'department' in (
            'Computer Science', 'Software Engineering', 'Cybersecurity'
          )
          and application_details->>'currentLevel' in ('100', '200', '300', '400', '500')
        )
      )
    )
  );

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
    if old.admission_number is not null
       or old.department is not null
       or old.entry_year is not null
       or new.admission_number is null
       or new.department is null
       or new.entry_year is null
       or not public.has_portal_role('Super Admin') then
      raise exception 'Verified student identity fields are immutable';
    end if;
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
     and current_user not in ('postgres', 'supabase_admin')
     and not public.has_portal_role('Super Admin')
     and not public.has_portal_role('Software Director')
     and not public.has_portal_role('Assistant Software Director')
     and not public.has_portal_permission('academy.enrollments.review') then
    raise exception 'Academy approval permission is required';
  end if;

  return new;
end;
$$;

create or replace function public.create_student_profile_after_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_name text;
begin
  if new.raw_user_meta_data ->> 'signup_flow' is distinct from 'student-portal' then
    return new;
  end if;

  signup_name := nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), '');
  if signup_name is null or pg_catalog.char_length(signup_name) not between 2 and 120 then
    raise exception 'Enter a student name between 2 and 120 characters';
  end if;

  insert into public.profiles (id, full_name, account_status, academy_approved)
  values (new.id, signup_name, 'active', false)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role, assignment_reason)
  values (new.id, 'Student', 'Self-service student registration')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

update public.profiles profile
set academy_approved = exists (
  select 1
  from public.academy_enrollments enrollment
  where enrollment.user_id = profile.id
    and enrollment.track_slug = 'academy-access'
    and enrollment.status = 'approved'
)
where profile.academy_approved is distinct from exists (
  select 1
  from public.academy_enrollments enrollment
  where enrollment.user_id = profile.id
    and enrollment.track_slug = 'academy-access'
    and enrollment.status = 'approved'
)
and exists (
  select 1 from public.user_roles assignment
  where assignment.user_id = profile.id and assignment.role = 'Student'
);

drop policy if exists "Students can request Academy enrollment" on public.academy_enrollments;
create policy "Students can request Academy enrollment"
  on public.academy_enrollments for insert to authenticated
  with check (
    auth.uid() = user_id
    and track_slug = 'academy-access'
    and status = 'pending'
    and public.has_portal_role('Student')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and not profile.academy_approved
    )
  );

drop policy if exists "Users can view own Academy enrollments" on public.academy_enrollments;
create policy "Users can view own Academy enrollments"
  on public.academy_enrollments for select to authenticated
  using (
    auth.uid() = user_id
    or (
      exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.account_status = 'active'
      )
      and (
        public.has_portal_role('Super Admin')
        or public.has_portal_role('Software Director')
        or public.has_portal_role('Assistant Software Director')
        or public.has_portal_permission('academy.enrollments.review')
      )
    )
  );

grant insert, update on public.academy_enrollments to authenticated;

drop policy if exists "Students can resubmit denied Academy applications" on public.academy_enrollments;
create policy "Students can resubmit denied Academy applications"
  on public.academy_enrollments for update to authenticated
  using (
    auth.uid() = user_id
    and track_slug = 'academy-access'
    and status in ('denied', 'revoked')
    and public.has_portal_role('Student')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  )
  with check (
    auth.uid() = user_id
    and track_slug = 'academy-access'
    and status = 'pending'
    and decided_at is null
    and decided_by is null
    and decision_reason is null
    and public.has_portal_role('Student')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Authorized staff review Academy enrollment" on public.academy_enrollments;
create policy "Authorized staff review Academy enrollment"
  on public.academy_enrollments for update to authenticated
  using (
    exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
    and (
      public.has_portal_role('Super Admin')
      or public.has_portal_role('Software Director')
      or public.has_portal_role('Assistant Software Director')
      or public.has_portal_permission('academy.enrollments.review')
    )
  )
  with check (
    exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
    and (
      public.has_portal_role('Super Admin')
      or public.has_portal_role('Software Director')
      or public.has_portal_role('Assistant Software Director')
      or public.has_portal_permission('academy.enrollments.review')
    )
  );

create or replace function public.audit_academy_enrollment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  if new.track_slug <> 'academy-access' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    action_name := 'academy.access_requested';
  elsif new.status is distinct from old.status then
    action_name := case
      when new.status = 'pending' and old.status in ('denied', 'revoked') then 'academy.access_resubmitted'
      else 'academy.access_decided'
    end;
  else
    return new;
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    action_name,
    'academy_application',
    new.id::text,
    'success',
    jsonb_build_object('status', new.status, 'applicant_type', new.application_details->>'applicantType')
  );
  return new;
end;
$$;

drop trigger if exists academy_enrollment_audit on public.academy_enrollments;
create trigger academy_enrollment_audit
after insert or update on public.academy_enrollments
for each row execute function public.audit_academy_enrollment();

create table if not exists public.portal_feature_settings (
  feature_slug text primary key check (feature_slug ~ '^[a-z0-9-]{2,80}$'),
  is_visible boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.portal_feature_settings enable row level security;
grant select on public.portal_feature_settings to authenticated;
grant insert, update on public.portal_feature_settings to authenticated;

drop policy if exists "Authenticated users read menu visibility" on public.portal_feature_settings;
create policy "Authenticated users read menu visibility"
  on public.portal_feature_settings for select to authenticated
  using (true);

drop policy if exists "Active Super Admins manage menu visibility" on public.portal_feature_settings;
create policy "Active Super Admins manage menu visibility"
  on public.portal_feature_settings for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    and updated_by = auth.uid()
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

insert into public.portal_feature_settings (feature_slug, is_visible)
values
  ('resources', false),
  ('cbt', false),
  ('certificates', false),
  ('notifications', false),
  ('forum', false),
  ('leaderboard', false),
  ('competitions', false),
  ('calendar', false),
  ('careers', false),
  ('timetable', false),
  ('academic-forecast', false),
  ('membership', false),
  ('lost-found', false),
  ('complaints', false),
  ('marketplace', false),
  ('portfolio', false),
  ('mentorship', false),
  ('collaboration', false),
  ('alumni', false),
  ('cyber-awareness', false),
  ('executive-tasks', false),
  ('meetings', false),
  ('archive', false),
  ('student-records', false),
  ('roles-permissions', false),
  ('analytics', false),
  ('settings', false),
  ('ai-assistant', false)
on conflict (feature_slug) do nothing;

create or replace function public.audit_portal_feature_visibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.is_visible is distinct from old.is_visible then
    insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(),
      case when new.is_visible then 'portal.menu_shown' else 'portal.menu_hidden' end,
      'portal_feature',
      new.feature_slug,
      'success',
      jsonb_build_object('is_visible', new.is_visible)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists portal_feature_visibility_audit on public.portal_feature_settings;
create trigger portal_feature_visibility_audit
after insert or update on public.portal_feature_settings
for each row execute function public.audit_portal_feature_visibility();
