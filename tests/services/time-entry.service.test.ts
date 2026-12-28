import { describe, expect, it, vi } from "vitest";
import {
  deleteTimeEntry,
  getMyTimeEntries,
  getTimeEntryAccess,
  saveTimeEntry,
  TimeEntryError,
} from "@/shared/services/time-entry.service";
import type { ApiClient } from "@/shared/types/shell-services";

const client = (status: number, body: unknown) => {
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  return { request, api: { request } as unknown as ApiClient };
};
const called = (request: ReturnType<typeof vi.fn>) => {
  const [url, options] = request.mock.calls[0];
  return [options.method, String(url).replace(/^https?:\/\/[^/]+/, ""), options.body];
};

describe("time entry service", () => {
  it("calls the routes mfex-api defines", async () => {
    const mine = client(200, { entries: [], tasks: [] });
    await getMyTimeEntries(mine.api, "2026-12-28", "2027-01-03");
    expect(called(mine.request)).toEqual([
      "GET",
      "/time-entries/mine?from=2026-12-28&to=2027-01-03",
      undefined,
    ]);

    const access = client(200, { canLog: true, canViewTeam: false });
    await getTimeEntryAccess(access.api, "p1");
    expect(called(access.request)[1]).toBe("/time-entries/access?projectId=p1");

    const remove = client(200, {});
    await deleteTimeEntry(remove.api, "a/b");
    expect(called(remove.request).slice(0, 2)).toEqual(["DELETE", "/time-entries/a%2Fb"]);
  });

  it("leaves out a note it wasn't given, and sends null to clear one", async () => {
    const payload = { taskId: "t1", date: "2026-12-28", minutes: 90 };
    const keep = client(200, {});
    await saveTimeEntry(keep.api, { ...payload, note: undefined });
    expect(called(keep.request)).toEqual(["PUT", "/time-entries", JSON.stringify(payload)]);

    const clear = client(200, {});
    await saveTimeEntry(clear.api, { ...payload, note: null });
    expect(JSON.parse(called(clear.request)[2])).toEqual({ ...payload, note: null });
  });

  it("passes on why the API refused", async () => {
    const { api } = client(400, { code: "OVER_DAY_LIMIT", maxMinutes: 60 });
    const error = await getTimeEntryAccess(api, "p1").catch((reason) => reason);
    expect(error).toBeInstanceOf(TimeEntryError);
    expect(error).toMatchObject({ status: 400, code: "OVER_DAY_LIMIT", maxMinutes: 60 });
  });

  it("copes with an error that isn't JSON", async () => {
    const api = {
      request: vi.fn().mockResolvedValue(new Response("Bad gateway", { status: 502 })),
    } as unknown as ApiClient;
    await expect(getTimeEntryAccess(api, "p1")).rejects.toMatchObject({ status: 502 });
  });
});
