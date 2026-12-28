/**
 * Limits an app's CSS to its own container, `[data-mfex-app="<app>"]`, so it
 * can't reach the shell or the other mini apps on the page.
 *
 *   .text-sm        →  .text-sm:is([data-mfex-app="x"], [data-mfex-app="x"] *)
 *   :root, body     →  :where([data-mfex-app="x"])
 *   .dark (tokens)  →  .dark [data-mfex-app="x"], [data-mfex-app="x"].dark
 *
 * Only the element being styled has to be inside the container, so selectors
 * that start from an ancestor (`.dark .bg-white`) still work. Page-level rules
 * and resets get no added weight (`:where`); classes get one attribute more, so
 * they beat a global class of the same name.
 *
 * Anything rendered outside the container (popups in <body>, the shell's
 * appbar slot) must carry the attribute itself.
 */
const selectorParser = require('postcss-selector-parser');

const PAGE_ROOT = new Set([':root', ':host', 'html', 'body']);
const LEGACY_PSEUDO_ELEMENT = /^:(before|after|first-line|first-letter)$/i;

const isPseudoElement = (node) =>
  node.type === 'pseudo' &&
  (node.value.startsWith('::') || LEGACY_PSEUDO_ELEMENT.test(node.value));

/** Whether a selector weighs no more than a tag, as resets do. */
const isReset = (selector) => {
  let reset = true;
  selector.walk((node) => {
    if (['class', 'id', 'attribute'].includes(node.type)) reset = false;
  });
  return reset;
};

function scopeSelector(selector, scope) {
  const nodes = selector.nodes.filter((node) => node.type !== 'comment');
  let start = nodes.length;
  while (start > 0 && nodes[start - 1].type !== 'combinator') start -= 1;
  const before = nodes.slice(0, start).join('');
  const subject = nodes.slice(start);
  const reset = isReset(selector);

  if (subject.length === 1 && subject[0].type === 'class' && subject[0].value === 'dark') {
    return [`${before.trim()} .dark ${scope}`.trim(), `${before}${scope}.dark`.trim()];
  }

  const root = subject.findIndex((node) => PAGE_ROOT.has(node.toString().trim()));
  if (root !== -1) {
    subject[root] = `:where(${scope})`;
    return [`${before}${subject.join('').trim()}`.trim()];
  }

  const pseudo = subject.findIndex(isPseudoElement);
  const at = pseudo === -1 ? subject.length : pseudo;
  const inside = `${reset ? ':where' : ':is'}(${scope}, ${scope} *)`;
  const head = subject.slice(0, at).join('').trimEnd();
  return [`${before}${head}${inside}${subject.slice(at).join('')}`.trim()];
}

/**
 * @param {{ app: string, exclude?: RegExp }} options `exclude` skips files whose
 *   selectors are already unique, such as a package that prefixes its classes.
 */
module.exports = ({ app, exclude }) => {
  const scope = `[data-mfex-app="${app}"]`;
  return {
    postcssPlugin: 'mfex-app-scope',
    OnceExit(root) {
      if (exclude?.test(root.source?.input.file ?? '')) return;
      root.walkRules((rule) => {
        for (let parent = rule.parent; parent; parent = parent.parent) {
          // Nested rules inherit the scope of the rule around them.
          if (parent.type === 'rule') return;
          if (parent.type === 'atrule' && /keyframes$/i.test(parent.name)) return;
        }
        if (rule.selector.includes(scope)) return;
        const scoped = [];
        selectorParser((list) => {
          list.each((selector) => scoped.push(...scopeSelector(selector, scope)));
        }).processSync(rule.selector);
        rule.selector = [...new Set(scoped)].join(', ');
      });
    },
  };
};
module.exports.postcss = true;
