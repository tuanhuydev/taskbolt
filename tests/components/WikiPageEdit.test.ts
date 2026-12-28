import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { defineComponent, h, ref } from "vue";
import { plainText, type OdxDocument, type OdxNode } from "@tuanhuydev/odx-render";

vi.mock("@tuanhuydev/odx-render/editor.css", () => ({}));

import WikiPageEdit from "@/features/wiki/WikiPageEdit.vue";
import { WikiContextKey } from "@/features/wiki/useWiki";
import { mockApiClient, mockShellServices, mockToastService } from "../mocks/shell-services";
import { SHELL_SERVICES_KEY } from "@/shared/composables/useShellServices";
import { ProjectContextKey } from "@/shared/composables/useProject";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/:projectId?/wiki", name: "wiki", component: { template: "<div />" } },
    { path: "/:projectId?/wiki/:slug", name: "wiki-page", component: { template: "<div />" } },
    { path: "/:projectId?/wiki/:slug/edit", name: "wiki-page-edit", component: WikiPageEdit },
  ],
});

const paragraph = (text: string): OdxNode => ({ type: "paragraph", version: 1, children: [{ type: "text", version: 1, text }] });
const secret = (text: string): OdxNode => ({ type: "privateblock", version: 1, children: [paragraph(text)] });
const odx = (...children: OdxNode[]) => JSON.stringify({ root: { type: "root", version: 1, children } });
const textsOf = (content: string) => (JSON.parse(content) as OdxDocument).root.children!.map(plainText);

const page = (over: Record<string, unknown> = {}) => ({
  id: "p1", projectId: "proj-1", parentId: null, slug: "home", title: "Home",
  content: odx(paragraph("server")), contentFormat: "odx", order: 0, createdById: "u", updatedById: "u",
  version: 1, createdAt: "2024-01-01T00:00:00Z", updatedAt: "2024-01-02T00:00:00Z", deletedAt: null,
  ...over,
});

const json = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const mounted: Array<{ unmount: () => void }> = [];
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

/** Stands in for the React editor: one paragraph in a textarea, and the title in an input. */
const EditorStub = defineComponent({
  props: { document: { type: null, default: null }, title: { type: String, default: "" } },
  emits: ["change", "update:title", "error"],
  setup(props, { emit, expose }) {
    const doc = (typeof props.document === "string" ? JSON.parse(props.document) : props.document) as OdxDocument | null;
    let text = doc ? plainText(doc.root) : "";
    expose({ getDocument: () => JSON.parse(odx(paragraph(text))) });
    return () =>
      h("div", [
        h("input", { class: "title", value: props.title, onInput: (e: Event) => emit("update:title", (e.target as HTMLInputElement).value) }),
        h("textarea", { class: "content", value: text, onInput: (e: Event) => { text = (e.target as HTMLTextAreaElement).value; emit("change"); } }),
      ]);
  },
});

async function mountEdit({ path = "/proj-1/wiki/home/edit", real = false } = {}) {
  await router.push(path);
  const patchPage = vi.fn();
  const addPage = vi.fn();
  const wrapper = mount({ template: "<router-view />" }, {
    attachTo: document.body,
    global: {
      plugins: [router],
      stubs: real ? {} : { WikiEditor: EditorStub },
      provide: {
        [SHELL_SERVICES_KEY as symbol]: mockShellServices,
        [WikiContextKey as symbol]: { patchPage, addPage },
        [ProjectContextKey as symbol]: { selectedProjectId: ref("proj-1"), setSelectedProjectId: vi.fn() },
      },
    },
  });
  mounted.push(wrapper);
  await flushPromises();
  return { wrapper, patchPage, addPage };
}

const lastBody = () => JSON.parse(String(vi.mocked(mockApiClient.request).mock.calls.at(-1)![1]!.body));
const buttonByText = (w: ReturnType<typeof mount>, text: string) =>
  w.findAll("button").find((b) => b.text() === `taskbolt:${text}`);

describe("WikiPageEdit", () => {
  beforeEach(() => {
    vi.mocked(mockApiClient.request).mockReset();
    window.confirm = vi.fn(() => true);
  });

  async function conflictedEditor() {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const ctx = await mountEdit();
    await ctx.wrapper.find(".content").setValue("my draft");
    vi.mocked(mockApiClient.request)
      .mockResolvedValueOnce(json({}, 409)) // PATCH conflicts
      .mockResolvedValueOnce(json(page({ version: 5, content: odx(paragraph("theirs")) }))); // latest copy
    await buttonByText(ctx.wrapper, "wiki.save")!.trigger("click");
    await flushPromises();
    return ctx;
  }

  it("keeps the draft and shows a single banner on 409 (no toast)", async () => {
    const { wrapper } = await conflictedEditor();
    expect(wrapper.find("[role=alert]").exists()).toBe(true);
    expect((wrapper.find(".content").element as HTMLTextAreaElement).value).toBe("my draft");
    expect(mockToastService.error).not.toHaveBeenCalled();
  });

  it("'overwrite with mine' retries with the server's new version", async () => {
    const { wrapper, patchPage } = await conflictedEditor();
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ version: 6, content: odx(paragraph("my draft")) })));
    await buttonByText(wrapper, "wiki.conflictOverwrite")!.trigger("click");
    await flushPromises();
    const [, init] = vi.mocked(mockApiClient.request).mock.calls.at(-1)!;
    expect(JSON.parse(String(init!.body))).toMatchObject({ version: 5, content: odx(paragraph("my draft")) });
    expect(patchPage).toHaveBeenCalled();
  });

  it("'discard mine' loads the server version and clears the banner", async () => {
    const { wrapper } = await conflictedEditor();
    await buttonByText(wrapper, "wiki.conflictDiscard")!.trigger("click");
    await flushPromises();
    expect(wrapper.find("[role=alert]").exists()).toBe(false);
    expect((wrapper.find(".content").element as HTMLTextAreaElement).value).toBe("theirs");
  });

  it("asks before leaving with unsaved changes and stays when declined", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper } = await mountEdit();
    await wrapper.find(".content").setValue("changed");
    vi.mocked(window.confirm).mockReturnValue(false);
    await router.push("/proj-1/wiki/home");
    expect(window.confirm).toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe("wiki-page-edit");
    vi.mocked(window.confirm).mockReturnValue(true);
    await router.push("/proj-1/wiki/home");
    expect(router.currentRoute.value.name).toBe("wiki-page");
  });

  it("does not ask when nothing changed", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    await mountEdit();
    await router.push("/proj-1/wiki/home");
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it("replaces the route with the new slug when a rename changes it on save", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper, patchPage } = await mountEdit();
    await wrapper.find(".title").setValue("Renamed");
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(
      json(page({ title: "Renamed", slug: "renamed", version: 2 })),
    );
    await buttonByText(wrapper, "wiki.save")!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("wiki-page");
    expect(router.currentRoute.value.params).toMatchObject({ projectId: "proj-1", slug: "renamed" });
    expect(patchPage).toHaveBeenCalledWith(expect.objectContaining({ slug: "renamed" }));
  });

  it("keeps the slug when the save did not change it", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper } = await mountEdit();
    await wrapper.find(".content").setValue("edited");
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ content: odx(paragraph("edited")), version: 2 })));
    await buttonByText(wrapper, "wiki.save")!.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("wiki-page");
    expect(router.currentRoute.value.params.slug).toBe("home");
  });

  it("canonicalises an old slug to the page's current slug on load", async () => {
    vi.mocked(mockApiClient.request)
      .mockResolvedValueOnce(json(page({ slug: "renamed" }))) // by-slug via old slug
      .mockResolvedValueOnce(json(page({ slug: "renamed" }))); // reload on the new slug
    await mountEdit();
    expect(router.currentRoute.value.name).toBe("wiki-page-edit");
    expect(router.currentRoute.value.params.slug).toBe("renamed");
    expect(router.currentRoute.value.params.projectId).toBe("proj-1");
  });

  it("overwriting keeps the private blocks of the newer version", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper } = await mountEdit();
    await wrapper.find(".content").setValue("my draft");
    vi.mocked(mockApiClient.request)
      .mockResolvedValueOnce(json({}, 409))
      .mockResolvedValueOnce(json(page({ version: 5, content: odx(paragraph("theirs"), secret("new secret")) })))
      .mockResolvedValueOnce(json(page({ version: 6 })));
    await buttonByText(wrapper, "wiki.save")!.trigger("click");
    await flushPromises();
    await buttonByText(wrapper, "wiki.conflictOverwrite")!.trigger("click");
    await flushPromises();
    expect(textsOf(lastBody().content)).toEqual(["my draft", "new secret"]);
  });

  describe("markdown pages", () => {
    const markdown = () => page({ content: "# Hi\n\nold text", contentFormat: "md" });

    it("are not written by opening them and leaving", async () => {
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(markdown()));
      const { wrapper } = await mountEdit();
      await buttonByText(wrapper, "wiki.save")!.trigger("click"); // nothing changed: just goes back
      await flushPromises();
      expect(router.currentRoute.value.name).toBe("wiki-page");
      expect(mockApiClient.request).toHaveBeenCalledTimes(1);
    });

    it("stay markdown when only the title changes", async () => {
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(markdown()));
      const { wrapper } = await mountEdit();
      await wrapper.find(".title").setValue("New title");
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json({ ...markdown(), title: "New title", version: 2 }));
      await buttonByText(wrapper, "wiki.save")!.trigger("click");
      await flushPromises();
      expect(lastBody()).toEqual({ version: 1, title: "New title" });
    });

    it("say that saving changes the format, and are saved as .odx", async () => {
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(markdown()));
      const { wrapper } = await mountEdit();
      expect(wrapper.find("[role=status]").text()).toBe("");
      await wrapper.find(".content").setValue("new text");
      expect(wrapper.find("[role=status]").text()).toBe("taskbolt:wiki.unsavedMarkdown");
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ version: 2 })));
      await buttonByText(wrapper, "wiki.save")!.trigger("click");
      await flushPromises();
      expect(lastBody().contentFormat).toBe("odx");
    });
  });

  describe("a new page", () => {
    const open = () => mountEdit({ path: "/proj-1/wiki/_new/edit?parent=p0" });

    it("is created by the first save, not before", async () => {
      const { wrapper, addPage } = await open();
      expect(mockApiClient.request).not.toHaveBeenCalled();
      await wrapper.find(".title").setValue("Fresh");
      await wrapper.find(".content").setValue("hello");
      addPage.mockResolvedValueOnce(page({ slug: "fresh", title: "Fresh" }));
      await buttonByText(wrapper, "wiki.save")!.trigger("click");
      await flushPromises();
      expect(addPage).toHaveBeenCalledWith(expect.objectContaining({ title: "Fresh", parentId: "p0", contentFormat: "odx" }));
      expect(textsOf(addPage.mock.calls[0][0].content)).toEqual(["hello"]);
      expect(router.currentRoute.value).toMatchObject({ name: "wiki-page", params: { slug: "fresh" } });
    });

    it("gets a default title", async () => {
      const { wrapper, addPage } = await open();
      await wrapper.find(".content").setValue("hello");
      addPage.mockResolvedValueOnce(page());
      await buttonByText(wrapper, "wiki.save")!.trigger("click");
      expect(addPage).toHaveBeenCalledWith(expect.objectContaining({ title: "taskbolt:wiki.untitled" }));
    });

    it("keeps the draft when creating it fails", async () => {
      const { wrapper, addPage } = await open();
      await wrapper.find(".content").setValue("hello");
      addPage.mockRejectedValueOnce(new Error("offline"));
      vi.spyOn(console, "error").mockImplementationOnce(() => {});
      await buttonByText(wrapper, "wiki.save")!.trigger("click");
      await flushPromises();
      expect(mockToastService.error).toHaveBeenCalledWith("taskbolt:wiki.createFailed");
      expect((wrapper.find(".content").element as HTMLTextAreaElement).value).toBe("hello");
    });

    it("Ctrl/Cmd+S saves and keeps writing; the next save updates the same page", async () => {
      const { wrapper, addPage } = await open();
      await wrapper.find(".content").setValue("one");
      addPage.mockResolvedValueOnce(page({ slug: "fresh" }));
      const event = new KeyboardEvent("keydown", { key: "s", metaKey: true, cancelable: true });
      window.dispatchEvent(event);
      await flushPromises();
      expect(event.defaultPrevented).toBe(true);
      expect(router.currentRoute.value).toMatchObject({ name: "wiki-page-edit", params: { slug: "fresh" } });
      expect(window.confirm).not.toHaveBeenCalled();
      expect(mockApiClient.request).not.toHaveBeenCalled(); // not loaded again

      await wrapper.find(".content").setValue("two");
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ slug: "fresh", version: 2 })));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true }));
      await flushPromises();
      expect(lastBody().version).toBe(1);
      expect(textsOf(lastBody().content)).toEqual(["two"]);
    });
  });

  it("keeps text typed while a save is running as unsaved", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper } = await mountEdit();
    await wrapper.find(".content").setValue("first");
    let answer!: (r: Response) => void;
    vi.mocked(mockApiClient.request).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await buttonByText(wrapper, "wiki.save")!.trigger("click");
    await wrapper.find(".content").setValue("first and more");
    answer(json(page({ version: 2 })));
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("wiki-page-edit");
    expect(wrapper.find("[role=status]").text()).toBe("taskbolt:wiki.unsaved");
  });

  it("refuses a page over the API's size limit and keeps the draft", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper } = await mountEdit();
    await wrapper.find(".content").setValue("x".repeat(500_001));
    await buttonByText(wrapper, "wiki.save")!.trigger("click");
    await flushPromises();
    expect(mockToastService.error).toHaveBeenCalledWith("taskbolt:wiki.tooLarge");
    expect(mockApiClient.request).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.name).toBe("wiki-page-edit");
  });

  describe("with the real editor", () => {
    it("opens a page in place, hides private blocks, and saves them back", async () => {
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(
        json(page({ content: odx(paragraph("one"), secret("classified"), paragraph("two")) })),
      );
      const { wrapper } = await mountEdit({ real: true });
      const editor = wrapper.find("[contenteditable=true]");
      expect(editor.text()).toBe("onetwo");
      expect(wrapper.html()).not.toContain("classified");
      expect((wrapper.find("textarea.ob-title").element as HTMLTextAreaElement).value).toBe("Home");

      // An edit through Lexical itself; happy-dom has no real typing in contenteditable.
      const lexical = (editor.element as unknown as { __lexicalEditor: import("lexical").LexicalEditor }).__lexicalEditor;
      lexical.setEditorState(lexical.parseEditorState(JSON.stringify(lexical.getEditorState()).replace('"two"', '"two!"')));
      await flushPromises();
      wrapper.findComponent({ name: "WikiEditor" }).vm.$emit("change");
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ version: 2 })));
      await buttonByText(wrapper, "wiki.save")!.trigger("click");
      await flushPromises();
      expect(textsOf(lastBody().content).filter(Boolean).sort()).toEqual(["classified", "one", "two!"]);
    });

    it("offers no save for content that cannot be opened", async () => {
      vi.spyOn(console, "error").mockImplementationOnce(() => {});
      vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ content: "{broken" })));
      const { wrapper } = await mountEdit({ real: true });
      expect(wrapper.find("[role=alert]").text()).toBe("taskbolt:wiki.renderFailed");
      expect(buttonByText(wrapper, "wiki.save")!.attributes("disabled")).toBeDefined();
    });
  });
});
