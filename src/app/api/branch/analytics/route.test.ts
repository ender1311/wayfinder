import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const getSessionUser = mock(async () => ({ uid: "user-123", email: "test@test.com" }));
const fetchBranchAnalytics = mock(async () => ({
  linkId: "link-123",
  branchLinkId: "branch-link-789",
  startDate: "2026-03-01T00:00:00.000Z",
  endDate: "2026-03-07T00:00:00.000Z",
  clicks: 7,
}));
const updateUserLinkBranchLinkId = mock(async () => undefined);
const getUserLinkById = mock(async () => ({
  id: "link-123",
  branchUrl: "https://app.link/example",
  branchLinkId: null,
  campaign: "asdf",
  fallbackUrl: "https://app.link/example",
  source: "home" as const,
}));

mock.module("@/lib/server/admin-auth", () => ({
  getSessionUser,
}));

mock.module("@/lib/server/user-links", () => ({
  getUserLinkById,
  updateUserLinkBranchLinkId,
}));

mock.module("@/lib/server/branch-service", () => ({
  BranchApiError: class BranchApiError extends Error {
    constructor(
      public status: number,
      message: string,
      public payload?: unknown,
    ) {
      super(message);
      this.name = "BranchApiError";
    }
  },
  fetchBranchAnalytics,
}));

describe("GET /api/branch/analytics", () => {
  beforeEach(() => {
    mock.restore();
    getSessionUser.mockImplementation(async () => ({ uid: "user-123", email: "test@test.com" }));
    fetchBranchAnalytics.mockImplementation(async () => ({
      linkId: "link-123",
      branchLinkId: "branch-link-789",
      startDate: "2026-03-01T00:00:00.000Z",
      endDate: "2026-03-07T00:00:00.000Z",
      clicks: 7,
    }));
    getUserLinkById.mockImplementation(async () => ({
      id: "link-123",
      branchUrl: "https://app.link/example",
      branchLinkId: null,
      campaign: "asdf",
      fallbackUrl: "https://app.link/example",
      source: "home" as const,
    }));
    updateUserLinkBranchLinkId.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("passes saved branchUrl into analytics lookup and backfills recovered branchLinkId", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest(
      "http://localhost:3000/api/branch/analytics?linkId=link-123&startDate=2026-03-01T00:00:00.000Z&endDate=2026-03-07T00:00:00.000Z",
      {
        headers: {
          Authorization: "Bearer test-token",
        },
      },
    );

    const response = await GET(request, { params: Promise.resolve({}) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(fetchBranchAnalytics).toHaveBeenCalledWith({
      linkId: "link-123",
      branchLinkId: null,
      branchUrl: "https://app.link/example",
      campaign: "asdf",
      startDate: "2026-03-01T00:00:00.000Z",
      endDate: "2026-03-07T00:00:00.000Z",
    });
    expect(updateUserLinkBranchLinkId).toHaveBeenCalledWith(
      "user-123",
      "link-123",
      "branch-link-789",
    );
    expect(body).toMatchObject({
      linkId: "link-123",
      branchLinkId: "branch-link-789",
      clicks: 7,
    });
  });

  test("returns analytics even when branchLinkId backfill fails", async () => {
    updateUserLinkBranchLinkId.mockImplementationOnce(async () => {
      throw new Error("firestore unavailable");
    });

    const { GET } = await import("./route");
    const request = new NextRequest(
      "http://localhost:3000/api/branch/analytics?linkId=link-123&startDate=2026-03-01T00:00:00.000Z&endDate=2026-03-07T00:00:00.000Z",
      {
        headers: {
          Authorization: "Bearer test-token",
        },
      },
    );

    const response = await GET(request, { params: Promise.resolve({}) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      linkId: "link-123",
      branchLinkId: "branch-link-789",
      clicks: 7,
    });
  });

  test("allows same-day analytics ranges", async () => {
    const { GET } = await import("./route");
    const request = new NextRequest(
      "http://localhost:3000/api/branch/analytics?linkId=link-123&startDate=2026-03-07&endDate=2026-03-07",
      {
        headers: {
          Authorization: "Bearer test-token",
        },
      },
    );

    const response = await GET(request, { params: Promise.resolve({}) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(fetchBranchAnalytics).toHaveBeenCalledWith({
      linkId: "link-123",
      branchLinkId: null,
      branchUrl: "https://app.link/example",
      campaign: "asdf",
      startDate: "2026-03-07T00:00:00.000Z",
      endDate: "2026-03-07T00:00:00.000Z",
    });
    expect(body).toMatchObject({
      linkId: "link-123",
      branchLinkId: "branch-link-789",
      clicks: 7,
    });
  });
});
