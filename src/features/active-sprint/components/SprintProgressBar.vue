<template>
  <div
    class="flex-none flex items-center gap-6 bg-white border border-border rounded-lg px-4 py-3.5"
  >
    <!-- Days left -->
    <div class="flex flex-col gap-0.5 flex-none">
      <span
        class="text-[11px] font-bold uppercase tracking-widest text-slate-400"
        >{{ t("activeSprint.daysLeft") }}</span
      >
      <span class="text-lg font-bold font-mono text-foreground">{{
        daysLeft
      }}</span>
    </div>
    <div class="w-px self-stretch bg-border flex-none"></div>
    <!-- Progress -->
    <div class="flex flex-col gap-1.5 flex-1 min-w-0">
      <div class="flex items-center justify-between gap-3">
        <span class="text-xs font-semibold text-foreground/70">
          {{ donePoints }} of {{ totalPoints }} points completed
        </span>
        <span class="text-xs font-bold font-mono text-primary flex-none"
          >{{ progressPct }}%</span
        >
      </div>
      <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          class="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
          :style="{ width: progressPct + '%' }"
        ></div>
      </div>
    </div>
    <div
      v-if="memberCount > 0"
      class="w-px self-stretch bg-border flex-none"
    ></div>
    <!-- Team -->
    <div v-if="memberCount > 0" class="flex items-center gap-3 flex-none">
      <div class="flex flex-col gap-0.5">
        <span
          class="text-[11px] font-bold uppercase tracking-widest text-slate-400"
          >Team</span
        >
        <span class="text-lg font-bold font-mono text-foreground">{{
          memberCount
        }}</span>
      </div>
      <div class="flex">
        <div
          v-for="(member, i) in visibleMembers"
          :key="member.userId"
          :title="member.userName"
          class="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold border-2 border-white flex-none"
          :class="[memberBgColor(i), i > 0 ? '-ml-2' : '']"
        >
          {{ getInitials(member.userName) }}
        </div>
        <div
          v-if="hiddenMembersCount > 0"
          class="w-7 h-7 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center text-[10px] font-bold border-2 border-white -ml-2 flex-none"
        >
          +{{ hiddenMembersCount }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import type { Sprint } from "@/shared/types/sprint";
import type { ProjectMember } from "@/shared/types/member";
import { AVATAR_COLORS, getInitials } from "@/shared/lib/avatar";

const MAX_VISIBLE = 3;

const props = defineProps<{
  sprint: Sprint;
  members: ProjectMember[];
  donePoints: number;
  totalPoints: number;
}>();

const { t } = useTaskboltTranslation();

const daysLeft = computed(() => {
  if (!props.sprint.endDate) return "–";
  const end = new Date(props.sprint.endDate);
  const now = new Date();
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
});

const progressPct = computed(() =>
  props.totalPoints
    ? Math.round((props.donePoints / props.totalPoints) * 100)
    : 0,
);

const visibleMembers = computed(() => props.members.slice(0, MAX_VISIBLE));
const hiddenMembersCount = computed(() =>
  Math.max(0, props.members.length - MAX_VISIBLE),
);
const memberCount = computed(() => props.members.length);

function memberBgColor(index: number) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}
</script>
