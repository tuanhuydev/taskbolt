import { APP_AUTH_URL } from "@/shared/lib/constants";
import { buildQuery } from "@/shared/lib/query";
import { ApiClient } from "@/shared/types/shell-services";
import { Task, CreateTaskPayload, UpdateTaskPayload } from "@/shared/types/task";

interface TaskResponse {
  tasks: Array<Task>;
  total: number;
}

export const getTasks = async (apiClient: ApiClient, filter: Record<string, unknown> = {}) => {
  const queryParams = buildQuery(filter);
  try {
    const response = await apiClient.request(`${APP_AUTH_URL}/tasks${queryParams ? `?${queryParams}` : ""}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch tasks (${response.status})`);
    }

    const { tasks }: TaskResponse = await response.json();
    return tasks;
  } catch (error) {
    console.error("Error fetching tasks:", error);
    throw error;
  }
};

export const getTaskById = async (apiClient: ApiClient, taskId: string): Promise<Task> => {
  try {
    const response = await apiClient.request(`${APP_AUTH_URL}/tasks/${encodeURIComponent(taskId)}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) throw new Error(`Failed to fetch task (${response.status})`);
    return await response.json();
  } catch (error) {
    console.error("Error fetching task:", error);
    throw error;
  }
};

export const createTask = async (apiClient: ApiClient, data: CreateTaskPayload): Promise<Task> => {
  try {
    const response = await apiClient.request(`${APP_AUTH_URL}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error(`Failed to create task (${response.status})`);
    return await response.json();
  } catch (error) {
    console.error("Error creating task:", error);
    throw error;
  }
};

export const updateTask = async (
  apiClient: ApiClient,
  taskId: string,
  data: Omit<UpdateTaskPayload, "id">,
): Promise<Task> => {
  try {
    const response = await apiClient.request(`${APP_AUTH_URL}/tasks/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error(`Failed to update task (${response.status})`);
    return await response.json();
  } catch (error) {
    console.error("Error updating task:", error);
    throw error;
  }
};

export const deleteTask = async (apiClient: ApiClient, taskId: string): Promise<void> => {
  try {
    const response = await apiClient.request(`${APP_AUTH_URL}/tasks/${encodeURIComponent(taskId)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) throw new Error(`Failed to delete task (${response.status})`);
  } catch (error) {
    console.error("Error deleting task:", error);
    throw error;
  }
};