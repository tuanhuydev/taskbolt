import { onMounted, onUnmounted, readonly, ref, type Ref } from "vue";
import type {
	ColorMode,
	ColorModeService,
} from "@/shared/types/shell-services";
import { getShellServiceRegistry } from "./useShellServices";

const DARK_QUERY = "(prefers-color-scheme: dark)";

const systemMode = (): ColorMode =>
	typeof window.matchMedia === "function" &&
	window.matchMedia(DARK_QUERY).matches
		? "dark"
		: "light";

/**
 * Follows the shell's colour mode (the `colorMode` shell service), live.
 * Toggles `.dark` on `root` so Tailwind's dark variant and the remapped
 * palette in globals.css apply. Without the shell (standalone dev) it
 * follows prefers-color-scheme and sets `.dark` on <html> as the shell would.
 */
export function useColorMode(root?: Ref<HTMLElement | null>) {
	const mode = ref<ColorMode>("light");
	let stop: (() => void) | null = null;

	const apply = (next: ColorMode) => {
		mode.value = next;
		root?.value?.classList.toggle("dark", next === "dark");
	};

	onMounted(() => {
		const service =
			getShellServiceRegistry()?.has("colorMode") === true
				? getShellServiceRegistry()?.get<ColorModeService>("colorMode")
				: null;

		if (service) {
			apply(service.getMode());
			stop = service.subscribe(({ mode: next }) => apply(next));
			return;
		}

		if (typeof window.matchMedia !== "function") return;
		const query = window.matchMedia(DARK_QUERY);
		const onChange = () => {
			const next = systemMode();
			document.documentElement.classList.toggle("dark", next === "dark");
			apply(next);
		};
		onChange();
		query.addEventListener("change", onChange);
		stop = () => query.removeEventListener("change", onChange);
	});

	onUnmounted(() => {
		stop?.();
		stop = null;
	});

	return { mode: readonly(mode) };
}
