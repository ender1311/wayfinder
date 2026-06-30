import { beforeEach, describe, expect, it, mock } from "bun:test";

const sqlMock = mock(async () => [] as unknown[]);
mock.module("@/lib/server/postgres", () => ({
  getSql: mock(() => sqlMock),
}));

describe("user-preferences", () => {
  beforeEach(() => {
    sqlMock.mockReset();
  });

  it("returns the default locale when no row exists", async () => {
    sqlMock.mockImplementation(async () => []);
    const { getUserPreferences } = await import("./user-preferences");
    const prefs = await getUserPreferences("user_1");
    expect(prefs).toEqual({ locale: "en", captionsEnabled: true });
  });

  it("maps a stored row to UserPreferences", async () => {
    sqlMock.mockImplementation(async () => [
      { locale: "ar", captions_enabled: false },
    ]);
    const { getUserPreferences } = await import("./user-preferences");
    const prefs = await getUserPreferences("user_1");
    expect(prefs).toEqual({ locale: "ar", captionsEnabled: false });
  });

  it("setUserLocale issues an upsert", async () => {
    sqlMock.mockImplementation(async () => []);
    const { setUserLocale } = await import("./user-preferences");
    await setUserLocale("user_1", "es");
    expect(sqlMock).toHaveBeenCalled();
  });

  it("setUserCaptionsEnabled issues an upsert", async () => {
    sqlMock.mockImplementation(async () => []);
    const { setUserCaptionsEnabled } = await import("./user-preferences");
    await setUserCaptionsEnabled("user_1", false);
    expect(sqlMock).toHaveBeenCalled();
  });
});
