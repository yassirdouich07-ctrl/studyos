alter table public.study_activities alter column activity_type set default 'note';
alter table public.study_activities add column if not exists storage_path text;
alter table public.study_activities add column if not exists file_name text;
alter table public.study_activities add column if not exists file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0);
