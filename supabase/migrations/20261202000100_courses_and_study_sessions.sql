-- StudyOS: real course catalog and recorded study sessions
create table if not exists public.study_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject text,
  semester text,
  color text not null default 'teal',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.study_courses enable row level security;
create policy "Users manage own study courses" on public.study_courses for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.study_courses to authenticated;

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.study_courses(id) on delete set null,
  course_title text,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_seconds integer not null check (duration_seconds > 0 and duration_seconds <= 86400),
  notes text,
  created_at timestamptz not null default now()
);
alter table public.study_sessions enable row level security;
create policy "Users manage own study sessions" on public.study_sessions for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.study_sessions to authenticated;
