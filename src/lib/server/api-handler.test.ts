import { afterEach, describe, expect, mock, test } from "bun:test";
import { NextRequest, NextResponse } from "next/server";

import { ApiError } from "@/lib/server/api-auth";
import { apiHandler } from "@/lib/server/api-handler";

function makeRequest(): NextRequest {
  return new NextRequest("https://example.com/api/test");
}

const noParams = { params: Promise.resolve({}) };

describe("apiHandler error handling", () => {
  afterEach(() => {
    mock.restore();
  });

  test("does not leak the raw error message on an unexpected 500", async () => {
    const consoleSpy = mock(() => {});
    const originalError = console.error;
    console.error = consoleSpy;

    try {
      const handler = apiHandler({ auth: "none" }, async () => {
        throw new Error("secret internal stack detail");
      });

      const res = await handler(makeRequest(), noParams);
      const body = await res.json();

      expect(res.status).toBe(500);
      expect(body.error).toBe("Internal server error");
      expect(body.error).not.toContain("secret internal stack detail");
    } finally {
      console.error = originalError;
    }
  });

  test("logs the unexpected error with a module prefix and context", async () => {
    const consoleSpy = mock(() => {});
    const originalError = console.error;
    console.error = consoleSpy;

    try {
      const thrown = new Error("boom");
      const handler = apiHandler({ auth: "none" }, async () => {
        throw thrown;
      });

      await handler(makeRequest(), noParams);

      expect(consoleSpy).toHaveBeenCalled();
      const [prefix, ctx] = consoleSpy.mock.calls[0] as unknown as [
        string,
        { error: unknown },
      ];
      expect(prefix).toContain("[api-handler]");
      expect(ctx.error).toBe(thrown);
    } finally {
      console.error = originalError;
    }
  });

  test("still passes through ApiError messages with their status", async () => {
    const handler = apiHandler({ auth: "none" }, async () => {
      throw new ApiError(404, "Not found");
    });

    const res = await handler(makeRequest(), noParams);
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error).toBe("Not found");
  });

  test("returns the handler's response when it succeeds", async () => {
    const handler = apiHandler({ auth: "none" }, async () => {
      return NextResponse.json({ ok: true });
    });

    const res = await handler(makeRequest(), noParams);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
  });
});
