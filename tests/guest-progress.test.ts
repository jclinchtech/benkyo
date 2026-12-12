import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readGuestProgress, saveGuestProgress, transferGuestProgress } from "@/lib/guest-progress";

describe("guest preview progress", () => {
  const values = new Map<string, string>();
  beforeEach(() => {
    values.clear();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("stores only the two guest days, enforces sequential step integrity, and rejects malformed stored data", () => {
    const validState = { voiceCompleted: true, textCompleted: true, qaCompleted: false, exitCheckPassed: false };
    expect(saveGuestProgress(1, validState)).toBe(true);
    expect(readGuestProgress(1)).toEqual(validState);
    expect(saveGuestProgress(3, validState)).toBe(false);
    values.set("benkyo:guest-progress:2", "not json");
    expect(readGuestProgress(2)).toBeNull();

    // Out-of-order flags from legacy storage are sanitized cleanly
    values.set(
      "benkyo:guest-progress:1",
      JSON.stringify({ voiceCompleted: true, textCompleted: false, qaCompleted: true, exitCheckPassed: true })
    );
    expect(readGuestProgress(1)).toEqual({
      voiceCompleted: true,
      textCompleted: false,
      qaCompleted: false,
      exitCheckPassed: false,
    });
  });

  it("keeps activity after failed transfer and clears it after success without claiming completion", async () => {
    saveGuestProgress(2, { voiceCompleted: true, textCompleted: true, qaCompleted: false, exitCheckPassed: false });
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    expect(await transferGuestProgress()).toEqual({ ok: false, lastDay: 2 });
    expect(readGuestProgress(2)).not.toBeNull();
    expect(await transferGuestProgress()).toEqual({ ok: true, lastDay: 2 });
    expect(readGuestProgress(2)).toBeNull();
    const callInit = fetchMock.mock.calls[1]?.[1] as { body?: string } | undefined;
    expect(callInit?.body).toBeDefined();
    const body = JSON.parse(callInit?.body ?? "{}") as Record<string, unknown>;
    expect(body).toEqual({ dayNumber: 2, voiceCompleted: true, textCompleted: true });
  });
});
