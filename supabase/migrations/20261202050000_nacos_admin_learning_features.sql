-- NACOS administrator audit, class group links, and managed Academy courses.

grant select on public.security_events to authenticated;

create or replace function public.is_nacos_executive()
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
        or public.has_portal_role('NACOS Executive')
        or public.has_portal_role('Software Director')
        or public.has_portal_role('Assistant Software Director')
        or exists (
          select 1
          from public.executive_positions ep
          where ep.holder_user_id = (select auth.uid())
            and ep.is_active
        )
      )
  );
$$;

revoke all on function public.is_nacos_executive() from public;
grant execute on function public.is_nacos_executive() to authenticated;

create or replace function public.can_manage_academy_courses()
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
        or public.has_portal_role('Software Director')
        or public.has_portal_role('Assistant Software Director')
        or public.has_portal_permission('academy.courses.manage')
      )
  );
$$;

revoke all on function public.can_manage_academy_courses() from public;
grant execute on function public.can_manage_academy_courses() to authenticated;

create table if not exists public.academy_author_courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (
    length(slug) between 9 and 60 and slug ~ '^author-[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
  title text not null check (length(trim(title)) between 3 and 140),
  department text not null check (department in (
    'Computer Science', 'Software Engineering', 'Cybersecurity'
  )),
  description text not null check (length(trim(description)) between 20 and 800),
  level text not null check (level in ('Beginner', 'Intermediate', 'Master')),
  modules jsonb not null default '[]'::jsonb
    check (
      case
        when jsonb_typeof(modules) = 'array' then jsonb_array_length(modules) <= 30
        else false
      end
    ),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  published_by uuid references auth.users(id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.academy_author_courses enable row level security;
grant select, insert, update on public.academy_author_courses to authenticated;

drop policy if exists "Academy learners and managers read authored courses" on public.academy_author_courses;
create policy "Academy learners and managers read authored courses"
  on public.academy_author_courses for select to authenticated
  using (
    public.can_manage_academy_courses()
    or (
      status = 'published'
      and public.has_portal_role('Student')
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.account_status = 'active'
          and p.academy_approved
      )
    )
  );

drop policy if exists "Academy managers create courses" on public.academy_author_courses;
create policy "Academy managers create courses"
  on public.academy_author_courses for insert to authenticated
  with check (
    public.can_manage_academy_courses()
    and created_by = auth.uid()
    and updated_by = auth.uid()
    and status = 'draft'
  );

drop policy if exists "Academy managers update courses" on public.academy_author_courses;
create policy "Academy managers update courses"
  on public.academy_author_courses for update to authenticated
  using (public.can_manage_academy_courses())
  with check (
    public.can_manage_academy_courses()
    and updated_by = auth.uid()
  );

create or replace function public.guard_academy_author_course()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    if new.slug is distinct from old.slug then
      raise exception 'A published course URL key cannot be changed';
    end if;
    new.created_by := old.created_by;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  if new.status = 'published' then
    if jsonb_array_length(new.modules) not between 20 and 30 then
      raise exception 'A published Academy course must contain 20 to 30 complete modules';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(new.modules) as module_rows(module_data)
      where length(trim(coalesce(module_data->>'title', ''))) < 3
         or length(trim(coalesce(module_data->>'content', ''))) < 120
         or length(trim(coalesce(module_data->>'practice', ''))) < 20
         or length(trim(coalesce(module_data->>'question', ''))) < 10
         or length(trim(coalesce(module_data->>'explanation', ''))) < 8
         or (case
               when jsonb_typeof(module_data->'options') = 'array'
                 then jsonb_array_length(module_data->'options') <> 4
               else true
             end)
         or exists (
           select 1
           from jsonb_array_elements_text(
             case
               when jsonb_typeof(module_data->'options') = 'array' then module_data->'options'
               else '[]'::jsonb
             end
           ) as options(option_text)
           where length(trim(option_text)) < 1
         )
         or coalesce(module_data->>'correctIndex', '') !~ '^[0-3]$'
    ) then
      raise exception 'Every module needs a title, detailed lesson, practice exercise, four answer choices and a valid knowledge check';
    end if;
    if tg_op = 'INSERT' then
      new.published_by := auth.uid();
      new.published_at := now();
    elsif old.status <> 'published' then
      new.published_by := auth.uid();
      new.published_at := now();
    end if;
  elsif new.status = 'draft' then
    new.published_by := null;
    new.published_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists academy_author_courses_guard on public.academy_author_courses;
create trigger academy_author_courses_guard
before insert or update on public.academy_author_courses
for each row execute function public.guard_academy_author_course();

create or replace function public.audit_academy_author_course()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
  course_row public.academy_author_courses%rowtype;
begin
  course_row := new;
  if tg_op = 'INSERT' then
    action_name := 'academy.course_created';
  elsif old.status is distinct from new.status and new.status = 'published' then
    action_name := 'academy.course_published';
  elsif old.status is distinct from new.status and new.status = 'archived' then
    action_name := 'academy.course_archived';
  else
    action_name := 'academy.course_updated';
  end if;
  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'academy_course', course_row.id::text, 'success',
    jsonb_build_object('title', course_row.title, 'status', course_row.status)
  );
  return new;
end;
$$;

drop trigger if exists academy_author_courses_audit on public.academy_author_courses;
create trigger academy_author_courses_audit
after insert or update on public.academy_author_courses
for each row execute function public.audit_academy_author_course();

create or replace function public.publish_academy_author_course(requested_course_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  course_row public.academy_author_courses%rowtype;
begin
  if not public.can_manage_academy_courses() then
    raise exception 'Academy course publishing permission is required';
  end if;

  select * into course_row
  from public.academy_author_courses
  where id = requested_course_id
  for update;
  if not found then
    raise exception 'The Academy course could not be found';
  end if;

  update public.academy_author_courses
  set status = 'published',
      updated_by = auth.uid()
  where id = requested_course_id;
end;
$$;

revoke all on function public.publish_academy_author_course(uuid) from public;
grant execute on function public.publish_academy_author_course(uuid) to authenticated;

create table if not exists public.class_group_links (
  class_representative_id uuid primary key
    references public.class_representatives(id) on delete cascade,
  label text not null default 'Class group'
    check (length(trim(label)) between 2 and 80),
  url text not null
    check (length(url) <= 2048 and url ~ '^https://[^[:space:]]+$'),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.class_group_links enable row level security;
grant select, insert, update on public.class_group_links to authenticated;
grant select, insert, update, delete on public.class_representatives to authenticated;
grant select on public.eligible_class_rep_candidates, public.class_representative_directory to authenticated;

create or replace function public.can_view_class_group_link(requested_representative_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_representatives cr
    where cr.id = requested_representative_id
      and cr.is_active
      and (
        public.is_nacos_executive()
        or (
          public.has_portal_role('Student')
          and exists (
            select 1
            from public.profiles p
            where p.id = (select auth.uid())
              and p.account_status = 'active'
              and p.department = cr.department
              and p.current_level = cr.academic_level
              and p.academic_session = cr.academic_session
          )
        )
      )
  );
$$;

create or replace function public.can_manage_class_group_link(requested_representative_id uuid)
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
          select 1
          from public.class_representatives cr
          where cr.id = requested_representative_id
            and cr.student_id = (select auth.uid())
            and cr.is_active
        )
      )
  );
$$;

revoke all on function public.can_view_class_group_link(uuid) from public;
revoke all on function public.can_manage_class_group_link(uuid) from public;
grant execute on function public.can_view_class_group_link(uuid) to authenticated;
grant execute on function public.can_manage_class_group_link(uuid) to authenticated;

drop policy if exists "Class group links visible to their cohort and NACOS leaders" on public.class_group_links;
create policy "Class group links visible to their cohort and NACOS leaders"
  on public.class_group_links for select to authenticated
  using (public.can_view_class_group_link(class_representative_id));

drop policy if exists "Class representatives manage their own group link" on public.class_group_links;
create policy "Class representatives manage their own group link"
  on public.class_group_links for insert to authenticated
  with check (
    public.can_manage_class_group_link(class_representative_id)
    and updated_by = auth.uid()
  );

drop policy if exists "Class representatives update their own group link" on public.class_group_links;
create policy "Class representatives update their own group link"
  on public.class_group_links for update to authenticated
  using (public.can_manage_class_group_link(class_representative_id))
  with check (
    public.can_manage_class_group_link(class_representative_id)
    and updated_by = auth.uid()
  );

create or replace function public.audit_class_group_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  representative public.class_representatives%rowtype;
  action_name text;
begin
  select * into representative
  from public.class_representatives
  where id = new.class_representative_id;
  action_name := case when tg_op = 'INSERT' then 'class_group.link_created' else 'class_group.link_updated' end;
  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(), action_name, 'class_representative', new.class_representative_id::text, 'success',
    jsonb_build_object(
      'department', representative.department,
      'academic_level', representative.academic_level,
      'academic_session', representative.academic_session,
      'label', new.label
    )
  );
  return new;
end;
$$;

drop trigger if exists class_group_links_audit on public.class_group_links;
create trigger class_group_links_audit
after insert or update on public.class_group_links
for each row execute function public.audit_class_group_link();

create or replace view public.class_group_links_visible
with (security_barrier = true)
as
select
  cgl.class_representative_id,
  cgl.label,
  cgl.url,
  cgl.updated_at,
  cr.student_id as representative_id,
  p.full_name as representative_name,
  cr.department,
  cr.academic_level,
  cr.academic_session
from public.class_group_links cgl
join public.class_representatives cr on cr.id = cgl.class_representative_id
join public.profiles p on p.id = cr.student_id
where public.can_view_class_group_link(cgl.class_representative_id);

grant select on public.class_group_links_visible to authenticated;

create or replace function public.audit_portal_account_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.account_status is distinct from old.account_status then
    insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), 'user.account_status_changed', 'user', new.id::text, 'success',
      jsonb_build_object('previous_status', old.account_status, 'new_status', new.account_status)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_account_status_audit on public.profiles;
create trigger profiles_account_status_audit
after update on public.profiles
for each row execute function public.audit_portal_account_status();

create or replace function public.audit_homepage_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.content_type = 'page' and new.slug = 'home' then
    insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), 'content.homepage_published', 'portal_content', new.id::text, 'success',
      jsonb_build_object('title', new.title)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists portal_homepage_publication_audit on public.portal_content;
create trigger portal_homepage_publication_audit
after insert or update on public.portal_content
for each row execute function public.audit_homepage_publication();

create or replace function public.audit_student_level_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.current_level is distinct from old.current_level
     or new.academic_session is distinct from old.academic_session then
    insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(), 'student.academic_level_changed', 'user', new.id::text, 'success',
      jsonb_build_object(
        'previous_level', old.current_level,
        'new_level', new.current_level,
        'previous_session', old.academic_session,
        'new_session', new.academic_session
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_academic_level_audit on public.profiles;
create trigger profiles_academic_level_audit
after update on public.profiles
for each row execute function public.audit_student_level_change();

drop policy if exists "Administrators view security events" on public.security_events;
create policy "Administrators view security events"
  on public.security_events for select to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_status = 'active'
    )
  );
