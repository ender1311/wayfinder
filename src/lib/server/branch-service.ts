import type {
  BranchAnalyticsResponse,
  BranchAnalyticsResultItem,
  LinkAnalytics,
} from "@/types/saved-link";

const BRANCH_API_BASE = "https://api2.branch.io";
const BRANCH_QUERY_BASE = "https://api.branch.io";
export const BRANCH_FETCH_TIMEOUT_MS = 10_000;
const BRANCH_ANALYTICS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const BRANCH_ANALYTICS_DAY_MS = 24 * 60 * 60 * 1000;
const BRANCH_ANALYTICS_CACHE_TTL_MS = 60 * 1000;
type BranchAnalyticsWindow = { startDate: string; endDate: string };
type FetchBranchAnalyticsParams = {
  linkId: string;
  branchLinkId: string | null;
  branchUrl?: string | null;
  campaign?: string | null;
  startDate: string;
  endDate: string;
};
type BranchAnalyticsDimension =
  | "last_attributed_touch_data_tilde_id"
  | "last_attributed_touch_data_tilde_campaign";
type CachedBranchAnalytics = {
  expiresAt: number;
  value: LinkAnalytics;
};

const branchAnalyticsCache = new Map<string, CachedBranchAnalytics>();
const inFlightBranchAnalyticsRequests = new Map<string, Promise<LinkAnalytics>>();

export class BranchApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public payload?: unknown,
  ) {
    super(message);
    this.name = "BranchApiError";
  }
}

function getBranchCredentials(): { branchKey: string; branchSecret: string } {
  const branchKey = process.env.BRANCH_KEY;
  const branchSecret = process.env.BRANCH_SECRET;
  if (!branchKey) {
    throw new Error("BRANCH_KEY is not configured");
  }
  if (!branchSecret) {
    throw new Error("BRANCH_SECRET is not configured");
  }
  return { branchKey, branchSecret };
}

/**
 * Expand a Branch short URL to get its metadata including ~id (quick link ID)
 */
export async function expandBranchLink(
  branchUrl: string,
): Promise<{ id: string | null; data?: Record<string, unknown> }> {
  const { branchKey } = getBranchCredentials();

  const url = new URL(`${BRANCH_API_BASE}/v1/url`);
  url.searchParams.set("url", branchUrl);
  url.searchParams.set("branch_key", branchKey);

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(BRANCH_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      (err as { error?: { message?: string } })?.error?.message ||
        `Failed to expand Branch link: ${response.status}`,
    );
  }

  const data = (await response.json()) as {
    data?: { "~id"?: string };
  };

  const id = data?.data?.["~id"] ?? null;
  return { id, data: data?.data as Record<string, unknown> | undefined };
}

/**
 * Fetch analytics for a link from Branch Query API
 */
export async function fetchBranchAnalytics(
  params: FetchBranchAnalyticsParams,
): Promise<LinkAnalytics> {
  const cacheKey = buildBranchAnalyticsCacheKey(params);
  const cached = branchAnalyticsCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  if (cached) {
    branchAnalyticsCache.delete(cacheKey);
  }

  const inFlight = inFlightBranchAnalyticsRequests.get(cacheKey);
  if (inFlight) {
    return inFlight;
  }

  const request = fetchBranchAnalyticsUncached(params)
    .then((analytics) => {
      branchAnalyticsCache.set(cacheKey, {
        expiresAt: Date.now() + BRANCH_ANALYTICS_CACHE_TTL_MS,
        value: analytics,
      });
      return analytics;
    })
    .finally(() => {
      inFlightBranchAnalyticsRequests.delete(cacheKey);
    });

  inFlightBranchAnalyticsRequests.set(cacheKey, request);
  return request;
}

async function fetchBranchAnalyticsUncached(
  params: FetchBranchAnalyticsParams,
): Promise<LinkAnalytics> {
  const { linkId, branchLinkId, branchUrl, campaign, startDate, endDate } = params;
  const resolvedBranchLinkId = await resolveBranchLinkId(branchLinkId, branchUrl);
  const analyticsWindows = buildBranchAnalyticsWindows(startDate, endDate);
  if (!resolvedBranchLinkId && !campaign) {
    console.info("Branch analytics skipped: saved link is missing branchLinkId", {
      linkId,
      hasBranchUrl: typeof branchUrl === "string" && branchUrl.trim() !== "",
      hasCampaign: typeof campaign === "string" && campaign.trim() !== "",
      startDate,
      endDate,
    });

    return {
      linkId,
      branchLinkId: resolvedBranchLinkId,
      startDate,
      endDate,
      clicks: 0,
    };
  }

  let clicks = resolvedBranchLinkId
    ? await fetchClicksByDimension(
        analyticsWindows,
        "last_attributed_touch_data_tilde_id",
        resolvedBranchLinkId,
      )
    : 0;

  if (clicks === 0 && campaign) {
    clicks = await fetchClicksByDimension(
      analyticsWindows,
      "last_attributed_touch_data_tilde_campaign",
      campaign,
    );
  }

  return {
    linkId,
    branchLinkId: resolvedBranchLinkId,
    startDate,
    endDate,
    clicks,
  };
}

function buildBranchAnalyticsCacheKey(params: FetchBranchAnalyticsParams): string {
  return JSON.stringify({
    linkId: params.linkId,
    branchLinkId: params.branchLinkId,
    branchUrl: params.branchUrl?.trim() || null,
    campaign: params.campaign?.trim() || null,
    startDate: formatBranchAnalyticsDate(params.startDate),
    endDate: formatBranchAnalyticsDate(params.endDate),
  });
}

export function resetBranchAnalyticsRequestCache(): void {
  branchAnalyticsCache.clear();
  inFlightBranchAnalyticsRequests.clear();
}

async function resolveBranchLinkId(
  branchLinkId: string | null,
  branchUrl?: string | null,
): Promise<string | null> {
  if (branchLinkId) {
    return branchLinkId;
  }

  if (!branchUrl || branchUrl.trim() === "") {
    return null;
  }

  const expanded = await expandBranchLink(branchUrl);
  return expanded.id;
}

// A 4xx (other than 429) is a credentials/permissions/request problem that
// every window hits identically — retrying or summing partial results would
// only hide it, so it must propagate. 5xx, 429, and network/timeout errors are
// transient and window-specific, so a single failure shouldn't void the rest.
function isFatalBranchError(error: unknown): boolean {
  return (
    error instanceof BranchApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 429
  );
}

async function fetchClicksByDimension(
  analyticsWindows: BranchAnalyticsWindow[],
  dimension: BranchAnalyticsDimension,
  expectedValue: string,
): Promise<number> {
  const settled = await Promise.allSettled(
    analyticsWindows.map((analyticsWindow) =>
      queryBranchAnalyticsWindow(
        dimension,
        expectedValue,
        analyticsWindow.startDate,
        analyticsWindow.endDate,
      ),
    ),
  );

  let clicks = 0;
  const failures: unknown[] = [];

  for (const [index, outcome] of settled.entries()) {
    if (outcome.status === "fulfilled") {
      clicks += normalizeBranchAnalyticsResponse(
        outcome.value,
        dimension,
        expectedValue,
      );
      continue;
    }

    if (isFatalBranchError(outcome.reason)) {
      throw outcome.reason;
    }

    failures.push(outcome.reason);
    console.warn(
      "[branch-service] analytics window failed; counting it as zero clicks",
      {
        dimension,
        window: analyticsWindows[index],
        error:
          outcome.reason instanceof Error
            ? outcome.reason.message
            : String(outcome.reason),
      },
    );
  }

  // Every window failed transiently: surface the error instead of reporting 0,
  // which would masquerade as a link that genuinely has no clicks.
  if (analyticsWindows.length > 0 && failures.length === analyticsWindows.length) {
    throw failures[0];
  }

  return clicks;
}

function buildBranchAnalyticsWindows(
  startDate: string,
  endDate: string,
): BranchAnalyticsWindow[] {
  const branchStartDate = formatBranchAnalyticsDate(startDate);
  const branchEndDate = formatBranchAnalyticsDate(endDate);
  const startMs = Date.parse(`${branchStartDate}T00:00:00.000Z`);
  const endMs = Date.parse(`${branchEndDate}T00:00:00.000Z`);

  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs < startMs
  ) {
    throw new BranchApiError(400, "Invalid analytics date range.");
  }

  const windows: BranchAnalyticsWindow[] = [];
  let cursorMs = startMs;

  while (cursorMs <= endMs) {
    const nextCursorMs = Math.min(
      cursorMs + BRANCH_ANALYTICS_WINDOW_MS - BRANCH_ANALYTICS_DAY_MS,
      endMs,
    );

    windows.push({
      startDate: new Date(cursorMs).toISOString().slice(0, 10),
      endDate: new Date(nextCursorMs).toISOString().slice(0, 10),
    });

    cursorMs = nextCursorMs + BRANCH_ANALYTICS_DAY_MS;
  }

  return windows;
}

function formatBranchAnalyticsDate(value: string): string {
  return new Date(value).toISOString().slice(0, 10);
}

async function queryBranchAnalyticsWindow(
  dimension: BranchAnalyticsDimension,
  expectedValue: string,
  startDate: string,
  endDate: string,
): Promise<BranchAnalyticsResponse> {
  const { branchKey, branchSecret } = getBranchCredentials();
  const branchStartDate = formatBranchAnalyticsDate(startDate);
  const branchEndDate = formatBranchAnalyticsDate(endDate);

  const body = {
    branch_key: branchKey,
    branch_secret: branchSecret,
    start_date: branchStartDate,
    end_date: branchEndDate,
    data_source: "eo_click",
    granularity: "all",
    dimensions: [dimension],
    filters: {
      "!last_attributed_touch_data_plus_current_feature": [
        "MOBILE_DEEPVIEWS",
        "DESKTOP_DEEPVIEWS",
      ],
      [dimension]: [expectedValue],
      "!user_data_platform": ["ROBOT"],
    },
    aggregation: "total_count",
  };

  const response = await fetch(`${BRANCH_QUERY_BASE}/v1/query/analytics?limit=100`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(BRANCH_FETCH_TIMEOUT_MS),
  });
  const responseText = await response.text();
  let payload: unknown = {};
  try {
    payload = responseText ? (JSON.parse(responseText) as unknown) : {};
  } catch {
    payload = { raw: responseText };
  }

  if (!response.ok) {
    throw new BranchApiError(
      response.status,
      getBranchErrorMessage(payload, response.status),
      payload,
    );
  }

  return payload as BranchAnalyticsResponse;
}

function getBranchErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === "object" && payload !== null) {
    const errorMessage = (payload as { error?: { message?: string } }).error?.message;
    if (typeof errorMessage === "string" && errorMessage.trim() !== "") {
      return errorMessage;
    }

    const message = (payload as { message?: string }).message;
    if (typeof message === "string" && message.trim() !== "") {
      return message;
    }
  }

  return `Branch analytics request failed: ${status}`;
}

/**
 * Normalize Branch analytics response into a stable app metric
 */
export function normalizeBranchAnalyticsResponse(
  data: BranchAnalyticsResponse,
  dimension: BranchAnalyticsDimension,
  expectedValue: string,
): number {
  const results = data?.results ?? [];
  let total = 0;

  for (const item of results as BranchAnalyticsResultItem[]) {
    const result = item?.result ?? {};
    const dimensionValue = result[dimension];
    const count = result["total_count"];

    if (
      typeof dimensionValue === "string" &&
      dimensionValue === expectedValue &&
      typeof count === "number"
    ) {
      total += count;
    }
  }

  return total;
}
