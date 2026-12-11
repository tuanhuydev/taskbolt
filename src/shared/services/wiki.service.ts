import { APP_AUTH_URL } from "@/shared/lib/constants";
import { buildQuery } from "@/shared/lib/query";
import type { ApiClient } from "@/shared/types/shell-services";
import type {
  CreateWikiPagePayload,
  MoveWikiPagePayload,
  UpdateWikiPagePayload,
  WikiPage,
  WikiPageSummary,
} from "@/shared/types/wiki";

const JSON_HEADERS = { "Content-Type": "application/json" };

/** Thrown by `updateWikiPage` when the page changed since it was loaded (HTTP 409). */
export class WikiVersionConflictError extends Error {
  constructor() {
    super("Wiki page was modified by someone else");
    this.name = "WikiVersionConflictError";
  }
}

export const getWikiPages = async (apiClient: ApiClient, projectId: string) => {
  const response = await apiClient.request(
    `${APP_AUTH_URL}/wiki?projectId=${encodeURIComponent(projectId)}`,
    { method: "GET", headers: JSON_HEADERS },
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch wiki pages (${response.status})`);
  }
  return (await response.json()) as WikiPageSummary[];
};

export const getWikiPageById = async (apiClient: ApiClient, id: string) => {
  const response = await apiClient.request(`${APP_AUTH_URL}/wiki/${encodeURIComponent(id)}`, {
    method: "GET",
    headers: JSON_HEADERS,
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch wiki page (${response.status})`);
  }
  return (await response.json()) as WikiPage;
};

export const getWikiPageBySlug = async (
  apiClient: ApiClient,
  projectId: string,
  slug: string,
) => {
  const query = buildQuery({ projectId, slug });
  const response = await apiClient.request(
    `${APP_AUTH_URL}/wiki/by-slug?${query}`,
    { method: "GET", headers: JSON_HEADERS },
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch wiki page (${response.status})`);
  }
  return (await response.json()) as WikiPage;
};

export const createWikiPage = async (
  apiClient: ApiClient,
  payload: CreateWikiPagePayload,
) => {
  const response = await apiClient.request(`${APP_AUTH_URL}/wiki`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Failed to create wiki page (${response.status})`);
  }
  return (await response.json()) as WikiPage;
};

export const updateWikiPage = async (
  apiClient: ApiClient,
  id: string,
  payload: UpdateWikiPagePayload,
) => {
  const response = await apiClient.request(`${APP_AUTH_URL}/wiki/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  if (response.status === 409) throw new WikiVersionConflictError();
  if (!response.ok) {
    throw new Error(`Failed to update wiki page (${response.status})`);
  }
  return (await response.json()) as WikiPage;
};

export const moveWikiPage = async (
  apiClient: ApiClient,
  id: string,
  payload: MoveWikiPagePayload,
) => {
  const response = await apiClient.request(`${APP_AUTH_URL}/wiki/${encodeURIComponent(id)}/move`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Failed to move wiki page (${response.status})`);
  }
  return (await response.json()) as WikiPage;
};

export const deleteWikiPage = async (apiClient: ApiClient, id: string) => {
  const response = await apiClient.request(`${APP_AUTH_URL}/wiki/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: JSON_HEADERS,
  });
  if (!response.ok) {
    throw new Error(`Failed to delete wiki page (${response.status})`);
  }
  return (await response.json()) as { message: string };
};
