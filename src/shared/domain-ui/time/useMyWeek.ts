import {
  computed,
  inject,
  onScopeDispose,
  provide,
  reactive,
  ref,
  watch,
  type InjectionKey,
  type Ref,
} from "vue";
import { useCurrentUser } from "@/shared/composables/useCurrentUser";
import { useApiClient, useToast } from "@/shared/composables/useShellServices";
import { addDays, mondayOf, weekDays } from "@/shared/lib/calendar-day";
import { formatMinutes, MINUTES_PER_DAY, parseDuration } from "@/shared/lib/duration";
import {
  deleteTimeEntry,
  getMyTimeEntries,
  getProjectById,
  getProjects,
  getTasks,
  getTimeEntryAccess,
  saveTimeEntry,
  TimeEntryError,
} from "@/shared/services";
import { TaskStatus, type Task } from "@/shared/types/task";
import type { LoggedTask, TimeEntry } from "@/shared/types/time-entry";
import { useDayText } from "./useDayText";

/** Weeks before the current one that can still be changed; the API enforces it. */
const EDITABLE_PAST_WEEKS = 4;
/** The first day that can still be changed. */
export const earliestEditableDay = (today: string) =>
  addDays(mondayOf(today), -7 * EDITABLE_PAST_WEEKS);

/** A day longer than this is saved, with a "check it's right". */
export const LONG_DAY_MINUTES = 12 * 60;
const SAVED_TICK_MS = 2000;

export type Problem =
  | { kind: "invalid" | "clearOnly" | "future" | "locked" | "noAccess" | "taskGone" | "failed" }
  | { kind: "overDay"; maxMinutes: number; totalMinutes: number };

/** What happened to the last thing typed for one task and day. */
export interface CellState {
  status: "saving" | "saved" | "problem";
  /** Kept while there is a problem, so nothing typed is lost. */
  text: string;
  problem?: Problem;
}

/** `clear`: the task takes no new time, but what is there can be removed. */
export type RowMode = "edit" | "clear";

export interface WeekRow extends LoggedTask {
  mode: RowMode;
  /** Assigned to the person and in progress, so it is offered without time. */
  inProgress: boolean;
}

export interface CellProblem {
  taskId: string;
  date: string;
  text: string;
  problem: Problem;
}

const cellKey = (taskId: string, date: string) => `${taskId}|${date}`;

export type MyWeekContext = ReturnType<typeof provideMyWeek>;

const MyWeekKey: InjectionKey<MyWeekContext> = Symbol("MyWeek");

export function useMyWeek(): MyWeekContext {
  const context = inject(MyWeekKey);
  if (!context) throw new Error("useMyWeek must be used under provideMyWeek");
  return context;
}

/**
 * The signed-in person's time, for the week shown and any other week the Log
 * time form asks about. `monday` and `today` are calendar days. Without
 * `autoLoad` nothing is fetched until the form asks for a day. With `projectId`
 * the rows, totals and picker are that project's alone.
 */
export function provideMyWeek(
  monday: Ref<string>,
  today: Ref<string>,
  { autoLoad = true, projectId }: { autoLoad?: boolean; projectId?: Ref<string | null> } = {},
) {
  const apiClient = useApiClient();
  const toast = useToast();
  const { user } = useCurrentUser();
  const { t, locale, say, dayName } = useDayText();

  const entries = reactive(new Map<string, TimeEntry>());
  const tasks = reactive(new Map<string, LoggedTask>());
  const cells = reactive(new Map<string, CellState>());
  const access = reactive(new Map<string, boolean>());
  const inProgressIds = ref<string[]>([]);
  /** Rows picked with "Add task", per week. Kept only once they have time. */
  const addedIds = ref<string[]>([]);
  /** Rows keep their place, and stay when cleared, until the week reloads. */
  const rowIds = ref<string[]>([]);
  const loadedWeeks = reactive(new Set<string>());
  const loading = ref(false);
  const error = ref(false);

  const days = computed(() => weekDays(monday.value));
  const currentMonday = computed(() => mondayOf(today.value));
  const earliestDay = computed(() => earliestEditableDay(today.value));
  const isCurrentWeek = computed(() => monday.value === currentMonday.value);
  const isLocked = computed(() => monday.value < earliestDay.value);

  // ------------------------------------------------------------- reading
  const entryOf = (taskId: string, date: string) => entries.get(cellKey(taskId, date)) ?? null;
  const cellOf = (taskId: string, date: string) => cells.get(cellKey(taskId, date)) ?? null;
  const minutesOf = (taskId: string, date: string) => entryOf(taskId, date)?.minutes ?? 0;

  /** An unavailable task's project isn't known, so its time stays reachable. */
  const inScope = (task: LoggedTask) =>
    !projectId || task.state === "unavailable" || task.projectId === projectId.value;

  const sumByDay = (list: TimeEntry[]) => {
    const totals = new Map<string, number>();
    for (const { date, minutes } of list) totals.set(date, (totals.get(date) ?? 0) + minutes);
    return totals;
  };
  // A day has 24 hours across all projects; what is shown is this one's share.
  const allDayTotals = computed(() => sumByDay([...entries.values()]));
  const dayTotalAllProjects = (date: string) => allDayTotals.value.get(date) ?? 0;
  const dayTotals = computed(() =>
    sumByDay(
      [...entries.values()].filter(({ taskId }) => {
        const task = tasks.get(taskId);
        return !!task && inScope(task);
      }),
    ),
  );
  const dayTotal = (date: string) => dayTotals.value.get(date) ?? 0;
  const weekTotal = computed(() => days.value.reduce((sum, day) => sum + dayTotal(day), 0));
  const longDays = computed(() =>
    isLocked.value ? [] : days.value.filter((day) => dayTotalAllProjects(day) > LONG_DAY_MINUTES),
  );

  const modeOf = (task: LoggedTask): RowMode =>
    task.state === "active" && (!task.projectId || access.get(task.projectId) !== false)
      ? "edit"
      : "clear";

  const rows = computed<WeekRow[]>(() =>
    rowIds.value.flatMap((id) => {
      const task = tasks.get(id);
      return task && inScope(task)
        ? [{ ...task, mode: modeOf(task), inProgress: inProgressIds.value.includes(id) }]
        : [];
    }),
  );
  const rowTotal = (taskId: string) =>
    days.value.reduce((sum, day) => sum + minutesOf(taskId, day), 0);

  const problems = computed<CellProblem[]>(() =>
    rows.value.flatMap(({ id }) =>
      days.value.flatMap((date) => {
        const cell = cellOf(id, date);
        return cell?.problem ? [{ taskId: id, date, text: cell.text, problem: cell.problem }] : [];
      }),
    ),
  );

  function problemText({ date, text, problem }: Omit<CellProblem, "taskId">): string {
    const day = dayName(date);
    if (problem.kind === "overDay") {
      return say("timesheet.problem.overDay", {
        total: formatMinutes(problem.totalMinutes),
        max: formatMinutes(problem.maxMinutes),
        day,
      });
    }
    return say(`timesheet.problem.${problem.kind}`, {
      text: text || t("timesheet.clearedValue"),
      day,
    });
  }

  // ------------------------------------------------------------- loading
  // Cells written while a load is on its way: its answer may predate them.
  const written = new Set<string>();
  const weekLoads = new Map<string, Promise<void>>();

  async function fetchWeek(week: string) {
    if (!apiClient) throw new Error("API client unavailable");
    const last = addDays(week, 6);
    const result = await getMyTimeEntries(apiClient, week, last);
    for (const [key, entry] of entries) {
      if (entry.date >= week && entry.date <= last && !written.has(key)) entries.delete(key);
    }
    for (const entry of result.entries) {
      const key = cellKey(entry.taskId, entry.date);
      if (!written.has(key)) entries.set(key, entry);
    }
    result.tasks.forEach((task) => tasks.set(task.id, task));
    loadedWeeks.add(week);
  }

  /** Makes sure a day's entries are known. Throws when they can't be loaded. */
  function ensureDay(date: string): Promise<void> {
    const week = mondayOf(date);
    if (loadedWeeks.has(week)) return Promise.resolve();
    let load = weekLoads.get(week);
    if (!load) {
      if (!weekLoads.size) written.clear();
      load = fetchWeek(week).finally(() => weekLoads.delete(week));
      weekLoads.set(week, load);
    }
    return load;
  }

  const projectNames = new Map<string, string>();
  let projectList: Promise<void> | null = null;

  async function describe(list: Task[]): Promise<LoggedTask[]> {
    if (apiClient) {
      projectList ??= getProjects(apiClient)
        .then((projects) => projects.forEach(({ id, name }) => projectNames.set(id, name)))
        .catch(() => {
          projectList = null; // Try again next time; a name is only a label.
        });
      await projectList;
      // The list has only projects the person was added to, but they can open
      // tasks in the workspace's other projects too.
      const missing = new Set(
        list.flatMap(({ projectId }) =>
          projectId && !projectNames.has(projectId) ? [projectId] : [],
        ),
      );
      await Promise.all(
        [...missing].map((id) =>
          getProjectById(apiClient, id).then(
            ({ name }) => projectNames.set(id, name),
            () => undefined,
          ),
        ),
      );
    }
    return list.map(({ id, title, projectId }) => ({
      id,
      title,
      projectId,
      projectName: (projectId && projectNames.get(projectId)) || null,
      state: "active",
    }));
  }

  /** The tasks offered in the picker. */
  async function loadPickerTasks(): Promise<LoggedTask[]> {
    if (!apiClient) throw new Error("API client unavailable");
    const project = projectId?.value;
    const list = (await getTasks(apiClient, project ? { projectId: project } : {})).filter(
      (task) => !project || task.projectId === project,
    );
    return describe([...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }

  /** Without an answer the cell stays open: the API still has the final say. */
  async function checkAccess(projectId: string | null): Promise<boolean> {
    if (!projectId || !apiClient) return true;
    if (!access.has(projectId)) {
      try {
        access.set(projectId, (await getTimeEntryAccess(apiClient, projectId)).canLog);
      } catch {
        return true;
      }
    }
    return access.get(projectId) !== false;
  }

  async function loadInProgress() {
    inProgressIds.value = [];
    const userId = user.value?.id;
    if (!apiClient || !userId || !isCurrentWeek.value) return;
    try {
      const list = await describe(
        await getTasks(apiClient, { assigneeId: userId, status: TaskStatus.IN_PROGRESS }),
      );
      if (!isCurrentWeek.value) return;
      list.forEach(rememberTask);
      inProgressIds.value = list.map(({ id }) => id);
    } catch {
      // Only a shortcut: every task can still be added by hand.
    }
  }

  let loadSeq = 0;
  async function load() {
    const seq = ++loadSeq;
    loading.value = !loadedWeeks.has(monday.value);
    error.value = false;
    try {
      await Promise.all([ensureDay(monday.value), loadInProgress()]);
    } catch (reason) {
      if (seq !== loadSeq) return;
      console.error("Error loading time entries:", reason);
      error.value = true;
    } finally {
      if (seq === loadSeq) loading.value = false;
    }
  }

  if (autoLoad) {
    watch(
      monday,
      (week) => {
        addedIds.value = [];
        rowIds.value = [];
        // Fetched again on every visit, so another device's changes show up.
        loadedWeeks.delete(week);
        void load();
      },
      { immediate: true },
    );
    // The signed-in person can arrive after the page.
    watch(
      () => user.value?.id,
      (id, before) => {
        if (id && id !== before) void loadInProgress();
      },
    );
  }

  const wantedIds = computed(() => {
    const [first, last] = [days.value[0], days.value[6]];
    const logged = [...entries.values()]
      .filter(({ date }) => date >= first && date <= last)
      .map(({ taskId }) => taskId);
    return [...new Set([...logged, ...inProgressIds.value, ...addedIds.value])];
  });
  // Tasks with time come first, so wait for them before placing any row.
  watch(
    [wantedIds, loading],
    ([ids]) => {
      if (loading.value) return;
      const missing = ids.filter((id) => !rowIds.value.includes(id));
      if (missing.length) rowIds.value = [...rowIds.value, ...missing];
    },
    { immediate: true },
  );
  watch(rows, (list) => {
    new Set(list.map(({ projectId }) => projectId)).forEach((id) => void checkAccess(id));
  });

  /** So a picked task has a name before it has any time. */
  function rememberTask(task: LoggedTask) {
    if (!tasks.has(task.id)) tasks.set(task.id, task);
  }

  /** Remembers a task at once, and its project's name when that arrives. */
  async function nameTask(task: Task) {
    const { id, title, projectId } = task;
    rememberTask({ id, title, projectId, projectName: null, state: "active" });
    const [named] = await describe([task]);
    const known = tasks.get(id);
    if (known) known.projectName ??= named.projectName;
  }

  function addTask(task: LoggedTask) {
    rememberTask(task);
    if (!addedIds.value.includes(task.id)) addedIds.value = [...addedIds.value, task.id];
  }

  // -------------------------------------------------------------- saving
  /** Why this can't be saved, checked before asking the API. */
  function check(taskId: string, date: string, minutes: number): Problem | null {
    if (date > today.value) return { kind: "future" };
    if (date < earliestDay.value) return { kind: "locked" };
    if (!minutes) return null;
    const task = tasks.get(taskId);
    if (task && modeOf(task) === "clear") return { kind: "clearOnly" };

    const current = minutesOf(taskId, date);
    const others = dayTotalAllProjects(date) - current;
    // A day that went over from two devices can still be brought down.
    if (others + minutes > MINUTES_PER_DAY && (minutes > current || minutes > MINUTES_PER_DAY)) {
      return overDay(others, minutes);
    }
    return null;
  }

  const overDay = (others: number, minutes: number): Problem => ({
    kind: "overDay",
    maxMinutes: Math.max(0, MINUTES_PER_DAY - others),
    totalMinutes: others + minutes,
  });

  function toProblem(reason: unknown, minutes: number): Problem {
    if (reason instanceof TimeEntryError) {
      if (reason.code === "OVER_DAY_LIMIT") {
        return overDay(MINUTES_PER_DAY - (reason.maxMinutes ?? 0), minutes);
      }
      if (reason.code === "FUTURE_DATE") return { kind: "future" };
      if (reason.code === "LOCKED_DATE") return { kind: "locked" };
      if (reason.status === 403) return { kind: "noAccess" };
      if (reason.status === 404) return { kind: "taskGone" };
    }
    console.error("Error saving time:", reason);
    return { kind: "failed" };
  }

  async function write(taskId: string, date: string, minutes: number, note?: string | null) {
    if (!apiClient) throw new Error("API client unavailable");
    const key = cellKey(taskId, date);
    if (minutes) {
      const { entry } = await saveTimeEntry(apiClient, { taskId, date, minutes, note });
      written.add(key);
      entries.set(key, entry);
      return;
    }
    const entry = entries.get(key);
    if (entry) {
      try {
        await deleteTimeEntry(apiClient, entry.id);
      } catch (reason) {
        // Already gone, for example removed on another device.
        if (!(reason instanceof TimeEntryError && reason.status === 404)) throw reason;
      }
    }
    written.add(key);
    entries.delete(key);
  }

  // One at a time, so a quick second edit can't be overtaken by the first,
  // and each save sees the day as the one before it left it.
  let queue: Promise<unknown> = Promise.resolve();

  /** Saves, or removes when `minutes` is 0. Resolves to what went wrong. */
  function save(
    taskId: string,
    date: string,
    minutes: number,
    note?: string | null,
  ): Promise<Problem | null> {
    const run = async () => {
      const refused = check(taskId, date, minutes);
      if (refused) return refused;
      try {
        await write(taskId, date, minutes, note);
        return null;
      } catch (reason) {
        return toProblem(reason, minutes);
      }
    };
    const result = queue.then(run);
    queue = result;
    return result;
  }

  let disposed = false;
  onScopeDispose(() => {
    disposed = true;
  });

  /** Reads and saves what was typed into a cell. */
  async function commitCell(taskId: string, date: string, text: string) {
    const key = cellKey(taskId, date);
    const minutes = parseDuration(text);
    if (minutes === null) {
      cells.set(key, { status: "problem", text, problem: { kind: "invalid" } });
      return;
    }
    const saving: CellState = { status: "saving", text: minutes ? formatMinutes(minutes) : "" };
    cells.set(key, saving);
    const mine = cells.get(key);
    const problem = await save(taskId, date, minutes);
    // Something newer was typed meanwhile, or the edit was cancelled.
    if (cells.get(key) !== mine) return;

    if (problem) {
      cells.set(key, { ...saving, status: "problem", problem });
      // Nobody would see it on the cell any more.
      if (disposed || !days.value.includes(date)) {
        toast.error(problemText({ date, text: saving.text, problem }));
      }
      return;
    }
    const saved: CellState = { status: "saved", text: saving.text };
    cells.set(key, saved);
    const shown = cells.get(key);
    setTimeout(() => {
      if (cells.get(key) === shown) cells.delete(key);
    }, SAVED_TICK_MS);
  }

  /** Drops an unsaved value. A save already on its way still finishes. */
  function resetCell(taskId: string, date: string) {
    const key = cellKey(taskId, date);
    if (cells.get(key)?.status === "problem") cells.delete(key);
  }

  const context = {
    monday,
    today,
    days,
    currentMonday,
    earliestDay,
    isCurrentWeek,
    isLocked,
    loading,
    error,
    rows,
    problems,
    longDays,
    weekTotal,
    tasks,
    load,
    dayTotal,
    rowTotal,
    entryOf,
    cellOf,
    minutesOf,
    modeOf,
    dayName,
    locale,
    say,
    problemText,
    ensureDay,
    checkAccess,
    loadPickerTasks,
    rememberTask,
    nameTask,
    addTask,
    save,
    commitCell,
    resetCell,
  };
  provide(MyWeekKey, context);
  return context;
}
