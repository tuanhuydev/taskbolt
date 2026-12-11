import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getWikiPages,
  getWikiPageById,
  getWikiPageBySlug,
  createWikiPage,
  updateWikiPage,
  moveWikiPage,
  deleteWikiPage,
  WikiVersionConflictError,
} from '@/shared/services/wiki.service';
import { mockApiClient } from '../mocks/shell-services';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
const lastCall = () => vi.mocked(mockApiClient.request).mock.calls.at(-1)!;

describe('wiki.service', () => {
  beforeEach(() => vi.mocked(mockApiClient.request).mockReset());

  it('getWikiPages GETs /wiki?projectId=', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok([{ id: 'p1' }]));
    expect(await getWikiPages(mockApiClient, 'proj 1')).toEqual([{ id: 'p1' }]);
    const [url, opts] = lastCall();
    expect(url).toMatch(/\/wiki\?projectId=proj%201$/);
    expect(opts?.method).toBe('GET');
  });

  it('getWikiPageById GETs /wiki/:id', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok({ id: 'p1' }));
    await getWikiPageById(mockApiClient, 'p1');
    expect(lastCall()[0]).toMatch(/\/wiki\/p1$/);
  });

  it('getWikiPageBySlug GETs /wiki/by-slug with projectId and slug', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok({ id: 'p1' }));
    await getWikiPageBySlug(mockApiClient, 'proj-1', 'hello');
    expect(lastCall()[0]).toMatch(/\/wiki\/by-slug\?projectId=proj-1&slug=hello$/);
  });

  it('createWikiPage POSTs the payload', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok({ id: 'p1' }));
    await createWikiPage(mockApiClient, { projectId: 'proj-1', title: 'T', parentId: null });
    const [url, opts] = lastCall();
    expect(url).toMatch(/\/wiki$/);
    expect(opts?.method).toBe('POST');
    expect(JSON.parse(opts?.body as string)).toEqual({ projectId: 'proj-1', title: 'T', parentId: null });
  });

  it('updateWikiPage PATCHes with version', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok({ id: 'p1' }));
    await updateWikiPage(mockApiClient, 'p1', { version: 3, title: 'New' });
    const [url, opts] = lastCall();
    expect(url).toMatch(/\/wiki\/p1$/);
    expect(opts?.method).toBe('PATCH');
    expect(JSON.parse(opts?.body as string)).toEqual({ version: 3, title: 'New' });
  });

  it('updateWikiPage throws WikiVersionConflictError on 409', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce({ ok: false, status: 409 } as Response);
    await expect(updateWikiPage(mockApiClient, 'p1', { version: 1 })).rejects.toBeInstanceOf(
      WikiVersionConflictError,
    );
  });

  it('moveWikiPage POSTs /wiki/:id/move', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok({ id: 'p1' }));
    await moveWikiPage(mockApiClient, 'p1', { parentId: null, order: 2 });
    const [url, opts] = lastCall();
    expect(url).toMatch(/\/wiki\/p1\/move$/);
    expect(opts?.method).toBe('POST');
    expect(JSON.parse(opts?.body as string)).toEqual({ parentId: null, order: 2 });
  });

  it('deleteWikiPage DELETEs /wiki/:id', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(ok({ message: 'ok' }));
    expect(await deleteWikiPage(mockApiClient, 'p1')).toEqual({ message: 'ok' });
    expect(lastCall()[1]?.method).toBe('DELETE');
  });

  it('throws on non-ok responses', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce({ ok: false, status: 500 } as Response);
    await expect(getWikiPages(mockApiClient, 'p')).rejects.toThrow('500');
  });
});
