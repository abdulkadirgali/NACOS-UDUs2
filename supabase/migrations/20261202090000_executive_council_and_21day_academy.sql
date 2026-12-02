-- Seed the NACOS UDUS Executive Council and enforce the three-week course format.
-- Only the existing executive capability columns are assigned by this seed.

alter table public.executive_positions
  add column if not exists rank_order integer not null default 0,
  add column if not exists duties text not null default '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'executive_positions_rank_order_valid'
      and conrelid = 'public.executive_positions'::regclass
  ) then
    alter table public.executive_positions
      add constraint executive_positions_rank_order_valid
      check (rank_order between 0 and 999);
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'executive_positions_duties_length_valid'
      and conrelid = 'public.executive_positions'::regclass
  ) then
    alter table public.executive_positions
      add constraint executive_positions_duties_length_valid
      check (length(duties) <= 1200);
  end if;
end;
$$;

update public.executive_positions
set rank_order = display_order
where rank_order = 0
  and display_order between 1 and 999;

create or replace view public.public_executive_directory as
select id, title, holder_full_name, photo_path, display_order, duties, rank_order
from public.executive_positions
where is_active
  and holder_user_id is not null
  and length(trim(holder_full_name)) between 2 and 120;
grant select on public.public_executive_directory to anon, authenticated;

insert into public.executive_positions (
  title, duties, rank_order, display_order,
  can_manage_homepage, can_invite_academy_learners, can_appoint_class_reps
)
values
  ('President', 'Provides overall executive leadership, oversees the chapter, and approves official notices.', 1, 1, true, false, true),
  ('Vice President', 'Assists the President, coordinates Computer Science, Software Engineering, and Cybersecurity affairs, and oversees student onboarding.', 2, 2, true, false, true),
  ('Secretary General', 'Maintains official chapter records, secretariat correspondence, and executive directory entries.', 3, 3, true, false, false),
  ('Assistant Secretary General', 'Supports documentation, executive directory updates, correspondence tracking, and homepage notices.', 4, 4, true, false, false),
  ('Financial Secretary', 'Tracks membership dues, Academy fees, and payment-verification records.', 5, 5, false, false, false),
  ('Treasurer', 'Custodies chapter funds and reconciles financial records against portal data.', 6, 6, false, false, false),
  ('Auditor General', 'Independently audits system activity, role assignments, and financial and membership records.', 7, 7, false, false, false),
  ('Public Relations Officer I (P.R.O. I)', 'Leads digital communications, publishes chapter news, manages homepage banners, and updates public portal information.', 8, 8, true, false, false),
  ('Public Relations Officer II (P.R.O. II)', 'Assists P.R.O. I with content drafting, media uploads, and student community notices.', 9, 9, false, false, false),
  ('Director of Software / Technical Director', 'Manages technical infrastructure, NACOS UDUS Academy coding tracks, labs, and technical support.', 10, 10, false, false, false),
  ('Director of Academic Affairs / Research & Innovation', 'Oversees the NACOS UDUS Academy curriculum, reviews learner applications, and approves academic tracks.', 11, 11, false, false, false),
  ('Director of Welfare', 'Handles student support requests, cohort onboarding issues, and welfare announcements.', 12, 12, false, false, false),
  ('Social Director I', 'Manages campus events, NACOS Week schedules, and social highlights.', 13, 13, false, false, false),
  ('Social Director II', 'Assists Social Director I with event coordination and media updates.', 14, 14, false, false, false),
  ('Director of Sports', 'Organizes inter-departmental tournaments and publishes sports fixtures and results.', 15, 15, false, false, false),
  ('Special Adviser to the President', 'Provides presidential advice on delegated portfolios such as Special Duties, Academics, or Media.', 16, 16, false, false, false)
on conflict (lower(trim(title))) where is_active
do update set
  duties = excluded.duties,
  rank_order = excluded.rank_order,
  display_order = excluded.display_order,
  can_manage_homepage = excluded.can_manage_homepage,
  can_invite_academy_learners = excluded.can_invite_academy_learners,
  can_appoint_class_reps = excluded.can_appoint_class_reps,
  is_active = true;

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
      join public.profiles profile on profile.id = ep.holder_user_id
      where ep.holder_user_id = (select auth.uid())
        and ep.is_active
        and profile.account_status = 'active'
        and case requested_capability
          when 'manage_homepage' then ep.can_manage_homepage
          when 'invite_academy_learners' then ep.can_invite_academy_learners
          when 'appoint_class_reps' then ep.can_appoint_class_reps
          when 'academy.courses.manage' then ep.title in (
            'Director of Software / Technical Director',
            'Director of Academic Affairs / Research & Innovation'
          )
          when 'academy.enrollments.review' then ep.title in (
            'Director of Software / Technical Director',
            'Director of Academic Affairs / Research & Innovation'
          )
          else false
        end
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
        or public.has_executive_capability(requested_permission)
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

revoke all on function public.has_executive_capability(text) from public;
grant execute on function public.has_executive_capability(text) to authenticated;
revoke all on function public.has_portal_permission(text) from public;
grant execute on function public.has_portal_permission(text) to authenticated;

create or replace function public.guard_academy_author_course()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  week_number integer;
  week_module_count integer;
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
    if jsonb_array_length(new.modules) not between 21 and 30 then
      raise exception 'A published Academy course must contain 21 to 30 modules across three weeks';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(new.modules) as module_rows(module_data)
      where length(trim(coalesce(module_data->>'title', ''))) < 3
         or length(trim(coalesce(module_data->>'content', ''))) < 600
         or length(coalesce(module_data->>'content', ''))
              - length(replace(coalesce(module_data->>'content', ''), E'\n', '')) < 3
         or length(coalesce(module_data->>'content', ''))
              - length(replace(coalesce(module_data->>'content', ''), '```', '')) < 6
         or length(trim(coalesce(module_data->>'practice', ''))) < 200
         or length(trim(coalesce(module_data->>'summary', ''))) < 200
         or length(coalesce(module_data->>'summary', ''))
              - length(replace(coalesce(module_data->>'summary', ''), E'\n', '')) < 1
         or coalesce(module_data->>'week', '') !~ '^[1-3]$'
         or coalesce(module_data->>'estimatedMinutes', '') !~ '^(60|6[1-9]|7[0-9]|8[0-9]|90)$'
         or case
              when jsonb_typeof(module_data->'objectives') = 'array'
                then jsonb_array_length(module_data->'objectives') not between 3 and 4
              else true
            end
         or exists (
           select 1
           from jsonb_array_elements_text(
             case
               when jsonb_typeof(module_data->'objectives') = 'array' then module_data->'objectives'
               else '[]'::jsonb
             end
           ) as objective_rows(objective_text)
           where length(trim(objective_text)) < 12
         )
         or case
              when jsonb_typeof(module_data->'quiz') = 'array'
                then jsonb_array_length(module_data->'quiz') not between 3 and 5
              else true
            end
         or exists (
           select 1
           from jsonb_array_elements(
             case
               when jsonb_typeof(module_data->'quiz') = 'array' then module_data->'quiz'
               else '[]'::jsonb
             end
           ) as quiz_rows(question_data)
           where length(trim(coalesce(question_data->>'question', ''))) < 20
              or length(trim(coalesce(question_data->>'explanation', ''))) < 20
              or coalesce(question_data->>'correctIndex', '') !~ '^[0-3]$'
              or case
                   when jsonb_typeof(question_data->'options') = 'array'
                     then jsonb_array_length(question_data->'options') <> 4
                   else true
                 end
              or exists (
                select 1
                from jsonb_array_elements_text(
                  case
                    when jsonb_typeof(question_data->'options') = 'array' then question_data->'options'
                    else '[]'::jsonb
                  end
                ) as option_rows(option_text)
                where length(trim(option_text)) < 2
              )
         )
    ) then
      raise exception 'Every module needs a week, 60-90 minute estimate, objectives, substantial lesson and lab, summary, and at least three complete knowledge-check questions';
    end if;

    for week_number in 1..3 loop
      select count(*) into week_module_count
      from jsonb_array_elements(new.modules) as module_rows(module_data)
      where (module_data->>'week')::integer = week_number;
      if week_module_count not between 7 and 10 then
        raise exception 'Each Academy course week must contain 7 to 10 modules';
      end if;
    end loop;

    if (
      select sum((module_data->>'estimatedMinutes')::integer)
      from jsonb_array_elements(new.modules) as module_rows(module_data)
    ) not between 1260 and 1800 then
      raise exception 'Academy course module estimates must total 21 to 30 study hours';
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
