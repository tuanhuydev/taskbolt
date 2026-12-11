import type { Task } from "@/shared/types/task";

const EXPECTED_ID_LENGTH = 12;

/** Last 12 chars of a task id, as shown in subtask rows and the parent picker. */
export function formatId(taskId: string): string {
  if (taskId.length > EXPECTED_ID_LENGTH) {
    return taskId.slice(taskId.length - EXPECTED_ID_LENGTH);
  }
  return taskId;
}

/** Ids of every task nested (at any depth) under `rootId`. */
export function collectDescendantIds(tasks: Task[], rootId: string | undefined): Set<string> {
  if (!rootId) return new Set<string>();

  const childrenByParent: Record<string, string[]> = {};
  for (const task of tasks) {
    if (!task.parentId) continue;
    if (!childrenByParent[task.parentId]) {
      childrenByParent[task.parentId] = [];
    }
    childrenByParent[task.parentId].push(task.id);
  }

  const visited = new Set<string>();
  const stack = [...(childrenByParent[rootId] ?? [])];

  while (stack.length > 0) {
    const nextId = stack.pop();
    if (!nextId || visited.has(nextId)) continue;

    visited.add(nextId);
    const children = childrenByParent[nextId] ?? [];
    for (const childId of children) {
      if (!visited.has(childId)) {
        stack.push(childId);
      }
    }
  }

  return visited;
}

/** Tasks that may become `current`'s parent: top-level, not itself, not a descendant. */
export function filterParentCandidates(
  tasks: Task[],
  currentTaskId: string | undefined,
  query: string,
): Task[] {
  const descendants = collectDescendantIds(tasks, currentTaskId);
  const needle = query.trim().toLowerCase();

  return tasks.filter((candidate) => {
    if (candidate.id === currentTaskId) return false;
    if (descendants.has(candidate.id)) return false;
    if (candidate.parentId) return false;

    if (!needle) return true;

    return (
      candidate.title.toLowerCase().includes(needle) ||
      candidate.id.toLowerCase().includes(needle)
    );
  });
}
