import type { Plugin } from "vue";
import { createApp, type App } from "vue";
import AppRoot from "./App.vue";
import { shellServicesPlugin } from "@/shared/plugins/shell-services";
import { resetCurrentUser } from "@/shared/composables/useCurrentUser";
import { createAppRouter } from "@/router";

// Default export for backward compatibility with component-based loaders
export default AppRoot;

export interface MountOptions {
  /** Shell appbar element the app teleports its controls into. */
  appBarSlot?: HTMLElement | null;
}

let app: App | null = null;

export function unmount() {
  app?.unmount();
  app = null;
  resetCurrentUser();
}

export function mount(el: string | HTMLElement, options: MountOptions = {}) {
  // A previous instance would otherwise leak its router/listeners.
  if (app) unmount();
  const instance = createApp(AppRoot, { appBarSlot: options.appBarSlot });
  // Component init/render/patch timings in the devtools Performance panel (dev builds only).
  instance.config.performance = import.meta.env.DEV;
  instance.use(shellServicesPlugin);
  const router = createAppRouter("/dashboard/taskbolt");
  instance.use(router as unknown as Plugin);
  instance.mount(el);
  app = instance;
  return { app: instance, router };
}
