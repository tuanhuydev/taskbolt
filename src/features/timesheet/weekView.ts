export type TimesheetTab = "mine" | "team";

/** What both tabs get from TimesheetPage. */
export interface WeekViewProps {
  /** The Monday of the week shown. */
  monday: string;
  today: string;
  /** Room for a column per day. */
  wide: boolean;
  /** The person manages the selected project, so there is a Team tab. */
  showTeam: boolean;
}
