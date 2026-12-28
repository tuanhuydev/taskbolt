<template>
  <div
    class="flex items-start gap-2 rounded-lg px-3 py-2.5 text-[13px] font-medium"
    :class="TONES[tone].box"
    :role="tone === 'danger' ? 'alert' : 'status'"
  >
    <component :is="icon ?? TONES[tone].icon" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <span class="min-w-0 flex-1 wrap-anywhere"><slot /></span>
    <button
      v-if="action"
      type="button"
      class="shrink-0 rounded-sm font-semibold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-current"
      @click="emit('action')"
    >
      {{ action }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { Clock, TriangleAlert } from "lucide-vue-next";

defineProps<{
  tone: "info" | "warn" | "danger";
  icon?: Component;
  /** Label of a button at the end. */
  action?: string;
}>();
const emit = defineEmits<{ action: [] }>();

const TONES = {
  info: { box: "bg-teal-50 text-teal-800", icon: Clock },
  warn: { box: "bg-amber-50 text-amber-800", icon: TriangleAlert },
  danger: { box: "bg-red-50 text-red-700", icon: TriangleAlert },
};
</script>
