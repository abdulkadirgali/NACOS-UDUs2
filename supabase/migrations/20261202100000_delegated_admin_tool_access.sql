-- Limit delegated access to implemented tools and keep every grant change auditable.

insert into public.portal_feature_settings (feature_slug, is_visible)
values ('roles-permissions', true)
on conflict (feature_slug) do update
set is_visible = true, updated_at = now();

alter table public.academy_enrollments
  drop constraint if exists academy_access_application_details_valid;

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
          and application_details->>'currentLevel' in (
            '100', '200', '300', '400', '500', 'Not applicable'
          )
        )
      )
    )
  );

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
    )
    or exists (
      select 1
      from public.profiles profile
      join public.role_delegations delegation on delegation.user_id = profile.id
      where profile.id = (select auth.uid())
        and profile.account_status = 'active'
        and delegation.permission = requested_capability
        and delegation.permission in (
          'manage_homepage',
          'invite_academy_learners',
          'appoint_class_reps',
          'academy.courses.manage',
          'academy.enrollments.review',
          'academy.progress.review',
          'students.promote'
        )
        and (delegation.expires_at is null or delegation.expires_at > now())
    );
$$;

revoke all on function public.has_executive_capability(text) from public;
grant execute on function public.has_executive_capability(text) to authenticated;

drop policy if exists "Directors can grant delegated permissions" on public.role_delegations;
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
      'students.promote'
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

create or replace function public.audit_role_delegation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  delegation public.role_delegations%rowtype;
begin
  if tg_op = 'DELETE' then
    delegation := old;
  else
    delegation := new;
  end if;

  insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
  values (
    auth.uid(),
    case when tg_op = 'DELETE' then 'admin.tool_access_removed' else 'admin.tool_access_granted' end,
    'user_permission',
    delegation.user_id::text,
    'success',
    jsonb_build_object(
      'permission', delegation.permission,
      'grant_id', delegation.id,
      'reason', delegation.reason
    )
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists role_delegations_audit on public.role_delegations;
create trigger role_delegations_audit
after insert or delete on public.role_delegations
for each row execute function public.audit_role_delegation();
