import { ref } from "vue";
import { useApiClient } from "@/shared/composables/useShellServices";
import { getUserDetail } from "@/shared/services/user.service";
import type { User } from "@/shared/types/user";

export type CurrentUser = Pick<User, "email" | "name"> & { id?: string };

// Module-level so every consumer shares one reactive value. No pinia needed.
const currentUser = ref<CurrentUser | null>(null);

/** Reactive current user. Always read `user.value` (do not destructure). */
export function useCurrentUser() {
  return { user: currentUser };
}

/** Fetches the signed-in user into the shared ref. Errors are logged, not thrown. */
export function useLoadCurrentUser() {
  const apiClient = useApiClient();
  return async () => {
    if (!apiClient) return;
    try {
      currentUser.value = await getUserDetail(apiClient);
    } catch (error) {
      console.error("Failed to fetch user details:", error);
    }
  };
}

export function resetCurrentUser() {
  currentUser.value = null;
}
