-- CBT Question Enhancements: LLM Integration, Better Distractors, Question Tagging

-- Add metadata columns to cbt_questions for tagging
alter table public.cbt_questions
  add column if not exists topic text check (length(trim(topic)) <= 120),
  add column if not exists difficulty text check (difficulty in ('easy', 'medium', 'hard')),
  add column if not exists bloom_level text check (bloom_level in ('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create')),
  add column if not exists learning_objective text check (length(trim(learning_objective)) <= 500),
  add column if not exists generation_method text check (generation_method in ('template', 'llm', 'hybrid')) default 'template',
  add column if not exists generation_model text check (length(generation_model) <= 100),
  add column if not exists quality_score numeric check (quality_score >= 0 and quality_score <= 1),
  add column if not exists source_excerpt text check (length(source_excerpt) <= 2000);

-- Add index for filtering by topic/difficulty
create index if not exists idx_cbt_questions_topic_difficulty on public.cbt_questions(topic, difficulty);
create index if not exists idx_cbt_questions_generation_method on public.cbt_questions(generation_method);

-- Create table for LLM provider configurations (admin-managed)
create table if not exists public.cbt_llm_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 2 and 60),
  provider_type text not null check (provider_type in ('openai', 'azure_openai', 'anthropic', 'local', 'custom')),
  api_endpoint text check (length(api_endpoint) <= 500),
  model_name text not null check (length(model_name) <= 100),
  api_key_encrypted text, -- encrypted at rest
  is_active boolean not null default true,
  is_default boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cbt_llm_providers enable row level security;
grant select, insert, update on public.cbt_llm_providers to authenticated;

-- Only Super Admins can manage LLM providers
drop policy if exists "Super Admins manage LLM providers" on public.cbt_llm_providers;
create policy "Super Admins manage LLM providers"
  on public.cbt_llm_providers for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  )
  with check (
    public.has_portal_role('Super Admin')
    and created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  );

-- Create table for question generation prompts (versioned)
create table if not exists public.cbt_generation_prompts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 2 and 100),
  description text check (length(description) <= 1000),
  system_prompt text not null check (length(system_prompt) <= 8000),
  user_prompt_template text not null check (length(user_prompt_template) <= 8000),
  supported_question_types text[] not null default array['multiple_choice'],
  default_parameters jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  version integer not null default 1,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cbt_generation_prompts enable row level security;
grant select, insert, update on public.cbt_generation_prompts to authenticated;

drop policy if exists "Super Admins manage generation prompts" on public.cbt_generation_prompts;
create policy "Super Admins manage generation prompts"
  on public.cbt_generation_prompts for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  )
  with check (
    public.has_portal_role('Super Admin')
    and created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  );

-- Create table for generation jobs (async processing)
create table if not exists public.cbt_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid references public.cbt_assessments(id) on delete set null,
  source_resource_id uuid not null references public.campus_resources(id) on delete restrict,
  provider_id uuid references public.cbt_llm_providers(id) on delete set null,
  prompt_id uuid references public.cbt_generation_prompts(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  input_text text not null check (length(input_text) <= 500000),
  parameters jsonb not null default '{}'::jsonb,
  result jsonb,
  error_message text,
  progress integer not null default 0 check (progress between 0 and 100),
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.cbt_generation_jobs enable row level security;
grant select, insert, update on public.cbt_generation_jobs to authenticated;

drop policy if exists "Super Admins manage generation jobs" on public.cbt_llm_providers;
create policy "Super Admins manage generation jobs"
  on public.cbt_generation_jobs for all to authenticated
  using (
    public.has_portal_role('Super Admin')
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  )
  with check (
    public.has_portal_role('Super Admin')
    and created_by = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  );

-- Insert default generation prompt
insert into public.cbt_generation_prompts (name, description, system_prompt, user_prompt_template, supported_question_types, default_parameters, created_by)
values (
  'Standard MCQ Generator',
  'Generates high-quality multiple choice questions with good distractors',
  'You are an expert educational assessment designer. Create clear, fair, and pedagogically sound multiple-choice questions from the provided source text. Each question must test a specific concept or fact from the text. Distractors should be plausible but clearly incorrect to a knowledgeable student. Avoid trick questions, negative phrasing, or "all of the above" options.',
  'Source text:\n{{source_text}}\n\nGenerate {{num_questions}} multiple-choice questions. For each question, provide:\n1. The question stem (clear, concise)\n2. Four options (A, B, C, D) with exactly one correct answer\n3. The correct option index (0-3)\n4. A brief explanation of why the correct answer is right and why each distractor is wrong\n5. Topic/category for the question\n6. Difficulty level (easy/medium/hard)\n7. Bloom''s taxonomy level (remember/understand/apply/analyze/evaluate/create)\n8. Learning objective\n\nReturn as JSON array with this structure:\n[\n  {\n    "prompt": "Question text here?",\n    "options": ["Option A", "Option B", "Option C", "Option D"],\n    "correctOption": 0,\n    "explanation": "Explanation text",\n    "topic": "Topic name",\n    "difficulty": "medium",\n    "bloomLevel": "understand",\n    "learningObjective": "Student will be able to..."\n  }\n]',
  array['multiple_choice'],
  '{"temperature": 0.3, "max_tokens": 4000}'::jsonb,
  (select id from auth.users limit 1)
) on conflict (name) do nothing;

-- Function to get default LLM provider
create or replace function public.get_default_cbt_llm_provider()
returns public.cbt_llm_providers
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.cbt_llm_providers
  where is_active and is_default
  limit 1;
$$;

revoke all on function public.get_default_cbt_llm_provider() from public;
grant execute on function public.get_default_cbt_llm_provider() to authenticated;

-- Function to get active generation prompt
create or replace function public.get_active_cbt_generation_prompt(prompt_name text default 'Standard MCQ Generator')
returns public.cbt_generation_prompts
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.cbt_generation_prompts
  where name = prompt_name and is_active
  limit 1;
$$;

revoke all on function public.get_active_cbt_generation_prompt(text) from public;
grant execute on function public.get_active_cbt_generation_prompt(text) to authenticated;

-- Function to create a generation job
create or replace function public.create_cbt_generation_job(
  p_source_resource_id uuid,
  p_provider_id uuid default null,
  p_prompt_id uuid default null,
  p_parameters jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_id uuid;
  v_resource public.campus_resources%rowtype;
  v_provider public.cbt_llm_providers%rowtype;
  v_prompt public.cbt_generation_prompts%rowtype;
  v_input_text text;
begin
  -- Verify permissions
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active') then
    raise exception 'Only an active Super Admin may create CBT generation jobs';
  end if;

  -- Get source resource
  select * into v_resource
  from public.campus_resources
  where id = p_source_resource_id;
  if not found then
    raise exception 'Source resource not found';
  end if;

  -- Get provider (use default if not specified)
  if p_provider_id is not null then
    select * into v_provider from public.cbt_llm_providers where id = p_provider_id and is_active;
    if not found then
      raise exception 'LLM provider not found or inactive';
    end if;
  else
    select * into v_provider from public.get_default_cbt_llm_provider();
    if not found then
      raise exception 'No default LLM provider configured';
    end if;
  end if;

  -- Get prompt (use default if not specified)
  if p_prompt_id is not null then
    select * into v_prompt from public.cbt_generation_prompts where id = p_prompt_id and is_active;
    if not found then
      raise exception 'Generation prompt not found or inactive';
    end if;
  else
    select * into v_prompt from public.get_active_cbt_generation_prompt();
    if not found then
      raise exception 'No active generation prompt found';
    end if;
  end if;

  -- Create job record
  insert into public.cbt_generation_jobs (
    source_resource_id,
    provider_id,
    prompt_id,
    parameters,
    input_text,
    created_by
  ) values (
    p_source_resource_id,
    v_provider.id,
    v_prompt.id,
    p_parameters,
    '', -- Will be filled when job starts processing
    auth.uid()
  ) returning id into v_job_id;

  return v_job_id;
end;
$$;

revoke all on function public.create_cbt_generation_job(uuid, uuid, uuid, jsonb) from public;
grant execute on function public.create_cbt_generation_job(uuid, uuid, uuid, jsonb) to authenticated;

-- Function to update generation job progress
create or replace function public.update_cbt_generation_job(
  p_job_id uuid,
  p_status text,
  p_progress integer default null,
  p_result jsonb default null,
  p_error_message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.cbt_generation_jobs%rowtype;
begin
  if auth.uid() is null
     or not public.has_portal_role('Super Admin')
     or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active') then
    raise exception 'Only an active Super Admin may update CBT generation jobs';
  end if;

  select * into v_job from public.cbt_generation_jobs where id = p_job_id for update;
  if not found then
    raise exception 'Generation job not found';
  end if;

  update public.cbt_generation_jobs
  set status = p_status,
      progress = coalesce(p_progress, progress),
      result = coalesce(p_result, result),
      error_message = p_error_message,
      started_at = case when p_status = 'processing' and started_at is null then now() else started_at end,
      completed_at = case when p_status in ('completed', 'failed', 'cancelled') then now() else completed_at end
  where id = p_job_id;
end;
$$;

revoke all on function public.update_cbt_generation_job(uuid, text, integer, jsonb, text) from public;
grant execute on function public.update_cbt_generation_job(uuid, text, integer, jsonb, text) to authenticated;

-- Audit trigger for generation jobs
create or replace function public.audit_cbt_generation_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.security_events (actor_id, action, target_type, target_id, outcome, metadata)
    values (
      auth.uid(),
      case
        when tg_op = 'INSERT' then 'cbt.generation_job_created'
        when new.status = 'processing' then 'cbt.generation_job_started'
        when new.status = 'completed' then 'cbt.generation_job_completed'
        when new.status = 'failed' then 'cbt.generation_job_failed'
        when new.status = 'cancelled' then 'cbt.generation_job_cancelled'
        else 'cbt.generation_job_updated'
      end,
      'cbt_generation_job',
      new.id::text,
      case when new.status = 'failed' then 'failure' else 'success' end,
      jsonb_build_object(
        'status', new.status,
        'progress', new.progress,
        'source_resource_id', new.source_resource_id,
        'provider_id', new.provider_id
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists cbt_generation_jobs_audit on public.cbt_generation_jobs;
create trigger cbt_generation_jobs_audit
after insert or update on public.cbt_generation_jobs
for each row execute function public.audit_cbt_generation_job();

-- Update admin_save_cbt_draft to support new columns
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
  if jsonb_typeof(question_data) <> 'array' or jsonb_array_length(question_data) < 5 or jsonb_array_length(question_data) > 40 then
    raise exception 'A CBT draft needs between 5 and 40 questions';
  end if;

  insert into public.cbt_assessments (title, description, source_resource_id, duration_minutes, status, created_by)
  values (trim(assessment_title), coalesce(trim(assessment_description), ''), source_resource_id, duration_minutes, 'draft', auth.uid())
  returning id into assessment_id;

  for item in select * from jsonb_array_elements(question_data)
  loop
    question_index := question_index + 1;
    correct_index := (item->>'correctOption')::int;
    if correct_index is null or correct_index < 0 or correct_index > 3 then
      raise exception 'Question % has an invalid correctOption', question_index;
    end if;
    if jsonb_typeof(item->'options') <> 'array' or jsonb_array_length(item->'options') <> 4 then
      raise exception 'Question % must have exactly four options', question_index;
    end if;

    insert into public.cbt_questions (
      assessment_id,
      position,
      prompt,
      options,
      topic,
      difficulty,
      bloom_level,
      learning_objective,
      generation_method,
      generation_model,
      quality_score,
      source_excerpt
    ) values (
      assessment_id,
      question_index,
      trim(item->>'prompt'),
      item->'options',
      nullif(trim(item->>'topic'), ''),
      nullif(item->>'difficulty', ''),
      nullif(item->>'bloomLevel', ''),
      nullif(trim(item->>'learningObjective'), ''),
      coalesce(nullif(item->>'generationMethod', ''), 'template'),
      nullif(item->>'generationModel', ''),
      (item->>'qualityScore')::numeric,
      nullif(trim(item->>'sourceExcerpt'), '')
    ) returning id into question_id;

    insert into public.cbt_answer_keys (question_id, correct_option)
    values (question_id, correct_index);
  end loop;

  return assessment_id;
end;
$$;

revoke all on function public.admin_save_cbt_draft(text, text, uuid, smallint, jsonb) from public;
grant execute on function public.admin_save_cbt_draft(text, text, uuid, smallint, jsonb) to authenticated;