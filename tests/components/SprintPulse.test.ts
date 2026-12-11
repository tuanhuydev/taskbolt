import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import SprintPulse from "@/features/home/SprintPulse.vue";
import { SprintStatus, type Sprint } from "@/shared/types/sprint";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: "/", name: "active-sprint", component: { template: "<div />" } }],
});

const sprint = (endDate: string | null): Sprint => ({
  id: "s1",
  name: "Sprint 1",
  projectId: "p1",
  status: SprintStatus.ACTIVE,
  startDate: "2024-01-01",
  endDate,
  goal: null,
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
});

function daysLeftValue(endDate: string | null) {
  const wrapper = mount(SprintPulse, {
    props: { sprint: sprint(endDate), tasks: [], loading: false },
    global: { plugins: [router] },
  });
  const card = wrapper.findAll("div").find((d) => d.text().startsWith("Days left"));
  return card!.findAll("span")[1].text();
}

describe("SprintPulse — Days left", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 10, 15, 0));
  });
  afterEach(() => vi.useRealTimers());

  it("derives from the sprint end date", () => {
    expect(daysLeftValue("2024-01-14")).toBe("5");
  });

  it("counts today and never goes below 0", () => {
    expect(daysLeftValue("2024-01-10")).toBe("1");
    expect(daysLeftValue("2024-01-01")).toBe("0");
  });
});
