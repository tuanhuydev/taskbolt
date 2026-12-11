import type { WikiPageSummary } from "@/shared/types/wiki";

export interface WikiTreeNode extends WikiPageSummary {
  children: WikiTreeNode[];
  depth: number;
}

const byOrder = (a: WikiPageSummary, b: WikiPageSummary) =>
  a.order - b.order || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

/**
 * Builds a nested tree from the flat page list. Siblings are sorted by
 * `order`. Pages whose parent is missing from the list (or that sit in a
 * cycle) are surfaced as roots rather than dropped.
 */
export function buildWikiTree(pages: WikiPageSummary[]): WikiTreeNode[] {
  const nodes = new Map<string, WikiTreeNode>();
  for (const page of pages) nodes.set(page.id, { ...page, children: [], depth: 0 });

  const isAncestor = (candidate: WikiTreeNode, of: WikiTreeNode): boolean => {
    for (let cur: WikiTreeNode | undefined = of; cur; ) {
      if (cur === candidate) return true;
      cur = cur.parentId ? nodes.get(cur.parentId) : undefined;
      if (cur === of) return false;
    }
    return false;
  };

  const roots: WikiTreeNode[] = [];
  const attached = new Set<string>();
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    // Missing parent, self-parent or a cycle: surface as a root.
    if (parent && !isAncestor(node, parent)) {
      parent.children.push(node);
      attached.add(node.id);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (list: WikiTreeNode[], depth: number) => {
    list.sort(byOrder);
    for (const node of list) {
      node.depth = depth;
      sortTree(node.children, depth + 1);
    }
  };
  sortTree(roots, 0);
  return roots;
}

/** Depth-first flattening in display order. */
export function flattenWikiTree(tree: WikiTreeNode[]): WikiTreeNode[] {
  const out: WikiTreeNode[] = [];
  const walk = (list: WikiTreeNode[]) => {
    for (const node of list) {
      out.push(node);
      walk(node.children);
    }
  };
  walk(tree);
  return out;
}

/** Siblings of `id` (including itself) in display order, or null if unknown. */
export function findSiblings(tree: WikiTreeNode[], id: string): WikiTreeNode[] | null {
  if (tree.some((n) => n.id === id)) return tree;
  for (const node of tree) {
    const found = findSiblings(node.children, id);
    if (found) return found;
  }
  return null;
}
