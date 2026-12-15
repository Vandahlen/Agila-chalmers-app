import { createHttpEvaluationTiming, fallbackDueAt, weekWindow } from './evaluationTiming';

const wed = new Date(2026, 11, 16, 10, 30); // Wednesday 16 Dec, local time

test('weekWindow is Monday 00:00 to next Monday 00:00, local time', () => {
  expect(weekWindow(wed)).toEqual({ from: new Date(2026, 11, 14), to: new Date(2026, 11, 21) });
  // Sunday still belongs to the week that started on Monday
  expect(weekWindow(new Date(2026, 11, 20, 23)).from).toEqual(new Date(2026, 11, 14));
  expect(weekWindow(new Date(2026, 11, 14, 0, 0)).from).toEqual(new Date(2026, 11, 14));
});

test('fallback is Friday 15:00 of the same week', () => {
  expect(fallbackDueAt(wed)).toEqual(new Date(2026, 11, 18, 15));
});

describe('createHttpEvaluationTiming', () => {
  const respond = (r: object) => {
    const fetchMock = jest.fn().mockResolvedValue(r);
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  };
  const timing = createHttpEvaluationTiming({ url: 'https://p/fn', headers: { Authorization: 'Bearer anon' } });
  const group = { programme: 'TKDAT', year: 2 };

  test('due at the end of the last class, asking for this week', async () => {
    const fetchMock = respond({ ok: true, json: async () => ({ end: '2026-12-18T18:00:00.000Z' }) });
    expect(await timing.getDueAt(group, wed)).toEqual(new Date('2026-12-18T18:00:00.000Z'));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      action: 'lastClass',
      group: 'TKDAT-2',
      from: new Date(2026, 11, 14).toISOString(),
      to: new Date(2026, 11, 21).toISOString(),
    });
  });

  test('no classes this week -> skip (null)', async () => {
    respond({ ok: true, json: async () => ({ end: null }) });
    expect(await timing.getDueAt(group, wed)).toBeNull();
  });

  test('unknown group, backend error or offline -> Friday 15:00', async () => {
    respond({ ok: false, status: 404 });
    expect(await timing.getDueAt(group, wed)).toEqual(new Date(2026, 11, 18, 15));
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    expect(await timing.getDueAt(group, wed)).toEqual(new Date(2026, 11, 18, 15));
  });
});
