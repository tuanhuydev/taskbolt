/**
 * Builds a query string (without the leading `?`) from a params object.
 * Drops null/undefined values so they are never sent as "undefined"/"null".
 */
export function buildQuery(params: Record<string, unknown> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue;
    search.append(key, String(value));
  }
  return search.toString();
}
