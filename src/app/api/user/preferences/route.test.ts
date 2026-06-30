import { beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const getUserPreferences = mock(async () => ({ locale: "en", captionsEnabled: true }));
const setUserLocale = mock(async () => undefined);
const setUserCaptionsEnabled = mock(async () => undefined);

mock.module("@/lib/server/user-preferences", () => ({
  getUserPreferences,
  setUserLocale,
  setUserCaptionsEnabled,
}));
mock.module("@/lib/server/api-handler", () => ({
  // Minimal apiHandler stub: parses body when a schema is given, injects a fake auth.
  apiHandler:
    (config: { schema?: { safeParse: (v: unknown) => { success: boolean; data?: unknown } } }, handler: (ctx: unknown) => unknown) =>
    async (req: Request) => {
      let body: unknown = undefined;
      if (config.schema) {
        const raw = await req.json();
        const parsed = config.schema.safeParse(raw);
        if (!parsed.success) return Response.json({ error: "bad" }, { status: 400 });
        body = parsed.data;
      }
      return handler({ req, params: {}, auth: { uid: "user_1", email: "a@b.com" }, body });
    },
}));

describe("/api/user/preferences", () => {
  beforeEach(() => {
    getUserPreferences.mockClear();
    setUserLocale.mockClear();
    setUserCaptionsEnabled.mockClear();
    getUserPreferences.mockImplementation(async () => ({ locale: "en", captionsEnabled: true }));
    setUserLocale.mockImplementation(async () => undefined);
    setUserCaptionsEnabled.mockImplementation(async () => undefined);
  });

  test("GET returns the user's preferences", async () => {
    const { GET } = await import("./route");
    const res = await GET(new NextRequest("http://localhost/api/user/preferences"), {
      params: Promise.resolve({}),
    });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ locale: "en", captionsEnabled: true });
  });

  test("PUT persists a valid locale", async () => {
    getUserPreferences.mockImplementation(async () => ({ locale: "es", captionsEnabled: true }));
    const { PUT } = await import("./route");
    const res = await PUT(
      new NextRequest("http://localhost/api/user/preferences", {
        method: "PUT",
        body: JSON.stringify({ locale: "es" }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(200);
    expect(setUserLocale).toHaveBeenCalledWith("user_1", "es");
    await expect(res.json()).resolves.toEqual({ locale: "es", captionsEnabled: true });
  });

  test("PUT rejects an unsupported locale", async () => {
    const { PUT } = await import("./route");
    const res = await PUT(
      new NextRequest("http://localhost/api/user/preferences", {
        method: "PUT",
        body: JSON.stringify({ locale: "xx" }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(400);
    expect(setUserLocale).not.toHaveBeenCalled();
  });

  test("PUT persists captionsEnabled=false and returns prefs", async () => {
    getUserPreferences.mockImplementation(async () => ({ locale: "en", captionsEnabled: false }));
    const { PUT } = await import("./route");
    const res = await PUT(
      new NextRequest("http://localhost/api/user/preferences", {
        method: "PUT",
        body: JSON.stringify({ captionsEnabled: false }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(200);
    expect(setUserCaptionsEnabled).toHaveBeenCalledWith("user_1", false);
    expect(setUserLocale).not.toHaveBeenCalled();
    await expect(res.json()).resolves.toEqual({ locale: "en", captionsEnabled: false });
  });

  test("PUT rejects empty body (no fields)", async () => {
    const { PUT } = await import("./route");
    const res = await PUT(
      new NextRequest("http://localhost/api/user/preferences", {
        method: "PUT",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(400);
    expect(setUserLocale).not.toHaveBeenCalled();
    expect(setUserCaptionsEnabled).not.toHaveBeenCalled();
  });
});
