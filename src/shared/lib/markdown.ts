import { markdownToOdx } from "@tuanhuydev/odx-render";
import { renderToHtml } from "@tuanhuydev/odx-render/html";

// The output goes into v-html and the input is written by other users, so this
// is a security boundary. The shared odx engine (the only content renderer in
// mfex) escapes raw HTML; `allowRelativeLinks: false` keeps only http(s),
// mailto and #fragment links; `allowRemoteImages: false` never loads remote
// images, which would let an author track who opens a task.
export function renderMarkdown(markdown: string): string {
  if (!markdown) return "";
  return renderToHtml(markdownToOdx(markdown, { breaks: true }), {
    allowRelativeLinks: false,
    allowRemoteImages: false,
    linkTarget: "_blank",
    // Short task text stays flat; collapsible sections are for wiki pages.
    folds: false,
  });
}
