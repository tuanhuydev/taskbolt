import { describe, it, expect, vi, afterEach } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useColorMode } from "@/shared/composables/useColorMode";

type Listener = (state: { mode: "light" | "dark"; preference: string }) => void;

function fakeShell(initial: "light" | "dark") {
  let listener: Listener | null = null;
  const unsubscribe = vi.fn(() => {
    listener = null;
  });
  const service = {
    getMode: () => initial,
    getPreference: () => initial,
    setPreference: vi.fn(),
    subscribe: vi.fn((cb: Listener) => {
      listener = cb;
      return unsubscribe;
    }),
  };
  const original = window.__SHELL_SERVICES__;
  Object.defineProperty(window, "__SHELL_SERVICES__", {
    configurable: true,
    value: {
      has: (name: string) => name === "colorMode",
      get: (name: string) => (name === "colorMode" ? service : null),
      list: () => ["colorMode"],
    },
  });
  return {
    emit: (mode: "light" | "dark") => listener?.({ mode, preference: mode }),
    unsubscribe,
    restore: () =>
      Object.defineProperty(window, "__SHELL_SERVICES__", {
        configurable: true,
        value: original,
      }),
  };
}

const Host = defineComponent({
  setup() {
    const root = ref<HTMLElement | null>(null);
    useColorMode(root);
    return () => h("div", { ref: root, id: "root" });
  },
});

describe("useColorMode", () => {
  let restore: (() => void) | null = null;
  afterEach(() => restore?.());

  it("applies the shell mode on mount and follows it live", () => {
    const shell = fakeShell("dark");
    restore = shell.restore;
    const wrapper = mount(Host);
    const el = wrapper.get("#root").element;

    expect(el.classList.contains("dark")).toBe(true);
    shell.emit("light");
    expect(el.classList.contains("dark")).toBe(false);
    shell.emit("dark");
    expect(el.classList.contains("dark")).toBe(true);

    wrapper.unmount();
    expect(shell.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
