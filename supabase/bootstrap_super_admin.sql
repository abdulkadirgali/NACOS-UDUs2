-- One-time bootstrap for the first Super Admin.
-- First create/invite the account through Supabase Auth and confirm its email.
-- Replace all three values below with the confirmed Auth user's UUID, real name, and email.
-- Never add a password or service-role key to this file.

do $$
declare
  initial_admin_id uuid := '00000000-0000-0000-0000-000000000000';
  initial_admin_name text := 'REPLACE WITH THE ADMINISTRATOR NAME';
  initial_admin_email text := 'REPLACE WITH THE CONFIRMED AUTH EMAIL';
begin
  if initial_admin_id = '00000000-0000-0000-0000-000000000000'
     or initial_admin_name = 'REPLACE WITH THE ADMINISTRATOR NAME'
     or initial_admin_email = 'REPLACE WITH THE CONFIRMED AUTH EMAIL'
     or length(trim(initial_admin_name)) < 2 then
    raise exception 'Replace the bootstrap placeholders before running this script';
  end if;

  if not exists (
    select 1
    from auth.users u
    where u.id = initial_admin_id
      and u.email_confirmed_at is not null
      and lower(u.email) = lower(trim(initial_admin_email))
  ) then
    raise exception 'The Auth user ID and confirmed email must match';
  end if;

  insert into public.profiles (id, full_name, account_status)
  values (initial_admin_id, trim(initial_admin_name), 'active');

  insert into public.user_roles (user_id, role, assigned_by, assignment_reason)
  values (
    initial_admin_id,
    'Super Admin',
    initial_admin_id,
    'Initial Super Admin bootstrap by the authorized project owner'
  );
end;
$$;
