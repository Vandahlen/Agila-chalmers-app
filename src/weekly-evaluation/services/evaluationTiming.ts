/**
 * weekly-evaluation/services/evaluationTiming.ts
 *
 * When to show this week's evaluation: after the programme year's last
 * scheduled class, so students answer once the week is actually over.
 *
 *   classes this week      -> the end of the last one
 *   no classes (holidays)  -> null: skip the evaluation this week
 *   lookup failed / unknown group -> Friday 15:00 (FALLBACK_HOUR)
 *
 * The host decides how to notify (push, feed entry): show it once
 * `now >= dueAt`, keyed to the week so it fires once.
 */
import { ProgrammeGroup } from '../../student/types';

export const FALLBACK_HOUR = 15;

export interface IEvaluationTiming {
  /** When this week's evaluation is due, or null to skip this week. */
  getDueAt(group: ProgrammeGroup, now: Date): Promise<Date | null>;
}

/** Monday 00:00 to next Monday 00:00 in the device's time zone. */
export function weekWindow(now: Date): { from: Date; to: Date } {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  const to = new Date(from);
  to.setDate(to.getDate() + 7);
  return { from, to };
}

export function fallbackDueAt(now: Date): Date {
  const friday = weekWindow(now).from;
  friday.setDate(friday.getDate() + 4);
  friday.setHours(FALLBACK_HOUR);
  return friday;
}

/**
 * Over any backend speaking { action: 'lastClass', group, from, to } ->
 * { end: ISO | null } (docs/backend-contract.md), e.g. the
 * timeedit-study-rooms Supabase edge function.
 */
export function createHttpEvaluationTiming(opts: {
  url: string;
  headers?: Record<string, string>;
}): IEvaluationTiming {
  return {
    async getDueAt({ programme, year }, now) {
      const { from, to } = weekWindow(now);
      try {
        const res = await fetch(opts.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...opts.headers },
          body: JSON.stringify({
            action: 'lastClass',
            group: `${programme}-${year}`,
            from: from.toISOString(),
            to: to.toISOString(),
          }),
        });
        if (!res.ok) return fallbackDueAt(now);
        const { end } = (await res.json()) as { end: string | null };
        return end ? new Date(end) : null;
      } catch {
        // Offline or backend down: still ask once this week.
        return fallbackDueAt(now);
      }
    },
  };
}
