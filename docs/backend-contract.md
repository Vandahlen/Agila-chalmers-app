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
- **Limit abuse.** With only a public app key, anyone can submit
  unlimited responses. A backend with student sessions should require
  one for submitting, with a per-student-per-week limit enforced in a
  way that doesn't link back to the stored answers.

## Student courses: `ICourseRepository`

Defined in `src/student/types.ts`, used by `useStudentCourses`. See
`src/student/README.md` for the identity handoff.

### `getCourses(student: { cid }): Promise<StudentCourse[]>`

```json
[{ "code": "TDA357", "name": "Databaser" }]
```

Return the student's current courses. Throw on failure.

### Rules the backend must enforce

- **Students see only their own courses.** The backend must check that
  the caller's session belongs to `cid`. An endpoint that returns any
  student's courses for a bare CID leaks everyone's enrolments. Add the
  host's session token to `StudentIdentity` when this is built.
- **The CID is never stored** by agila or sent along with evaluations.
