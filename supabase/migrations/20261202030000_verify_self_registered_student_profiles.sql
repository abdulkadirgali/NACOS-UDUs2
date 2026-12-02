-- Allow a Super Admin to complete an unverified self-registration exactly once.
-- Student identity remains immutable after this null-to-verified transition.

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
     and not public.has_portal_role('Super Admin')
     and not public.has_portal_role('Software Director')
     and not public.has_portal_permission('academy.enrollments.review') then
    raise exception 'Academy approval permission is required';
  end if;

  return new;
end;
$$;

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
  existing_profile public.profiles%rowtype;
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
    raise exception 'The account must exist and have a confirmed email address';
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

  select * into existing_profile
  from public.profiles
  where id = target_user_id
  for update;

  if found then
    if existing_profile.admission_number is not null
       or existing_profile.department is not null
       or existing_profile.entry_year is not null then
      raise exception 'This account already has a verified student identity';
    end if;
    update public.profiles
    set full_name = trim(student_full_name),
        admission_number = generated_admission_number,
        department = department_name,
        entry_year = requested_intake_year,
        account_status = 'active'
    where id = target_user_id;
  else
    insert into public.profiles (
      id, full_name, admission_number, department, entry_year, account_status
    )
    values (
      target_user_id, trim(student_full_name), generated_admission_number,
      department_name, requested_intake_year, 'active'
    );
  end if;

  insert into public.user_roles (user_id, role, assigned_by, assignment_reason)
  values (
    target_user_id, 'Student', auth.uid(),
    'Student account verified by a Super Admin'
  )
  on conflict (user_id, role) do nothing;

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
