import { describe, it, expect } from "vitest";
import {
  collectDescendantIds,
  filterParentCandidates,
  formatId,
} from "@/shared/domain-ui/task/detail/task-detail-utils";
import type { Task } from "@/shared/types/task";

const task = (id: string, parentId: string | null = null, title = id) =>
  ({ id, parentId, title }) as Task;

describe("task-detail-utils", () => {
  it("formatId keeps the last 12 chars of long ids", () => {
    expect(formatId("abc")).toBe("abc");
    expect(formatId("0123456789abcdef0123")).toBe("456789abcdef0123".slice(-12));
  });

  const tasks = [task("a"), task("b", "a"), task("c", "b"), task("d"), task("e", "d")];

  it("collects descendants at any depth", () => {
    expect([...collectDescendantIds(tasks, "a")].sort()).toEqual(["b", "c"]);
    expect(collectDescendantIds(tasks, undefined).size).toBe(0);
  });

  it("offers only top-level tasks that are not the task itself or its descendants", () => {
    expect(filterParentCandidates(tasks, "a", "").map((t) => t.id)).toEqual(["d"]);
    expect(filterParentCandidates(tasks, "d", "").map((t) => t.id)).toEqual(["a"]);
  });

  it("filters by title or id, case-insensitively", () => {
    const list = [task("x1", null, "Alpha"), task("y2", null, "Beta")];
    expect(filterParentCandidates(list, "z", "alp").map((t) => t.id)).toEqual(["x1"]);
    expect(filterParentCandidates(list, "z", "Y2").map((t) => t.id)).toEqual(["y2"]);
  });
});
