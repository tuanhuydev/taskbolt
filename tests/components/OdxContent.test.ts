import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const { hydrateOdx } = vi.hoisted(() => ({ hydrateOdx: vi.fn(async () => {}) }));
vi.mock("@tuanhuydev/odx-render/hydrate", () => ({ hydrateOdx }));
vi.mock("@tuanhuydev/odx-render/styles.css", () => ({}));

import { OdxContent } from "@/shared/components/odx-content";
import { renderMarkdown } from "@/shared/lib/markdown";

describe("OdxContent", () => {
  beforeEach(() => hydrateOdx.mockClear());

  it("renders engine HTML and hydrates it", async () => {
    const wrapper = mount(OdxContent, { props: { html: renderMarkdown("**hi**\n\n```mermaid\ngraph TD; A-->B\n```") } });
    await flushPromises();
    expect(wrapper.find(".odx strong").text()).toBe("hi");
    expect(wrapper.find("pre[data-mermaid]").exists()).toBe(true);
    expect(hydrateOdx).toHaveBeenCalledTimes(1);
  });

  it("re-hydrates when the HTML changes", async () => {
    const wrapper = mount(OdxContent, { props: { html: renderMarkdown("a") } });
    await flushPromises();
    await wrapper.setProps({ html: renderMarkdown("b") });
    await flushPromises();
    expect(hydrateOdx).toHaveBeenCalledTimes(2);
  });

  it("adds odx-inherit only when asked", () => {
    expect(mount(OdxContent, { props: { html: "" } }).classes()).not.toContain("odx-inherit");
    expect(mount(OdxContent, { props: { html: "", inherit: true } }).classes()).toContain("odx-inherit");
  });

  it("keeps hostile markdown inert", () => {
    const wrapper = mount(OdxContent, {
      props: { html: renderMarkdown('<img src=x onerror=alert(1)> [x](javascript:alert(1)) [y](//evil.com)') },
    });
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.find("a").exists()).toBe(false);
  });
});
