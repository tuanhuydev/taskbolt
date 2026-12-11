import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import MarkdownEditor from "@/shared/components/ui/markdown-editor/MarkdownEditor.vue";

function mountSource(modelValue = "") {
  return mount(MarkdownEditor, {
    props: { modelValue, mode: "source" },
    attachTo: document.body,
  });
}

function lastEmitted(wrapper: ReturnType<typeof mountSource>): string {
  const events = wrapper.emitted("update:modelValue")!;
  return events[events.length - 1][0] as string;
}

describe("MarkdownEditor — source mode toolbar", () => {
  beforeEach(() => {
    window.prompt = vi.fn();
  });

  it("inserts a fenced code block with the prompted language", async () => {
    vi.mocked(window.prompt).mockReturnValue("python");
    const wrapper = mountSource();
    await wrapper.find('[data-testid="insert-code-block"]').trigger("click");
    expect(lastEmitted(wrapper)).toBe("```python\n\n```");
  });

  it("defaults the prompt to ts and wraps the selection", async () => {
    vi.mocked(window.prompt).mockImplementation((_msg, def) => def ?? null);
    const wrapper = mountSource("let a = 1;");
    const area = wrapper.find("textarea").element as HTMLTextAreaElement;
    area.setSelectionRange(0, area.value.length);
    await wrapper.find('[data-testid="insert-code-block"]').trigger("click");
    expect(lastEmitted(wrapper)).toBe("```ts\nlet a = 1;\n```");
  });

  it("does nothing when the prompt is cancelled", async () => {
    vi.mocked(window.prompt).mockReturnValue(null);
    const wrapper = mountSource();
    await wrapper.find('[data-testid="insert-code-block"]').trigger("click");
    await wrapper.find('[data-testid="insert-table"]').trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  it("inserts the mermaid starter", async () => {
    const wrapper = mountSource();
    await wrapper.find('[data-testid="insert-mermaid"]').trigger("click");
    expect(lastEmitted(wrapper)).toBe("```mermaid\ngraph TD; A-->B\n```");
  });

  it("inserts a table sized from the prompt, 3x3 by default", async () => {
    vi.mocked(window.prompt).mockReturnValue("");
    const wrapper = mountSource();
    await wrapper.find('[data-testid="insert-table"]').trigger("click");
    expect(lastEmitted(wrapper).split("\n")[1]).toBe("| --- | --- | --- |");

    vi.mocked(window.prompt).mockReturnValue("2x4");
    const second = mountSource();
    await second.find('[data-testid="insert-table"]').trigger("click");
    const lines = lastEmitted(second).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("| --- | --- | --- | --- |");
  });

  it("emits typed text", async () => {
    const wrapper = mountSource();
    await wrapper.find("textarea").setValue("hello");
    expect(lastEmitted(wrapper)).toBe("hello");
  });
});
