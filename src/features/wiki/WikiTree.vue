<template>
  <nav :aria-label="t('wiki.pages')">
    <div class="mb-2 flex items-center justify-between px-1">
      <span class="text-xs font-semibold uppercase text-muted-foreground">{{ t("wiki.pages") }}</span>
      <Button variant="ghost" size="xs" :disabled="wiki.busy.value" :title="t('wiki.newPage')" @click="wiki.createPage(null)">
        <Plus />
      </Button>
    </div>

    <div v-if="wiki.error.value && !wiki.loaded.value" class="flex flex-col items-start gap-2 px-1" role="alert">
      <p class="text-sm text-muted-foreground">{{ t("wiki.loadFailed") }}</p>
      <Button variant="outline" size="sm" :disabled="wiki.loading.value" @click="wiki.reload()">{{ t("wiki.retry") }}</Button>
    </div>
    <div v-else-if="!wiki.loaded.value" class="flex flex-col gap-2 px-1" role="status" :aria-label="t('wiki.loadingPages')">
      <div v-for="i in 4" :key="i" class="h-5 animate-pulse rounded bg-slate-100"></div>
    </div>
    <ul v-else-if="wiki.tree.value.length">
      <WikiTreeItem
        v-for="(node, index) in wiki.tree.value"
        :key="node.id"
        :node="node"
        :active-id="activeId"
        :project-id="selectedProjectId"
        :is-first="index === 0"
        :is-last="index === wiki.tree.value.length - 1"
        @delete="pendingDelete = $event"
      />
    </ul>
    <p v-else class="px-1 text-sm text-muted-foreground">{{ t("wiki.emptyTitle") }}</p>

    <Dialog :open="!!pendingDelete" @update:open="(open: boolean) => { if (!open) pendingDelete = null }">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t("wiki.deleteTitle") }}</DialogTitle>
          <DialogDescription>
            {{ pendingDelete?.title }} — {{ t("wiki.deleteConfirm") }}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" @click="pendingDelete = null">{{ t("wiki.cancel") }}</Button>
          <Button variant="destructive" @click="confirmDelete">{{ t("wiki.delete") }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Plus } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useProjectContext } from "@/shared/composables/useProject";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import WikiTreeItem from "./WikiTreeItem.vue";
import { useWikiContext } from "./useWiki";
import type { WikiTreeNode } from "./wikiTree";

const { t } = useTaskboltTranslation();
const route = useRoute();
const wiki = useWikiContext();
const { selectedProjectId } = useProjectContext();

const pendingDelete = ref<WikiTreeNode | null>(null);

const activeId = computed(
  () => wiki.pages.value.find((p) => p.slug === route.params.slug)?.id ?? null,
);

async function confirmDelete() {
  const node = pendingDelete.value;
  pendingDelete.value = null;
  if (node) await wiki.removePage(node.id);
}
</script>
