import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const verifyAdminAuth = mock(async () => ({
  uid: "admin-1",
  email: "admin@youversion.com",
}));
const getSessionUser = mock(async () => ({
  uid: "user-1",
  email: "user@example.com",
}));
const listTeamsWebhooks = mock(async () => [
  {
    id: "webhook-1",
    webhookUrl: "https://example.webhook.office.com/very/secret/path",
    channelName: "General",
    createdBy: "admin@youversion.com",
    createdAt: "2026-05-12T00:00:00.000Z",
    isActive: true,
  },
]);
const createTeamsWebhook = mock(async () => "webhook-1");
const getTeamsWebhookById = mock(async () => ({
  id: "webhook-1",
  webhookUrl: "https://example.webhook.office.com/very/secret/path",
  channelName: "General",
  createdBy: "admin@youversion.com",
  createdAt: "2026-05-12T00:00:00.000Z",
  isActive: true,
}));
const deleteTeamsWebhook = mock(async () => undefined);

mock.module("@/lib/server/admin-auth", () => ({
  verifyAdminAuth,
  getSessionUser,
}));

mock.module("@/lib/server/teams-webhooks", () => ({
  listTeamsWebhooks,
  createTeamsWebhook,
  getTeamsWebhookById,
  deleteTeamsWebhook,
}));

function makeRequest(method: string, body?: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/admin/notifications", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const context = { params: Promise.resolve({}) };

describe("/api/admin/notifications", () => {
  beforeEach(() => {
    mock.restore();
    verifyAdminAuth.mockImplementation(async () => ({
      uid: "admin-1",
      email: "admin@youversion.com",
    }));
    getSessionUser.mockImplementation(async () => ({
      uid: "user-1",
      email: "user@example.com",
    }));
    listTeamsWebhooks.mockImplementation(async () => [
      {
        id: "webhook-1",
        webhookUrl: "https://example.webhook.office.com/very/secret/path",
        channelName: "General",
        createdBy: "admin@youversion.com",
        createdAt: "2026-05-12T00:00:00.000Z",
        isActive: true,
      },
    ]);
    createTeamsWebhook.mockImplementation(async () => "webhook-1");
    getTeamsWebhookById.mockImplementation(async () => ({
      id: "webhook-1",
      webhookUrl: "https://example.webhook.office.com/very/secret/path",
      channelName: "General",
      createdBy: "admin@youversion.com",
      createdAt: "2026-05-12T00:00:00.000Z",
      isActive: true,
    }));
    deleteTeamsWebhook.mockImplementation(async () => undefined);
  });

  afterEach(() => {
    mock.clearAllMocks();
  });

  test("redacts webhook URL secrets in list responses", async () => {
    const { GET } = await import("./route");
    const response = await GET(makeRequest("GET"), context);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.webhooks[0].webhookUrl).toBe(
      "https://example.webhook.office.com/...",
    );
  });

  test("requires admin auth to create Teams webhooks", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      makeRequest("POST", {
        webhookUrl: "https://example.webhook.office.com/secret/path",
        channelName: "General",
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(verifyAdminAuth).toHaveBeenCalled();
    expect(getSessionUser).not.toHaveBeenCalled();
    expect(createTeamsWebhook).toHaveBeenCalledWith({
      webhookUrl: "https://example.webhook.office.com/secret/path",
      channelName: "General",
      createdBy: "admin@youversion.com",
    });
  });
});
