import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { ref } from "vue";
import TaskTimeSection from "@/shared/domain-ui/task/detail/TaskTimeSection.vue";
import { ProjectContextKey } from "@/shared/composables/useProject";
import { taskboltTranslations } from "@/shared/i18n/translations";
import type { Task } from "@/shared/types/task";
import type { TaskTime, TimeEntry } from "@/shared/types/time-entry";
import { mockApiClient, mockI18n } from "../mocks/shell-services";

const translate = (key: string) =>
  key
    .replace("taskbolt:", "")
    .split(".")
    .reduce<any>((node, part) => node?.[part], taskboltTranslations.en) ?? key;

const task = { id: "t1", title: "Fix token refresh", projectId: "p1" } as Task;
const entry = (date: string, minutes: number, note: string | null = null) =>
  ({ id: `t1-${date}`, taskId: "t1", date, minutes, note, createdAt: date, updatedAt: date }) as TimeEntry;

describe("TaskTimeSection", () => {
  let wrapper: VueWrapper;
  let time: Record<string, TaskTime>;
  let requests: string[];
  let failing: boolean;

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  async function open() {
    wrapper = mount(TaskTimeSection, {
      props: { task },
      attachTo: document.body,
      global: {
        provide: {
          [ProjectContextKey as symbol]: { selectedProjectId: ref("p1"), setSelectedProjectId: vi.fn() },
        },
      },
    });
    await flushPromises();
  }
  const button = (text: string) => wrapper.findAll("button").find((node) => node.text() === text);
  const inDialog = <T extends HTMLElement>(selector: string) =>
    document.querySelector<T>(`[role="dialog"] ${selector}`)!;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 9), toFake: ["Date"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockI18n.t.mockImplementation(translate);
    Object.assign(mockI18n, { language: "en-GB" });
    failing = false;
    requests = [];
    time = { t1: { totalMinutes: 0, mine: [], canLog: true } };
    vi.mocked(mockApiClient.request).mockImplementation((async (
      input: string,
      options: { method: string; body?: string },
    ) => {
      const { pathname, search } = new URL(input);
      requests.push(`${options.method} ${pathname}${search}`);
      if (failing) return json({}, 500);
      if (pathname.startsWith("/time-entries/task/")) return json(time[pathname.split("/").at(-1)!]);
      if (pathname === "/time-entries/access") return json({ canLog: true, canViewTeam: false });
      if (pathname === "/time-entries/mine") return json({ entries: time.t1.mine, tasks: [] });
      if (pathname === "/projects") return json({ projects: [{ id: "p1", name: "Apollo" }] });
      const { date, minutes, note } = JSON.parse(options.body!);
      const saved = entry(date, minutes, note);
      time.t1 = { ...time.t1, totalMinutes: minutes, mine: [saved] };
      return json({ entry: saved, dayTotalMinutes: minutes });
    }) as never);
  });

  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows the total and your latest entries, and the rest on request", async () => {
    time.t1 = {
      totalMinutes: 840,
      canLog: true,
      mine: [
        entry("2026-12-30", 90, "Retry"),
        entry("2026-12-29", 240),
        entry("2026-12-28", 150),
        entry("2026-12-21", 180),
      ],
    };
    await open();
    expect(wrapper.text()).toContain("14h");
    expect(wrapper.text()).toContain("You11h");
    expect(wrapper.text()).toContain("Wed 30 Dec");
    expect(wrapper.text()).not.toContain("Mon 21 Dec");
    expect(wrapper.text()).not.toContain("By person");

    await button("Show all")!.trigger("click");
    expect(wrapper.text()).toContain("Mon 21 Dec");
  });

  it("shows managers the time per person", async () => {
    time.t1 = {
      totalMinutes: 840,
      canLog: true,
      mine: [],
      people: [
        { userId: "u2", name: "Sam Okafor", minutes: 660 },
        { userId: "u3", name: null, minutes: 180 },
      ],
    };
    await open();
    expect(wrapper.findAll("dt").map((node) => node.text())).toEqual(["Sam Okafor", "Removed user"]);
    expect(wrapper.findAll("dd").map((node) => node.text())).toEqual(["11h", "3h"]);
  });

  it("gives viewers the total and no button", async () => {
    time.t1 = { totalMinutes: 840, mine: [], canLog: false };
    await open();
    expect(wrapper.text()).toContain("14h");
    expect(wrapper.text()).toContain("You can see time but not log it");
    expect(button("Log time")).toBeUndefined();
  });

  it("logs time on this task, then shows the new total", async () => {
    await open();
    expect(wrapper.text()).toContain("None yet");
    await button("Log time")!.trigger("click");
    await flushPromises();

    expect(inDialog<HTMLInputElement>("#log-date").value).toBe("2026-12-30");
    expect(inDialog("form").textContent).toContain("Fix token refresh");
    expect(inDialog("form").textContent).toContain("Apollo");
    // The task is the one the page shows.
    expect(inDialog<HTMLButtonElement>('button[aria-labelledby^="log-task"]').disabled).toBe(true);

    const input = inDialog<HTMLInputElement>("#log-time");
    input.value = "1.5";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    inDialog("form").dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(wrapper.text()).toContain("1h 30m");
  });

  it("opens an entry to change it, unless its week is locked", async () => {
    time.t1 = {
      totalMinutes: 180,
      canLog: true,
      mine: [entry("2026-12-28", 60, "Old note"), entry("2026-11-20", 120)],
    };
    await open();
    expect(wrapper.findAll("button").some((node) => node.text().includes("20 Nov"))).toBe(false);
    await wrapper
      .findAll("button")
      .find((node) => node.text().includes("28 Dec"))!
      .trigger("click");
    await flushPromises();
    expect(inDialog<HTMLInputElement>("#log-time").value).toBe("1h");
    expect(inDialog<HTMLInputElement>("#log-note").value).toBe("Old note");
  });

  it("only asks for the task's time until the form is opened", async () => {
    await open();
    expect(requests).toEqual(["GET /time-entries/task/t1"]);
  });

  it("ignores a late answer for the task shown before", async () => {
    let answerFirst!: (response: Response) => void;
    vi.mocked(mockApiClient.request).mockImplementationOnce(
      () => new Promise((resolve) => (answerFirst = resolve)) as never,
    );
    time.t2 = { totalMinutes: 60, mine: [], canLog: true };
    await open();
    await wrapper.setProps({ task: { ...task, id: "t2" } });
    await flushPromises();
    answerFirst(json({ totalMinutes: 840, mine: [], canLog: true }));
    await flushPromises();
    expect(wrapper.text()).toContain("1h");
    expect(wrapper.text()).not.toContain("14h");
  });

  it("says when the time didn't load, and tries again", async () => {
    failing = true;
    await open();
    expect(wrapper.text()).toContain("The time didn't load");
    failing = false;
    await button("Try again")!.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("None yet");
  });
});
