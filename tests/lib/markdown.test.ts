import { describe, it, expect } from "vitest";
import { renderMarkdown } from "@/shared/lib/markdown";

const parse = (markdown: string) => {
  const root = document.createElement("div");
  root.innerHTML = renderMarkdown(markdown);
  return root;
};

describe("renderMarkdown", () => {
  it.each([
    '<img src=x onerror="alert(1)">',
    "<script>alert(1)</script>",
    '<a href="javascript:alert(1)">x</a>',
    "<iframe src=https://example.com></iframe>",
    "# <img src=x onerror=alert(1)>",
    "`<img src=x onerror=alert(1)>`",
  ])("shows raw HTML as text: %s", (input) => {
    expect(parse(input).querySelector("img, script, iframe, a")).toBeNull();
  });

  it.each([
    "[x](javascript:alert(1))",
    "[x](JavaScript:alert(1))",
    "[x](&#106;avascript:alert(1))",
    "[x](data:text/html,hi)",
    "[x](vbscript:msgbox)",
    "[x](//example.com)",
    "<javascript:alert(1)>",
  ])("does not link an unsafe URL: %s", (input) => {
    expect(parse(input).querySelector("a")).toBeNull();
  });

  it("cannot break out of the href attribute", () => {
    const link = parse('[x](https://example.com/"onmouseover="alert(1))')
      .querySelector("a");
    expect(link?.getAttribute("onmouseover") ?? null).toBeNull();
  });

  it("does not load images", () => {
    expect(parse("![x](https://example.com/a.png)").querySelector("img")).toBeNull();
  });

  it("opens safe links in a new tab without access to this one", () => {
    const link = parse("[docs](https://example.com)").querySelector("a")!;
    expect(link.getAttribute("href")).toBe("https://example.com");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("keeps the formatting the editor produces", () => {
    const root = parse("## Title\n\n**bold** *italic* `code`\nnext line\n\n- one\n- two\n\n> quote");
    for (const tag of ["h2", "strong", "em", "code", "br", "ul li", "blockquote"]) {
      expect(root.querySelector(tag), tag).not.toBeNull();
    }
  });

  it("returns nothing for empty input", () => {
    expect(renderMarkdown("")).toBe("");
  });

  it("keeps headings and nested lists flat (no collapsible sections)", () => {
    expect(renderMarkdown("## A\n\n- x\n  - y")).not.toContain("<details");
  });
});
