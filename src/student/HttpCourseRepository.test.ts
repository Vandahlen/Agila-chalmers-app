import { createHttpCourseRepository } from './HttpCourseRepository';

test('posts the programme group code and throws on errors', async () => {
  const courses = [{ code: 'DAT038', name: 'Datastrukturer och algoritmer' }];
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => courses })
    .mockResolvedValueOnce({ ok: false, status: 502 });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  const repo = createHttpCourseRepository({ url: 'https://p/fn', headers: { Authorization: 'Bearer anon' } });

  expect(await repo.getCourses({ programme: 'TKDAT', year: 2 })).toEqual(courses);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe('https://p/fn');
  expect(init.headers.Authorization).toBe('Bearer anon');
  expect(JSON.parse(init.body)).toEqual({ action: 'courses', group: 'TKDAT-2' });

  await expect(repo.getCourses({ programme: 'TKDAT', year: 2 })).rejects.toThrow('502');
});
