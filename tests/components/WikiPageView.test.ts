import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { ref } from "vue";

const { hydrateOdx } = vi.hoisted(() => ({ hydrateOdx: vi.fn(async () => {}) }));
vi.mock("@tuanhuydev/odx-render/hydrate", () => ({ hydrateOdx }));
vi.mock("@tuanhuydev/odx-render/styles.css", () => ({}));

import WikiPageView from "@/features/wiki/WikiPageView.vue";
import { mockApiClient, mockShellServices } from "../mocks/shell-services";
import { SHELL_SERVICES_KEY } from "@/shared/composables/useShellServices";
import { ProjectContextKey } from "@/shared/composables/useProject";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/:projectId?/wiki/:slug", name: "wiki-page", component: WikiPageView },
    { path: "/:projectId?/wiki/:slug/edit", name: "wiki-page-edit", component: { template: "<div />" } },
  ],
});

const page = (content: string, contentFormat: "md" | "odx" = "md") => ({
  id: "p1", projectId: "proj-1", parentId: null, slug: "home", title: "Home",
  content, contentFormat, order: 0, createdById: "u", updatedById: "u",
  version: 1, createdAt: "2024-01-01T00:00:00Z", updatedAt: "2024-01-02T00:00:00Z", deletedAt: null,
});

const mounted: Array<{ unmount: () => void }> = [];
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

async function mountView(p: ReturnType<typeof page>) {
  vi.mocked(mockApiClient.request).mockResolvedValueOnce({ ok: true, json: async () => p } as Response);
  await router.push("/proj-1/wiki/home");
  const wrapper = mount(WikiPageView, {
    global: {
      plugins: [router],
      provide: {
        [SHELL_SERVICES_KEY as symbol]: mockShellServices,
        [ProjectContextKey as symbol]: {
          selectedProjectId: ref("proj-1"),
          setSelectedProjectId: vi.fn(),
        },
      },
    },
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

describe("WikiPageView", () => {
  beforeEach(() => {
    vi.mocked(mockApiClient.request).mockReset();
    hydrateOdx.mockClear();
  });

  it("renders markdown, builds the TOC and hydrates", async () => {
    const wrapper = await mountView(page("# Intro\n\n## Setup\n\ntext"));
    expect(wrapper.text()).toContain("Home");
    expect(wrapper.find(".odx h1").text()).toBe("Intro");
    expect(wrapper.find("nav a[href='#setup']").exists()).toBe(true);
    expect(hydrateOdx).toHaveBeenCalled();
  });

  it("renders hostile markdown inert", async () => {
    const wrapper = await mountView(
      page(
        "<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[click](javascript:alert(1))\n\n![i](javascript:alert(2))",
      ),
    );
    const html = wrapper.find(".odx").html();
    expect(wrapper.find(".odx script").exists()).toBe(false);
    expect(wrapper.find(".odx img[onerror]").exists()).toBe(false);
    expect(wrapper.find(".odx a[href^='javascript']").exists()).toBe(false);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/javascript:/i);
  });

  it("renders odx pages with the look of the editor, and they can be edited", async () => {
    const doc = JSON.stringify({
      root: { type: "root", version: 1, children: [{ type: "paragraph", version: 1, children: [{ type: "text", version: 1, text: "hello odx", format: 0 }] }] },
    });
    const wrapper = await mountView(page(doc, "odx"));
    expect(wrapper.text()).toContain("hello odx");
    expect(wrapper.text()).toContain("wiki.edit");
    expect(wrapper.find(".odx-editor-look").exists()).toBe(true);
  });

  it("shows mind maps, saved folds and saved sizes from odx pages", async () => {
    const text = (value: string) => ({ type: "text", version: 1, text: value, format: 0 });
    const doc = {
      root: {
        type: "root",
        children: [
          { type: "heading", tag: "h2", $: { collapsed: true }, children: [text("Shut")] },
          { type: "heading", tag: "h3", children: [text("Inner")] },
          { type: "mindmap", version: 1, data: { version: 1, root: { id: "r", text: "Root idea", children: [] } } },
          { type: "paragraph", children: [{ type: "image", src: "data:image/png;base64,AAAA", altText: "a", width: 120 }] },
          { type: "table", colWidths: [300], children: [{ type: "tablerow", children: [{ type: "tablecell", backgroundColor: "#ff0", children: [] }] }] },
        ],
      },
    };
    const wrapper = await mountView(page(JSON.stringify(doc), "odx"));
    expect(wrapper.find("figure.odx-mindmap svg").exists()).toBe(true);
    expect(wrapper.find("img").attributes("width")).toBe("120");
    expect(wrapper.find("col").attributes("style")).toContain("300px");
    expect(wrapper.find("td").attributes("style")).toContain("background-color");

    const section = wrapper.find("details").element as HTMLDetailsElement;
    expect(section.open).toBe(false);
    const target = wrapper.find("#inner").element;
    target.scrollIntoView = vi.fn();
    await wrapper.find("nav a[href='#inner']").trigger("click");
    expect(section.open).toBe(true);
    expect(target.scrollIntoView).toHaveBeenCalled();
  });

  it("replaces the route with the canonical slug when loaded via an old slug", async () => {
    const renamed = { ...page("body"), slug: "renamed", title: "Renamed" };
    vi.mocked(mockApiClient.request).mockResolvedValueOnce({ ok: true, json: async () => renamed } as Response);
    vi.mocked(mockApiClient.request).mockResolvedValueOnce({ ok: true, json: async () => renamed } as Response);
    await router.push("/proj-1/wiki/home");
    const wrapper = mount(WikiPageView, {
      global: {
        plugins: [router],
        provide: {
          [SHELL_SERVICES_KEY as symbol]: mockShellServices,
          [ProjectContextKey as symbol]: { selectedProjectId: ref("proj-1"), setSelectedProjectId: vi.fn() },
        },
      },
    });
    mounted.push(wrapper);
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("wiki-page");
    expect(router.currentRoute.value.params).toMatchObject({ projectId: "proj-1", slug: "renamed" });
    expect(wrapper.text()).toContain("Renamed");
  });

  it("leaves the route alone when the slug already matches", async () => {
    await mountView(page("body"));
    expect(router.currentRoute.value.params.slug).toBe("home");
    expect(mockApiClient.request).toHaveBeenCalledTimes(1);
  });
});
