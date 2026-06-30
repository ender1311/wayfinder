import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const getSessionUser = mock(async () => ({
  uid: "u1",
  email: "test@youversion.com",
}));

const listUserVersions = mock(async () => [{ id: "59", name: "ESV" }]);
const addUserVersion = mock(async () => undefined);
const updateUserVersion = mock(async () => undefined);
const deleteUserVersion = mock(async () => undefined);

mock.module("@/lib/server/admin-auth", () => ({
  getSessionUser,
}));

mock.module("@/lib/server/user-versions", () => ({
  listUserVersions,
  addUserVersion,
  updateUserVersion,
  deleteUserVersion,
}));

function makeRequest(method: string, body?: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/user/versions", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const context = { params: Promise.resolve({}) };

describe("GET /api/user/versions", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserVersions.mockImplementation(async () => [{ id: "59", name: "ESV" }]);
    addUserVersion.mockImplementation(async () => undefined);
    updateUserVersion.mockImplementation(async () => undefined);
    deleteUserVersion.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("returns versions list", async () => {
    const { GET } = await import("./route");
    const res = await GET(makeRequest("GET"), context);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.versions).toEqual([{ id: "59", name: "ESV" }]);
  });
});

describe("POST /api/user/versions", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserVersions.mockImplementation(async () => [
      { id: "1", name: "NIV" },
    ]);
    addUserVersion.mockImplementation(async () => undefined);
    updateUserVersion.mockImplementation(async () => undefined);
    deleteUserVersion.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("valid body → 201 with versions", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      makeRequest("POST", { id: "1", name: "NIV" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.versions).toBeDefined();
  });

  test("missing id → 400", async () => {
    const { POST } = await import("./route");
    const res = await POST(makeRequest("POST", { name: "NIV" }), context);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBeDefined();
  });
});

describe("PATCH /api/user/versions", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserVersions.mockImplementation(async () => [
      { id: "1", name: "New" },
    ]);
    addUserVersion.mockImplementation(async () => undefined);
    updateUserVersion.mockImplementation(async () => undefined);
    deleteUserVersion.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("valid body → 200 with versions", async () => {
    const { PATCH } = await import("./route");
    const res = await PATCH(
      makeRequest("PATCH", { id: "1", name: "New" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.versions).toBeDefined();
  });
});

describe("DELETE /api/user/versions", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserVersions.mockImplementation(async () => []);
    addUserVersion.mockImplementation(async () => undefined);
    updateUserVersion.mockImplementation(async () => undefined);
    deleteUserVersion.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("valid body → 200 with versions", async () => {
    const { DELETE } = await import("./route");
    const res = await DELETE(makeRequest("DELETE", { id: "1" }), context);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.versions).toBeDefined();
  });

  test("missing id → 400", async () => {
    const { DELETE } = await import("./route");
    const res = await DELETE(makeRequest("DELETE", {}), context);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBeDefined();
  });
});
