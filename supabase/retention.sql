-- Retention: evaluation answers are deleted two years after they arrive.
-- Free text can mention people even though answers carry no identity, so
-- nothing is kept longer than the kår needs for comparing semesters.
--
-- Run once in the SQL editor, after schema.sql. Safe to re-run: the job
-- is replaced by name. Uses pg_cron (Supabase: Integrations -> Cron).
--
-- Deletes by created_at, which the database sets, not submitted_at,
-- which the phone sends: a wrong phone clock can't keep an answer.

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'delete-old-evaluation-responses',
  '15 3 * * *', -- every night at 03:15 UTC
  $$delete from public.evaluation_responses where created_at < now() - interval '2 years'$$
);

-- Check:   select jobname, schedule, active from cron.job;
-- History: select status, start_time from cron.job_run_details order by start_time desc limit 5;
-- Undo:    select cron.unschedule('delete-old-evaluation-responses');
