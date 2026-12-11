import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { ref } from "vue";

vi.mock("@tuanhuydev/odx-render/hydrate", () => ({ hydrateOdx: vi.fn(async () => {}) }));
vi.mock("@tuanhuydev/odx-render/styles.css", () => ({}));

import WikiPageEdit from "@/features/wiki/WikiPageEdit.vue";
import { WikiContextKey } from "@/features/wiki/useWiki";
import { mockApiClient, mockShellServices, mockToastService } from "../mocks/shell-services";
import { SHELL_SERVICES_KEY } from "@/shared/composables/useShellServices";
import { ProjectContextKey } from "@/shared/composables/useProject";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/:projectId?/wiki/:slug", name: "wiki-page", component: { template: "<div />" } },
    { path: "/:projectId?/wiki/:slug/edit", name: "wiki-page-edit", component: WikiPageEdit },
  ],
});

const page = (over: Record<string, unknown> = {}) => ({
  id: "p1", projectId: "proj-1", parentId: null, slug: "home", title: "Home",
  content: "server", contentFormat: "md", order: 0, createdById: "u", updatedById: "u",
  version: 1, createdAt: "2024-01-01T00:00:00Z", updatedAt: "2024-01-02T00:00:00Z", deletedAt: null,
  ...over,
});

const json = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const mounted: Array<{ unmount: () => void }> = [];
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

async function mountEdit() {
  await router.push("/proj-1/wiki/home/edit");
  const patchPage = vi.fn();
  const wrapper = mount({ template: "<router-view />" }, {
    global: {
      plugins: [router],
      stubs: { MarkdownEditor: { props: ["modelValue"], template: "<textarea class='md' :value='modelValue' @input=\"$emit('update:modelValue', $event.target.value)\" />" } },
      provide: {
        [SHELL_SERVICES_KEY as symbol]: mockShellServices,
        [WikiContextKey as symbol]: { patchPage },
        [ProjectContextKey as symbol]: { selectedProjectId: ref("proj-1"), setSelectedProjectId: vi.fn() },
      },
    },
  });
  mounted.push(wrapper);
  await flushPromises();
  return { wrapper, patchPage };
}

const buttonByText = (w: ReturnType<typeof mount>, text: string) =>
  w.findAll("button").find((b) => b.text().includes(text));

describe("WikiPageEdit", () => {
  beforeEach(() => {
    vi.mocked(mockApiClient.request).mockReset();
    window.confirm = vi.fn(() => true);
  });

  async function conflictedEditor() {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const ctx = await mountEdit();
    await ctx.wrapper.find(".md").setValue("my draft");
    vi.mocked(mockApiClient.request)
      .mockResolvedValueOnce(json({}, 409)) // PATCH conflicts
      .mockResolvedValueOnce(json(page({ version: 5, content: "theirs" }))); // latest copy
    await buttonByText(ctx.wrapper, "wiki.save")!.trigger("click");
    await flushPromises();
    return ctx;
  }

  it("keeps the draft and shows a single banner on 409 (no toast)", async () => {
    const { wrapper } = await conflictedEditor();
    expect(wrapper.find("[role=alert]").exists()).toBe(true);
    expect((wrapper.find(".md").element as HTMLTextAreaElement).value).toBe("my draft");
    expect(mockToastService.error).not.toHaveBeenCalled();
  });

  it("'overwrite with mine' retries with the server's new version", async () => {
    const { wrapper, patchPage } = await conflictedEditor();
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ version: 6, content: "my draft" })));
    await buttonByText(wrapper, "wiki.conflictOverwrite")!.trigger("click");
    await flushPromises();
    const [, init] = vi.mocked(mockApiClient.request).mock.calls.at(-1)!;
    expect(JSON.parse(String(init!.body))).toMatchObject({ version: 5, content: "my draft" });
    expect(patchPage).toHaveBeenCalled();
  });

  it("'discard mine' loads the server version and clears the banner", async () => {
    const { wrapper } = await conflictedEditor();
    await buttonByText(wrapper, "wiki.conflictDiscard")!.trigger("click");
    await flushPromises();
    expect(wrapper.find("[role=alert]").exists()).toBe(false);
    expect((wrapper.find(".md").element as HTMLTextAreaElement).value).toBe("theirs");
  });

  it("asks before leaving with unsaved changes and stays when declined", async () => {
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page()));
    const { wrapper } = await mountEdit();
    await wrapper.find(".md").setValue("changed");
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
    await wrapper.find("#wiki-title").setValue("Renamed");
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
    await wrapper.find(".md").setValue("edited");
    vi.mocked(mockApiClient.request).mockResolvedValueOnce(json(page({ content: "edited", version: 2 })));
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
});
