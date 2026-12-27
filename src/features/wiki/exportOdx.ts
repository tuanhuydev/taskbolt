import { markdownToOdx, parseOdx, stripPrivate, type OdxNode } from "@tuanhuydev/odx-render";
import type { WikiPage } from "@/shared/types/wiki";

const paragraph = (text?: string): OdxNode => ({
  type: "paragraph",
  version: 1,
  format: "",
  indent: 0,
  direction: null,
  children: text
    ? [{ type: "text", version: 1, text, format: 0, mode: "normal", style: "", detail: 0 }]
    : [],
});

/** One Doc rejects a file whose elements lack `indent`, or that has a node type it does not know. */
function toOneDocNode(node: OdxNode): OdxNode {
  // One Doc has no horizontal rule node yet; keep the break visible as text.
  if (node.type === "horizontalrule") return paragraph("———");
  if (!Array.isArray(node.children)) return node;
  return { format: "", indent: 0, direction: null, ...node, children: node.children.map(toOneDocNode) };
}

/** The page as .odx file text that One Doc can open. Private blocks are left out. */
export function wikiPageToOdx(page: Pick<WikiPage, "content" | "contentFormat">): string {
  const doc = stripPrivate(
    page.contentFormat === "odx" ? parseOdx(page.content) : markdownToOdx(page.content),
  );
  const root = toOneDocNode(doc.root);
  // One Doc also rejects an empty document.
  if (!root.children?.length) root.children = [paragraph()];
  return JSON.stringify({ ...doc, root });
}

/** Page title as a file name that is valid on macOS, Windows and Linux. */
export function odxFileName(title: string): string {
  const name = title
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|[. ]+$/g, "")
    .slice(0, 100)
    .trim();
  return `${name || "wiki-page"}.odx`;
}

export function downloadWikiPage(page: Pick<WikiPage, "title" | "content" | "contentFormat">): void {
  const url = URL.createObjectURL(new Blob([wikiPageToOdx(page)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = odxFileName(page.title);
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the blob after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
