import { createRouter, createWebHistory } from "vue-router";

const routes = [
	{
		path: "/",
		redirect: "/home",
	},
	{
		// :projectId is optional so the personal-workspace URL (/home) still
		// resolves — present, it's the deep-linkable URL for that project's
		// view, kept in sync with the sidebar's selected-project context via
		// useProjectRouteSync().
		path: "/:projectId?/home",
		name: "home",
		component: () => import("@/features/home/HomePage.vue"),
	},
	{
		path: "/:projectId?/active-sprint",
		name: "active-sprint",
		component: () => import("@/features/active-sprint/ActiveSprintPage.vue"),
	},
	{
		path: "/:projectId?/backlogs",
		name: "backlogs",
		component: () => import("@/features/backlogs/BacklogsPage.vue"),
	},
	{
		// Dedicated, shareable task detail page — separate from the
		// `backlogs?task=<id>` drawer used for quick access from the list.
		path: "/:projectId?/backlogs/:taskId",
		name: "task-detail",
		component: () => import("@/features/backlogs/TaskDetailPage.vue"),
	},
	{
		// Deep link: resolves a bare task id to its project, then redirects
		// into Backlogs with that task pre-selected.
		path: "/tasks/:taskId",
		name: "task-link",
		component: () => import("@/features/backlogs/TaskLinkPage.vue"),
	},
	{
		// ?week=<any day> opens that day's week. The project only decides which
		// tasks are offered first: the week shows every project.
		path: "/:projectId?/timesheet",
		name: "timesheet",
		component: () => import("@/features/timesheet/TimesheetPage.vue"),
	},
	{
		path: "/:projectId?/reports",
		name: "reports",
		component: () => import("@/features/reports/ReportsPage.vue"),
	},
	{
		// Wiki shell (tree sidebar) with the page/edit views nested inside.
		// The index child shows the empty state; WikiPage redirects it to the
		// first page whenever the project has any.
		path: "/:projectId?/wiki",
		component: () => import("@/features/wiki/WikiPage.vue"),
		children: [
			{ path: "", name: "wiki", component: () => import("@/features/wiki/WikiEmptyState.vue") },
			{ path: ":slug", name: "wiki-page", component: () => import("@/features/wiki/WikiPageView.vue") },
			{ path: ":slug/edit", name: "wiki-page-edit", component: () => import("@/features/wiki/WikiPageEdit.vue") },
		],
	},
	{
		path: "/configure",
		name: "configure",
		component: () => import("@/features/configure/ConfigurePage.vue"),
		children: [
			{
				// projectId is optional so /configure alone still resolves (the
				// "Personal workspace" state) — present, it's the deep-linkable,
				// copy/paste-able URL for a specific project's configure view,
				// kept in sync with the sidebar's selected-project context.
				path: ":projectId?",
				name: "configure-home",
				component: () => import("@/features/configure/ConfigureHomePage.vue"),
			},
			{
				path: "projects",
				name: "project-list",
				component: () => import("@/features/configure/ConfigureProjectsPage.vue"),
			},
			{
				path: "projects/:projectId",
				name: "project-detail",
				component: () => import("@/features/projects/ProjectDetailPage.vue"),
			}
		],
	},
];

/**
 * Uses web history for full URL-based navigation. Pass base path if needed.
 */
export function createAppRouter(base = "/") {
	return createRouter({ history: createWebHistory(base), routes });
}
