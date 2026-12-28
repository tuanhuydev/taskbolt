export interface TimeEntry {
  id: string;
  taskId: string;
  /** "YYYY-MM-DD" on the person's own calendar. */
  date: string;
  minutes: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `unavailable`: moved, project deleted, or access lost. It has no title. */
export type LoggedTaskState = "active" | "deleted" | "unavailable";

export interface LoggedTask {
  id: string;
  title: string | null;
  projectId: string | null;
  projectName: string | null;
  state: LoggedTaskState;
}

export interface SaveTimeEntryPayload {
  taskId: string;
  date: string;
  minutes: number;
  /** Leave out to keep the current note. */
  note?: string | null;
}

export interface TimeEntryAccess {
  canLog: boolean;
  canViewTeam: boolean;
}
