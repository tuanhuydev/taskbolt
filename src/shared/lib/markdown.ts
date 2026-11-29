import MarkdownIt from "markdown-it";

// The output goes into v-html and the input is written by other users, so this
// is a security boundary. `html: false` escapes any raw HTML.
const markdownIt = new MarkdownIt({ html: false, breaks: true });

// Images would let an author track who opens a task.
markdownIt.disable("image");

// Anything else, such as javascript: or data:, stays as plain text.
markdownIt.validateLink = (url) => /^(https?:|mailto:)/i.test(url.trim());

markdownIt.renderer.rules.link_open = (tokens, index, options, _env, self) => {
  tokens[index].attrSet("target", "_blank");
  tokens[index].attrSet("rel", "noopener noreferrer");
  return self.renderToken(tokens, index, options);
};

export function renderMarkdown(markdown: string): string {
  if (!markdown) return "";
  return markdownIt.render(markdown);
}
