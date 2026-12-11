import { describe, it, expect } from "vitest";
import { SPRINT_STATUS_ORDER, sprintDaysLeft } from "@/shared/lib/sprint-display";
import { SprintStatus } from "@/shared/types/sprint";

describe("SPRINT_STATUS_ORDER", () => {
  it("orders active before planned before completed", () => {
    expect(SPRINT_STATUS_ORDER[SprintStatus.ACTIVE]).toBeLessThan(
      SPRINT_STATUS_ORDER[SprintStatus.PLANNED],
    );
    expect(SPRINT_STATUS_ORDER[SprintStatus.PLANNED]).toBeLessThan(
      SPRINT_STATUS_ORDER[SprintStatus.COMPLETED],
    );
  });

  it("defines an order for every SprintStatus value", () => {
    for (const status of Object.values(SprintStatus)) {
      expect(SPRINT_STATUS_ORDER[status]).toBeTypeOf("number");
    }
  });
});

describe("sprintDaysLeft", () => {
  const now = new Date(2024, 0, 10, 15, 30); // 10 Jan 2024, mid-afternoon local

  it("counts calendar days including today", () => {
    expect(sprintDaysLeft("2024-01-14", now)).toBe(5);
    expect(sprintDaysLeft("2024-01-11", now)).toBe(2);
  });

  it("counts a sprint ending today as 1 day left", () => {
    expect(sprintDaysLeft("2024-01-10", now)).toBe(1);
    expect(sprintDaysLeft(new Date(2024, 0, 10, 8, 0).toISOString(), now)).toBe(1);
  });

  it("clamps to 0 once the sprint has ended", () => {
    expect(sprintDaysLeft("2024-01-09", now)).toBe(0);
    expect(sprintDaysLeft("2023-06-01", now)).toBe(0);
  });

  it("returns 0 with no or invalid end date", () => {
    expect(sprintDaysLeft(null, now)).toBe(0);
    expect(sprintDaysLeft(undefined, now)).toBe(0);
    expect(sprintDaysLeft("not-a-date", now)).toBe(0);
  });
});
