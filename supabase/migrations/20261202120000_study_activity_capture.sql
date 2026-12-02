create table if not exists public.study_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_app text not null default 'Other'
    check (source_app in ('ChatGPT','Claude','Gemini','NotebookLM','Browser','Other')),
  activity_type text not null default 'study_note'
    check (activity_type in ('conversation','summary','research','note','document_link','question','other')),
  capture_method text not null default 'manual'
    check (capture_method in ('share','manual','import')),
  title text not null check (char_length(title) between 1 and 240),
  content text not null default '' check (char_length(content) <= 100000),
  source_url text,
  course_id uuid references public.study_courses(id) on delete set null,
  course_title text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists study_activities_user_created_idx
  on public.study_activities (user_id, created_at desc);
create index if not exists study_activities_user_course_idx
  on public.study_activities (user_id, course_id, occurred_at desc);

alter table public.study_activities enable row level security;

drop policy if exists "Users can view their own study activities" on public.study_activities;
create policy "Users can view their own study activities"
  on public.study_activities for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own study activities" on public.study_activities;
create policy "Users can insert their own study activities"
  on public.study_activities for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own study activities" on public.study_activities;
create policy "Users can update their own study activities"
  on public.study_activities for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own study activities" on public.study_activities;
create policy "Users can delete their own study activities"
  on public.study_activities for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.study_activities to authenticated;
