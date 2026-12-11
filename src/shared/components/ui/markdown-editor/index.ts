import { defineAsyncComponent } from "vue";

// The Lexical editor is only needed once a form/composer is shown, so it is
// split out of the page chunks and loaded on demand (Vue "Async Components").
export const MarkdownEditor = defineAsyncComponent(
  () => import("./MarkdownEditor.vue"),
);
