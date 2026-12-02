-- NACOS governance, public leadership, homepage editing, and class representative workflows.

create table if not exists public.executive_positions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 100),
  holder_user_id uuid references auth.users(id) on delete set null,
  holder_full_name text not null default '',
  photo_path text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  can_manage_homepage boolean not null default false,
  can_invite_academy_learners boolean not null default false,
  can_appoint_class_reps boolean not null default false,
  created_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  check (holder_user_id is null or length(trim(holder_full_name)) between 2 and 120)
);

create unique index if not exists executive_positions_active_title_unique
  on public.executive_positions(lower(trim(title)))
  where is_active;

create table if not exists public.class_representatives (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete restrict,
  department text not null check (department in (
    'Computer Science', 'Software Engineering', 'Cybersecurity'
  )),
  academic_level text not null check (academic_level in ('100', '200', '300', '400', '500')),
  academic_session text not null check (length(trim(academic_session)) between 4 and 20),
  is_active boolean not null default true,
  appointed_by uuid not null references auth.users(id),
  appointed_at timestamptz not null default now()
);

create unique index if not exists class_representatives_one_active_per_class
  on public.class_representatives(department, academic_level, academic_session)
  where is_active;
create unique index if not exists class_representatives_one_active_role_per_student
  on public.class_representatives(student_id, academic_session)
  where is_active;

alter table public.portal_content
  add column if not exists updated_by uuid references auth.users(id),
  add column if not exists subtitle text not null default '';
update public.portal_content
set subtitle = category
where content_type = 'page'
  and slug = 'home'
  and subtitle = ''
  and category is not null;
alter table public.executive_positions
  add column if not exists updated_by uuid references auth.users(id);

alter table public.executive_positions enable row level security;
alter table public.class_representatives enable row level security;

create or replace function public.has_executive_capability(requested_capability text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_portal_role('Super Admin')
    or exists (
      select 1
      from public.executive_positions ep
      join public.profiles p on p.id = ep.holder_user_id
      where ep.holder_user_id = (select auth.uid())
        and ep.is_active
        and p.account_status = 'active'
        and case requested_capability
          when 'manage_homepage' then ep.can_manage_homepage
          when 'invite_academy_learners' then ep.can_invite_academy_learners
          when 'appoint_class_reps' then ep.can_appoint_class_reps
          else false
        end
    );
$$;

revoke all on function public.has_executive_capability(text) from public;
grant execute on function public.has_executive_capability(text) to authenticated;

drop policy if exists "Executives can view their own office" on public.executive_positions;
create policy "Executives can view their own office"
  on public.executive_positions for select to authenticated
  using (holder_user_id = auth.uid() or public.has_portal_role('Super Admin'));

drop policy if exists "Super Admin manages executive positions" on public.executive_positions;
create policy "Super Admin manages executive positions"
  on public.executive_positions for all to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));

create or replace function public.audit_executive_position()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
  position_row public.executive_positions%rowtype;
begin
  if tg_op = 'DELETE' then
    position_row := old;
    action_name := 'executive.position_deleted';
  else
    position_row := new;
    if tg_op = 'INSERT' then
      new.created_by := auth.uid();
      action_name := 'executive.position_created';
    elsif old.is_active and not new.is_active then
      action_name := 'executive.position_removed';
    else
      action_name := 'executive.position_updated';
    end if;
    new.updated_by := auth.uid();
    new.updated_at := now();
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'executive_position', position_row.id::text, 'success',
    jsonb_build_object('title', position_row.title)
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists executive_positions_audit on public.executive_positions;
create trigger executive_positions_audit
before insert or update or delete on public.executive_positions
for each row execute function public.audit_executive_position();

create or replace view public.public_executive_directory as
select id, title, holder_full_name, photo_path, display_order
from public.executive_positions
where is_active
  and holder_user_id is not null
  and length(trim(holder_full_name)) between 2 and 120;
grant select on public.public_executive_directory to anon, authenticated;

drop policy if exists "Students and executives can view class appointments" on public.class_representatives;
create policy "Students and executives can view class appointments"
  on public.class_representatives for select to authenticated
  using (
    student_id = auth.uid()
    or public.has_portal_role('Super Admin')
    or public.has_executive_capability('appoint_class_reps')
  );

drop policy if exists "Authorized executives appoint class representatives" on public.class_representatives;
create policy "Authorized executives appoint class representatives"
  on public.class_representatives for insert to authenticated
  with check (
    appointed_by = auth.uid()
    and (
      public.has_portal_role('Super Admin')
      or public.has_executive_capability('appoint_class_reps')
    )
  );

drop policy if exists "Authorized executives update class representatives" on public.class_representatives;
create policy "Authorized executives update class representatives"
  on public.class_representatives for update to authenticated
  using (
    public.has_portal_role('Super Admin')
    or public.has_executive_capability('appoint_class_reps')
  )
  with check (
    public.has_portal_role('Super Admin')
    or public.has_executive_capability('appoint_class_reps')
  );

drop policy if exists "Authorized executives remove class representatives" on public.class_representatives;
create policy "Authorized executives remove class representatives"
  on public.class_representatives for delete to authenticated
  using (
    public.has_portal_role('Super Admin')
    or public.has_executive_capability('appoint_class_reps')
  );

create or replace function public.guard_class_representative()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT'
      or new.student_id is distinct from old.student_id
      or new.department is distinct from old.department
      or new.academic_level is distinct from old.academic_level)
     and not exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.id and ur.role = 'Student'
    where p.id = new.student_id
      and p.account_status = 'active'
      and p.admission_number is not null
      and p.department = new.department
      and p.current_level = new.academic_level
  ) then
    raise exception 'Select an active, verified student from the same department';
  end if;

  if tg_op = 'INSERT' then
    new.appointed_by := auth.uid();
  elsif new.appointed_by is distinct from old.appointed_by then
    raise exception 'The original class representative appointment cannot be reassigned';
  end if;
  return new;
end;
$$;

drop trigger if exists class_representatives_guard on public.class_representatives;
create trigger class_representatives_guard
before insert or update on public.class_representatives
for each row execute function public.guard_class_representative();

create or replace function public.audit_class_representative()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  if tg_op = 'INSERT' then
    action_name := 'class_rep.appointed';
  elsif old.is_active and not new.is_active then
    action_name := 'class_rep.removed';
  else
    action_name := 'class_rep.updated';
  end if;
  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'class_representative', new.id::text, 'success',
    jsonb_build_object(
      'department', new.department,
      'academic_level', new.academic_level,
      'academic_session', new.academic_session
    )
  );
  return new;
end;
$$;

drop trigger if exists class_representatives_audit on public.class_representatives;
create trigger class_representatives_audit
after insert or update on public.class_representatives
for each row execute function public.audit_class_representative();

create or replace view public.eligible_class_rep_candidates as
select p.id, p.full_name, p.department, p.current_level
from public.profiles p
where p.account_status = 'active'
  and p.admission_number is not null
  and p.current_level in ('100', '200', '300', '400', '500')
  and exists (
    select 1 from public.user_roles ur
    where ur.user_id = p.id and ur.role = 'Student'
  )
  and (
    public.has_portal_role('Super Admin')
    or public.has_executive_capability('appoint_class_reps')
  );
grant select on public.eligible_class_rep_candidates to authenticated;

create or replace view public.class_representative_directory as
select
  cr.id,
  cr.student_id,
  p.full_name,
  cr.department,
  cr.academic_level,
  cr.academic_session,
  cr.is_active
from public.class_representatives cr
join public.profiles p on p.id = cr.student_id
where auth.uid() = cr.student_id
  or public.has_portal_role('Super Admin')
  or public.has_executive_capability('appoint_class_reps');
grant select on public.class_representative_directory to authenticated;

drop policy if exists "Executives manage homepage content" on public.portal_content;
create policy "Executives manage homepage content"
  on public.portal_content for all to authenticated
  using (
    content_type = 'page'
    and slug = 'home'
    and public.has_executive_capability('manage_homepage')
  )
  with check (
    content_type = 'page'
    and slug = 'home'
    and updated_by = auth.uid()
    and public.has_executive_capability('manage_homepage')
  );

create or replace function public.guard_homepage_content_audit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists portal_content_homepage_audit on public.portal_content;
create trigger portal_content_homepage_audit
before insert or update on public.portal_content
for each row execute function public.guard_homepage_content_audit();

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
      auth.uid(),
      coalesce(
        nullif(pg_catalog.current_setting('nacos.promotion_reason', true), ''),
        'Recorded through authorized profile promotion workflow'
      )
    );
  end if;
  return new;
end;
$$;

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
    when '400' then '500'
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
  return promoted_count;
end;
$$;

revoke all on function public.promote_student_cohort(text, text, text, text, text) from public;
grant execute on function public.promote_student_cohort(text, text, text, text, text) to authenticated;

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
  cohort_session text;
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
  cohort_session := requested_intake_year::text || '/' || (requested_intake_year + 1)::text;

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
        current_level = '100',
        academic_session = cohort_session,
        account_status = 'active'
    where id = target_user_id;
  else
    insert into public.profiles (
      id, full_name, admission_number, department, entry_year,
      current_level, academic_session, account_status
    )
    values (
      target_user_id, trim(student_full_name), generated_admission_number,
      department_name, requested_intake_year, '100', cohort_session, 'active'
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
    jsonb_build_object(
      'department', department_name,
      'entry_year', requested_intake_year,
      'academic_session', cohort_session
    )
  );

  return generated_admission_number;
end;
$$;

revoke all on function public.provision_student_profile(uuid, text, smallint, text) from public;
grant execute on function public.provision_student_profile(uuid, text, smallint, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nacos-executive-photos',
  'nacos-executive-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view NACOS executive photos" on storage.objects;
create policy "Public can view NACOS executive photos"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'nacos-executive-photos');

drop policy if exists "Super Admin uploads NACOS executive photos" on storage.objects;
create policy "Super Admin uploads NACOS executive photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nacos-executive-photos'
    and public.has_portal_role('Super Admin')
  );

drop policy if exists "Super Admin updates NACOS executive photos" on storage.objects;
create policy "Super Admin updates NACOS executive photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'nacos-executive-photos'
    and public.has_portal_role('Super Admin')
  )
  with check (
    bucket_id = 'nacos-executive-photos'
    and public.has_portal_role('Super Admin')
  );

drop policy if exists "Super Admin deletes NACOS executive photos" on storage.objects;
create policy "Super Admin deletes NACOS executive photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'nacos-executive-photos'
    and public.has_portal_role('Super Admin')
  );
