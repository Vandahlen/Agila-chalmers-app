# agila: backend contract

What a backend must provide for agila's modules. Supabase
(`SupabaseEvaluationRepository` + `supabase/schema.sql`) is the bundled
implementation. No screen, hook or component imports a backend: the host
passes in objects implementing the interfaces below.

## Weekly evaluation: `IEvaluationRepository`

Defined in `src/weekly-evaluation/types/evaluation.ts` and passed as
`<WeeklyEvaluationScreen repository={...} />`.

### `getQuestions(): Promise<Question[]>`

Returns the **active** questions, sorted by `order_index` ascending.

```json
{
  "id": "q1",
  "order_index": 1,
  "question_text": "Hur stressad har du känt dig den här veckan?",
  "question_type": "scale",
  "scale_min": 1,
  "scale_max": 5,
  "options": ["Bra", "Okej", "Dåligt"],
  "helper_text": "1 = inte alls, 5 = väldigt"
}
```

- `question_type` is one of `scale`, `single_choice` or `text`.
- `options` is for `single_choice` only. `scale_min` and `scale_max` are
  for `scale` only, and default to 1–5.
- `helper_text` is optional.
- Optional English versions: `question_text_en`, `helper_text_en`, and
  `options_en` (labels for `options`, same order). English users see them
  where set and Swedish otherwise. A choice answer always stores the
  Swedish option.
- Throw on failure. The screen shows an error state with a retry.

### `submitEvaluation(payload): Promise<void>`

```json
{
  "notification_id": "n-2026-w36",
  "program": "D",
  "study_year": 2,
  "submitted_at": "2026-09-04T12:00:00.000Z",
  "answers": [{ "question_id": "q1", "answer_value": 4 }]
}
```

- `answer_value` is a number for `scale` questions and a string otherwise.
- Every `question_id` must be an existing question. Reject the whole
  payload otherwise. Don't delete questions that may still have queued
  answers; deactivate them.
- `notification_id` is only for the app's own bookkeeping, such as
  retries. Don't store it next to the answers: if notifications are
  per-student, it would make responses traceable.
- Throw on failure. The app then queues the payload on the device and
  retries it on the next start, so the same payload can arrive more
  than once. If the backend deduplicates, it must do so without storing
  anything that links a response to a student.

### Rules the backend must enforce

- **Anonymous.** Store only `program`, `study_year`, `submitted_at` and
  `answers`. Never a CID, user id, device id or IP address.
- **Insert-only for the app.** The app's credentials can submit
  responses but never read them back. Results are read with admin
  access only.
- **Validate input.** `study_year` must be in a sensible range
  (Supabase uses 1–10), `answers` must be an array of 1–50 answers
  referencing real question ids, and the total size needs a cap
  (Supabase uses 10 kB; the app limits each text answer to 1000
  characters). Reject with an error, but expect the app to retry
  queued payloads, so limits must be loose enough for real answers.
- **Delete after two years.** Responses older than two years (by when
  the backend received them, not the phone's `submitted_at`) are deleted.
  Supabase does this nightly with `supabase/retention.sql`.
- **Limit abuse.** With only a public app key, anyone can submit
  unlimited responses. A backend with student sessions should require
  one for submitting, with a per-student-per-week limit enforced in a
  way that doesn't link back to the stored answers.

## Student courses: `ICourseRepository`

Defined in `src/student/types.ts`, used by `useStudentCourses`. See
`src/student/README.md` for the identity handoff.

### `getCourses(group: { programme, year }): Promise<StudentCourse[]>`

```json
[{ "code": "TDA357", "name": "Databaser" }]
```

Return the current courses of a programme year (e.g. TKDAT year 2).
Throw on failure. Course schedules are public, so no session check is
needed and no CID is sent.

`createHttpCourseRepository` (`src/student/HttpCourseRepository.ts`)
implements this over HTTP:

```
POST { "action": "courses", "group": "TKDAT-2" }
-> 200 [{ "code": "DAT038", "name": "Datastrukturer och algoritmer" }]
```

The bundled backend is the `timeedit-study-rooms` Supabase edge function
in Study-rooms-chalmers-app. It reads the group's TimeEdit bookings for
the next 4 weeks and returns the course instances running today.
Unknown group -> `[]`; malformed group -> `400`; TimeEdit down -> `502`.

**Limit:** this is the programme year's common schedule. Electives the
student takes outside it are missing. A per-student list would need the
student's own registrations: personal data behind a server that checks
the host's session.

## Evaluation timing: `IEvaluationTiming`

Defined in `src/weekly-evaluation/services/evaluationTiming.ts`.
`getDueAt(group, now)` says when to show this week's evaluation: after
the programme year's last class, `null` for a week without classes, and
Friday 15:00 if the lookup fails. The host shows the notification once
`now >= dueAt`, once per week.

`createHttpEvaluationTiming` implements it over HTTP:

```
POST { "action": "lastClass", "group": "TKDAT-2", "from": ISO, "to": ISO }
-> 200 { "end": "2026-12-18T18:00:00.000Z" }   last class ending in the window
-> 200 { "end": null }                         no classes that week
-> 404                                         unknown group (app falls back)
```

`from`/`to` is the week (Monday 00:00 to Monday 00:00, device time).
The bundled backend is the same `timeedit-study-rooms` edge function.
