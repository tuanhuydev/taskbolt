import { describe, expect, it } from "vitest";
import { plainText, type OdxDocument } from "@tuanhuydev/odx-render";
import { renderWikiContent } from "@/features/wiki/render";
import { NEW_PAGE_SLUG, wikiPageDocument } from "@/features/wiki/wikiDocument";

const open = (content: string) => wikiPageDocument({ content, contentFormat: "md" }) as OdxDocument;
const outline = (doc: OdxDocument) => doc.root.children!.map((n) => `${n.type}:${plainText(n)}`);

describe("wikiPageDocument", () => {
  it("hands .odx over as it is stored", () => {
    expect(wikiPageDocument({ content: '{"root":{}}', contentFormat: "odx" })).toBe('{"root":{}}');
  });

  it("puts a blank line between markdown paragraphs, and only there", () => {
    expect(outline(open("# T\n\na\n\nb\n\n- l\n\nc"))).toEqual([
      "heading:T", "paragraph:a", "paragraph:", "paragraph:b", "list:l", "paragraph:c",
    ]);
  });

  it("keeps front matter, which the read view leaves out", () => {
    expect(outline(open("---\nowner: me\n---\ntext"))).toEqual(["code:owner: me", "paragraph:text"]);
  });

  it("uses a slug for new pages that no stored page can have", () => {
    expect(NEW_PAGE_SLUG).not.toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/); // mfex-api WIKI_SLUG_REGEX
  });
});

describe("renderWikiContent", () => {
  it("shows blank lines of .odx pages only", () => {
    const doc = open("a\n\nb");
    expect(renderWikiContent(JSON.stringify(doc), "odx").html).toContain("odx-blank");
    expect(renderWikiContent("a\n\nb", "md").html).not.toContain("odx-blank");
  });
});
