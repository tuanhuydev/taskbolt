<template>
  <div v-if="wiki.loaded.value" class="flex flex-col items-center gap-3 py-12 text-center">
    <BookOpen class="h-10 w-10 text-muted-foreground" />
    <h3 class="text-lg font-semibold">{{ t("wiki.emptyTitle") }}</h3>
    <p class="text-sm text-muted-foreground">{{ t("wiki.emptyHint") }}</p>
    <Button @click="wiki.createPage(null)">
      <Plus />
      {{ t("wiki.createFirst") }}
    </Button>
  </div>
</template>

<script setup lang="ts">
import { BookOpen, Plus } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useWikiContext } from "./useWiki";

const { t } = useTaskboltTranslation();
const wiki = useWikiContext();
</script>
