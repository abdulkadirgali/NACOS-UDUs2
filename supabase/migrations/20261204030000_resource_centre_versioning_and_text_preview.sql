-- Resource Centre: Add versioning support and text extraction for PDF preview

-- Add versioning columns to campus_resources
alter table if exists public.campus_resources
  add column if not exists version integer not null default 1,
  add column if not exists parent_resource_id uuid references public.campus_resources(id) on delete set null,
  add column if not exists extracted_text text,
  add column if not exists text_extracted_at timestamptz,
  add column if not exists file_size bigint,
  add column if not exists original_filename text;

-- Create index for version queries
create index if not exists idx_campus_resources_parent on public.campus_resources(parent_resource_id);
create index if not exists idx_campus_resources_version on public.campus_resources(parent_resource_id, version desc);

-- Add policy for Super Admins to manage versions
-- (Already covered by existing Super Admin policy)

-- Function to get latest version of a resource
create or replace function public.get_latest_resource_version(p_resource_id uuid)
returns public.campus_resources
language sql
security definer
as $$
  select * from public.campus_resources
  where id = p_resource_id
     or parent_resource_id = p_resource_id
  order by version desc
  limit 1;
$$;

-- Function to get all versions of a resource
create or replace function public.get_resource_versions(p_resource_id uuid)
returns setof public.campus_resources
language sql
security definer
as $$
  select * from public.campus_resources
  where id = p_resource_id
     or parent_resource_id = p_resource_id
  order by version desc;
$$;

-- Function to create new version of a resource
create or replace function public.create_resource_version(
  p_original_id uuid,
  p_new_storage_path text,
  p_new_file_type text,
  p_new_file_size bigint,
  p_new_original_filename text,
  p_extracted_text text default null
)
returns public.campus_resources
language plpgsql
security definer
as $$
declare
  v_original public.campus_resources;
  v_new_version integer;
  v_new_resource public.campus_resources;
begin
  -- Get original resource
  select * into v_original from public.campus_resources where id = p_original_id;
  if not found then
    raise exception 'Original resource not found';
  end if;
  
  -- Get next version number
  select coalesce(max(version), 0) + 1 into v_new_version
  from public.campus_resources
  where parent_resource_id = p_original_id or id = p_original_id;
  
  -- Create new version
  insert into public.campus_resources (
    title, description, department, course_code, academic_level, session,
    category, storage_path, drive_url, visibility, status,
    uploaded_by, file_type, version, parent_resource_id,
    extracted_text, text_extracted_at, file_size, original_filename
  ) values (
    v_original.title, v_original.description, v_original.department,
    v_original.course_code, v_original.academic_level, v_original.session,
    v_original.category, p_new_storage_path, v_original.drive_url,
    v_original.visibility, 'draft', -- New versions start as draft
    v_original.uploaded_by, p_new_file_type, v_new_version, p_original_id,
    p_extracted_text, case when p_extracted_text is not null then now() else null end,
    p_new_file_size, p_new_original_filename
  ) returning * into v_new_resource;
  
  return v_new_resource;
end;
$$;

-- Grant execute permissions
grant execute on function public.get_latest_resource_version(uuid) to authenticated;
grant execute on function public.get_resource_versions(uuid) to authenticated;
grant execute on function public.create_resource_version(uuid, text, text, bigint, text, text) to authenticated;