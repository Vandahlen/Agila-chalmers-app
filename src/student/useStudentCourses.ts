/**
 * student/useStudentCourses.ts
 *
 * Loads the current courses of the student's programme year. A missing
 * programme is a normal state ('no-programme'), not an error: callers
 * hide course-based content and everything else keeps working.
 */
import { useCallback, useEffect, useState } from 'react';
import { ICourseRepository, ProgrammeGroup, StudentCourse } from './types';

export type StudentCoursesState =
  | { status: 'no-programme' }
  | { status: 'loading' }
  | { status: 'ready'; courses: StudentCourse[] }
  | { status: 'error' };

export function useStudentCourses(
  group: ProgrammeGroup | null,
  repository: ICourseRepository,
): StudentCoursesState & { reload: () => void } {
  const programme = group?.programme ?? null;
  const year = group?.year ?? null;
  const [state, setState] = useState<StudentCoursesState>(
    programme ? { status: 'loading' } : { status: 'no-programme' },
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!programme || year === null) {
      setState({ status: 'no-programme' });
      return;
    }
    // Ignore a slow response for a previous programme (sign-out / switch).
    let current = true;
    setState({ status: 'loading' });
    repository
      .getCourses({ programme, year })
      .then((courses) => current && setState({ status: 'ready', courses }))
      .catch(() => current && setState({ status: 'error' }));
    return () => {
      current = false;
    };
  }, [programme, year, repository, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, reload };
}
