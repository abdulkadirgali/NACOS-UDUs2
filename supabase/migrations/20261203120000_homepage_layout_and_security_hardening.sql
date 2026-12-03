-- Structured homepage layout and defense-in-depth for browser-facing data.

alter table public.portal_content
  add column if not exists hero_eyebrow text not null default 'NACOS UDUS Digital Campus',
  add column if not exists hero_highlight text not null default 'Digital Campus',
  add column if not exists primary_cta_label text not null default 'Student sign in',
  add column if not exists primary_cta_page text not null default 'login',
  add column if not exists secondary_cta_label text not null default 'Explore the Academy',
  add column if not exists secondary_cta_page text not null default 'login',
  add column if not exists announcement_notice text not null default '',
  add column if not exists visible_sections text[] not null default array['highlights', 'departments']::text[],
  add column if not exists featured_tiles jsonb not null default '[
    {"icon":"N","title":"NACOS Academy","description":"Structured computing courses with practice modules."},
    {"icon":"S","title":"Student services","description":"Student resources and cohort-restricted class group links."},
    {"icon":"C","title":"NACOS leadership","description":"View executive offices and verified office holders."},
    {"icon":"P","title":"Privacy by design","description":"Private student information is available only to authorized users."}
  ]'::jsonb;

do $$
declare
  item record;
begin
  for item in
    select ns.nspname as schema_name, cls.relname as table_name
    from pg_class cls
    join pg_namespace ns on ns.oid = cls.relnamespace
    where ns.nspname = 'public'
      and cls.relkind in ('r', 'p')
      and not cls.relrowsecurity
  loop
    execute format('alter table %I.%I enable row level security', item.schema_name, item.table_name);
  end loop;
end;
$$;

create or replace function public.record_academy_practice_result(
  requested_track_slug text,
  requested_lesson_slug text,
  requested_score integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or requested_track_slug is null
     or length(requested_track_slug) not between 1 and 100
     or requested_lesson_slug is null
     or length(requested_lesson_slug) not between 1 and 180
     or requested_score not between 0 and 100 then
    raise exception 'A valid signed-in learner and practice result are required';
  end if;

  if not exists (
    select 1
    from public.profiles profile
    where profile.id = auth.uid()
      and profile.account_status = 'active'
      and (
        profile.academy_approved
        or exists (
          select 1
          from public.academy_enrollments enrollment
          where enrollment.user_id = auth.uid()
            and enrollment.status = 'approved'
            and enrollment.track_slug in ('academy-access', requested_track_slug)
        )
      )
  ) then
    raise exception 'Approved Academy access is required to record practice';
  end if;

  insert into public.progress (user_id, track_slug, lesson_slug, quiz_score)
  values (auth.uid(), requested_track_slug, requested_lesson_slug, requested_score)
  on conflict (user_id, track_slug, lesson_slug) do nothing;
end;
$$;

revoke all on function public.record_academy_practice_result(text, text, integer) from public;
grant execute on function public.record_academy_practice_result(text, text, integer) to authenticated;

revoke insert, update, delete on public.progress from anon, authenticated;

