import { markdownToOdx, type OdxDocument, type OdxNode } from "@tuanhuydev/odx-render";
import type { WikiPage } from "@/shared/types/wiki";

/** Slug of the edit route for a page that is not saved yet. Real slugs never contain "_". */
export const NEW_PAGE_SLUG = "_new";

function markdownDocument(markdown: string): OdxDocument {
  const doc = markdownToOdx(markdown, { frontMatter: "code" });
  const isText = (node?: OdxNode) => node?.type === "paragraph";
  // Paragraphs have no margins in the block editor: people press Enter twice between them, so
  // give converted ones the same blank line or they run together.
  const children = (doc.root.children ?? []).flatMap((node, i, all) =>
    isText(node) && isText(all[i - 1]) ? [{ ...node, children: [] }, node] : [node],
  );
  return { ...doc, root: { ...doc.root, children } };
}

/**
 * A stored page as the document the block editor opens. Markdown is converted in memory only:
 * the page keeps its format until changed content is saved. Front matter, which the read view
 * leaves out, becomes a code block so that saving does not drop it.
 */
export function wikiPageDocument(
  page: Pick<WikiPage, "content" | "contentFormat">,
): OdxDocument | string {
  return page.contentFormat === "odx"
    ? page.content
    : markdownDocument(page.content);
}
