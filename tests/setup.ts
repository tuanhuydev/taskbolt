import { vi, beforeEach, afterEach } from 'vitest';
import { setupShellServices, teardownShellServices } from './mocks/shell-services';

beforeEach(() => {
  // Drawers teleport into the app root (`#taskbolt`, see DrawerContent.vue).
  // Without it Vue cannot unmount the teleport and throws on teardown.
  if (!document.getElementById('taskbolt')) {
    const root = document.createElement('div');
    root.id = 'taskbolt';
    document.body.appendChild(root);
  }
  setupShellServices();
  vi.clearAllMocks();
});

afterEach(() => {
  teardownShellServices();
});
