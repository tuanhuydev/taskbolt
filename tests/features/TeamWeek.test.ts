import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import TimesheetPage from "@/features/timesheet/TimesheetPage.vue";
import { ProjectContextKey } from "@/shared/composables/useProject";
import { taskboltTranslations } from "@/shared/i18n/translations";
import type { TeamTime } from "@/shared/types/time-entry";
import { mockApiClient, mockI18n } from "../mocks/shell-services";

const translate = (key: string) =>
  key
    .replace("taskbolt:", "")
    .split(".")
    .reduce<any>((node, part) => node?.[part], taskboltTranslations.en) ?? key;

const apollo: TeamTime = {
  project: { id: "p1", name: "Apollo" },
  people: [
    { userId: "u1", name: "Zoe Park", email: "zoe@example.com" },
    { userId: "u2", name: "Alex Kim", email: "alex@example.com" },
    { userId: "u3", name: "Jordan Lee", email: "jordan@example.com" },
    { userId: "u4", name: null, email: null },
  ],
  tasks: [
    { id: "t1", title: "Fix token refresh", state: "active" },
    { id: "t2", title: "Old task", state: "deleted" },
  ],
  entries: [
    { userId: "u1", taskId: "t1", date: "2026-12-28", minutes: 60 },
    { userId: "u1", taskId: "t2", date: "2026-12-28", minutes: 30 },
    { userId: "u3", taskId: "t1", date: "2026-12-29", minutes: 45 },
    { userId: "u4", taskId: "t1", date: "2026-12-29", minutes: 15 },
  ],
};

describe("Team week", () => {
  let wrapper: VueWrapper;
  let router: ReturnType<typeof createRouter>;
  let canViewTeam: Record<string, boolean>;
  let failing: { team: boolean; access: boolean };
  let requests: string[];

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  async function open(path: string, width = 1200) {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true, writable: true });
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/:projectId?/timesheet", name: "timesheet", component: TimesheetPage },
        { path: "/:projectId?/backlogs/:taskId", name: "task-detail", component: { template: "<i />" } },
      ],
    });
    await router.push(path);
    const selectedProjectId = ref<string | null>(null);
    wrapper = mount(TimesheetPage, {
      attachTo: document.body,
      global: {
        plugins: [router],
        provide: {
          [ProjectContextKey as symbol]: {
            selectedProjectId,
            setSelectedProjectId: (id: string | null) => (selectedProjectId.value = id),
          },
        },
      },
    });
    await flushPromises();
  }
  const button = (text: string) => wrapper.findAll("button").find((node) => node.text() === text);
  const people = () => wrapper.findAll("tbody > tr:first-child > th").map((node) => node.text());
  const isTeam = () => wrapper.text().includes("People change their own time");

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 9), toFake: ["Date"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockI18n.t.mockImplementation(translate);
    Object.assign(mockI18n, { language: "en-GB" });
    canViewTeam = { p1: true };
    failing = { team: false, access: false };
    requests = [];
    vi.mocked(mockApiClient.request).mockImplementation((async (input: string) => {
      const { pathname, searchParams, search } = new URL(input);
      const projectId = searchParams.get("projectId")!;
      if (pathname === "/time-entries/access") {
        if (failing.access) return json({}, 500);
        return json({ canLog: true, canViewTeam: canViewTeam[projectId] ?? false });
      }
      if (pathname === "/time-entries/team") {
        requests.push(search);
        return failing.team ? json({}, 500) : json(apollo);
      }
      if (pathname === "/time-entries/mine") requests.push("mine");
      return json({ entries: [], tasks: [], projects: [] });
    }) as never);
  });

  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("opens from the tab, for the week shown, and back", async () => {
    await open("/p1/timesheet?week=2026-12-14");
    await button("Team")!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ week: "2026-12-14", tab: "team" });
    expect(requests.at(-1)).toBe("?projectId=p1&from=2026-12-14&to=2026-12-20");
    expect(wrapper.text()).toContain("Time logged on Apollo");

    await button("My week")!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ week: "2026-12-14" });
    expect(isTeam()).toBe(false);
  });

  it("adds up people, days and the team, with nobody left out", async () => {
    await open("/p1/timesheet?tab=team");
    // By name; removed people and those without time come last.
    expect(people().map((text) => text.replace(/^(\?|[A-Z]{1,2})(?=[A-Z])/, ""))).toEqual([
      expect.stringContaining("Jordan Lee"),
      expect.stringContaining("Zoe Park"),
      expect.stringContaining("Removed user"),
      expect.stringMatching(/Alex Kim.*No time logged/),
    ]);
    const totals = wrapper.findAll("tfoot td").map((node) => node.text());
    expect(totals.slice(0, 3)).toEqual(["1h 30m", "1h", "–"]);
    expect(totals.at(-1)).toBe("2h 30m");
    // It doesn't fetch the manager's own week as well.
    expect(requests).toEqual(["?projectId=p1&from=2026-12-28&to=2027-01-03"]);
  });

  it("opens a person to their tasks, and a task to its page", async () => {
    await open("/p1/timesheet?tab=team");
    const zoe = wrapper.findAll("tbody button").find((node) => node.text().includes("Zoe Park"))!;
    expect(zoe.attributes("aria-expanded")).toBe("false");
    await zoe.trigger("click");
    expect(zoe.attributes("aria-expanded")).toBe("true");
    expect(wrapper.text()).toContain("Old taskDeleted");
    // Someone without time has nothing to open.
    expect(wrapper.findAll("tbody button").some((node) => node.text().includes("Alex"))).toBe(false);

    await button("Fix token refresh")!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.params).toEqual({ projectId: "p1", taskId: "t1" });
  });

  it("has no tab for people who don't manage the project, even by link", async () => {
    canViewTeam = {};
    await open("/p1/timesheet?tab=team");
    expect(isTeam()).toBe(false);
    expect(button("Team")).toBeUndefined();
    expect(wrapper.text()).toContain("Your time in every project");
  });

  it("has no tab in the personal workspace", async () => {
    await open("/timesheet?tab=team");
    expect(button("Team")).toBeUndefined();
    expect(requests).toEqual(["mine"]);
  });

  it("returns to My week when the next project isn't theirs to manage", async () => {
    await open("/p1/timesheet?tab=team");
    await router.push("/p2/timesheet?tab=team");
    await flushPromises();
    expect(isTeam()).toBe(false);
    expect(button("Team")).toBeUndefined();
  });

  it("says when it didn't load, and tries again", async () => {
    failing = { team: true, access: true };
    await open("/p1/timesheet?tab=team");
    expect(wrapper.find('[role="alert"]').text()).toContain("The team's time didn't load");
    failing.team = false;
    await button("Try again")!.trigger("click");
    await flushPromises();
    expect(wrapper.find("tfoot").text()).toContain("2h 30m");
  });

  it("lists people on narrow screens, opening to their days", async () => {
    await open("/p1/timesheet?tab=team", 375);
    expect(wrapper.find("table").exists()).toBe(false);
    await wrapper
      .findAll("li button")
      .find((node) => node.text().includes("Zoe Park"))!
      .trigger("click");
    expect(wrapper.text()).toContain("Mon 28 Dec1h 30m");
  });
});
