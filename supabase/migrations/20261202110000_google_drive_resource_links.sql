-- Allow new campus resources to reference supported Google Drive share links.

alter table public.campus_resources
  add column if not exists drive_url text;

alter table public.campus_resources
  alter column storage_path drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'campus_resources_document_source_valid'
      and conrelid = 'public.campus_resources'::regclass
  ) then
    alter table public.campus_resources
      add constraint campus_resources_document_source_valid
      check (
        (storage_path is not null and drive_url is null)
        or (storage_path is null and drive_url is not null)
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'campus_resources_google_drive_url_valid'
      and conrelid = 'public.campus_resources'::regclass
  ) then
    alter table public.campus_resources
      add constraint campus_resources_google_drive_url_valid
      check (
        drive_url is null
        or drive_url ~ '^https://(drive[.]google[.]com/(file/d/[A-Za-z0-9_-]+/(view|edit|preview)/?|open[?][^[:space:]]*id=[A-Za-z0-9_-]+|uc[?][^[:space:]]*id=[A-Za-z0-9_-]+)|docs[.]google[.]com/((document|spreadsheets|presentation)/d/[A-Za-z0-9_-]+/(edit|view|preview|copy)/?|forms/d/(e/)?[A-Za-z0-9_-]+/(edit|viewform)/?))([?][^[:space:]]*)?$'
      );
  end if;
end;
$$;
