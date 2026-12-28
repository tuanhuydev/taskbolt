<template>
  <div ref="host" class="min-h-0" />
</template>

<script setup lang="ts">
// One Doc's block editor (React), mounted as an island. Imported only by the edit page, so
// React and Lexical load on the edit route alone. The document and title are read once, on
// mount: give the component a new `key` to show another document.
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from "vue";
import type { OdxDocument } from "@tuanhuydev/odx-render";
import {
  mountOdxEditor,
  type BlocksHost,
  type MountedOdxEditor,
} from "@tuanhuydev/odx-render/editor";
import "@tuanhuydev/odx-render/editor.css";
import { useColorMode } from "@/shared/composables/useColorMode";
import { useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import { WIKI_TITLE_MAX_LENGTH } from "@/shared/types/wiki";

const props = defineProps<{
  document: OdxDocument | string | null;
  title: string;
  titlePlaceholder: string;
  autofocus?: boolean;
}>();
const emit = defineEmits<{
  /** The content changed (once per edit; read it with `getDocument`). */
  change: [];
  "update:title": [title: string];
  /** The document could not be opened; nothing is shown. */
  error: [error: unknown];
}>();

const { t, language } = useTaskboltTranslation();
const toast = useToast();
const { mode } = useColorMode();
const host = useTemplateRef<HTMLElement>("host");
let editor: MountedOdxEditor | null = null;

const locale = computed(() => (language.value.startsWith("vi") ? "vi" : "en"));
const messages = computed(() => ({ "Upload a picture": t("wiki.imageHint") }));

const editorHost: BlocksHost = {
  notifyError: (message) => toast.error(message),
  // The wiki has no file storage: pictures live inside the page, which may hold 500,000
  // characters in all. Larger ones are scaled down to about 150 KB.
  maxImageLength: 200_000,
};

onMounted(() => {
  try {
    editor = mountOdxEditor(host.value!, {
      initialDocument: props.document,
      initialTitle: props.title,
      titlePlaceholder: props.titlePlaceholder,
      titleMaxLength: WIKI_TITLE_MAX_LENGTH,
      autoFocus: props.autofocus ? "title" : undefined,
      onTitleChange: (title) => emit("update:title", title),
      onChange: () => emit("change"),
      theme: mode.value,
      locale: locale.value,
      messages: messages.value,
      host: editorHost,
      privateBlocks: "preserve",
      className: "wiki-block-editor",
    });
    // The editor's menus live in <body>, outside the element our CSS is limited to.
    for (const menus of document.querySelectorAll<HTMLElement>("body > .wiki-block-editor")) {
      menus.dataset.mfexApp = "taskbolt";
    }
  } catch (error) {
    emit("error", error);
  }
});

watch([mode, locale, messages], () =>
  editor?.update({ theme: mode.value, locale: locale.value, messages: messages.value }),
);

onBeforeUnmount(() => {
  editor?.unmount();
  editor = null;
});

defineExpose({
  getDocument: (): OdxDocument | null => editor?.getDocument() ?? null,
});
</script>

<style>
/* Not scoped: the class is also on the editor's menu container, which lives in <body>. */
.wiki-block-editor {
  --odx-editor-font: "Google Sans", Roboto, Helvetica, Arial, sans-serif;
  --odx-editor-ui-font: var(--odx-editor-font);
  --odx-editor-bg: hsl(var(--background));
  --odx-editor-fg: hsl(var(--foreground));
  --odx-editor-muted: hsl(var(--muted-foreground));
  --odx-editor-border: hsl(var(--border));
  --odx-editor-chrome-bg: hsl(var(--muted));
}

/* The page sits on a `bg-white` card, which is this colour in dark mode (globals.css). */
.wiki-block-editor.is-dark {
  --odx-editor-bg: #172733;
  --odx-editor-chrome-bg: #0f1a22;
}
</style>
