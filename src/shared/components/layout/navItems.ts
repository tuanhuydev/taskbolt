import { House, Zap, ListTodo, Clock, BarChart2, BookOpen, Settings } from "lucide-vue-next";
import { computed, type Component } from "vue";
import { useProjectContext } from "@/shared/composables/useProject";

/** The app's destinations, shared by the desktop sidebar and the dock. */
export const navItems: { labelKey: string; name: string; icon: Component; projectOnly?: boolean }[] = [
  { labelKey: "sidebar.home",         name: "home",           icon: House },
  { labelKey: "sidebar.activeSprint", name: "active-sprint",  icon: Zap },
  { labelKey: "sidebar.backlogs",     name: "backlogs",       icon: ListTodo },
  { labelKey: "sidebar.timesheet",    name: "timesheet",      icon: Clock, projectOnly: true },
  { labelKey: "sidebar.reports",      name: "reports",        icon: BarChart2 },
  { labelKey: "sidebar.wiki",      name: "wiki",           icon: BookOpen },
  { labelKey: "sidebar.configure",    name: "configure-home", icon: Settings },
];

/** The destinations for what is selected: the personal workspace has no timesheet. */
export function useNavItems() {
  const { selectedProjectId } = useProjectContext();
  return computed(() => navItems.filter((item) => !item.projectOnly || selectedProjectId.value));
}
