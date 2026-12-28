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

/** `name` is null for someone who has since been removed. */
export interface PersonTime {
  userId: string;
  name: string | null;
  minutes: number;
}

export interface TaskTime {
  totalMinutes: number;
  /** The signed-in person's own entries, latest day first. */
  mine: TimeEntry[];
  canLog: boolean;
  /** Only sent to people who manage the project. */
  people?: PersonTime[];
}

export interface SprintTime {
  totalMinutes: number;
  /** Only the tasks that have time, closed ones included. */
  tasks: { taskId: string; minutes: number }[];
  /** Only sent to people who manage the project. */
  people?: PersonTime[];
}

/** `name` and `email` are null for someone who has since been removed. */
export interface TeamMember {
  userId: string;
  name: string | null;
  email: string | null;
}

export interface TeamTime {
  project: { id: string; name: string };
  /** Everyone added to the project, and anyone else who logged time on it. */
  people: TeamMember[];
  tasks: { id: string; title: string; state: LoggedTaskState }[];
  entries: { userId: string; taskId: string; date: string; minutes: number }[];
}

export interface TimeEntryAccess {
  canLog: boolean;
  canViewTeam: boolean;
}
