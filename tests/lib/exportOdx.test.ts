import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadWikiPage, odxFileName, wikiPageToOdx } from "@/features/wiki/exportOdx";

type Node = { type: string; indent?: number; text?: string; children?: Node[] };
const all = (node: Node): Node[] => [node, ...(node.children ?? []).flatMap(all)];
const md = (content: string): Node => JSON.parse(wikiPageToOdx({ content, contentFormat: "md" })).root;

afterEach(() => vi.restoreAllMocks());

describe("wikiPageToOdx", () => {
  it("gives every element the indent One Doc requires", () => {
    const nodes = all(md("# T\n\n> q\n\n- a\n  - b\n\n|a|b|\n|-|-|\n|1|2|"));
    expect(nodes.some((n) => n.type === "listitem")).toBe(true);
    expect(nodes.filter((n) => n.children && n.indent === undefined)).toEqual([]);
  });

  it("replaces horizontal rules, which One Doc cannot open", () => {
    const nodes = all(md("a\n\n---\n\nb"));
    expect(nodes.some((n) => n.type === "horizontalrule")).toBe(false);
    expect(nodes.some((n) => n.text === "———")).toBe(true);
  });

  it("never exports an empty document", () => {
    expect(md("").children).toHaveLength(1);
  });

  it("leaves private blocks out of both formats", () => {
    expect(JSON.stringify(md("open\n\n:::private\nsecret\n:::"))).not.toContain("secret");
    const text = (t: string) => ({ type: "paragraph", version: 1, indent: 2, children: [{ type: "text", version: 1, text: t }] });
    const content = JSON.stringify({
      root: { type: "root", version: 1, children: [text("open"), { type: "privateblock", version: 1, children: [text("secret")] }] },
    });
    const out = wikiPageToOdx({ content, contentFormat: "odx" });
    expect(out).toContain("open");
    expect(out).not.toContain("secret");
    expect(JSON.parse(out).root.children[0].indent).toBe(2);
  });

  it("throws on a damaged .odx page", () => {
    expect(() => wikiPageToOdx({ content: "{", contentFormat: "odx" })).toThrow();
  });
});

describe("odxFileName", () => {
  it.each([
    ["Kế hoạch 2026", "Kế hoạch 2026.odx"],
    ['a/b: "c"?', "a b c.odx"],
    ["../..", "wiki-page.odx"],
    ["", "wiki-page.odx"],
  ])("%s -> %s", (title, name) => expect(odxFileName(title)).toBe(name));
});

describe("downloadWikiPage", () => {
  it("does not start a download when the page cannot be converted", () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    expect(() => downloadWikiPage({ title: "T", content: "{", contentFormat: "odx" })).toThrow();
    expect(click).not.toHaveBeenCalled();
    downloadWikiPage({ title: "T", content: "hi", contentFormat: "md" });
    expect(click).toHaveBeenCalledOnce();
  });
});
