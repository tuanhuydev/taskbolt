import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import TimesheetPage from "@/features/timesheet/TimesheetPage.vue";
import { ProjectContextKey } from "@/shared/composables/useProject";
import { useCurrentUser } from "@/shared/composables/useCurrentUser";
import { taskboltTranslations } from "@/shared/i18n/translations";
import { mockApiClient, mockI18n, mockToastService } from "../mocks/shell-services";

// A Wednesday, so the week has past, present and future days.
const TODAY = "2026-12-30";
const MONDAY = "2026-12-28";
const TUESDAY = "2026-12-29";

const translate = (key: string) =>
  key
    .replace("taskbolt:", "")
    .split(".")
    .reduce<any>((node, part) => node?.[part], taskboltTranslations.en) ?? key;

type Entry = { id: string; taskId: string; date: string; minutes: number; note: string | null; createdAt: string };

/** Behaves like the mfex-api routes, as far as the page can tell. */
function createServer() {
  const state = {
    entries: [] as Entry[],
    states: {} as Record<string, "deleted" | "unavailable">,
    tasks: [
      { id: "aaaaaa01", title: "Fix token refresh", projectId: "p1", updatedAt: "3" },
      { id: "bbbbbb02", title: "Homepage copy", projectId: "p2", updatedAt: "2" },
      { id: "cccccc03", title: "My notes", projectId: null, updatedAt: "1" },
      { id: "dddddd04", title: "Release notes", projectId: "p1", updatedAt: "0" },
    ],
    inProgress: [] as string[],
    canLog: {} as Record<string, boolean>,
    /** The next writes answer with this instead. */
    refuse: null as null | (() => Response | Promise<Response>),
    failReads: false,
    log: [] as string[],
  };
  const names: Record<string, string> = { p1: "Apollo", p2: "Website" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  const request = async (input: string, options: { method: string; body?: string }) => {
    const url = new URL(input);
    const { pathname, searchParams } = url;
    if (pathname === "/tasks") {
      const status = searchParams.get("status");
      return json({
        tasks: status ? state.tasks.filter(({ id }) => state.inProgress.includes(id)) : state.tasks,
      });
    }
    if (pathname === "/projects") {
      // Only projects the person was added to, as mfex-api does.
      return json({ projects: [{ id: "p1", name: names.p1 }] });
    }
    if (pathname.startsWith("/projects/")) {
      const id = pathname.split("/").at(-1)!;
      return json({ id, name: names[id] });
    }
    if (pathname === "/time-entries/access") {
      return json({ canLog: state.canLog[searchParams.get("projectId")!] ?? true, canViewTeam: false });
    }
    if (pathname === "/time-entries/mine") {
      if (state.failReads) return json({}, 500);
      const [from, to] = [searchParams.get("from")!, searchParams.get("to")!];
      state.log.push(`GET ${from}`);
      const entries = state.entries.filter(({ date }) => date >= from && date <= to);
      const ids = [...new Set(entries.map(({ taskId }) => taskId))];
      return json({
        entries,
        tasks: ids.map((id) => {
          const task = state.tasks.find((item) => item.id === id)!;
          const gone = state.states[id] === "unavailable";
          return {
            id,
            title: gone ? null : task.title,
            projectId: gone ? null : task.projectId,
            projectName: gone || !task.projectId ? null : names[task.projectId],
            state: state.states[id] ?? "active",
          };
        }),
      });
    }
    if (state.refuse) return state.refuse();
    if (options.method === "PUT") {
      const body = JSON.parse(options.body!);
      state.log.push(`PUT ${body.taskId} ${body.date} ${body.minutes}`);
      let entry = state.entries.find((e) => e.taskId === body.taskId && e.date === body.date);
      if (!entry) {
        entry = { id: `e${state.entries.length}${body.date}`, note: null, createdAt: "1", ...body };
        state.entries.push(entry!);
      }
      Object.assign(entry!, { minutes: body.minutes }, "note" in body && { note: body.note });
      return json({ entry, dayTotalMinutes: 0 });
    }
    const id = pathname.split("/").at(-1)!;
    state.log.push(`DELETE ${id}`);
    state.entries = state.entries.filter((entry) => entry.id !== id);
    return json({ id });
  };
  return { state, request };
}

describe("TimesheetPage", () => {
  let server: ReturnType<typeof createServer>;
  let wrapper: VueWrapper;
  let router: ReturnType<typeof createRouter>;

  const entry = (taskId: string, date: string, minutes: number, note: string | null = null): Entry => ({
    id: `${taskId}-${date}`,
    taskId,
    date,
    minutes,
    note,
    createdAt: date,
  });

  async function open(query = "", width = 1200, projectId: string | null = "p1") {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true, writable: true });
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/:projectId?/timesheet", name: "timesheet", component: TimesheetPage },
        { path: "/:projectId?/backlogs/:taskId", name: "task-detail", component: { template: "<i />" } },
      ],
    });
    await router.push(`/timesheet${query}`);
    wrapper = mount(TimesheetPage, {
      attachTo: document.body,
      global: {
        plugins: [router],
        provide: {
          [ProjectContextKey as symbol]: { selectedProjectId: ref(projectId), setSelectedProjectId: vi.fn() },
        },
      },
    });
    await flushPromises();
  }

  const cell = (title: string, day: string) =>
    wrapper.find<HTMLInputElement>(`input[aria-label^="${title}, "][aria-label*="${day}"]`);
  const type = async (title: string, day: string, text: string, key = "Enter") => {
    const input = cell(title, day);
    await input.trigger("focus");
    await input.setValue(text);
    await input.trigger("keydown", { key });
    await flushPromises();
    return input;
  };
  const alerts = () => wrapper.findAll('[role="alert"]').map((node) => node.text());
  const inDialog = <T extends HTMLElement>(selector: string) =>
    document.querySelector<T>(`[role="dialog"] ${selector}`)!;
  const button = (text: string, root: ParentNode = document) =>
    Array.from(root.querySelectorAll("button")).find((node) => node.textContent?.trim() === text)!;
  const setInput = async (selector: string, value: string) => {
    const input = inDialog<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event("input"));
    await flushPromises();
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 9), toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockI18n.t.mockImplementation(translate);
    Object.assign(mockI18n, { language: "en-GB" });
    server = createServer();
    vi.mocked(mockApiClient.request).mockImplementation(server.request as never);
    useCurrentUser().user.value = { id: "me", name: "Me", email: "me@example.com" };
  });

  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows the project's time with totals, and in-progress tasks without any", async () => {
    server.state.entries = [entry("aaaaaa01", MONDAY, 90, "Hero text"), entry("bbbbbb02", MONDAY, 45)];
    server.state.inProgress = ["cccccc03", "dddddd04"];
    await open();

    const rows = wrapper.findAll("tbody tr").map((row) => row.find("th").text());
    // Another project's time and personal tasks stay out.
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("Fix token refresh");
    expect(rows[1]).toContain("Release notes");
    expect(rows[1]).toContain("Apollo");
    expect(cell("Fix token refresh", "28 Dec").element.value).toBe("1h 30m");
    expect(cell("Fix token refresh", "28 Dec").attributes("aria-label")).toContain("has a note");
    const totals = wrapper.findAll("tfoot td").map((node) => node.text());
    expect(totals[0]).toBe("1h 30m");
    expect(totals.at(-1)).toBe("1h 30m");
  });

  it("has no timesheet in the personal workspace", async () => {
    await open("", 1200, null);
    expect(wrapper.text()).toContain("The personal workspace has no timesheet");
    expect(wrapper.find("table").exists()).toBe(false);
    expect(server.state.log).toEqual([]);
  });

  it("saves on Enter, shows the time as it reads it, and doesn't save twice on blur", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    const input = await type("Fix token refresh", "29 Dec", "1.5");
    await input.trigger("blur");
    await flushPromises();

    expect(input.element.value).toBe("1h 30m");
    expect(server.state.log.filter((line) => line.startsWith("PUT"))).toEqual([
      `PUT aaaaaa01 ${TUESDAY} 90`,
    ]);
    expect(wrapper.find("tfoot").text()).toContain("1h 30m");
  });

  it("keeps the note when only the time changes", async () => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60, "Retry")];
    await open();
    await type("Fix token refresh", "29 Dec", "2");
    expect(server.state.entries[0]).toMatchObject({ minutes: 120, note: "Retry" });
  });

  it("removes the entry when a cell is cleared, and keeps the row", async () => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60)];
    await open();
    await type("Fix token refresh", "29 Dec", "");
    expect(server.state.entries).toEqual([]);
    expect(cell("Fix token refresh", "29 Dec").exists()).toBe(true);
  });

  it("restores the value on Escape without saving", async () => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60)];
    await open();
    const input = await type("Fix token refresh", "29 Dec", "5h", "Escape");
    await input.trigger("blur");
    await flushPromises();
    expect(input.element.value).toBe("1h");
    expect(server.state.entries[0].minutes).toBe(60);
  });

  it("keeps what it can't read, and says so", async () => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60)];
    await open();
    const input = await type("Fix token refresh", "29 Dec", "2x");
    expect(input.element.value).toBe("2x");
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(alerts()[0]).toContain("We can't read “2x” as time");

    await input.trigger("keydown", { key: "Escape" });
    expect(input.element.value).toBe("1h");
    expect(alerts()).toEqual([]);
  });

  it("refuses more than 24 hours, counting every project", async () => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60), entry("bbbbbb02", TUESDAY, 135)];
    await open();
    await type("Fix token refresh", "29 Dec", "22h");
    expect(alerts()[0]).toContain("That makes 24h 15m on");
    expect(alerts()[0]).toContain("is 21h 45m");
    expect(server.state.entries[0].minutes).toBe(60);
  });

  it("uses the API's limit when another device added time", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    server.state.refuse = () =>
      new Response(JSON.stringify({ code: "OVER_DAY_LIMIT", maxMinutes: 30 }), { status: 400 });
    await type("Fix token refresh", "29 Dec", "1h");
    expect(alerts()[0]).toContain("That makes 24h 30m on");
    expect(alerts()[0]).toContain("is 30m");
  });

  it("keeps the value when saving fails, and Retry saves it", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    server.state.refuse = () => Promise.reject(new TypeError("offline"));
    const input = await type("Fix token refresh", "29 Dec", "2h");
    expect(input.element.value).toBe("2h");
    expect(alerts()[0]).toContain("2h on Tue 29 Dec wasn't saved");

    server.state.refuse = null;
    button("Retry").click();
    await flushPromises();
    expect(server.state.entries[0].minutes).toBe(120);
    expect(alerts()).toEqual([]);
  });

  it("explains a refusal for lack of permission", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    server.state.refuse = () => new Response("{}", { status: 403 });
    await type("Fix token refresh", "29 Dec", "2h");
    expect(alerts()[0]).toContain("You don't have permission to log time on this task");
  });

  it("saves quick edits of one cell in order", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    const input = cell("Fix token refresh", "29 Dec");
    for (const text of ["1h", "2h", "3h"]) {
      await input.setValue(text);
      await input.trigger("keydown", { key: "Enter" });
    }
    await flushPromises();
    expect(server.state.log.filter((line) => line.startsWith("PUT")).at(-1)).toContain(" 180");
    expect(input.element.value).toBe("3h");
    expect(server.state.entries).toHaveLength(1);
  });

  it("warns about a long day but saves it", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    await type("Fix token refresh", "29 Dec", "13h");
    expect(server.state.entries[0].minutes).toBe(780);
    expect(wrapper.text()).toContain("Tue 29 Dec has more than 12 hours");
  });

  it("offers no input for future days", async () => {
    server.state.inProgress = ["aaaaaa01"];
    await open();
    expect(cell("Fix token refresh", "30 Dec").exists()).toBe(true);
    expect(cell("Fix token refresh", "31 Dec").exists()).toBe(false);
    expect(wrapper.find('button[aria-label="Next week"]').attributes("disabled")).toBeDefined();
  });

  it.each(["deleted", "unavailable"] as const)("only lets time on a %s task be cleared", async (state) => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60)];
    server.state.states = { aaaaaa01: state };
    await open();
    const title = state === "deleted" ? "Fix token refresh" : "Task no longer available";
    expect(cell(title, "28 Dec").exists()).toBe(false);

    await type(title, "29 Dec", "2h");
    expect(alerts()[0]).toContain("can't take new time");
    expect(server.state.entries[0].minutes).toBe(60);
    await type(title, "29 Dec", "");
    expect(server.state.entries).toEqual([]);
    expect(alerts()).toEqual([]);
  });

  it("makes a project's rows clear-only for someone who can't log there", async () => {
    server.state.entries = [entry("aaaaaa01", TUESDAY, 60)];
    server.state.canLog = { p1: false };
    await open();
    expect(cell("Fix token refresh", "28 Dec").exists()).toBe(false);
    expect(cell("Fix token refresh", "29 Dec").exists()).toBe(true);
  });

  it("opens the week in the URL, and moves between weeks", async () => {
    server.state.entries = [entry("aaaaaa01", "2026-12-16", 60)];
    await open("?week=2026-12-17");
    expect(cell("Fix token refresh", "16 Dec").element.value).toBe("1h");

    await wrapper.find('button[aria-label="Next week"]').trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.week).toBe("2026-12-21");
    button("This week").click();
    await flushPromises();
    expect(router.currentRoute.value.query.week).toBeUndefined();
    expect(server.state.log).toEqual(["GET 2026-12-14", "GET 2026-12-21", "GET 2026-12-28"]);
  });

  it.each(["?week=nonsense", "?week=2027-02-01", "?week=2026-02-30"])("opens this week for %s", async (query) => {
    await open(query);
    expect(server.state.log).toEqual([`GET ${MONDAY}`]);
  });

  it("is read only five weeks back, and not four", async () => {
    server.state.entries = [entry("aaaaaa01", "2026-11-25", 60), entry("aaaaaa01", "2026-12-01", 60)];
    await open("?week=2026-11-23");
    expect(wrapper.find("tbody input").exists()).toBe(false);
    expect(wrapper.text()).toContain("This week is read only");
    expect(button("Log time")).toBeUndefined();

    await wrapper.find('button[aria-label="Next week"]').trigger("click");
    await flushPromises();
    expect(wrapper.find("tbody input").exists()).toBe(true);
  });

  it("says when the week didn't load, and tries again", async () => {
    server.state.failReads = true;
    await open();
    expect(alerts()[0]).toContain("Your timesheet didn't load");
    server.state.failReads = false;
    button("Try again").click();
    await flushPromises();
    expect(wrapper.text()).toContain("No time logged this week");
  });

  it("offers only the project's tasks, and adds the picked one as a row", async () => {
    await open();
    button("Add task").click();
    await flushPromises();
    const offered = () =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).filter((b) =>
        b.textContent?.includes("·"),
      );
    expect(offered().map((b) => b.textContent)).toEqual([
      expect.stringContaining("Fix token refresh"),
      expect.stringContaining("Release notes"),
    ]);
    await setInput("#task-search", "release");
    expect(offered()).toHaveLength(1);
    offered()[0].click();
    await flushPromises();
    await type("Release notes", "28 Dec", "45m");
    expect(server.state.entries[0]).toMatchObject({ taskId: "dddddd04", date: MONDAY, minutes: 45 });
  });

  describe("Log time form", () => {
    const pickTask = async (title: string) => {
      inDialog<HTMLButtonElement>('button[aria-labelledby^="log-task"]').click();
      await flushPromises();
      Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
        .find((node) => node.textContent?.includes(title))!
        .click();
      await flushPromises();
    };
    const submit = async () => {
      inDialog("form").dispatchEvent(new Event("submit", { cancelable: true }));
      await flushPromises();
    };

    it("needs a task and a time", async () => {
      await open();
      button("Log time").click();
      await flushPromises();
      await submit();
      expect(inDialog("form").textContent).toContain("Choose a task first");
      expect(inDialog("form").textContent).toContain("Enter a time");
      expect(server.state.entries).toEqual([]);
    });

    it("finds time already logged in a week that isn't open, and replaces it", async () => {
      server.state.entries = [entry("aaaaaa01", "2026-12-10", 60, "Old note")];
      await open();
      button("Log time").click();
      await flushPromises();
      await pickTask("Fix token refresh");
      await setInput("#log-date", "2026-12-10");
      expect(inDialog<HTMLInputElement>("#log-time").value).toBe("1h");
      expect(inDialog<HTMLInputElement>("#log-note").value).toBe("Old note");
      expect(inDialog("form").textContent).toContain("You already logged 1h here");

      await setInput("#log-time", "2h");
      await setInput("#log-note", " ");
      await submit();
      expect(server.state.entries).toMatchObject([{ minutes: 120, note: null }]);
      expect(mockToastService.success).toHaveBeenCalledWith("2h saved for Thu 10 Dec");
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      // Another week's time doesn't add a row to this one.
      expect(wrapper.text()).toContain("No time logged this week");
    });

    it("offers no save to someone who can't log in the project", async () => {
      server.state.canLog = { p1: false };
      await open();
      button("Log time").click();
      await flushPromises();
      await pickTask("Fix token refresh");
      expect(inDialog("form").textContent).toContain("You don't have permission to log time");
      expect(button("Save", inDialog("form"))).toBeUndefined();
      await pickTask("Release notes");
      expect(inDialog("form").textContent).toContain("Release notes");
    });

    it("says how much still fits", async () => {
      server.state.entries = [entry("bbbbbb02", TODAY, 135)];
      await open();
      button("Log time").click();
      await flushPromises();
      await pickTask("Fix token refresh");
      await setInput("#log-time", "22h");
      await submit();
      expect(inDialog("#log-time-error").textContent).toBe("At most 21h 45m");
      expect(server.state.entries).toHaveLength(1);
    });

    it("won't save blind when the day can't be checked", async () => {
      await open();
      button("Log time").click();
      await flushPromises();
      await pickTask("Fix token refresh");
      server.state.failReads = true;
      await setInput("#log-date", "2026-12-10");
      expect(inDialog("form").textContent).toContain("couldn't check what is already logged");
      expect(button("Save", inDialog("form")).disabled).toBe(true);
    });
  });

  describe("on a narrow screen", () => {
    it("lists the chosen day's tasks and removes time from the form", async () => {
      server.state.entries = [entry("aaaaaa01", TUESDAY, 90), entry("bbbbbb02", TODAY, 30)];
      server.state.inProgress = ["dddddd04"];
      await open("", 375);
      expect(wrapper.find("table").exists()).toBe(false);
      expect(wrapper.text()).toContain("Today, Wed 30 Dec");
      expect(wrapper.text()).toContain("In Progress · Apollo");

      await wrapper.find('button[aria-label^="Tue 29 Dec"]').trigger("click");
      const card = wrapper.findAll("button").find((node) => node.text().includes("Fix token refresh"))!;
      await card.trigger("click");
      await flushPromises();
      expect(inDialog<HTMLInputElement>("#log-date").value).toBe(TUESDAY);
      button("Remove").click();
      await flushPromises();
      expect(server.state.entries.map(({ taskId }) => taskId)).toEqual(["bbbbbb02"]);
    });

    it("doesn't offer to log on a future day", async () => {
      server.state.inProgress = ["dddddd04"];
      await open("", 375);
      await wrapper.find('button[aria-label^="Fri 1 Jan"]').trigger("click");
      expect(wrapper.text()).toContain("No time on Fri 1 Jan");
      expect(button("Log time")).toBeUndefined();
    });
  });
});

describe("timesheet translations", () => {
  const keys = (node: object, path = ""): string[] =>
    Object.entries(node).flatMap(([key, value]) =>
      typeof value === "object" ? keys(value, `${path}${key}.`) : [`${path}${key}`],
    );
  const slots = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();

  it("has the same keys and values to fill in both languages", () => {
    const { en, vi: vietnamese } = taskboltTranslations;
    expect(keys(vietnamese.timesheet)).toEqual(keys(en.timesheet));
    expect(keys(vietnamese.taskTime)).toEqual(keys(en.taskTime));
    for (const key of keys(en.timesheet)) {
      const read = (root: object) => key.split(".").reduce<any>((node, part) => node[part], root);
      expect(slots(read(vietnamese.timesheet)), key).toEqual(slots(read(en.timesheet)));
    }
  });
});
