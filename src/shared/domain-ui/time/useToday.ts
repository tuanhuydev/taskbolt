import { computed } from "vue";
import { useNow } from "@vueuse/core";
import { localDay } from "@/shared/lib/calendar-day";

/** Follows midnight, so a page left open doesn't keep yesterday as today. */
export function useToday() {
  const now = useNow({ interval: 30_000 });
  return computed(() => localDay(now.value));
}
