export type WikiContentFormat = "md" | "odx";

/** Limits enforced by mfex-api (src/wiki/dto). */
export const WIKI_CONTENT_MAX_LENGTH = 500_000;
export const WIKI_TITLE_MAX_LENGTH = 200;

/** Lightweight row returned by `GET /wiki?projectId=` (no content). */
export interface WikiPageSummary {
  id: string;
  parentId: string | null;
  slug: string;
  title: string;
  order: number;
  updatedAt: string;
}

export interface WikiPage {
  id: string;
  projectId: string;
  parentId: string | null;
  slug: string;
  title: string;
  content: string;
  contentFormat: WikiContentFormat;
  order: number;
  createdById: string;
  updatedById: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CreateWikiPagePayload {
  projectId: string;
  title: string;
  content?: string;
  contentFormat?: WikiContentFormat;
  parentId?: string | null;
  slug?: string;
  order?: number;
}

export interface UpdateWikiPagePayload {
  /** Current page version; the API answers 409 on mismatch. */
  version: number;
  title?: string;
  content?: string;
  contentFormat?: WikiContentFormat;
  slug?: string;
}

export interface MoveWikiPagePayload {
  parentId: string | null;
  order: number;
}
