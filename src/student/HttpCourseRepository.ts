/**
 * student/HttpCourseRepository.ts
 *
 * ICourseRepository over any backend speaking the course contract in
 * docs/backend-contract.md: POST { action: 'courses', group: 'TKDAT-2' }.
 * With the bundled Supabase edge function (in Study-rooms-chalmers-app):
 *
 *   createHttpCourseRepository({
 *     url: `${SUPABASE_URL}/functions/v1/timeedit-study-rooms`,
 *     headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
 *   })
 */
import { ICourseRepository, StudentCourse } from './types';

export function createHttpCourseRepository(opts: {
  url: string;
  headers?: Record<string, string>;
}): ICourseRepository {
  return {
    async getCourses({ programme, year }): Promise<StudentCourse[]> {
      const res = await fetch(opts.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...opts.headers },
        body: JSON.stringify({ action: 'courses', group: `${programme}-${year}` }),
      });
      if (!res.ok) throw new Error(`Course backend failed: ${res.status}`);
      return res.json();
    },
  };
}
