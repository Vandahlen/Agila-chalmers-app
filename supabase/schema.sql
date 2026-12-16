-- Weekly evaluation tables for agila-chalmers-app
-- Matches columns read/written by
-- src/weekly-evaluation/services/SupabaseEvaluationRepository.ts
-- and the Question / EvaluationPayload types in types/evaluation.ts.
-- Safe to re-run.

create table if not exists public.evaluation_questions (
  id uuid primary key default gen_random_uuid(),
  order_index integer not null,
  question_text text not null,
  question_type text not null
    check (question_type in ('scale', 'single_choice', 'text')),
  options text[],          -- single_choice only
  scale_min integer,       -- scale only; app defaults to 1
  scale_max integer,       -- scale only; app defaults to 5
  helper_text text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Anonymized by design: no user id, only aggregate academic context.
create table if not exists public.evaluation_responses (
  id uuid primary key default gen_random_uuid(),
  program text not null,
  study_year integer not null,
  submitted_at timestamptz not null,
  answers jsonb not null,  -- [{ question_id, answer_value }]
  created_at timestamptz not null default now()
);

-- Shape checks on what the public app key may insert. NOT VALID: applies
-- to new rows only, so re-running never fails on existing data.
do $$ begin
  alter table public.evaluation_responses add constraint responses_study_year_check
    check (study_year between 1 and 10) not valid;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.evaluation_responses add constraint responses_program_check
    check (char_length(program) between 1 and 100) not valid;
exception when duplicate_object then null;
end $$;

-- An array of 1-50 answers, at most ~10 kB in total (caps free-text spam).
do $$ begin
  alter table public.evaluation_responses add constraint responses_answers_check
    check (
      jsonb_typeof(answers) = 'array'
      and jsonb_array_length(answers) between 1 and 50
      and octet_length(answers::text) <= 10000
    ) not valid;
exception when duplicate_object then null;
end $$;

alter table public.evaluation_questions enable row level security;
alter table public.evaluation_responses enable row level security;

drop policy if exists "Public can read active questions" on public.evaluation_questions;
drop policy if exists "Public can submit responses" on public.evaluation_responses;

create policy "Public can read active questions"
  on public.evaluation_questions for select
  to anon, authenticated
  using (is_active);

-- True when every answer names an existing question. security definer so
-- it also sees deactivated questions (the app key can't), so answers
-- queued offline before a question was switched off still go through.
-- A deleted question still blocks them: deactivate questions, don't delete.
create or replace function public.answers_match_questions(answers jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from jsonb_array_elements(answers) a
    where not exists (
      select 1 from public.evaluation_questions q
      where q.id::text = a ->> 'question_id'
    )
  );
$$;

-- Insert only: the app key can submit but never read responses back.
-- Read results with the service role (dashboard / SQL editor).
create policy "Public can submit responses"
  on public.evaluation_responses for insert
  to anon, authenticated
  with check (public.answers_match_questions(answers));

-- Starter questions, inserted only into an empty table so re-running never
-- duplicates or overwrites edits. Every question must be answered in the
-- app, so the free-text one asks for something everyone can answer.
insert into public.evaluation_questions
  (order_index, question_text, question_type, options, scale_min, scale_max, helper_text)
select * from (values
  (1, 'Hur har din studievecka varit överlag?', 'scale', null::text[], 1, 5,
      '1 = mycket dålig, 5 = mycket bra'),
  (2, 'Hur har arbetsbelastningen varit den här veckan?', 'scale', null, 1, 5,
      '1 = för låg, 3 = lagom, 5 = för hög'),
  (3, 'Hur många timmar har du studerat utöver schemalagd tid?', 'single_choice',
      array['0–5', '6–10', '11–20', 'Mer än 20'], null, null, null),
  (4, 'Hur mår du just nu?', 'scale', null, 1, 5,
      '1 = mycket dåligt, 5 = mycket bra'),
  (5, 'Vad har varit mest utmanande den här veckan?', 'text', null, null, null,
      'Skriv inget som kan identifiera dig eller någon annan.')
) as q(order_index, question_text, question_type, options, scale_min, scale_max, helper_text)
where not exists (select 1 from public.evaluation_questions);

-- English versions (optional): the app shows them to English users and
-- falls back to Swedish. options_en labels `options` in the same order;
-- answers always store the Swedish option so both languages count together.
alter table public.evaluation_questions add column if not exists question_text_en text;
alter table public.evaluation_questions add column if not exists helper_text_en text;
alter table public.evaluation_questions add column if not exists options_en text[];

-- Translations for the starter questions; only fills empty ones, so
-- re-running never overwrites an edited translation.
update public.evaluation_questions q
set question_text_en = coalesce(q.question_text_en, t.text_en),
    helper_text_en = coalesce(q.helper_text_en, t.helper_en),
    options_en = coalesce(q.options_en, t.options_en)
from (values
  ('Hur har din studievecka varit överlag?', 'How has your study week been overall?',
      '1 = very bad, 5 = very good', null::text[]),
  ('Hur har arbetsbelastningen varit den här veckan?', 'How heavy has the workload been this week?',
      '1 = too light, 3 = about right, 5 = too heavy', null),
  ('Hur många timmar har du studerat utöver schemalagd tid?',
      'How many hours have you studied outside scheduled time?', null,
      array['0–5', '6–10', '11–20', 'More than 20']),
  ('Hur mår du just nu?', 'How are you feeling right now?', '1 = very bad, 5 = very good', null),
  ('Vad har varit mest utmanande den här veckan?', 'What has been most challenging this week?',
      'Don''t write anything that could identify you or anyone else.', null)
) as t(text_sv, text_en, helper_en, options_en)
where q.question_text = t.text_sv;
