<template>
  <div class="space-y-2">
    <div class="flex items-center gap-2">
      <span
        class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {{ t("taskDetail.commentsLabel") }}
      </span>
      <span
        v-if="comments.length"
        class="text-xs font-mono text-muted-foreground"
      >
        {{ comments.length }}
      </span>
    </div>

    <p v-if="commentsLoading" class="text-sm text-muted-foreground">
      {{ t("common.loading") }}
    </p>
    <template v-else>
      <div
        v-if="comments.length"
        class="max-h-60 overflow-y-auto space-y-3 pr-1"
      >
        <div
          v-for="comment in comments"
          :key="comment.id"
          class="group flex items-start gap-3"
        >
          <AvatarInitials
            :name="commentAuthorName(comment)"
            :color-key="comment.createdById"
            size="sm"
            class="mt-0.5"
          />
          <div class="flex-1 min-w-0 space-y-1">
            <div class="flex items-baseline gap-2">
              <span class="text-sm font-semibold text-foreground">{{
                commentAuthorName(comment)
              }}</span>
              <span class="text-xs font-mono text-muted-foreground">{{
                formatDate(comment.createdAt)
              }}</span>
              <div
                v-if="comment.createdById === currentUserId"
                class="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100"
              >
                <Button
                  size="icon"
                  variant="ghost"
                  class="h-5 w-5"
                  :title="t('taskDetail.commentEdit')"
                  @click="startEditComment(comment)"
                >
                  <Pencil class="h-3 w-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  class="h-5 w-5"
                  :title="t('taskDetail.commentDelete')"
                  @click="deleteCommentHandler(comment)"
                >
                  <Trash2 class="h-3 w-3" />
                </Button>
              </div>
            </div>
            <OdxContent
              inherit
              class="max-w-none bg-muted/40 border rounded-md px-3 py-2 text-sm text-foreground wrap-break-word"
              :html="commentHtml.get(comment.id)"
            />
          </div>
        </div>
      </div>
      <p v-else class="text-sm text-muted-foreground">
        {{ t("taskDetail.noComments") }}
      </p>
    </template>

    <div class="flex items-start gap-3 pt-1">
      <AvatarInitials
        v-if="currentUserId"
        :name="selfMember?.userName ?? t('taskDetail.you')"
        :color-key="selfMember?.userId ?? currentUserId"
        size="sm"
        class="mt-0.5"
      />
      <div class="flex-1 space-y-2">
        <MarkdownEditor
          v-model="newCommentText"
          :placeholder="t('taskDetail.commentPlaceholder')"
        />
        <div class="flex justify-end gap-2">
          <Button
            v-if="editingCommentId"
            size="sm"
            variant="outline"
            :disabled="submittingComment"
            @click="cancelEditComment"
          >
            {{ t("taskDetail.commentCancel") }}
          </Button>
          <Button
            size="sm"
            :disabled="submittingComment || !newCommentText.trim()"
            @click="submitComment"
          >
            {{
              editingCommentId
                ? t("taskDetail.commentUpdate")
                : t("taskDetail.commentSubmit")
            }}
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { Pencil, Trash2 } from "lucide-vue-next";
import type { Task } from "@/shared/types/task";
import type { ProjectMember } from "@/shared/types/member";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatDate } from "@/shared/lib/date";
import { renderMarkdown } from "@/shared/lib/markdown";
import { OdxContent } from "@/shared/components/odx-content";
import { Button } from "@/shared/components/ui/button";
import { MarkdownEditor } from "@/shared/components/ui/markdown-editor";
import { AvatarInitials } from "@/shared/components/ui/avatar";
import { useTaskComments } from "./useTaskComments";

const props = defineProps<{
  task: Task | null;
  members: ProjectMember[];
}>();

const { t } = useTaskboltTranslation();

const {
  comments,
  commentsLoading,
  newCommentText,
  submittingComment,
  editingCommentId,
  currentUserId,
  selfMember,
  commentAuthorName,
  submitComment,
  startEditComment,
  cancelEditComment,
  deleteCommentHandler,
} = useTaskComments(toRef(props, "task"), toRef(props, "members"));

// Parse each comment's markdown once per comment-list change, not on every
// re-render (e.g. each keystroke in the compose box).
const commentHtml = computed(
  () => new Map(comments.value.map((c) => [c.id, renderMarkdown(c.content)])),
);
</script>
