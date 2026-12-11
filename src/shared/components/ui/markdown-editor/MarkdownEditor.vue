<script setup lang="ts">
import { shallowRef, nextTick, onMounted, onBeforeUnmount, watch, useTemplateRef } from "vue";
import {
  createEditor,
  $getRoot,
  $createParagraphNode,
  type LexicalEditor,
} from "lexical";
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  TRANSFORMERS,
} from "@lexical/markdown";
import { registerRichText, HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListNode, ListItemNode } from "@lexical/list";
import { LinkNode } from "@lexical/link";
import { FORMAT_TEXT_COMMAND } from "lexical";
import { Bold, Italic, Code, SquareCode, Workflow, Table } from "lucide-vue-next";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import {
  DEFAULT_CODE_LANGUAGE,
  DEFAULT_TABLE_SIZE,
  insertCodeBlock,
  insertMermaidBlock,
  insertTable,
  parseTableSize,
  type InsertResult,
} from "@/shared/lib/markdown-insert";
import { cn } from "@/shared/lib/utils";
import type { HTMLAttributes } from "vue";

// "rich" is the Lexical editor (inline formatting only). "source" is a plain
// markdown textarea that keeps fenced code, mermaid and tables intact, which
// the rich editor cannot round-trip.
const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    class?: HTMLAttributes["class"];
    mode?: "rich" | "source";
  }>(),
  { modelValue: undefined, placeholder: undefined, class: undefined, mode: "rich" },
);

const { t } = useTaskboltTranslation();

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const editorRef = useTemplateRef<HTMLDivElement>("editorRef");
// External class instance: keep it out of deep reactivity (shallowRef).
const editorInstance = shallowRef<LexicalEditor | null>(null);
const sourceRef = useTemplateRef<HTMLTextAreaElement>("sourceRef");

// Initialize editor
onMounted(() => {
  if (props.mode !== "rich" || !editorRef.value) return;

  const editor = createEditor({
    namespace: "MarkdownEditor",
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode],
    onError: (error: Error) => {
      console.error("Lexical editor error:", error);
    },
  });

  // Register rich text plugin
  registerRichText(editor);

  // Set editor root element
  editor.setRootElement(editorRef.value);

  // Initialize with markdown if provided
  if (props.modelValue) {
    editor.update(() => {
      $convertFromMarkdownString(props.modelValue || "", TRANSFORMERS);
    });
  } else {
    editor.update(() => {
      const root = $getRoot();
      if (root.isEmpty()) {
        const paragraph = $createParagraphNode();
        root.append(paragraph);
      }
    });
  }

  // Listen to changes and emit markdown
  const removeUpdateListener = editor.registerUpdateListener(
    ({ editorState }) => {
      editorState.read(() => {
        const markdown = $convertToMarkdownString(TRANSFORMERS);
        emit("update:modelValue", markdown);
      });
    },
  );

  editorInstance.value = editor;

  // Cleanup
  onBeforeUnmount(() => {
    removeUpdateListener();
    editor.setRootElement(null);
  });
});

// Watch for external changes
watch(
  () => props.modelValue,
  (newValue) => {
    if (!editorInstance.value) return;

    editorInstance.value.update(() => {
      const currentMarkdown = $convertToMarkdownString(TRANSFORMERS);
      if (currentMarkdown !== newValue && newValue !== undefined) {
        const root = $getRoot();
        root.clear();
        $convertFromMarkdownString(newValue || "", TRANSFORMERS);
      }
    });
  },
);

// Toolbar actions
function formatBold() {
  if (!editorInstance.value) return;
  editorInstance.value.dispatchCommand(FORMAT_TEXT_COMMAND, "bold");
}

function formatItalic() {
  if (!editorInstance.value) return;
  editorInstance.value.dispatchCommand(FORMAT_TEXT_COMMAND, "italic");
}

function formatCode() {
  if (!editorInstance.value) return;
  editorInstance.value.dispatchCommand(FORMAT_TEXT_COMMAND, "code");
}

// Source-mode block insertion, applied at the textarea selection.
function applyInsertion(
  build: (value: string, start: number, end: number) => InsertResult,
) {
  const area = sourceRef.value;
  if (!area) return;
  const result = build(props.modelValue ?? "", area.selectionStart, area.selectionEnd);
  emit("update:modelValue", result.value);
  nextTick(() => {
    area.focus();
    area.setSelectionRange(result.selectionStart, result.selectionEnd);
  });
}

function addCodeBlock() {
  const language = window.prompt(t("markdownEditor.codeLanguagePrompt"), DEFAULT_CODE_LANGUAGE);
  if (language === null) return;
  applyInsertion((value, start, end) => insertCodeBlock(value, start, end, language));
}

function addMermaidBlock() {
  applyInsertion(insertMermaidBlock);
}

function addTable() {
  const size = window.prompt(
    t("markdownEditor.tableSizePrompt"),
    `${DEFAULT_TABLE_SIZE.rows}x${DEFAULT_TABLE_SIZE.cols}`,
  );
  if (size === null) return;
  const { rows, cols } = parseTableSize(size);
  applyInsertion((value, start, end) => insertTable(value, start, end, rows, cols));
}

function onSourceInput(event: Event) {
  emit("update:modelValue", (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <div
    :class="cn('border rounded-md overflow-hidden bg-background dark:bg-transparent', props.class)"
  >
    <!-- Toolbar -->
    <div v-if="mode === 'source'" class="flex items-center gap-1 p-2 border-b bg-muted/30">
      <button
        type="button"
        class="p-1.5 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
        data-testid="insert-code-block"
        :title="t('markdownEditor.codeBlock')"
        :aria-label="t('markdownEditor.codeBlock')"
        @click="addCodeBlock"
      >
        <SquareCode class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
        data-testid="insert-mermaid"
        :title="t('markdownEditor.mermaid')"
        :aria-label="t('markdownEditor.mermaid')"
        @click="addMermaidBlock"
      >
        <Workflow class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
        data-testid="insert-table"
        :title="t('markdownEditor.table')"
        :aria-label="t('markdownEditor.table')"
        @click="addTable"
      >
        <Table class="h-4 w-4" />
      </button>
    </div>
    <div v-else class="flex items-center gap-1 p-2 border-b bg-muted/30">
      <button
        type="button"
        class="p-1.5 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
        title="Bold (Ctrl+B)"
        @click="formatBold"
      >
        <Bold class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
        title="Italic (Ctrl+I)"
        @click="formatItalic"
      >
        <Italic class="h-4 w-4" />
      </button>
      <button
        type="button"
        class="p-1.5 rounded hover:bg-accent hover:text-accent-foreground transition-colors"
        title="Code (Ctrl+`)"
        @click="formatCode"
      >
        <Code class="h-4 w-4" />
      </button>
      <div class="w-px h-5 bg-border mx-1" />
      <span class="text-xs text-muted-foreground px-2">Markdown supported</span>
    </div>

    <!-- Editor content -->
    <textarea
      v-if="mode === 'source'"
      ref="sourceRef"
      :value="modelValue ?? ''"
      :placeholder="placeholder || 'Enter description...'"
      spellcheck="false"
      class="block w-full min-h-50 max-h-100 resize-y bg-transparent p-3 font-mono text-sm focus:outline-none"
      @input="onSourceInput"
    />
    <div
      v-else
      ref="editorRef"
      contenteditable="true"
      :class="
        cn(
          'min-h-50 max-h-100 overflow-y-auto p-3 text-sm focus:outline-none',
          'prose prose-sm max-w-none dark:prose-invert',
        )
      "
      :data-placeholder="placeholder || 'Enter description...'"
    />
  </div>
</template>

<style scoped>
/* Placeholder styles */
[contenteditable]:empty:before {
  content: attr(data-placeholder);
  color: hsl(var(--muted-foreground));
  pointer-events: none;
  position: absolute;
}

[contenteditable]:focus {
  outline: none;
}

/* Lexical editor styles */
:deep(p) {
  margin: 0.5em 0;
}

:deep(h1) {
  font-size: 1.5em;
  font-weight: 600;
  margin: 1em 0 0.5em;
}

:deep(h2) {
  font-size: 1.25em;
  font-weight: 600;
  margin: 0.75em 0 0.5em;
}

:deep(h3) {
  font-size: 1.1em;
  font-weight: 600;
  margin: 0.75em 0 0.5em;
}

:deep(ul),
:deep(ol) {
  margin: 0.5em 0;
  padding-left: 1.5em;
}

:deep(li) {
  margin: 0.25em 0;
}

:deep(a) {
  color: hsl(var(--primary));
  text-decoration: underline;
}

:deep(code) {
  background-color: hsl(var(--muted));
  padding: 0.125em 0.25em;
  border-radius: 0.25em;
  font-size: 0.9em;
}

:deep(pre) {
  background-color: hsl(var(--muted));
  padding: 0.75em;
  border-radius: 0.375em;
  overflow-x: auto;
}

:deep(blockquote) {
  border-left: 3px solid hsl(var(--border));
  padding-left: 1em;
  margin: 0.75em 0;
  color: hsl(var(--muted-foreground));
}
</style>
