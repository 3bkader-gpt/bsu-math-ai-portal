import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { usePortalCatalog } from '@/hooks/usePortalCatalog';

const direct = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ getApiUrl: (url: string) => url }));
vi.mock('@/lib/supabase', () => ({
  getDirectSupabaseSubjects: async () => [],
  getDirectSupabaseLectures: direct,
}));
vi.mock('@/modules/telemetry', () => ({ trackSessionStarted: vi.fn() }));

function deferred() {
  let resolve!: (data: unknown) => void;
  const promise = new Promise<unknown>(done => { resolve = done; });
  return { promise, resolve };
}

const row = (id: number) => ({ id, title: String(id), status: 'completed' });
const cache = new Map<string, string>();
const fallback = vi.fn();
let root: Root;
let renders: ReturnType<typeof usePortalCatalog>[];
const latest = () => renders[renders.length - 1];

function Probe({ id }: { id: number | null }) {
  renders.push(usePortalCatalog(id));
  return null;
}
const render = (id: number | null) => act(async () => {
  root.render(createElement(Probe, { id }));
});

beforeEach(() => {
  renders = [];
  cache.clear();
  direct.mockReset().mockImplementation(() => new Promise(() => {}));
  fallback.mockReset();
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.endsWith('/momentum') ? Promise.resolve({ ok: false }) : fallback(url, init));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => cache.get(key) ?? null,
    setItem: (key: string, value: string) => cache.set(key, value),
  });
  // Node Vitest: the probe renders no host nodes. React only needs an event target.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('window', { HTMLIFrameElement: class {}, location: { protocol: 'https:' } });
  const container = Object.assign(new EventTarget(), {
    nodeType: 1, tagName: 'DIV', ownerDocument: new EventTarget(),
  });
  root = createRoot(container as unknown as HTMLElement);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

it('starts neutral on the server and first client render, then reads only the URL subject', async () => {
  cache.set('bsu_active_subject_id', '11');
  cache.set('bsu_cached_lectures_11', JSON.stringify([row(11)]));
  cache.set('bsu_cached_lectures_1', JSON.stringify([row(1)]));
  const clientWindow = window;
  vi.stubGlobal('window', undefined);
  renderToString(createElement(Probe, { id: null }));
  vi.stubGlobal('window', clientWindow);
  await render(null);
  expect(renders[0].subjectLectures).toEqual([]);
  expect(renders[1].subjectLectures).toEqual([]);
  expect(direct).not.toHaveBeenCalled();
  await render(1);
  expect(direct).toHaveBeenCalledExactlyOnceWith(1);
  expect(latest().displayedLectures).toEqual([row(1)]);
  expect(renders.every(r => r.subjectLectures.every(l => l.id === 1))).toBe(true);
});

it('keeps a cold Knowledge Management link neutral through hydration and renders its response', async () => {
  cache.set('bsu_cached_lectures_11', JSON.stringify([row(11)]));
  const request = deferred();
  direct.mockReturnValueOnce(request.promise);
  renderToString(createElement(Probe, { id: 1 }));
  await render(1);
  expect(renders.every(r => r.isLoadingLectures && !r.displayedLectures.length)).toBe(true);
  await act(async () => request.resolve([row(15)]));
  expect(latest().displayedLectures).toEqual([row(15)]);
  expect(latest().isLoadingLectures).toBe(false);
});

it('clears the previous selection before effects, ignores a late success and accepts an empty result', async () => {
  const old = deferred();
  const next = deferred();
  direct.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
  cache.set('bsu_cached_lectures_11', JSON.stringify([row(11)]));
  await render(11);
  expect(latest().subjectLectures).toEqual([row(11)]);
  await render(1);
  expect(latest().isLoadingLectures).toBe(true);
  await act(async () => next.resolve([]));
  await act(async () => old.resolve([row(99)]));
  expect(renders.filter(r => r.activeSubjectId === 1).every(r => !r.subjectLectures.length)).toBe(true);
  expect(latest().isLoadingLectures).toBe(false);
  expect(latest().lecturesFailed).toBe(false);
  expect(cache.get('bsu_cached_lectures_1')).toBe('[]');
  expect(cache.get('bsu_cached_lectures_11')).toBe(JSON.stringify([row(11)]));
});

it('keeps loading until the fallback body settles and clears cached rows on authoritative empty', async () => {
  cache.set('bsu_cached_lectures_1', JSON.stringify([row(1)]));
  direct.mockRejectedValueOnce(Error('offline'));
  const body = deferred();
  fallback.mockResolvedValueOnce({ ok: true, json: () => body.promise });
  await render(1);
  expect(latest().isLoadingLectures).toBe(true);
  expect(latest().subjectLectures).toEqual([row(1)]);
  await act(async () => body.resolve([]));
  expect(latest().subjectLectures).toEqual([]);
  expect(latest().isLoadingLectures).toBe(false);
  expect(latest().lecturesFailed).toBe(false);
});

it('aborts obsolete fallback requests and rejects late bodies', async () => {
  const body = deferred();
  direct.mockRejectedValueOnce(Error()).mockResolvedValueOnce([row(2)]);
  fallback.mockResolvedValueOnce({ ok: true, json: () => body.promise });
  await render(1);
  await render(2);
  expect(fallback.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => body.resolve([row(1)]));
  expect(latest().subjectLectures).toEqual([row(2)]);
  expect(cache.has('bsu_cached_lectures_1')).toBe(false);
});

it.each([[], [row(1)], [{ ...row(11), subject_id: 11 }]])('preserves only matching cached data on HTTP failure (%j)', async (...entries) => {
  cache.set('bsu_cached_lectures_1', JSON.stringify(entries));
  direct.mockRejectedValueOnce(Error());
  fallback.mockResolvedValueOnce({ ok: false });
  await render(1);
  expect(latest().lecturesFailed).toBe(true);
  expect(latest().isLoadingLectures).toBe(false);
  expect(latest().subjectLectures).toEqual(entries.filter(item => item.id === 1));
  expect(cache.get('bsu_cached_lectures_1')).toBe(JSON.stringify(entries));
});
