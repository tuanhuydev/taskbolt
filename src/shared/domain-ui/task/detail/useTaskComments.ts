import { computed, onWatcherCleanup, ref, shallowRef, watch, type Ref } from "vue";
import type { Task } from "@/shared/types/task";
import type { ProjectMember } from "@/shared/types/member";
import type { Comment } from "@/shared/types/comment";
import {
  useShellServices,
  useTaskboltTranslation,
} from "@/shared/composables/useShellServices";
import { decodeJwtPayload } from "@/shared/lib/jwt";
import {
  getComments,
  createComment,
  updateComment,
  deleteComment,
} from "@/shared/services";

// Comments — fetched per-task on demand (not prop-drilled) since they're a
// sub-resource of "viewing this specific task", not page-level list data.
export function useTaskComments(
  task: Ref<Task | null>,
  members: Ref<ProjectMember[]>,
) {
  const { t } = useTaskboltTranslation();
  const { getApiClient, getToastService } = useShellServices();

  const comments = shallowRef<Comment[]>([]);
  const commentsLoading = ref(false);
  const newCommentText = ref("");
  const submittingComment = ref(false);
  const editingCommentId = ref<string | null>(null);

  const memberMap = computed(() => {
    const map = new Map<string, ProjectMember>();
    members.value.forEach((member) => map.set(member.userId, member));
    return map;
  });

  // Resolves the current user id from the JWT's `sub` claim. Tasks/comments
  // created outside a project (personal workspace) have no member list to
  // join against, so this is also used as a fallback for identifying "your"
  // own comments when the author isn't found in `memberMap`.
  const currentUserId = computed(() => {
    const apiClient = getApiClient();
    const token = apiClient?.getAccessToken();
    if (!token) return undefined;

    const decoded = decodeJwtPayload(token);
    return decoded?.sub;
  });

  function commentAuthorName(comment: Comment): string {
    const member = memberMap.value.get(comment.createdById);
    if (member) return member.userName;
    if (comment.createdById === currentUserId.value) return t("taskDetail.you");
    return t("taskDetail.unknownUser");
  }

  // Resolves the current user against the project member list purely to show
  // their avatar/name next to the compose box — no dedicated "current user"
  // endpoint call needed for that.
  const selfMember = computed(() =>
    currentUserId.value ? memberMap.value.get(currentUserId.value) : undefined,
  );

  async function fetchComments(taskId: string, isStale: () => boolean = () => false) {
    const apiClient = getApiClient();
    if (!apiClient) return;

    commentsLoading.value = true;
    try {
      const result = await getComments(apiClient, {
        taskId,
        sortBy: "createdAt",
        sortOrder: "asc",
      });
      if (isStale()) return;
      comments.value = result;
    } catch (err) {
      if (isStale()) return;
      console.error("Error fetching comments:", err);
      getToastService()?.error(t("toast.commentsLoadFailed"));
    } finally {
      if (!isStale()) commentsLoading.value = false;
    }
  }

  watch(
    () => task.value?.id,
    (taskId) => {
      newCommentText.value = "";
      editingCommentId.value = null;
      if (taskId) {
        // Vue 3.5 onWatcherCleanup: a comments response for a previous task is dropped.
        let stale = false;
        onWatcherCleanup(() => {
          stale = true;
        });
        fetchComments(taskId, () => stale);
      } else {
        comments.value = [];
      }
    },
    { immediate: true },
  );

  async function submitComment() {
    const content = newCommentText.value.trim();
    if (!content || !task.value) return;

    const apiClient = getApiClient();
    if (!apiClient) {
      getToastService()?.error(t("toast.apiClientUnavailable"));
      return;
    }

    submittingComment.value = true;
    try {
      if (editingCommentId.value) {
        const updated = await updateComment(apiClient, editingCommentId.value, {
          content,
        });
        comments.value = comments.value.map((comment) =>
          comment.id === updated.id ? updated : comment,
        );
        editingCommentId.value = null;
      } else {
        const comment = await createComment(apiClient, {
          taskId: task.value.id,
          content,
        });
        comments.value = [...comments.value, comment];
      }
      newCommentText.value = "";
    } catch (err) {
      console.error("Error saving comment:", err);
      getToastService()?.error(
        editingCommentId.value
          ? t("toast.commentUpdateFailed")
          : t("toast.commentAddFailed"),
      );
    } finally {
      submittingComment.value = false;
    }
  }

  function startEditComment(comment: Comment) {
    editingCommentId.value = comment.id;
    newCommentText.value = comment.content;
  }

  function cancelEditComment() {
    editingCommentId.value = null;
    newCommentText.value = "";
  }

  async function deleteCommentHandler(comment: Comment) {
    if (!window.confirm(t("taskDetail.commentDeleteConfirm"))) return;

    const apiClient = getApiClient();
    if (!apiClient) {
      getToastService()?.error(t("toast.apiClientUnavailable"));
      return;
    }

    try {
      await deleteComment(apiClient, comment.id);
      comments.value = comments.value.filter((c) => c.id !== comment.id);
      if (editingCommentId.value === comment.id) {
        cancelEditComment();
      }
    } catch (err) {
      console.error("Error deleting comment:", err);
      getToastService()?.error(t("toast.commentDeleteFailed"));
    }
  }

  return {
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
  };
}
