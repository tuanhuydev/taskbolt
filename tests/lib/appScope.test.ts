import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const root = resolve(__dirname, "../..");
const appScope = require("../../postcss-app-scope.js");
const S = '[data-mfex-app="x"]';

const scope = async (css: string, from = "app.css") =>
  (await postcss([appScope({ app: "x", exclude: /odx-render/ })]).process(css, { from })).css;
const selectorOf = async (selector: string) => (await scope(`${selector} { top: 0 }`)).split(" {")[0];

describe("postcss-app-scope", () => {
  it.each([
    [".text-sm", `.text-sm:is(${S}, ${S} *)`],
    [".hover\\:a:hover", `.hover\\:a:hover:is(${S}, ${S} *)`],
    [".a > .b::before", `.a > .b:is(${S}, ${S} *)::before`],
    [".dark .bg-white", `.dark .bg-white:is(${S}, ${S} *)`],
    [":root", `:where(${S})`],
    ["html, :host", `:where(${S})`],
    ["html", `:where(${S})`],
    ["body", `:where(${S})`],
    [".dark", `.dark ${S}, ${S}.dark`],
    ["*", `*:where(${S}, ${S} *)`],
    ["::before", `:where(${S}, ${S} *)::before`],
    ["button", `button:where(${S}, ${S} *)`],
  ])("limits %s to the container", async (from, to) => {
    expect(await selectorOf(from)).toBe(to);
  });

  it("scopes inside layers and media queries, and leaves keyframes alone", async () => {
    const css = await scope("@layer base { @media print { p { top: 0 } } } @keyframes k { from { top: 0 } }");
    expect(css).toContain(`p:where(${S}, ${S} *)`);
    expect(css).toContain("from { top: 0 }");
  });

  it("does not scope twice, or scope excluded files", async () => {
    const once = await scope(".a { top: 0 }");
    expect(await scope(once)).toBe(once);
    expect(await scope(".odx { top: 0 }", "/node_modules/odx-render/a.css")).toBe(".odx { top: 0 }");
  });

  it("leaves none of the app's own CSS outside the container", async () => {
    const { plugins } = require("../../postcss.config.js");
    const from = resolve(root, "src/shared/styles/globals.css");
    const result = await postcss(plugins).process(readFileSync(from, "utf8"), { from });
    const loose: string[] = [];
    result.root.walkRules((rule) => {
      const inner = (n: any): boolean => !!n && (n.type === "rule" || /keyframes$/.test(n.name ?? "") || inner(n.parent));
      if (inner(rule.parent)) return;
      for (const selector of rule.selectors) if (!selector.includes('[data-mfex-app="taskbolt"]')) loose.push(selector);
    });
    expect(loose).toEqual([]);
  });
});
