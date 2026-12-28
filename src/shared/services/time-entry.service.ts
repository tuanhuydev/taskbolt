import { APP_AUTH_URL } from "@/shared/lib/constants";
import { buildQuery } from "@/shared/lib/query";
import type { ApiClient } from "@/shared/types/shell-services";
import type {
  LoggedTask,
  SaveTimeEntryPayload,
  SprintTime,
  TaskTime,
  TeamTime,
  TimeEntry,
  TimeEntryAccess,
} from "@/shared/types/time-entry";

const JSON_HEADERS = { "Content-Type": "application/json" };

/** Why the API refused, so the page can say it in the person's language. */
export class TimeEntryError extends Error {
  constructor(
    public readonly status: number,
    /** FUTURE_DATE, LOCKED_DATE or OVER_DAY_LIMIT, when the API gives one. */
    public readonly code?: string,
    /** With OVER_DAY_LIMIT: the most that still fits on that day. */
    public readonly maxMinutes?: number,
  ) {
    super(`Time entry request failed (${status})`);
    this.name = "TimeEntryError";
  }
}

async function send<T>(
  apiClient: ApiClient,
  path: string,
  options: { method: string; body?: string },
): Promise<T> {
  const response = await apiClient.request(`${APP_AUTH_URL}/time-entries${path}`, {
    ...options,
    headers: JSON_HEADERS,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new TimeEntryError(response.status, body?.code, body?.maxMinutes);
  }
  return (await response.json()) as T;
}

/** The signed-in person's entries, both days included. 31 days at most. */
export const getMyTimeEntries = (apiClient: ApiClient, from: string, to: string) =>
  send<{ entries: TimeEntry[]; tasks: LoggedTask[] }>(
    apiClient,
    `/mine?${buildQuery({ from, to })}`,
    { method: "GET" },
  );

export const getTimeEntryAccess = (apiClient: ApiClient, projectId: string) =>
  send<TimeEntryAccess>(apiClient, `/access?${buildQuery({ projectId })}`, { method: "GET" });

/** Everyone's time on one task, and the signed-in person's own entries. */
export const getTaskTime = (apiClient: ApiClient, taskId: string) =>
  send<TaskTime>(apiClient, `/task/${encodeURIComponent(taskId)}`, { method: "GET" });

/** Everyone's time on a project, for the people who manage it. */
export const getTeamTime = (apiClient: ApiClient, projectId: string, from: string, to: string) =>
  send<TeamTime>(apiClient, `/team?${buildQuery({ projectId, from, to })}`, { method: "GET" });

/** Everyone's time on the tasks now in a sprint. */
export const getSprintTime = (apiClient: ApiClient, projectId: string, sprintId: string) =>
  send<SprintTime>(apiClient, `/summary?${buildQuery({ projectId, sprintId })}`, { method: "GET" });

/** Creates or replaces the entry for that task and day. */
export const saveTimeEntry = (apiClient: ApiClient, payload: SaveTimeEntryPayload) =>
  send<{ entry: TimeEntry; dayTotalMinutes: number }>(apiClient, "", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const deleteTimeEntry = (apiClient: ApiClient, id: string) =>
  send<{ id: string; date: string; dayTotalMinutes: number }>(
    apiClient,
    `/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
