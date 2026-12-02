
drop policy if exists "Users can insert their own study activities" on public.study_activities;
create policy "Users can insert their own study activities"
  on public.study_activities for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      course_id is null
      or exists (
        select 1 from public.study_courses c
        where c.id = course_id and c.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can update their own study activities" on public.study_activities;
create policy "Users can update their own study activities"
  on public.study_activities for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      course_id is null
      or exists (
        select 1 from public.study_courses c
        where c.id = course_id and c.user_id = (select auth.uid())
      )
    )
  );
