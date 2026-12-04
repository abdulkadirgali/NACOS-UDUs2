-- Enhanced homepage sections: testimonials, stats, executive showcase, featured courses
-- Also adds 4D effect configuration fields

alter table public.portal_content
  add column if not exists hero_animation text not null default 'float' check (hero_animation in ('none', 'float', 'parallax', 'particles')),
  add column if not exists hero_background_style text not null default 'gradient' check (hero_background_style in ('gradient', 'image', 'video', 'particles')),
  add column if not exists hero_background_image text,
  add column if not exists stats_section_enabled boolean not null default true,
  add column if not exists stats jsonb not null default '[
    {"label": "Active Students", "value": "2,500+", "icon": "👥"},
    {"label": "Courses Available", "value": "15+", "icon": "📚"},
    {"label": "Executive Leaders", "value": "12", "icon": "🎓"},
    {"label": "Departments", "value": "3", "icon": "🏛️"}
  ]'::jsonb,
  add column if not exists testimonials_section_enabled boolean not null default true,
  add column if not exists testimonials jsonb not null default '[
    {"quote": "The NACOS Digital Campus transformed my learning experience. The structured courses and hands-on labs gave me practical skills I use daily.", "author": "Amina Yusuf", "role": "Software Engineering Student", "department": "Software Engineering", "avatar": ""},
    {"quote": "Being part of the NACOS community opened doors to leadership opportunities and industry connections I never imagined.", "author": "Ibrahim Bello", "role": "Cybersecurity Student", "department": "Cybersecurity", "avatar": ""},
    {"quote": "The Academy courses are perfectly structured for progressive learning. From beginner to advanced, every module builds on the last.", "author": "Fatima Aliyu", "role": "Computer Science Student", "department": "Computer Science", "avatar": ""}
  ]'::jsonb,
  add column if not exists executive_showcase_enabled boolean not null default true,
  add column if not exists executive_showcase_limit integer not null default 4 check (executive_showcase_limit between 1 and 12),
  add column if not exists executive_showcase_layout text not null default 'carousel' check (executive_showcase_layout in ('grid', 'carousel', 'list')),
  add column if not exists featured_courses_section_enabled boolean not null default true,
  add column if not exists featured_courses_limit integer not null default 3 check (featured_courses_limit between 1 and 6),
  add column if not exists four_d_enabled boolean not null default true,
  add column if not exists four_d_intensity integer not null default 5 check (four_d_intensity between 1 and 15);

-- Add indexes for better query performance
create index if not exists idx_portal_content_homepage on public.portal_content (content_type, slug) where content_type = 'page' and slug = 'home';

-- Update the existing homepage record with new defaults if it exists
update public.portal_content
set
  hero_animation = 'float',
  hero_background_style = 'gradient',
  stats_section_enabled = true,
  testimonials_section_enabled = true,
  executive_showcase_enabled = true,
  featured_courses_section_enabled = true,
  four_d_enabled = true,
  four_d_intensity = 5
where content_type = 'page' and slug = 'home';