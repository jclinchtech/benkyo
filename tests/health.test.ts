import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getEnv: vi.fn(), execute: vi.fn() }));
vi.mock("@/lib/env", () => ({ getEnv: mocks.getEnv }));
vi.mock("@/db", () => ({ getDb: () => ({ execute: mocks.execute }) }));

import { GET } from "@/app/api/health/route";

describe("public health readiness", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getEnv.mockReturnValue({ DATABASE_URL: "configured" });
    mocks.execute.mockResolvedValue(undefined);
  });

  it("reports readiness without exposing configuration", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true });
  });

  it("reports unavailable when the database query fails", async () => {
    mocks.execute.mockRejectedValue(new Error("sensitive connection detail"));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false });
  });

  it("reports unavailable for missing or invalid configuration", async () => {
    mocks.getEnv.mockReturnValueOnce({});
    expect((await GET()).status).toBe(503);
    mocks.getEnv.mockImplementationOnce(() => { throw new Error("invalid configuration"); });
    expect((await GET()).status).toBe(503);
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});
