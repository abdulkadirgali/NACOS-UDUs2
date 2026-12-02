-- Require a valid admission number for self-registered student accounts.
-- Invitation workflows use trusted app metadata and do not claim a NACOS identity.

do $$
begin
  if exists (
    select 1
    from public.profiles
    where admission_number is not null
    group by admission_number
    having count(*) > 1
  ) then
    raise exception 'Resolve duplicate admission numbers before applying this migration';
  end if;
  if exists (
    select 1
    from public.profiles profile
    where profile.admission_number is not null
      and case
        when profile.admission_number ~ '^[0-9]{2}(12101|12106|12107)[0-9]{3}$' then
          profile.department is distinct from case substring(profile.admission_number from 3 for 5)
            when '12101' then 'Computer Science'
            when '12106' then 'Software Engineering'
            when '12107' then 'Cybersecurity'
          end
          or profile.entry_year is distinct from (
            2000 + substring(profile.admission_number from 1 for 2)::integer
          )
        else true
      end
  ) then
    raise exception 'Resolve invalid or mismatched admission records before applying this migration';
  end if;
end;
$$;

create or replace function public.has_portal_role(requested_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles assignment
    join public.profiles profile on profile.id = assignment.user_id
    where assignment.user_id = (select auth.uid())
      and assignment.role = requested_role
      and profile.account_status = 'active'
  );
$$;

create or replace function public.has_portal_permission(requested_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles profile
    where profile.id = (select auth.uid())
      and profile.account_status = 'active'
      and (
        public.has_portal_role('Super Admin')
        or exists (
          select 1
          from public.role_delegations delegation
          where delegation.user_id = profile.id
            and delegation.permission = requested_permission
            and (delegation.expires_at is null or delegation.expires_at > now())
        )
      )
  );
$$;

create unique index if not exists profiles_admission_number_unique
  on public.profiles(admission_number)
  where admission_number is not null;

update auth.users user_record
set raw_app_meta_data = coalesce(user_record.raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object(
    'portal_account_type',
    case
      when user_record.raw_user_meta_data->>'academy_account_type' = 'external-learner'
        then 'external-learner'
      else 'nacos-administrator'
    end
  )
where user_record.raw_user_meta_data->>'academy_account_type' in ('external-learner', 'nacos-administrator')
  and exists (
    select 1
    from public.security_events event
    where event.target_type = 'user'
      and event.target_id = user_record.id::text
      and event.action in ('academy.external_learner_invited', 'admin.invited')
  );

create or replace function public.guard_profile_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  number_department text;
  number_entry_year integer;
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
    if new.admission_number is not null then
      if new.admission_number !~ '^[0-9]{2}(12101|12106|12107)[0-9]{3}$' then
        raise exception 'Enter a valid 10-digit admission number';
      end if;
      number_department := case substring(new.admission_number from 3 for 5)
        when '12101' then 'Computer Science'
        when '12106' then 'Software Engineering'
        when '12107' then 'Cybersecurity'
      end;
      number_entry_year := 2000 + substring(new.admission_number from 1 for 2)::integer;
      if new.department is distinct from number_department
         or new.entry_year is distinct from number_entry_year then
        raise exception 'Admission number, department, and entry year must match';
      end if;
    elsif new.department is not null or new.entry_year is not null then
      raise exception 'Department and entry year require an admission number';
    end if;

    if auth.uid() = old.id then
      if old.admission_number is not null
         or old.department is not null
         or old.entry_year is not null
         or new.admission_number is null
         or not public.has_portal_role('Student')
         or exists (
           select 1
           from auth.users user_record
           where user_record.id = old.id
             and user_record.raw_app_meta_data->>'portal_account_type' in ('external-learner', 'nacos-administrator')
         ) then
        raise exception 'Students may submit an admission number only once';
      end if;
    elsif not public.has_portal_role('Super Admin') then
      raise exception 'Only a Super Admin may change student identity details';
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
  admission_number text;
  number_department text;
  number_entry_year integer;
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

  insert into public.profiles (
    id, full_name, admission_number, department, entry_year, account_status, academy_approved
  )
  values (
    new.id, signup_name, admission_number, number_department, number_entry_year, 'active', false
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role, assignment_reason)
  values (new.id, 'Student', 'Self-service student registration')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

create or replace function public.claim_student_admission_number(requested_admission_number text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  number_department text;
  number_entry_year integer;
begin
  if auth.uid() is null or not public.has_portal_role('Student') then
    raise exception 'Sign in with a student account to submit an admission number';
  end if;
  if exists (
    select 1
    from auth.users user_record
    where user_record.id = auth.uid()
      and user_record.raw_app_meta_data->>'portal_account_type' in ('external-learner', 'nacos-administrator')
  ) then
    raise exception 'This account does not use a NACOS student admission number';
  end if;
  if requested_admission_number !~ '^[0-9]{2}(12101|12106|12107)[0-9]{3}$' then
    raise exception 'Enter a valid 10-digit admission number';
  end if;

  number_department := case substring(requested_admission_number from 3 for 5)
    when '12101' then 'Computer Science'
    when '12106' then 'Software Engineering'
    when '12107' then 'Cybersecurity'
  end;
  number_entry_year := 2000 + substring(requested_admission_number from 1 for 2)::integer;

  update public.profiles
  set admission_number = requested_admission_number,
      department = number_department,
      entry_year = number_entry_year
  where id = auth.uid()
    and account_status = 'active'
    and admission_number is null
    and department is null
    and entry_year is null;

  if not found then
    raise exception 'Admission number already submitted or student profile is unavailable';
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    'student.admission_number_submitted',
    'user',
    auth.uid()::text,
    'success',
    jsonb_build_object('department', number_department, 'entry_year', number_entry_year)
  );
end;
$$;

create or replace function public.admin_update_portal_profile(
  target_user_id uuid,
  new_full_name text,
  new_admission_number text,
  new_current_level text,
  new_academic_session text,
  change_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  number_department text;
  number_entry_year integer;
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (
       select 1 from public.profiles profile
       where profile.id = auth.uid() and profile.account_status = 'active'
     ) then
    raise exception 'Only a Super Admin may edit portal profiles';
  end if;
  if length(trim(new_full_name)) not between 2 and 120 then
    raise exception 'Enter a name between 2 and 120 characters';
  end if;
  if length(trim(change_reason)) not between 8 and 240 then
    raise exception 'Enter an audit reason between 8 and 240 characters';
  end if;
  if new_current_level is not null and new_current_level not in ('100', '200', '300', '400', '500') then
    raise exception 'Choose a valid student level';
  end if;
  if length(coalesce(new_academic_session, '')) > 20 then
    raise exception 'Academic session must be 20 characters or fewer';
  end if;
  if new_admission_number is not null then
    if new_admission_number !~ '^[0-9]{2}(12101|12106|12107)[0-9]{3}$' then
      raise exception 'Enter a valid 10-digit admission number';
    end if;
    number_department := case substring(new_admission_number from 3 for 5)
      when '12101' then 'Computer Science'
      when '12106' then 'Software Engineering'
      when '12107' then 'Cybersecurity'
    end;
    number_entry_year := 2000 + substring(new_admission_number from 1 for 2)::integer;
  end if;

  update public.profiles
  set full_name = trim(new_full_name),
      admission_number = new_admission_number,
      department = number_department,
      entry_year = number_entry_year,
      current_level = new_current_level,
      academic_session = nullif(trim(coalesce(new_academic_session, '')), '')
  where id = target_user_id;

  if not found then
    raise exception 'Portal profile not found';
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    'profile.admin_updated',
    'user',
    target_user_id::text,
    'success',
    jsonb_build_object('reason', trim(change_reason))
  );
end;
$$;

revoke all on function public.claim_student_admission_number(text) from public;
revoke all on function public.admin_update_portal_profile(uuid, text, text, text, text, text) from public;
grant execute on function public.claim_student_admission_number(text) to authenticated;
grant execute on function public.admin_update_portal_profile(uuid, text, text, text, text, text) to authenticated;

create or replace function public.admin_broadcast_notification(
  notification_title text,
  notification_body text,
  notification_href text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (
       select 1 from public.profiles profile
       where profile.id = auth.uid() and profile.account_status = 'active'
     ) then
    raise exception 'Only a Super Admin may send portal notifications';
  end if;
  if length(trim(notification_title)) not between 2 and 120 then
    raise exception 'Notification title must be between 2 and 120 characters';
  end if;
  if length(trim(notification_body)) not between 1 and 1000 then
    raise exception 'Notification text must be between 1 and 1000 characters';
  end if;
  if notification_href is not null
     and notification_href !~ '^/[?]page=[a-z-]+(&slug=[a-z0-9-]+)?$' then
    raise exception 'Notification links must point to a portal page';
  end if;

  insert into public.notifications (user_id, category, title, body, href)
  select profile.id, 'announcement', trim(notification_title), trim(notification_body), notification_href
  from public.profiles profile
  where profile.account_status = 'active';

  get diagnostics inserted_count = row_count;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    'notification.broadcast',
    'notification',
    null,
    'success',
    jsonb_build_object('recipient_count', inserted_count)
  );
  return inserted_count;
end;
$$;

revoke all on function public.admin_broadcast_notification(text, text, text) from public;
grant execute on function public.admin_broadcast_notification(text, text, text) to authenticated;

insert into public.portal_feature_settings (feature_slug, is_visible)
values ('resources', true), ('notifications', true), ('archive', true)
on conflict (feature_slug) do update
set is_visible = excluded.is_visible, updated_at = now();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'nacos-campus-resources',
  'nacos-campus-resources',
  false,
  26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Super Admin uploads campus resources" on storage.objects;
create policy "Super Admin uploads campus resources"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'nacos-campus-resources'
    and public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users read published campus resource files" on storage.objects;
create policy "Users read published campus resource files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'nacos-campus-resources'
    and (
      (
        public.has_portal_role('Super Admin')
        and exists (
          select 1 from public.profiles profile
          where profile.id = auth.uid() and profile.account_status = 'active'
        )
      )
      or exists (
        select 1
        from public.campus_resources resource
        where resource.storage_path = storage.objects.name
          and resource.status = 'published'
          and (
            resource.visibility = 'public'
            or (
              resource.visibility = 'restricted'
              and exists (
                select 1
                from public.profiles profile
                where profile.id = auth.uid()
                  and profile.account_status = 'active'
                  and profile.admission_number is not null
                  and public.has_portal_role('Student')
              )
            )
          )
      )
    )
  );

drop policy if exists "Approved students can view restricted resources" on public.campus_resources;
create policy "Verified students can view restricted resources"
  on public.campus_resources for select to authenticated
  using (
    status = 'published'
    and visibility = 'restricted'
    and exists (
      select 1
      from public.profiles profile
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
        and public.has_portal_role('Student')
    )
  );

drop policy if exists "Super Admin removes campus resource files" on storage.objects;
create policy "Super Admin removes campus resource files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'nacos-campus-resources'
    and public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Administrators manage resources" on public.campus_resources;
create policy "Administrators manage resources"
  on public.campus_resources for all to authenticated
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

create or replace function public.guard_notification_read_state()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.category is distinct from old.category
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.href is distinct from old.href
     or new.created_at is distinct from old.created_at then
    raise exception 'Notification content cannot be changed by its recipient';
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_read_state_guard on public.notifications;
create trigger notifications_read_state_guard
before update on public.notifications
for each row execute function public.guard_notification_read_state();

create or replace function public.audit_campus_resource_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  resource_row public.campus_resources%rowtype;
  action_name text;
begin
  if tg_op = 'DELETE' then
    resource_row := old;
    action_name := 'resource.deleted';
  else
    resource_row := new;
    action_name := case
      when tg_op = 'INSERT' then 'resource.created'
      when new.status is distinct from old.status then 'resource.status_changed'
      else 'resource.updated'
    end;
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    action_name,
    'campus_resource',
    resource_row.id::text,
    'success',
    jsonb_build_object('status', resource_row.status, 'category', resource_row.category)
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists campus_resources_audit on public.campus_resources;
create trigger campus_resources_audit
after insert or update or delete on public.campus_resources
for each row execute function public.audit_campus_resource_change();

create table if not exists public.cbt_assessments (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 3 and 160),
  description text not null default '' check (length(description) <= 1000),
  source_resource_id uuid not null references public.campus_resources(id) on delete restrict,
  duration_minutes smallint not null check (duration_minutes between 5 and 180),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cbt_questions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.cbt_assessments(id) on delete cascade,
  position smallint not null check (position between 1 and 40),
  prompt text not null check (length(trim(prompt)) between 10 and 1000),
  options jsonb not null check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) = 4
    and length(options->>0) between 1 and 240
    and length(options->>1) between 1 and 240
    and length(options->>2) between 1 and 240
    and length(options->>3) between 1 and 240
  ),
  unique (assessment_id, position)
);

create table if not exists public.cbt_answer_keys (
  question_id uuid primary key references public.cbt_questions(id) on delete cascade,
  correct_option smallint not null check (correct_option between 0 and 3)
);

create table if not exists public.cbt_attempts (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.cbt_assessments(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  score smallint check (score is null or score >= 0),
  total_questions smallint not null check (total_questions between 5 and 40)
);

create table if not exists public.cbt_attempt_answers (
  attempt_id uuid not null references public.cbt_attempts(id) on delete cascade,
  question_id uuid not null references public.cbt_questions(id) on delete restrict,
  selected_option smallint not null check (selected_option between 0 and 3),
  is_correct boolean not null,
  primary key (attempt_id, question_id)
);

alter table public.cbt_assessments enable row level security;
alter table public.cbt_questions enable row level security;
alter table public.cbt_answer_keys enable row level security;
alter table public.cbt_attempts enable row level security;
alter table public.cbt_attempt_answers enable row level security;

drop policy if exists "Users view published CBT assessments" on public.cbt_assessments;
create policy "Users view published CBT assessments"
  on public.cbt_assessments for select to authenticated
  using (
    status = 'published'
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
        and public.has_portal_role('Student')
    )
    or (
      public.has_portal_role('Super Admin')
      and exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.account_status = 'active'
      )
    )
  );

drop policy if exists "Active Super Admins manage CBT assessments" on public.cbt_assessments;
create policy "Active Super Admins manage CBT assessments"
  on public.cbt_assessments for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  )
  with check (
    public.has_portal_role('Super Admin')
    and created_by = auth.uid()
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Users view questions for published CBT assessments" on public.cbt_questions;
create policy "Users view questions for published CBT assessments"
  on public.cbt_questions for select to authenticated
  using (
    exists (
      select 1 from public.cbt_assessments assessment
      where assessment.id = assessment_id and assessment.status = 'published'
    )
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid()
        and profile.account_status = 'active'
        and profile.admission_number is not null
        and public.has_portal_role('Student')
    )
  );

drop policy if exists "Active Super Admins manage CBT questions" on public.cbt_questions;
create policy "Active Super Admins manage CBT questions"
  on public.cbt_questions for all to authenticated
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
      select 1 from public.cbt_assessments assessment
      where assessment.id = assessment_id and assessment.created_by = auth.uid()
    )
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Active Super Admins manage CBT answer keys" on public.cbt_answer_keys;
create policy "Active Super Admins manage CBT answer keys"
  on public.cbt_answer_keys for all to authenticated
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
      select 1
      from public.cbt_questions question
      join public.cbt_assessments assessment on assessment.id = question.assessment_id
      where question.id = question_id and assessment.created_by = auth.uid()
    )
    and exists (
      select 1 from public.profiles profile
      where profile.id = auth.uid() and profile.account_status = 'active'
    )
  );

drop policy if exists "Users view own CBT attempts" on public.cbt_attempts;
create policy "Users view own CBT attempts"
  on public.cbt_attempts for select to authenticated
  using (
    user_id = auth.uid()
    or (
      public.has_portal_role('Super Admin')
      and exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.account_status = 'active'
      )
    )
  );

drop policy if exists "Users view own CBT attempt answers" on public.cbt_attempt_answers;
create policy "Users view own CBT attempt answers"
  on public.cbt_attempt_answers for select to authenticated
  using (
    exists (
      select 1 from public.cbt_attempts attempt
      where attempt.id = attempt_id and attempt.user_id = auth.uid()
    )
  );

create or replace function public.admin_save_cbt_draft(
  assessment_title text,
  assessment_description text,
  source_resource_id uuid,
  duration_minutes smallint,
  question_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  assessment_id uuid;
  question_id uuid;
  item jsonb;
  question_index integer := 0;
  correct_index integer;
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (
       select 1 from public.profiles profile
       where profile.id = auth.uid() and profile.account_status = 'active'
     ) then
    raise exception 'Only an active Super Admin may create CBT assessments';
  end if;
  if length(trim(assessment_title)) not between 3 and 160
     or length(coalesce(assessment_description, '')) > 1000
     or duration_minutes not between 5 and 180 then
    raise exception 'Enter a valid assessment title, description, and duration';
  end if;
  if coalesce(jsonb_typeof(question_data), '') <> 'array'
     or coalesce(jsonb_array_length(question_data), 0) not between 5 and 40 then
    raise exception 'A CBT draft needs between 5 and 40 questions';
  end if;
  if not exists (
    select 1 from public.campus_resources resource
    where resource.id = source_resource_id
      and resource.storage_path ~* '\.pdf$'
      and resource.status in ('draft', 'published')
  ) then
    raise exception 'Choose an uploaded PDF resource as the CBT source';
  end if;

  insert into public.cbt_assessments (
    title, description, source_resource_id, duration_minutes, created_by
  )
  values (
    trim(assessment_title), coalesce(trim(assessment_description), ''),
    source_resource_id, duration_minutes, auth.uid()
  )
  returning id into assessment_id;

  for item in select value from jsonb_array_elements(question_data)
  loop
    question_index := question_index + 1;
    if jsonb_typeof(item->'options') <> 'array'
       or jsonb_array_length(item->'options') <> 4 then
      raise exception 'Question % must contain exactly four options', question_index;
    end if;
    correct_index := (item->>'correctOption')::integer;
    if correct_index not between 0 and 3 then
      raise exception 'Question % has an invalid correct answer', question_index;
    end if;
    insert into public.cbt_questions (assessment_id, position, prompt, options)
    values (
      assessment_id,
      question_index,
      trim(item->>'prompt'),
      item->'options'
    )
    returning id into question_id;
    insert into public.cbt_answer_keys (question_id, correct_option)
    values (question_id, correct_index);
  end loop;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    'cbt.draft_created',
    'cbt_assessment',
    assessment_id::text,
    'success',
    jsonb_build_object('question_count', question_index, 'source_resource_id', source_resource_id)
  );
  return assessment_id;
end;
$$;

create or replace function public.admin_set_cbt_assessment_status(
  target_assessment_id uuid,
  next_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  question_count integer;
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (
       select 1 from public.profiles profile
       where profile.id = auth.uid() and profile.account_status = 'active'
     ) then
    raise exception 'Only an active Super Admin may publish CBT assessments';
  end if;
  if next_status not in ('draft', 'published', 'archived') then
    raise exception 'Choose a valid assessment status';
  end if;
  if next_status = 'published' then
    select count(*) into question_count
    from public.cbt_questions question
    join public.cbt_answer_keys answer_key on answer_key.question_id = question.id
    where question.assessment_id = target_assessment_id;
    if question_count < 5 then
      raise exception 'A CBT assessment must have at least five complete questions before publishing';
    end if;
  end if;

  update public.cbt_assessments
  set status = next_status, updated_at = now()
  where id = target_assessment_id and created_by = auth.uid();
  if not found then
    raise exception 'CBT assessment not found or not owned by this administrator';
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    'cbt.status_changed',
    'cbt_assessment',
    target_assessment_id::text,
    'success',
    jsonb_build_object('status', next_status)
  );
end;
$$;

create or replace function public.start_cbt_attempt(target_assessment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt_id uuid;
  question_count integer;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles profile
    join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
    where profile.id = auth.uid()
      and profile.account_status = 'active'
      and profile.admission_number is not null
  ) then
    raise exception 'An active student account with an admission number is required';
  end if;
  select count(*) into question_count
  from public.cbt_questions question
  join public.cbt_assessments assessment on assessment.id = question.assessment_id
  where question.assessment_id = target_assessment_id
    and assessment.status = 'published';
  if question_count < 5 then
    raise exception 'This assessment is not available';
  end if;

  insert into public.cbt_attempts (assessment_id, user_id, total_questions)
  values (target_assessment_id, auth.uid(), question_count)
  returning id into attempt_id;
  return attempt_id;
end;
$$;

create or replace function public.submit_cbt_attempt(
  target_attempt_id uuid,
  answer_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt_row public.cbt_attempts%rowtype;
  duration_limit integer;
  question_count integer;
  answer_item jsonb;
  question_id uuid;
  option_index integer;
  correct_index integer;
  earned_score integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign in to submit a CBT attempt';
  end if;
  select * into attempt_row
  from public.cbt_attempts
  where id = target_attempt_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'CBT attempt not found';
  end if;
  if attempt_row.submitted_at is not null then
    raise exception 'This CBT attempt has already been submitted';
  end if;
  if not exists (
    select 1
    from public.profiles profile
    join public.user_roles assignment on assignment.user_id = profile.id and assignment.role = 'Student'
    where profile.id = auth.uid()
      and profile.account_status = 'active'
      and profile.admission_number is not null
  ) then
    raise exception 'An active student account with an admission number is required';
  end if;

  select duration_minutes into duration_limit
  from public.cbt_assessments
  where id = attempt_row.assessment_id;
  if now() > attempt_row.started_at + make_interval(mins => duration_limit) then
    update public.cbt_attempts
    set submitted_at = now(), score = 0
    where id = target_attempt_id;
    return jsonb_build_object('score', 0, 'total', attempt_row.total_questions, 'expired', true);
  end if;
  if coalesce(jsonb_typeof(answer_data), '') <> 'array'
     or coalesce(jsonb_array_length(answer_data), 0) <> attempt_row.total_questions then
    raise exception 'Answer every question before submitting';
  end if;

  for answer_item in select value from jsonb_array_elements(answer_data)
  loop
    question_id := (answer_item->>'questionId')::uuid;
    option_index := (answer_item->>'selectedOption')::integer;
    if option_index not between 0 and 3 then
      raise exception 'Choose one of the four available options for every question';
    end if;
    select answer_key.correct_option into correct_index
    from public.cbt_answer_keys answer_key
    join public.cbt_questions question on question.id = answer_key.question_id
    where question.id = question_id
      and question.assessment_id = attempt_row.assessment_id;
    if not found then
      raise exception 'An answer references a question outside this assessment';
    end if;

    insert into public.cbt_attempt_answers (attempt_id, question_id, selected_option, is_correct)
    values (target_attempt_id, question_id, option_index, option_index = correct_index);
    if option_index = correct_index then earned_score := earned_score + 1; end if;
  end loop;

  select count(*) into question_count
  from public.cbt_attempt_answers
  where attempt_id = target_attempt_id;
  if question_count <> attempt_row.total_questions then
    raise exception 'Answer every question exactly once';
  end if;

  update public.cbt_attempts
  set submitted_at = now(), score = earned_score
  where id = target_attempt_id;
  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    'cbt.attempt_submitted',
    'cbt_attempt',
    target_attempt_id::text,
    'success',
    jsonb_build_object('score', earned_score, 'total', attempt_row.total_questions)
  );
  return jsonb_build_object('score', earned_score, 'total', attempt_row.total_questions, 'expired', false);
end;
$$;

revoke all on function public.admin_save_cbt_draft(text, text, uuid, smallint, jsonb) from public;
revoke all on function public.admin_set_cbt_assessment_status(uuid, text) from public;
revoke all on function public.start_cbt_attempt(uuid) from public;
revoke all on function public.submit_cbt_attempt(uuid, jsonb) from public;
grant execute on function public.admin_save_cbt_draft(text, text, uuid, smallint, jsonb) to authenticated;
grant execute on function public.admin_set_cbt_assessment_status(uuid, text) to authenticated;
grant execute on function public.start_cbt_attempt(uuid) to authenticated;
grant execute on function public.submit_cbt_attempt(uuid, jsonb) to authenticated;

create index if not exists idx_cbt_assessments_status on public.cbt_assessments(status, created_at desc);
create index if not exists idx_cbt_questions_assessment_position on public.cbt_questions(assessment_id, position);
create index if not exists idx_cbt_attempts_user_assessment on public.cbt_attempts(user_id, assessment_id, started_at desc);

insert into public.portal_feature_settings (feature_slug, is_visible)
values ('cbt', true)
on conflict (feature_slug) do update
set is_visible = excluded.is_visible, updated_at = now();
