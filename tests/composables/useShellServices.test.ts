import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useShellServices, resetShellServiceCache } from '@/shared/composables/useShellServices';
import { mockApiClient, mockToastService, mockShellServices } from '../mocks/shell-services';
import type { ShellServiceRegistry } from '@/shared/types/shell-services';

function registryOf(map: Record<string, unknown>): ShellServiceRegistry {
  return {
    get: vi.fn((name: string) => (map[name] ?? null) as never),
    has: vi.fn((name: string) => name in map),
    list: vi.fn(() => Object.keys(map)),
    getMetadata: vi.fn(() => null),
    getRegistryInfo: vi.fn(() => ({ version: '1', availableServices: Object.keys(map) })),
  };
}

// inject() outside a component makes Vue itself warn; only count ours.
const ours = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter((c) => String(c[0]).includes('[useShellServices]'));

function withRegistry(registry: ShellServiceRegistry) {
  Object.defineProperty(window, '__SHELL_SERVICES__', { value: registry, writable: true, configurable: true });
  return useShellServices();
}

describe('useShellServices', () => {
  beforeEach(() => {
    resetShellServiceCache();
    vi.restoreAllMocks();
  });

  it('resolves canonical names first, without logging', () => {
    const log = vi.spyOn(console, 'log');
    const warn = vi.spyOn(console, 'warn');
    const services = withRegistry(mockShellServices);
    expect(services.getApiClient()).toBe(mockApiClient);
    expect(services.getToastService()).toBe(mockToastService);
    expect(mockShellServices.get).toHaveBeenCalledWith('apiClient');
    expect(mockShellServices.get).not.toHaveBeenCalledWith('ApiClient');
    expect(ours(log)).toHaveLength(0);
    expect(ours(warn)).toHaveLength(0);
  });

  it('falls back to legacy names silently', () => {
    const warn = vi.spyOn(console, 'warn');
    const services = withRegistry(registryOf({ ApiClient: mockApiClient, toastService: mockToastService }));
    expect(services.getApiClient()).toBe(mockApiClient);
    expect(services.getToastService()).toBe(mockToastService);
    expect(ours(warn)).toHaveLength(0);
  });

  it('caches resolved services per registry', () => {
    const registry = registryOf({ apiClient: mockApiClient });
    const services = withRegistry(registry);
    services.getApiClient();
    services.getApiClient();
    expect(registry.get).toHaveBeenCalledTimes(1);
  });

  it('warns at most once when a service is missing entirely', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const services = withRegistry(registryOf({}));
    expect(services.getApiClient()).toBeNull();
    expect(services.getApiClient()).toBeNull();
    expect(ours(warn)).toHaveLength(1);
  });
});
