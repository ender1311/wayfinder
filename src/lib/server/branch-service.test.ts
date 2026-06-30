import { afterEach, describe, expect, test } from "bun:test";
import {
  BRANCH_FETCH_TIMEOUT_MS,
  expandBranchLink,
  fetchBranchAnalytics,
  normalizeBranchAnalyticsResponse,
  resetBranchAnalyticsRequestCache,
} from "./branch-service";

const originalFetch = globalThis.fetch;
const originalBranchKey = process.env.BRANCH_KEY;
const originalBranchSecret = process.env.BRANCH_SECRET;
type RecordedRequest = { url: string; body: Record<string, unknown> };

function restoreEnvVar(
  name: "BRANCH_KEY" | "BRANCH_SECRET",
  value: string | undefined,
): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

function setBranchCredentials(): void {
  process.env.BRANCH_KEY = "key_live_test";
  process.env.BRANCH_SECRET = "secret_live_test";
}

function setFetchMock(
  mock: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): void {
  globalThis.fetch = mock as typeof fetch;
}

function addUtcDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  restoreEnvVar("BRANCH_KEY", originalBranchKey);
  restoreEnvVar("BRANCH_SECRET", originalBranchSecret);
  resetBranchAnalyticsRequestCache();
});

describe("normalizeBranchAnalyticsResponse", () => {
  test("returns 0 for empty results", () => {
    const result = normalizeBranchAnalyticsResponse(
      { results: [] },
      "last_attributed_touch_data_tilde_id",
      "123456789",
    );
    expect(result).toBe(0);
  });

  test("returns 0 for null/undefined results", () => {
    expect(normalizeBranchAnalyticsResponse({}, "last_attributed_touch_data_tilde_id", "123")).toBe(0);
    expect(
      normalizeBranchAnalyticsResponse(
        { results: undefined },
        "last_attributed_touch_data_tilde_id",
        "123",
      ),
    ).toBe(0);
  });

  test("sums total_count for matching link ID", () => {
    const data = {
      results: [
        {
          result: {
            last_attributed_touch_data_tilde_id: "123",
            total_count: 50,
          },
          timestamp: "2024-01-01T00:00:00Z",
        },
        {
          result: {
            last_attributed_touch_data_tilde_id: "123",
            total_count: 30,
          },
          timestamp: "2024-01-02T00:00:00Z",
        },
      ],
    };
    const result = normalizeBranchAnalyticsResponse(
      data,
      "last_attributed_touch_data_tilde_id",
      "123",
    );
    expect(result).toBe(80);
  });

  test("ignores results for non-matching link ID", () => {
    const data = {
      results: [
        {
          result: {
            last_attributed_touch_data_tilde_id: "999",
            total_count: 100,
          },
        },
      ],
    };
    const result = normalizeBranchAnalyticsResponse(
      data,
      "last_attributed_touch_data_tilde_id",
      "123",
    );
    expect(result).toBe(0);
  });

  test("handles mixed matching and non-matching results", () => {
    const data = {
      results: [
        { result: { last_attributed_touch_data_tilde_id: "123", total_count: 10 } },
        { result: { last_attributed_touch_data_tilde_id: "456", total_count: 20 } },
        { result: { last_attributed_touch_data_tilde_id: "123", total_count: 5 } },
      ],
    };
    const result = normalizeBranchAnalyticsResponse(
      data,
      "last_attributed_touch_data_tilde_id",
      "123",
    );
    expect(result).toBe(15);
  });
});

describe("expandBranchLink", () => {
  test("passes an AbortSignal to the Branch /v1/url fetch", async () => {
    setBranchCredentials();

    const signals: Array<AbortSignal | undefined> = [];

    setFetchMock(async (
      _input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      signals.push(init?.signal ?? undefined);
      return new Response(
        JSON.stringify({ data: { "~id": "branch-link-abc" } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const result = await expandBranchLink("https://app.link/example");
    expect(result.id).toBe("branch-link-abc");
    expect(signals).toHaveLength(1);
    expect(signals[0]).toBeInstanceOf(AbortSignal);
  });
});

describe("fetchBranchAnalytics", () => {
  test("sends Branch analytics dates in date-only format", async () => {
    setBranchCredentials();

    const requests: RecordedRequest[] = [];

    setFetchMock(async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url.includes("query/analytics")) {
        requests.push({ url, body });
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_id: "branch-link-123",
                total_count: 1,
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      startDate: "2026-03-01T22:08:38.178Z",
      endDate: "2026-03-03T21:08:38.178Z",
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.body.start_date).toBe("2026-03-01");
    expect(requests[0]?.body.end_date).toBe("2026-03-03");
    expect(requests[0]?.body.aggregation).toBe("total_count");
  });

  test("splits long ranges into 7-day windows and sums total click counts", async () => {
    setBranchCredentials();

    const requests: RecordedRequest[] = [];

    setFetchMock(async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url.includes("query/analytics")) {
        requests.push({ url, body });
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_id: "branch-link-123",
                total_count: 1,
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const result = await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      startDate: "2026-02-08T18:35:14.415Z",
      endDate: "2026-03-10T17:35:14.415Z",
    });

    expect(requests).toHaveLength(5);
    expect(result.clicks).toBe(5);

    for (const [index, request] of requests.entries()) {
      expect(request.url).toContain("query/analytics");

      const start = String(request.body.start_date);
      const end = String(request.body.end_date);
      const inclusiveDays =
        (Date.parse(`${end}T00:00:00.000Z`) - Date.parse(`${start}T00:00:00.000Z`)) /
          (24 * 60 * 60 * 1000) +
        1;
      expect(inclusiveDays).toBeLessThanOrEqual(7);

      if (index > 0) {
        const previousEnd = String(requests[index - 1]?.body.end_date);
        expect(request.body.start_date).toBe(addUtcDays(previousEnd, 1));
      }
    }
  });

  test("dedupes concurrent analytics requests with equivalent date-only ranges", async () => {
    setBranchCredentials();

    const requests: RecordedRequest[] = [];

    setFetchMock(async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url.includes("query/analytics")) {
        requests.push({ url, body });
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_id: "branch-link-123",
                total_count: 1,
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const [first, second] = await Promise.all([
      fetchBranchAnalytics({
        linkId: "saved-link-doc",
        branchLinkId: "branch-link-123",
        startDate: "2026-02-08T01:00:00.000Z",
        endDate: "2026-03-10T02:00:00.000Z",
      }),
      fetchBranchAnalytics({
        linkId: "saved-link-doc",
        branchLinkId: "branch-link-123",
        startDate: "2026-02-08T22:44:59.779Z",
        endDate: "2026-03-10T21:44:59.779Z",
      }),
    ]);

    expect(first.clicks).toBe(5);
    expect(second.clicks).toBe(5);
    expect(requests).toHaveLength(5);
  });

  test("reuses a short-lived cached result for equivalent date-only ranges", async () => {
    setBranchCredentials();

    const requests: RecordedRequest[] = [];

    setFetchMock(async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url.includes("query/analytics")) {
        requests.push({ url, body });
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_id: "branch-link-123",
                total_count: 1,
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      startDate: "2026-02-08T01:00:00.000Z",
      endDate: "2026-03-10T02:00:00.000Z",
    });

    await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      startDate: "2026-02-08T22:44:59.779Z",
      endDate: "2026-03-10T21:44:59.779Z",
    });

    expect(requests).toHaveLength(5);
  });

  test("preserves the upstream Branch status code and message", async () => {
    setBranchCredentials();

    setFetchMock(async () =>
      new Response(
        JSON.stringify({
          error: { message: "Authentication failed !" },
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      ));

    await expect(
      fetchBranchAnalytics({
        linkId: "saved-link-doc",
        branchLinkId: "branch-link-123",
        startDate: "2026-03-01T00:00:00.000Z",
        endDate: "2026-03-10T00:00:00.000Z",
      }),
    ).rejects.toMatchObject({
      message: "Authentication failed !",
      status: 400,
    });
  });

  test("resolves missing branchLinkId from the saved Branch URL before querying analytics", async () => {
    setBranchCredentials();

    const requests: RecordedRequest[] = [];

    setFetchMock(async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/v1/url?")) {
        return new Response(
          JSON.stringify({
            data: {
              "~id": "branch-link-789",
            },
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url.includes("query/analytics")) {
        requests.push({ url, body });
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_id: "branch-link-789",
                total_count: 7,
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const result = await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: null,
      branchUrl: "https://app.link/example",
      startDate: "2026-03-01T00:00:00.000Z",
      endDate: "2026-03-07T00:00:00.000Z",
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.body.filters).toMatchObject({
      last_attributed_touch_data_tilde_id: ["branch-link-789"],
    });
    expect(result.branchLinkId).toBe("branch-link-789");
    expect(result.clicks).toBe(7);
  });

  test("passes an AbortSignal with the configured timeout to queryBranchAnalyticsWindow fetch", async () => {
    setBranchCredentials();

    const signals: Array<AbortSignal | undefined> = [];

    setFetchMock(async (
      _input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      signals.push(init?.signal ?? undefined);
      return new Response(
        JSON.stringify({ results: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      startDate: "2026-03-01T00:00:00.000Z",
      endDate: "2026-03-03T00:00:00.000Z",
    });

    expect(signals).toHaveLength(1);
    expect(signals[0]).toBeInstanceOf(AbortSignal);
    expect(BRANCH_FETCH_TIMEOUT_MS).toBeGreaterThan(0);
  });

  test("tolerates a transient per-window failure and sums the windows that succeeded", async () => {
    setBranchCredentials();

    let callCount = 0;

    setFetchMock(async (
      input: RequestInfo | URL,
      _init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("query/analytics")) {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({ error: { message: "upstream blip" } }),
            { status: 503, headers: { "Content-Type": "application/json" } },
          );
        }
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_id: "branch-link-123",
                total_count: 1,
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    const result = await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      startDate: "2026-02-08T18:35:14.415Z",
      endDate: "2026-03-10T17:35:14.415Z",
    });

    expect(result.clicks).toBe(4);
  });

  test("rejects when every analytics window fails transiently", async () => {
    setBranchCredentials();

    setFetchMock(async () =>
      new Response(
        JSON.stringify({ error: { message: "upstream down" } }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ));

    await expect(
      fetchBranchAnalytics({
        linkId: "saved-link-doc",
        branchLinkId: "branch-link-123",
        startDate: "2026-02-08T18:35:14.415Z",
        endDate: "2026-03-10T17:35:14.415Z",
      }),
    ).rejects.toMatchObject({ status: 503 });
  });

  test("falls back to campaign clicks when quick link id analytics return zero", async () => {
    setBranchCredentials();

    const requests: RecordedRequest[] = [];

    setFetchMock(async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url.includes("query/analytics")) {
        requests.push({ url, body });
      }

      const filters = (body.filters ?? {}) as Record<string, unknown>;
      if (Array.isArray(filters.last_attributed_touch_data_tilde_id)) {
        return new Response(
          JSON.stringify({
            results: [],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      return new Response(
        JSON.stringify({
          results: [
            {
              result: {
                last_attributed_touch_data_tilde_campaign: "asdf",
                total_count: 2,
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    });

    const result = await fetchBranchAnalytics({
      linkId: "saved-link-doc",
      branchLinkId: "branch-link-123",
      campaign: "asdf",
      startDate: "2026-03-04T00:00:00.000Z",
      endDate: "2026-03-10T00:00:00.000Z",
    });

    expect(requests).toHaveLength(2);
    expect(requests[0]?.body.filters).toMatchObject({
      last_attributed_touch_data_tilde_id: ["branch-link-123"],
    });
    expect(requests[1]?.body.filters).toMatchObject({
      last_attributed_touch_data_tilde_campaign: ["asdf"],
    });
    expect(result.clicks).toBe(2);
  });
});
