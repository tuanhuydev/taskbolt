import { describe, it, expect } from "vitest";
import {
  buildTable,
  insertCodeBlock,
  insertMermaidBlock,
  insertTable,
  normalizeCodeLanguage,
  parseTableSize,
} from "@/shared/lib/markdown-insert";

describe("normalizeCodeLanguage", () => {
  it("defaults to ts when blank or null", () => {
    expect(normalizeCodeLanguage("")).toBe("ts");
    expect(normalizeCodeLanguage("   ")).toBe("ts");
    expect(normalizeCodeLanguage(null)).toBe("ts");
  });
  it("keeps valid languages and strips unsafe characters", () => {
    expect(normalizeCodeLanguage(" python ")).toBe("python");
    expect(normalizeCodeLanguage("c++")).toBe("c++");
    expect(normalizeCodeLanguage("ts\n```")).toBe("ts");
  });
});

describe("parseTableSize", () => {
  it("parses RxC variants", () => {
    expect(parseTableSize("4x2")).toEqual({ rows: 4, cols: 2 });
    expect(parseTableSize(" 5 X 6 ")).toEqual({ rows: 5, cols: 6 });
    expect(parseTableSize("2,3")).toEqual({ rows: 2, cols: 3 });
  });
  it("falls back to 3x3 for blank or garbage", () => {
    expect(parseTableSize("")).toEqual({ rows: 3, cols: 3 });
    expect(parseTableSize(null)).toEqual({ rows: 3, cols: 3 });
    expect(parseTableSize("wide")).toEqual({ rows: 3, cols: 3 });
  });
  it("clamps to sane bounds", () => {
    expect(parseTableSize("0x0")).toEqual({ rows: 1, cols: 1 });
    expect(parseTableSize("999x999")).toEqual({ rows: 50, cols: 20 });
  });
});

describe("buildTable", () => {
  it("builds a GFM pipe table with header, separator and body rows", () => {
    expect(buildTable(3, 2)).toBe(
      ["| Column 1 | Column 2 |", "| --- | --- |", "|     |     |", "|     |     |"].join("\n"),
    );
  });

  it("treats rows as including the header row", () => {
    expect(buildTable(1, 1).split("\n")).toHaveLength(2);
  });
});

describe("insertCodeBlock", () => {
  it("inserts an empty ts block at the cursor with the cursor inside", () => {
    const r = insertCodeBlock("", 0, 0);
    expect(r.value).toBe("```ts\n\n```");
    expect(r.selectionStart).toBe(6);
    expect(r.selectionEnd).toBe(6);
  });

  it("wraps the selection and keeps it selected", () => {
    const value = "intro\n\nconst a = 1;\n\noutro";
    const start = value.indexOf("const");
    const end = start + "const a = 1;".length;
    const r = insertCodeBlock(value, start, end, "js");
    expect(r.value).toBe("intro\n\n```js\nconst a = 1;\n```\n\noutro");
    expect(r.value.slice(r.selectionStart, r.selectionEnd)).toBe("const a = 1;");
  });

  it("separates the block from surrounding text with blank lines", () => {
    const r = insertCodeBlock("before after", 6, 6);
    expect(r.value).toBe("before\n\n```ts\n\n```\n\nafter");
    expect(r.value.slice(0, r.selectionStart).endsWith("```ts\n")).toBe(true);
  });

  it("uses a longer fence when the selection contains backticks", () => {
    const value = "```x```";
    const r = insertCodeBlock(value, 0, value.length);
    expect(r.value).toBe("````ts\n```x```\n````");
  });
});

describe("insertMermaidBlock", () => {
  it("inserts the starter diagram", () => {
    const r = insertMermaidBlock("", 0, 0);
    expect(r.value).toBe("```mermaid\ngraph TD; A-->B\n```");
    expect(r.value.slice(r.selectionStart, r.selectionEnd)).toBe("graph TD; A-->B");
  });

  it("uses the selection as the diagram body", () => {
    const value = "x\n\nA-->C";
    const r = insertMermaidBlock(value, 3, value.length);
    expect(r.value).toBe("x\n\n```mermaid\nA-->C\n```");
  });
});

describe("insertTable", () => {
  it("inserts a 3x3 table by default, selecting the first header", () => {
    const r = insertTable("", 0, 0);
    const lines = r.value.split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe("| --- | --- | --- |");
    expect(r.value.slice(r.selectionStart, r.selectionEnd)).toBe("Column 1");
  });

  it("honours rows/cols and pads with blank lines", () => {
    const r = insertTable("a\nb", 1, 1, 4, 2);
    const [head, rest] = r.value.split("\n\n");
    expect(head).toBe("a");
    expect(rest.split("\n")).toHaveLength(5);
    expect(r.value.endsWith("\n\nb")).toBe(true);
  });

  it("replaces a selected range", () => {
    const r = insertTable("keep SELECTED keep", 5, 13, 2, 2);
    expect(r.value).not.toContain("SELECTED");
    expect(r.value.startsWith("keep\n\n| Column 1")).toBe(true);
  });
});
