# Integrating the modules into Kårappen

One page for the team embedding the three feature modules in the main
Kårappen app. Each module is its own React Native package and repository:

| Module | Repository | What the student sees |
|---|---|---|
| Study rooms | `Study-rooms-chalmers-app` | Free group rooms and open areas, live from TimeEdit |
| Weekly evaluation | `agila-chalmers-app` | An anonymous check-in after the week's last class |
| Job market | `Arbetsmarknadsportal-chalmers-app` | Theses, jobs, mentorships and events for the student's programme |

The kår's web dashboard, `chalmers-admin` (in the job market repository),
manages listings and the evaluation.

## What every module needs

- **kar-ui-kit**, the shared design system: `ThemeProvider` (pass your own
  `section`) and `ChalmersBackground` around each module.
- **Native dependencies** the host installs once: `react-native-svg`,
  `react-native-safe-area-context`, `@react-native-async-storage/async-storage`.
  The job market also needs `@react-navigation/native`,
  `@react-navigation/native-stack`, `react-native-screens` and
  `react-native-url-polyfill`.
- **A `SafeAreaProvider`** at the root of the host app.
- **Android permission `VIBRATE`** in the host's `AndroidManifest.xml`. The
  evaluation vibrates briefly when an answer is picked; without the
  permission Android refuses and the app shows an error.
- **Language:** pass Kårappen's language (`'sv'` or `'en'`) as `lang` to
  each module's provider (or to the job market's `App`). The module then
  follows it. Without it, each module keeps its own setting, Swedish by
  default.
- **Settings** through `react-native-dotenv` (`@env`): `SUPABASE_URL` and
  `SUPABASE_ANON_KEY` (study rooms, evaluation), `API_URL` and `API_KEY`
  (job market: the same Supabase project). Only the public anon key goes in
  the app. The TimeEdit key and the service-role key never do.

## Study rooms

```tsx
<I18nProvider lang={kårappenLang}>  {/* from the module's i18n/I18nContext */}
  <StudyRoomsScreen
    repository={createTimeEditStudyRoomRepository(
      createHttpTimeEditLoaders({
        url: `${SUPABASE_URL}/functions/v1/timeedit-study-rooms`,
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      }),
    )}
    programme={{ programme: 'TKDAT', year: 2 }}  // optional: sorts nearby rooms first
  />
</I18nProvider>
```

Working example: `example/ExampleUsage.tsx`.

## Weekly evaluation

The module is a screen plus the pieces to decide when to show it. The host
owns the notification:

1. **When:** `createHttpEvaluationTiming({ url, headers }).getDueAt({ programme: 'TKDAT', year: 2 }, now)`
   gives the end of the programme year's last class this week. It returns
   `null` in a week without classes (skip that week) and Friday 15:00 if the
   lookup fails. Show the notification once `now >= dueAt`, once per week.
2. **Screen:**

   ```tsx
   <I18nProvider lang={kårappenLang}>  {/* from src/weekly-evaluation/i18n/I18nContext */}
     <WeeklyEvaluationScreen
       repository={createSupabaseEvaluationRepository(postgrest)}  // postgrest from src/config/supabase
       notificationId={id}
       studentContext={{ program: 'TKDAT', study_year: 2 }}
       onEvaluationFinished={(id) => markDone(id)}
       onCancel={() => goBack()}
     />
   </I18nProvider>
   ```

   `EvaluationIntroCard` is the optional explainer shown before the
   survey. Answers that fail to send are queued on the phone and retried
   on the next start.
3. **Courses (optional):** `createHttpCourseRepository({ url, headers })`
   and `useStudentCourses` give the programme year's current courses.

**Don't copy `App.tsx`.** It is a demo stand-in for Kårappen: a hard-coded
notification, a fixed student and its own language toggle.

## Job market

```tsx
<App program="D" lang={kårappenLang} />  // programme code; omit it when nobody is signed in
```

`App` brings its own providers and navigation stack (feed → detail).
`repository` is optional and defaults to Supabase.

## Backend

Everything runs on one Supabase project:

- **Tables:** `listings`, `listing_admins` and the `media` storage bucket
  (job market); `evaluation_questions` and `evaluation_responses` (evaluation).
- **Edge function** `timeedit-study-rooms` (in the study rooms repository).
  It holds the TimeEdit key as a secret and answers the rooms, bookings,
  open areas, courses, programme buildings and last-class actions for all
  three modules.
- **Rules** live in the database, not the app: the public sees published,
  current listings only; only listed admins write; evaluation answers must
  match real questions, carry no identity and are deleted after two years.

### Setup, once

1. In the SQL editor, run `supabase/schema.sql` from the job market and
   evaluation repositories, then the job market's `supabase/evaluation-admin.sql`
   and the evaluation's `supabase/retention.sql` (deletes answers after two years).
2. Add admins as the job market README describes (dashboard user + one
   `insert` into `listing_admins`).
3. Set the edge function's secrets and deploy it, as the study rooms README
   describes.

### Another backend

Each module talks to an interface, so Kårappen can bring its own backend
without changing the screens: `IStudyRoomRepository`,
`IEvaluationRepository`, `ICourseRepository`, `IEvaluationTiming` and
`IListingsRepository`. Each repository's `docs/backend-contract.md` lists
every call, field and rule a replacement must provide. `chalmers-admin` is
written directly against Supabase and would be replaced, not adapted.

## Known gaps for the host

- **Programme formats differ.** Study rooms and the evaluation's timing use
  the TimeEdit programme code and year (`TKDAT`, `2`). The job market uses
  the programme code on its listings (`D`, `IT`). The host maps the
  student's profile to both.
- **The job market owns its navigation.** `App` creates its own
  `NavigationContainer`. Inside Kårappen's navigator it must be wrapped in
  React Navigation's `NavigationIndependentTree`, or its two screens
  registered in Kårappen's own stack.
