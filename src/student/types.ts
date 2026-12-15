/**
 * student/types.ts
 *
 * The contract between the Kårappen host app and agila for "who is the
 * student". See student/README.md for the design and the rules around it.
 */

/**
 * The signed-in student, handed to agila by the host as a prop.
 * `null` means the host has no signed-in student (or couldn't read one).
 *
 * An object rather than a bare string so the host can later add an auth
 * token here without changing every call site.
 */
export interface StudentIdentity {
  /** Chalmers ID (CID), e.g. "jakobah". Never stored or submitted. */
  cid: string;
}

export interface StudentCourse {
  /** Course code, e.g. "TDA357". */
  code: string;
  name: string;
}

/**
 * The student's programme and year, e.g. { programme: 'TKDAT', year: 2 }
 * (Datateknik, year 2). Host-provided, like `studentContext`.
 */
export interface ProgrammeGroup {
  /** Chalmers programme code, e.g. "TKDAT". */
  programme: string;
  year: number;
}

/**
 * Looks up the current courses of a programme year. Keyed on the
 * programme group, not the CID: course schedules are public, so the
 * lookup needs no personal data. Same swappable-repository pattern as
 * IEvaluationRepository; see docs/backend-contract.md.
 */
export interface ICourseRepository {
  getCourses(group: ProgrammeGroup): Promise<StudentCourse[]>;
}
