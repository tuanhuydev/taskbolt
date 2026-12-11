// Pure helpers for inserting markdown blocks into a plain-text source editor.
// Each takes the current value plus the textarea selection and returns the new
// value and the selection to restore, so they can be tested without a DOM.

export interface InsertResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export const DEFAULT_CODE_LANGUAGE = "ts";
export const MERMAID_STARTER = "graph TD; A-->B";
export const DEFAULT_TABLE_SIZE = { rows: 3, cols: 3 } as const;

const MAX_TABLE_ROWS = 50;
const MAX_TABLE_COLS = 20;

/** Keeps characters valid in a fence info string; falls back to the default. */
export function normalizeCodeLanguage(input: string | null | undefined): string {
  const cleaned = (input ?? "").trim().replace(/[^A-Za-z0-9_+#.-]/g, "");
  return cleaned || DEFAULT_CODE_LANGUAGE;
}

/** Parses "RxC" (also "R×C", "R,C", "R C"). Blank or unparsable gives the default. */
export function parseTableSize(input: string | null | undefined): {
  rows: number;
  cols: number;
} {
  const match = /^\s*(\d+)\s*[x×*,\s]\s*(\d+)\s*$/i.exec(input ?? "");
  if (!match) return { ...DEFAULT_TABLE_SIZE };
  const clamp = (n: number, max: number) => Math.min(Math.max(n, 1), max);
  return {
    rows: clamp(Number(match[1]), MAX_TABLE_ROWS),
    cols: clamp(Number(match[2]), MAX_TABLE_COLS),
  };
}

/** GFM pipe table; `rows` counts the header row, so 3x3 is a header + 2 body rows. */
export function buildTable(rows: number, cols: number): string {
  const row = (cell: (c: number) => string) =>
    `| ${Array.from({ length: cols }, (_, c) => cell(c)).join(" | ")} |`;
  const lines = [row((c) => `Column ${c + 1}`), row(() => "---")];
  for (let r = 1; r < rows; r++) lines.push(row(() => "   "));
  return lines.join("\n");
}

function fenceFor(body: string): string {
  const longestRun = Math.max(0, ...(body.match(/`+/g) ?? []).map((run) => run.length));
  return "`".repeat(Math.max(3, longestRun + 1));
}

/**
 * Replaces [start, end) with `block`, padded with blank lines so it forms its
 * own markdown block. `focusStart`/`focusEnd` are offsets inside `block`.
 */
function insertBlock(
  value: string,
  start: number,
  end: number,
  block: string,
  focusStart: number,
  focusEnd: number,
): InsertResult {
  const from = Math.min(start, end);
  const to = Math.max(start, end);
  // Trailing/leading spaces around the cursor would end up on the block's lines.
  const before = value.slice(0, from).replace(/[ \t]+$/, "");
  const after = value.slice(to).replace(/^[ \t]+/, "");

  let lead = "";
  if (before) lead = before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  let trail = "";
  if (after) trail = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";

  const offset = before.length + lead.length;
  return {
    value: before + lead + block + trail + after,
    selectionStart: offset + focusStart,
    selectionEnd: offset + focusEnd,
  };
}

/** Wraps the selection in a fenced code block, or inserts an empty one. */
export function insertCodeBlock(
  value: string,
  start: number,
  end: number,
  language: string = DEFAULT_CODE_LANGUAGE,
): InsertResult {
  const lang = normalizeCodeLanguage(language);
  const selected = value.slice(Math.min(start, end), Math.max(start, end));
  const fence = fenceFor(selected);
  const head = `${fence}${lang}\n`;
  const block = `${head}${selected}\n${fence}`;
  return insertBlock(value, start, end, block, head.length, head.length + selected.length);
}

/** Inserts a mermaid block; a non-empty selection becomes its body. */
export function insertMermaidBlock(value: string, start: number, end: number): InsertResult {
  const selected = value.slice(Math.min(start, end), Math.max(start, end));
  const body = selected || MERMAID_STARTER;
  const fence = fenceFor(body);
  const head = `${fence}mermaid\n`;
  return insertBlock(value, start, end, `${head}${body}\n${fence}`, head.length, head.length + body.length);
}

/** Inserts a GFM table at the cursor, selecting the first header cell. */
export function insertTable(
  value: string,
  start: number,
  end: number,
  rows: number = DEFAULT_TABLE_SIZE.rows,
  cols: number = DEFAULT_TABLE_SIZE.cols,
): InsertResult {
  const table = buildTable(rows, cols);
  const firstCell = "Column 1";
  const at = table.indexOf(firstCell);
  return insertBlock(value, start, end, table, at, at + firstCell.length);
}
