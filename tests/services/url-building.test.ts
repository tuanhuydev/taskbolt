import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getProjects, getProjectById } from '@/shared/services/project.service';
import { getTasks, updateTask } from '@/shared/services/task.service';
import { getComments, deleteComment } from '@/shared/services/comment.service';
import { getRoles } from '@/shared/services/role.service';
import { deleteWikiPage } from '@/shared/services/wiki.service';
import { mockApiClient } from '../mocks/shell-services';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
const lastUrl = () => String(vi.mocked(mockApiClient.request).mock.calls.at(-1)![0]);

describe('service URL building', () => {
  beforeEach(() => vi.mocked(mockApiClient.request).mockReset());

  it('encodes path ids', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValue(ok({}));
    await getProjectById(mockApiClient, 'a/b c');
    expect(lastUrl()).toMatch(/\/projects\/a%2Fb%20c$/);
    await deleteWikiPage(mockApiClient, '../x');
    expect(lastUrl()).toMatch(/\/wiki\/\.\.%2Fx$/);
    await deleteComment(mockApiClient, 'c?1');
    expect(lastUrl()).toMatch(/\/comment\/c%3F1$/);
    await updateTask(mockApiClient, 't#1', {} as never).catch(() => {});
    expect(lastUrl()).toMatch(/\/tasks\/t%231$/);
  });

  it('drops null/undefined filter values', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValue(ok({ projects: [], tasks: [] }));
    await getProjects(mockApiClient, { status: undefined, name: 'x' }).catch(() => {});
    expect(lastUrl()).toMatch(/\/projects\?name=x$/);
    await getTasks(mockApiClient, { sprintId: null, projectId: 'p1' }).catch(() => {});
    expect(lastUrl()).toMatch(/\/tasks\?projectId=p1$/);
    await getComments(mockApiClient, { taskId: undefined }).catch(() => {});
    expect(lastUrl()).toMatch(/\/comment$/);
  });

  it('encodes the roles tenantId', async () => {
    vi.mocked(mockApiClient.request).mockResolvedValue(ok([]));
    await getRoles(mockApiClient, 't&1');
    expect(lastUrl()).toMatch(/\/roles\?tenantId=t%261$/);
  });
});
