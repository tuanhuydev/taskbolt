import { computed, type Ref } from "vue";
import { TaskStatus, type Task } from "@/shared/types/task";
import { BOARD_COLUMNS, boardColumnIdFor } from "@/shared/lib/board-columns";

// Single pass over the tasks backing columns + points stats, instead of a
// separate filter/reduce per derived value — keeps board recompute at
// O(n) per task mutation rather than O(n * derivedValues).
export function useSprintBoardStats(tasks: Ref<Task[]>) {
  const boardStats = computed(() => {
    const tasksByColumn = new Map<TaskStatus, Task[]>(
      BOARD_COLUMNS.map((col) => [col.id, []]),
    );
    let donePointsSum = 0;
    let totalPointsSum = 0;

    for (const task of tasks.value) {
      tasksByColumn.get(boardColumnIdFor(task.status))?.push(task);

      if (task.status === TaskStatus.DONE) {
        donePointsSum += task.storyPoint ?? 0;
      }
      // Closed tasks are obsoleted work — excluded from the points total so
      // completing/obsoleting a task doesn't skew sprint progress either way.
      if (task.status !== TaskStatus.CLOSED) {
        totalPointsSum += task.storyPoint ?? 0;
      }
    }

    return {
      tasksByColumn,
      donePoints: donePointsSum,
      totalPoints: totalPointsSum,
    };
  });

  const columns = computed(() =>
    BOARD_COLUMNS.map((col) => ({
      ...col,
      tasks: boardStats.value.tasksByColumn.get(col.id) ?? [],
    })),
  );

  const donePoints = computed(() => boardStats.value.donePoints);
  const totalPoints = computed(() => boardStats.value.totalPoints);

  return { columns, donePoints, totalPoints };
}

export type BoardColumnWithTasks = ReturnType<
  typeof useSprintBoardStats
>["columns"]["value"][number];
