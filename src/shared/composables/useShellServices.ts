import { computed, inject, ref, onUnmounted, type InjectionKey } from "vue";
import type {
	I18nService,
	ShellServiceRegistry,
	ToastService,
	ApiClient,
} from "@/shared/types/shell-services";
import { taskboltTranslations } from "@/shared/i18n/translations";

/**
 * Injection keys for shell services
 */
export const SHELL_SERVICES_KEY: InjectionKey<ShellServiceRegistry> =
	Symbol("shellServices");

/**
 * Get the shell service registry from window
 */
export function getShellServiceRegistry(): ShellServiceRegistry | null {
	return window.__SHELL_SERVICES__ || null;
}

/** Canonical registry names first; legacy aliases are a silent fallback. */
const SERVICE_NAMES = {
	apiClient: ["apiClient", "ApiClient", "api"],
	toast: ["toast", "ToastService", "toastService"],
} as const;

type ResolvableService = keyof typeof SERVICE_NAMES;

// Resolved services per registry, so lookups (and failure logs) happen once.
const resolvedCache = new WeakMap<ShellServiceRegistry, Map<ResolvableService, unknown>>();
const warnedMissing = new Set<ResolvableService>();

function resolveService<T>(registry: ShellServiceRegistry, key: ResolvableService): T | null {
	let cache = resolvedCache.get(registry);
	if (!cache) {
		cache = new Map();
		resolvedCache.set(registry, cache);
	}
	if (cache.has(key)) return cache.get(key) as T;

	for (const name of SERVICE_NAMES[key]) {
		const service = registry.get<T>(name);
		if (service) {
			cache.set(key, service);
			return service;
		}
	}

	if (!warnedMissing.has(key)) {
		warnedMissing.add(key);
		console.warn(`[useShellServices] "${key}" not found. Available:`, registry.list?.());
	}
	return null;
}

/** Test hook: forget cached lookups and one-time warnings. */
export function resetShellServiceCache() {
	warnedMissing.clear();
}

/**
 * Composable to access shell services
 * Use this in any Vue component to access shell services
 */
export function useShellServices() {
	// Try to get from injection first (for testing/mocking)
	const injectedServices = inject(SHELL_SERVICES_KEY, null);
	const registry = injectedServices || getShellServiceRegistry();

	return {
		registry,

		/** Get Toast Service (canonical name: `toast`). */
		getToastService(): ToastService | null {
			return registry ? resolveService<ToastService>(registry, "toast") : null;
		},

		/** Get API Client (canonical name: `apiClient`). */
		getApiClient(): ApiClient | null {
			return registry ? resolveService<ApiClient>(registry, "apiClient") : null;
		},

		/**
		 * Generic method to get any service by name
		 */
		getService<T = unknown>(name: string): T | null {
			return registry?.get<T>(name) || null;
		},
	};
}

/**
 * Composable that initialises the taskbolt i18next namespace.
 * Mirrors the React useI18n() pattern: gets the shell's i18next instance,
 * adds the 'taskbolt' resource bundle for every supported language,
 * and returns { i18nInstance, isReady }.
 */
export function useI18n() {
	const { getService } = useShellServices();
	const i18nInstance = getService<I18nService>("i18n");
	const isReady = ref(false);

	if (i18nInstance) {
		Object.entries(taskboltTranslations).forEach(([lang, translations]) => {
			if (!i18nInstance.hasResourceBundle(lang, "taskbolt")) {
				i18nInstance.addResourceBundle(
					lang,
					"taskbolt",
					translations,
					true,
					false,
				);
			}
		});
		isReady.value = true;
	}

	return { i18nInstance, isReady };
}

/**
 * Composable for translating strings within the taskbolt namespace.
 * Mirrors the React useBudtrTranslation() pattern.
 * Reacts to language changes from the shell.
 *
 * Usage: const { t } = useTaskboltTranslation()
 *        t('sidebar.activeSprint')  →  'Active Sprint'
 */
export function useTaskboltTranslation() {
	const { i18nInstance, isReady } = useI18n();
	// Tick counter forces Vue to re-render when language changes
	const _tick = ref(0);

	let cleanup: (() => void) | null = null;

	if (i18nInstance) {
		const onLanguageChanged = () => {
			_tick.value++;
		};
		i18nInstance.on("languageChanged", onLanguageChanged);
		cleanup = () => i18nInstance.off("languageChanged", onLanguageChanged);
		onUnmounted(() => cleanup?.());
	}

	const t = (key: string): string => {
		// Access _tick.value so Vue tracks the dependency
		void _tick.value;

		if (!i18nInstance || !isReady.value) return key;
		return i18nInstance.t(`taskbolt:${key}`);
	};

	/** Current language code, e.g. "en" or "vi-VN"; follows the shell's switch. */
	const language = computed(() => {
		void _tick.value;
		return i18nInstance?.language ?? "en";
	});

	return { t, isReady, i18n: i18nInstance, language };
}

/**
 * Convenience composables for specific services
 */
export function useToast() {
	const { getToastService } = useShellServices();
	const toast = getToastService();

	if (!toast) {
		// Return no-op functions as fallback
		return {
			notify: () => {},
			success: () => {},
			error: () => {},
			warning: () => {},
			info: () => {},
		};
	}

	return toast;
}

export function useApiClient() {
	const { getApiClient } = useShellServices();
	return getApiClient();
}
