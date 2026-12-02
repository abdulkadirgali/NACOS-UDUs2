-- Create a basic Student portal account only for explicit public student signups.
-- Public metadata never controls portal roles, privileges, or verified student identity.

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
  values (new.id, signup_name, 'active', true)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role, assignment_reason)
  values (new.id, 'Student', 'Self-service student registration')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

revoke all on function public.create_student_profile_after_signup() from public;

drop trigger if exists auth_user_student_signup on auth.users;
create trigger auth_user_student_signup
after insert on auth.users
for each row execute function public.create_student_profile_after_signup();
