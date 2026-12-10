import { describe, it, expect } from 'vitest';
import { buildWikiTree, flattenWikiTree, findSiblings } from '@/features/wiki/wikiTree';
import type { WikiPageSummary } from '@/shared/types/wiki';

const p = (id: string, parentId: string | null, order: number, title = id): WikiPageSummary => ({
  id, parentId, order, title, slug: id, updatedAt: '2024-01-01T00:00:00Z',
});

describe('wikiTree', () => {
  it('nests children and sorts siblings by order', () => {
    const tree = buildWikiTree([p('b', null, 1), p('a', null, 0), p('a2', 'a', 1), p('a1', 'a', 0)]);
    expect(tree.map((n) => n.id)).toEqual(['a', 'b']);
    expect(tree[0].children.map((n) => n.id)).toEqual(['a1', 'a2']);
    expect(tree[0].children[0].depth).toBe(1);
  });

  it('treats pages with a missing parent as roots', () => {
    const tree = buildWikiTree([p('x', 'ghost', 0)]);
    expect(tree.map((n) => n.id)).toEqual(['x']);
  });

  it('does not drop pages in a cycle', () => {
    const tree = buildWikiTree([p('a', 'b', 0), p('b', 'a', 0)]);
    expect(flattenWikiTree(tree).map((n) => n.id).sort()).toEqual(['a', 'b']);
  });

  it('flattens depth-first and finds siblings', () => {
    const tree = buildWikiTree([p('a', null, 0), p('a1', 'a', 0), p('b', null, 1)]);
    expect(flattenWikiTree(tree).map((n) => n.id)).toEqual(['a', 'a1', 'b']);
    expect(findSiblings(tree, 'a1')?.map((n) => n.id)).toEqual(['a1']);
    expect(findSiblings(tree, 'zzz')).toBeNull();
  });
});
