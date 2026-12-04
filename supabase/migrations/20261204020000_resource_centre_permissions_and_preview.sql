-- Resource Centre: Allow Class Representatives to upload, Super Admins full control
-- Also add file_type column for PDF preview support

-- Add file_type column to track resource type for preview
alter table if exists public.campus_resources
  add column if not exists file_type text check (file_type in ('pdf', 'doc', 'sheet', 'slide', 'form', 'drive_link', 'other'));

-- Update existing resources to have file_type based on storage_path or drive_url
update public.campus_resources
set file_type = case
  when storage_path like '%.pdf' then 'pdf'
  when drive_url like '%docs.google.com%' then 'doc'
  when drive_url like '%sheets.google.com%' then 'sheet'
  when drive_url like '%slides.google.com%' then 'slide'
  when drive_url like '%forms.google.com%' then 'form'
  when drive_url is not null then 'drive_link'
  else 'other'
end
where file_type is null;

-- Drop existing admin policy
drop policy if exists "Administrators manage resources" on public.campus_resources;

-- New policy: Super Admins can do everything (including delete)
-- Class Representatives can insert (upload) and update their own resources
-- Students can view published resources (existing policies handle this)
create policy "Super Admins full resource access"
  on public.campus_resources for all to authenticated
  using (public.has_portal_role('Super Admin'))
  with check (public.has_portal_role('Super Admin'));

create policy "Class Representatives can upload resources"
  on public.campus_resources for insert to authenticated
  with check (
    public.has_portal_role('Class Representative')
    and uploaded_by = auth.uid()
  );

create policy "Class Representatives can update own resources"
  on public.campus_resources for update to authenticated
  using (
    public.has_portal_role('Class Representative')
    and uploaded_by = auth.uid()
  )
  with check (
    public.has_portal_role('Class Representative')
    and uploaded_by = auth.uid()
  );

-- Super Admins can see who uploaded (via uploaded_by column in select)
-- This is already covered by the Super Admin policy above

-- Add index for faster queries by uploaded_by
create index if not exists idx_campus_resources_uploaded_by on public.campus_resources(uploaded_by);
create index if not exists idx_campus_resources_file_type on public.campus_resources(file_type);