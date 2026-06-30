import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const getSessionUser = mock(async () => ({
  uid: "u1",
  email: "test@youversion.com",
}));

const listUserCollections = mock(async () => [
  { id: 1, title: "NIV", slug: "niv" },
]);
const addUserCollection = mock(async () => undefined);
const updateUserCollection = mock(async () => undefined);
const deleteUserCollection = mock(async () => undefined);

mock.module("@/lib/server/admin-auth", () => ({
  getSessionUser,
}));

mock.module("@/lib/server/user-collections", () => ({
  listUserCollections,
  addUserCollection,
  updateUserCollection,
  deleteUserCollection,
}));

function makeRequest(method: string, body?: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/user/collections", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const context = { params: Promise.resolve({}) };

describe("GET /api/user/collections", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserCollections.mockImplementation(async () => [
      { id: 1, title: "NIV", slug: "niv" },
    ]);
    addUserCollection.mockImplementation(async () => undefined);
    updateUserCollection.mockImplementation(async () => undefined);
    deleteUserCollection.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("returns collections list", async () => {
    const { GET } = await import("./route");
    const res = await GET(makeRequest("GET"), context);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.collections).toEqual([{ id: 1, title: "NIV", slug: "niv" }]);
  });
});

describe("POST /api/user/collections", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserCollections.mockImplementation(async () => [
      { id: 1, title: "NIV", slug: "niv" },
    ]);
    addUserCollection.mockImplementation(async () => undefined);
    updateUserCollection.mockImplementation(async () => undefined);
    deleteUserCollection.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("valid body → 201 with collections", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      makeRequest("POST", { id: 1, title: "NIV", slug: "niv" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.collections).toBeDefined();
  });

  test("missing id → 400", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      makeRequest("POST", { title: "NIV", slug: "niv" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBeDefined();
  });

  test("missing title → 400", async () => {
    const { POST } = await import("./route");
    const res = await POST(
      makeRequest("POST", { id: 1, slug: "niv" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBeDefined();
  });
});

describe("PATCH /api/user/collections", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserCollections.mockImplementation(async () => [
      { id: 1, title: "Updated", slug: "niv" },
    ]);
    addUserCollection.mockImplementation(async () => undefined);
    updateUserCollection.mockImplementation(async () => undefined);
    deleteUserCollection.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("valid body → 200 with collections", async () => {
    const { PATCH } = await import("./route");
    const res = await PATCH(
      makeRequest("PATCH", { id: 1, title: "Updated" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.collections).toBeDefined();
  });

  test("missing id → 400", async () => {
    const { PATCH } = await import("./route");
    const res = await PATCH(
      makeRequest("PATCH", { title: "Updated" }),
      context,
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBeDefined();
  });
});

describe("DELETE /api/user/collections", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({
      uid: "u1",
      email: "test@youversion.com",
    }));
    listUserCollections.mockImplementation(async () => []);
    addUserCollection.mockImplementation(async () => undefined);
    updateUserCollection.mockImplementation(async () => undefined);
    deleteUserCollection.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("valid body → 200 with collections", async () => {
    const { DELETE } = await import("./route");
    const res = await DELETE(makeRequest("DELETE", { id: 1 }), context);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.collections).toBeDefined();
  });

  test("missing id → 400", async () => {
    const { DELETE } = await import("./route");
    const res = await DELETE(makeRequest("DELETE", {}), context);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBeDefined();
  });
});
