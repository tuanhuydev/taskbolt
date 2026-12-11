<template>
  <li>
    <div
      class="group flex items-center gap-1 rounded-sm pr-1 hover:bg-accent"
      :class="node.id === activeId ? 'bg-accent font-medium' : ''"
      :style="{ paddingLeft: `${node.depth * 12 + 4}px` }"
    >
      <router-link
        class="min-w-0 flex-1 truncate px-1 py-1.5 text-sm"
        :to="{ name: 'wiki-page', params: { projectId: projectId ?? undefined, slug: node.slug } }"
      >
        {{ node.title }}
      </router-link>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <button
            type="button"
            class="rounded p-1 opacity-0 transition-opacity hover:bg-background focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            :aria-label="t('wiki.actions')"
          >
            <MoreHorizontal class="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem :disabled="wiki.busy.value" @select="wiki.createPage(node.id)">
            <Plus class="h-4 w-4" />{{ t("wiki.newChildPage") }}
          </DropdownMenuItem>
          <DropdownMenuItem :disabled="isFirst || wiki.busy.value" @select="wiki.moveBy(node.id, -1)">
            <ArrowUp class="h-4 w-4" />{{ t("wiki.moveUp") }}
          </DropdownMenuItem>
          <DropdownMenuItem :disabled="isLast || wiki.busy.value" @select="wiki.moveBy(node.id, 1)">
            <ArrowDown class="h-4 w-4" />{{ t("wiki.moveDown") }}
          </DropdownMenuItem>
          <DropdownMenuItem v-if="node.parentId" :disabled="wiki.busy.value" @select="wiki.moveToTop(node.id)">
            <CornerLeftUp class="h-4 w-4" />{{ t("wiki.moveToTop") }}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem class="text-destructive" :disabled="wiki.busy.value" @select="emit('delete', node)">
            <Trash2 class="h-4 w-4" />{{ t("wiki.delete") }}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <ul v-if="node.children.length">
      <WikiTreeItem
        v-for="(child, index) in node.children"
        :key="child.id"
        :node="child"
        :active-id="activeId"
        :project-id="projectId"
        :is-first="index === 0"
        :is-last="index === node.children.length - 1"
        @delete="emit('delete', $event)"
      />
    </ul>
  </li>
</template>

<script setup lang="ts">
import { ArrowDown, ArrowUp, CornerLeftUp, MoreHorizontal, Plus, Trash2 } from "lucide-vue-next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useWikiContext } from "./useWiki";
import type { WikiTreeNode } from "./wikiTree";

defineProps<{
  node: WikiTreeNode;
  activeId: string | null;
  projectId: string | null;
  isFirst: boolean;
  isLast: boolean;
}>();
const emit = defineEmits<{ delete: [node: WikiTreeNode] }>();

const { t } = useTaskboltTranslation();
const wiki = useWikiContext();
</script>
