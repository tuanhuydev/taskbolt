<template>
  <span class="flex min-w-0 flex-1 items-center gap-3">
    <AvatarInitials :name="person.name ?? '?'" :color-key="person.userId" class="shrink-0" />
    <span class="min-w-0">
      <span
        class="block truncate text-[13px] font-semibold"
        :class="{ 'text-muted-foreground': !person.name }"
      >
        {{ person.name ?? t("taskTime.removedUser") }}
      </span>
      <span class="block truncate text-xs text-muted-foreground">
        {{ person.total ? person.email : t("timesheet.noTimeLogged") }}
      </span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { AvatarInitials } from "@/shared/components/ui/avatar";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import type { TeamRow } from "./useTeamWeek";

defineProps<{ person: TeamRow }>();

const { t } = useTaskboltTranslation();
</script>
