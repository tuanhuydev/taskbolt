import { House, Zap, ListTodo, BarChart2, Settings } from "lucide-vue-next";

/** The app's destinations, shared by the desktop sidebar and the dock. */
export const navItems = [
  { labelKey: "sidebar.home",         name: "home",           icon: House },
  { labelKey: "sidebar.activeSprint", name: "active-sprint",  icon: Zap },
  { labelKey: "sidebar.backlogs",     name: "backlogs",       icon: ListTodo },
  { labelKey: "sidebar.reports",      name: "reports",        icon: BarChart2 },
  { labelKey: "sidebar.configure",    name: "configure-home", icon: Settings },
];
