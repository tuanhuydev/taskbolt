import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { defineComponent, h, ref, type Ref } from "vue";

vi.mock("@/shared/services/wiki.service", () => ({
  getWikiPages: vi.fn(),
  createWikiPage: vi.fn(),
  deleteWikiPage: vi.fn(),
  moveWikiPage: vi.fn(),
}));

import * as wikiService from "@/shared/services/wiki.service";
import { provideWikiContext, type WikiContext } from "@/features/wiki/useWiki";
import { SHELL_SERVICES_KEY } from "@/shared/composables/useShellServices";
import { mockShellServices } from "../mocks/shell-services";

const summary = (id: string, slug: string, order: number, parentId: string | null = null) => ({
  id, slug, title: slug, order, parentId, updatedAt: "2024-01-01T00:00:00Z",
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/:projectId?/wiki", name: "wiki", component: { template: "<div />" } },
    { path: "/:projectId?/wiki/:slug", name: "wiki-page", component: { template: "<div />" } },
    { path: "/:projectId?/wiki/:slug/edit", name: "wiki-page-edit", component: { template: "<div />" } },
  ],
});

async function setup(projectId: Ref<string | null> = ref("p1")) {
  let ctx!: WikiContext;
  const Host = defineComponent({
    setup() {
      ctx = provideWikiContext(projectId);
      return () => h("div");
    },
  });
  mount(Host, { global: { plugins: [router], provide: { [SHELL_SERVICES_KEY as symbol]: mockShellServices } } });
  await flushPromises();
  return { ctx, projectId };
}

const PAGES = [summary("a", "a", 0), summary("b", "b", 1), summary("c", "c", 2, "b")];

describe("useWiki", () => {
  beforeEach(async () => {
    vi.mocked(wikiService.getWikiPages).mockReset().mockResolvedValue(PAGES);
    vi.mocked(wikiService.deleteWikiPage).mockReset().mockResolvedValue({ message: "ok" });
    vi.mocked(wikiService.moveWikiPage).mockReset().mockResolvedValue({} as never);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("removePage redirect rule", () => {
    it("stays put when an unrelated page is deleted", async () => {
      await router.push("/p1/wiki/a");
      const { ctx } = await setup();
      await ctx.reload();
      await ctx.removePage("b");
      await flushPromises();
      expect(router.currentRoute.value.name).toBe("wiki-page");
      expect(router.currentRoute.value.params.slug).toBe("a");
    });

    it("redirects to the first remaining page when the open page is deleted", async () => {
      await router.push("/p1/wiki/b");
      const { ctx } = await setup();
      await ctx.reload();
      vi.mocked(wikiService.getWikiPages).mockResolvedValue([summary("a", "a", 0)]);
      await ctx.removePage("b");
      await flushPromises();
      expect(router.currentRoute.value.params.slug).toBe("a");
    });

    it("redirects when an ancestor of the open page is deleted", async () => {
      await router.push("/p1/wiki/c");
      const { ctx } = await setup();
      await ctx.reload();
      vi.mocked(wikiService.getWikiPages).mockResolvedValue([summary("a", "a", 0)]);
      await ctx.removePage("b");
      await flushPromises();
      expect(router.currentRoute.value.params.slug).toBe("a");
    });

    it("goes to the wiki index when nothing is left", async () => {
      await router.push("/p1/wiki/a");
      const { ctx } = await setup();
      await ctx.reload();
      vi.mocked(wikiService.getWikiPages).mockResolvedValue([]);
      await ctx.removePage("a");
      await flushPromises();
      expect(router.currentRoute.value.name).toBe("wiki");
    });
  });

  describe("reload race token", () => {
    it("ignores a superseded response", async () => {
      const first = deferred<ReturnType<typeof summary>[]>();
      const second = deferred<ReturnType<typeof summary>[]>();
      vi.mocked(wikiService.getWikiPages).mockReset()
        .mockReturnValueOnce(first.promise as never)
        .mockReturnValueOnce(second.promise as never);
      const { ctx } = await setup();
      void ctx.reload();
      const p2 = ctx.reload();
      second.resolve([summary("new", "new", 0)]);
      await p2;
      first.resolve([summary("old", "old", 0)]);
      await flushPromises();
      expect(ctx.pages.value.map((p) => p.id)).toEqual(["new"]);
      expect(ctx.loading.value).toBe(false);
    });

    it("keeps loading true until the latest request settles", async () => {
      const first = deferred<ReturnType<typeof summary>[]>();
      const second = deferred<ReturnType<typeof summary>[]>();
      vi.mocked(wikiService.getWikiPages).mockReset()
        .mockReturnValueOnce(first.promise as never)
        .mockReturnValueOnce(second.promise as never);
      const { ctx } = await setup();
      void ctx.reload();
      const p2 = ctx.reload();
      first.resolve([]);
      await flushPromises();
      expect(ctx.loading.value).toBe(true);
      second.resolve([]);
      await p2;
      expect(ctx.loading.value).toBe(false);
    });

    it("drops a response for a previous project", async () => {
      const slow = deferred<ReturnType<typeof summary>[]>();
      vi.mocked(wikiService.getWikiPages).mockReset()
        .mockReturnValueOnce(slow.promise as never)
        .mockResolvedValueOnce([summary("p2page", "p2page", 0)]);
      const { ctx, projectId } = await setup();
      void ctx.reload();
      projectId.value = "p2";
      await flushPromises();
      slow.resolve([summary("p1page", "p1page", 0)]);
      await flushPromises();
      expect(ctx.pages.value.map((p) => p.id)).toEqual(["p2page"]);
    });

    it("sets an error (not loaded) on failure and recovers on retry", async () => {
      vi.mocked(wikiService.getWikiPages).mockReset().mockRejectedValueOnce(new Error("boom"));
      const { ctx } = await setup();
      await ctx.reload();
      expect(ctx.error.value).toBe(true);
      expect(ctx.loaded.value).toBe(false);
      vi.mocked(wikiService.getWikiPages).mockResolvedValueOnce(PAGES);
      await ctx.reload();
      expect(ctx.error.value).toBe(false);
      expect(ctx.loaded.value).toBe(true);
    });
  });

  describe("creating pages", () => {
    it("opens the editor without storing anything", async () => {
      const { ctx } = await setup();
      ctx.createPage("b");
      await flushPromises();
      expect(router.currentRoute.value).toMatchObject({ name: "wiki-page-edit", params: { projectId: "p1", slug: "_new" }, query: { parent: "b" } });
      expect(wikiService.createWikiPage).not.toHaveBeenCalled();
    });

    it("stores a page as the last of its siblings and reloads the list", async () => {
      const { ctx } = await setup();
      await ctx.reload();
      const created = { ...summary("n", "n", 1, "b") };
      vi.mocked(wikiService.createWikiPage).mockResolvedValueOnce(created as never);
      vi.mocked(wikiService.getWikiPages).mockResolvedValueOnce([...PAGES, created]);
      expect(await ctx.addPage({ title: "N", parentId: "b", content: "{}", contentFormat: "odx" })).toBe(created);
      expect(wikiService.createWikiPage).toHaveBeenCalledWith(expect.anything(), {
        projectId: "p1", title: "N", parentId: "b", content: "{}", contentFormat: "odx", order: 3,
      });
      expect(ctx.pages.value).toHaveLength(4);
    });
  });

  describe("moveBy serialization", () => {
    it("issues PATCH/POSTs one at a time and flags busy", async () => {
      vi.mocked(wikiService.getWikiPages).mockResolvedValue([summary("a", "a", 0), summary("b", "b", 1)]);
      const { ctx } = await setup();
      await ctx.reload();

      let inFlight = 0;
      let maxInFlight = 0;
      vi.mocked(wikiService.moveWikiPage).mockImplementation(async () => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 5));
        inFlight--;
        return {} as never;
      });

      const run = ctx.moveBy("b", -1);
      expect(ctx.busy.value).toBe(true);
      await ctx.moveBy("a", 1); // dropped while busy
      await run;
      expect(wikiService.moveWikiPage).toHaveBeenCalledTimes(2);
      expect(maxInFlight).toBe(1);
      expect(ctx.busy.value).toBe(false);
    });
  });
});
