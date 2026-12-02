-- StudyOS: personal notes and spaced-repetition flashcards
create table if not exists public.study_flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.study_courses(id) on delete set null,
  course_title text,
  front text not null check (char_length(trim(front)) between 1 and 2000),
  back text not null check (char_length(trim(back)) between 1 and 4000),
  repetitions integer not null default 0 check (repetitions >= 0),
  interval_days integer not null default 0 check (interval_days >= 0),
  next_review_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists study_flashcards_user_due_idx on public.study_flashcards(user_id, next_review_at);
alter table public.study_flashcards enable row level security;
drop policy if exists "Users manage own study flashcards" on public.study_flashcards;
create policy "Users manage own study flashcards" on public.study_flashcards
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.study_flashcards to authenticated;

create table if not exists public.study_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.study_courses(id) on delete set null,
  course_title text,
  title text not null check (char_length(trim(title)) between 1 and 180),
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists study_notes_user_updated_idx on public.study_notes(user_id, updated_at desc);
alter table public.study_notes enable row level security;
drop policy if exists "Users manage own study notes" on public.study_notes;
create policy "Users manage own study notes" on public.study_notes
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.study_notes to authenticated;
