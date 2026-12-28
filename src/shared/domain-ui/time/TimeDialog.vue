<template>
  <!-- A bottom sheet on phones, a centred dialog above that. -->
  <Dialog :open="open" @update:open="(next: boolean) => !next && emit('close')">
    <DialogContent
      class="max-h-[90dvh] max-w-md max-sm:bottom-0 max-sm:top-auto max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
      @open-auto-focus="focusField"
    >
      <DialogHeader class="mb-4 flex-row items-center justify-between space-y-0">
        <DialogTitle class="text-[22px] font-semibold">{{ title }}</DialogTitle>
        <DialogClose as-child>
          <Button type="button" variant="ghost" class="size-9 p-0" :aria-label="t('timesheet.close')">
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
      </DialogHeader>
      <slot />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { X } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";

defineProps<{ open: boolean; title: string }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useTaskboltTranslation();

/**
 * Starts on the field marked data-autofocus, not the close button. Done here
 * because a drawer underneath holds on to focus until the dialog takes over.
 */
function focusField(event: Event) {
  const field = (event.target as HTMLElement).querySelector<HTMLElement>("[data-autofocus]");
  if (!field) return;
  event.preventDefault();
  field.focus();
}
</script>
