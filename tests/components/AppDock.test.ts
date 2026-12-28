import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { ref } from "vue";
import AppDock from "@/shared/components/layout/AppDock.vue";
import { ProjectContextKey } from "@/shared/composables/useProject";

describe("AppDock", () => {
  const destinations = (projectId: string | null) =>
    mount(AppDock, {
      global: {
        provide: {
          [ProjectContextKey as symbol]: {
            selectedProjectId: ref(projectId),
            setSelectedProjectId: vi.fn(),
          },
        },
      },
    })
      .findAll("button")
      .map((button) => button.attributes("aria-label") ?? "");

  it("offers the timesheet for a project", () => {
    expect(destinations("p1").some((label) => /timesheet/i.test(label))).toBe(true);
  });

  it("has no timesheet in the personal workspace", () => {
    const labels = destinations(null);
    expect(labels).toHaveLength(6);
    expect(labels.some((label) => /timesheet/i.test(label))).toBe(false);
  });
});
