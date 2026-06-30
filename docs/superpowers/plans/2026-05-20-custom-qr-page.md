# Custom QR Code Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a dedicated "Custom QR Code" sub-tab under Deeplinks that lets users paste any HTTPS URL, optionally set per-platform iOS/Android overrides, and generate a tracked Branch link with QR code.

**Architecture:** A new `/custom-qr` route (server component auth gate + client component UI) with a separate `/api/branch/custom` endpoint that uses a permissive URL policy (any HTTPS, no domain restriction) and passes `$ios_url`/`$android_url`/`$desktop_url` to Branch. The existing `/api/branch` endpoint and its allowlist are untouched — custom links use their own route and schema. The previous `__CUSTOM__` template that was added to the home page DeepLink Builder is removed; this dedicated page replaces it entirely.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Zod, Branch.io API, `qrcode` npm package (already installed), `bun test`

---

## File Map

**Create:**
- `src/app/(authenticated)/custom-qr/page.tsx` — server component, auth gate only
- `src/components/pages/CustomQrPageClient.tsx` — all UI and state
- `src/app/api/branch/custom/route.ts` — Branch link creation endpoint for any HTTPS URL
- `src/app/api/branch/custom/route.test.ts` — endpoint tests

**Modify:**
- `src/lib/security/url-policy.ts` — add `isAllowedCustomLinkUrl`
- `src/lib/security/url-policy.test.ts` — add tests for the new function
- `src/lib/validation/schemas.ts` — add `createCustomBranchLinkSchema`
- `src/components/Navigation.tsx` — add `/custom-qr` sub-item + update route set
- `src/lib/data/home-page-data.ts` — remove `__CUSTOM__` template + `CUSTOM_URL_TEMPLATE` export
- `src/components/pages/HomePageClient.tsx` — remove all custom URL handling

---

## Task 1: URL Policy — `isAllowedCustomLinkUrl`

**Files:**
- Modify: `src/lib/security/url-policy.ts`
- Modify: `src/lib/security/url-policy.test.ts`

- [ ] **Step 1: Write failing test**

Add to `src/lib/security/url-policy.test.ts` (after the existing `redactWebhookUrl` describe block):

```typescript
describe("isAllowedCustomLinkUrl", () => {
  test("allows any valid HTTPS URL", () => {
    expect(isAllowedCustomLinkUrl("https://example.com/path")).toBe(true);
    expect(isAllowedCustomLinkUrl("https://app.example.com/deep?foo=bar")).toBe(true);
    expect(isAllowedCustomLinkUrl("https://example.com:8443/path")).toBe(true);
  });

  test("rejects HTTP and non-URL values", () => {
    expect(isAllowedCustomLinkUrl("http://example.com/path")).toBe(false);
    expect(isAllowedCustomLinkUrl("ftp://example.com/file")).toBe(false);
    expect(isAllowedCustomLinkUrl("not-a-url")).toBe(false);
  });

  test("rejects URLs with embedded credentials", () => {
    expect(isAllowedCustomLinkUrl("https://user:pass@example.com/")).toBe(false);
  });
});
```

Update the import at the top to add `isAllowedCustomLinkUrl`:

```typescript
import {
  isAllowedBranchFallbackUrl,
  isAllowedCustomLinkUrl,
  isAllowedTeamsWebhookUrl,
  redactWebhookUrl,
} from "./url-policy";
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd /Users/danluk/repos/wayfinder && bun test src/lib/security/url-policy.test.ts
```

Expected: FAIL — `isAllowedCustomLinkUrl is not a function` (or similar)

- [ ] **Step 3: Implement `isAllowedCustomLinkUrl` in `url-policy.ts`**

Add after the `isAllowedTeamsWebhookUrl` function (before `redactWebhookUrl`):

```typescript
export function isAllowedCustomLinkUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === HTTPS_PROTOCOL && !url.username && !url.password;
  } catch {
    return false;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd /Users/danluk/repos/wayfinder && bun test src/lib/security/url-policy.test.ts
```

Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/lib/security/url-policy.ts src/lib/security/url-policy.test.ts && git commit -m "feat(security): add isAllowedCustomLinkUrl for any HTTPS destination"
```

---

## Task 2: Validation Schema — `createCustomBranchLinkSchema`

**Files:**
- Modify: `src/lib/validation/schemas.ts`

- [ ] **Step 1: Add the schema**

Add `isAllowedCustomLinkUrl` to the import at the top of `src/lib/validation/schemas.ts`:

```typescript
import {
  isAllowedBranchFallbackUrl,
  isAllowedCustomLinkUrl,
  isAllowedTeamsWebhookUrl,
} from "@/lib/security/url-policy";
```

Then add this schema after `createBranchLinkSchema`:

```typescript
// /api/branch/custom POST
export const createCustomBranchLinkSchema = z.object({
  url: z
    .string()
    .url("Invalid URL")
    .refine(isAllowedCustomLinkUrl, "URL must be a valid HTTPS URL without credentials"),
  iosUrl: z
    .string()
    .url("Invalid iOS URL")
    .refine(isAllowedCustomLinkUrl, "iOS URL must be a valid HTTPS URL without credentials")
    .optional(),
  androidUrl: z
    .string()
    .url("Invalid Android URL")
    .refine(isAllowedCustomLinkUrl, "Android URL must be a valid HTTPS URL without credentials")
    .optional(),
  campaign: z.string().min(1, "Campaign is required"),
  channel: z.string().optional(),
  feature: z.string().optional(),
  tags: z.array(z.string()).optional(),
});
```

- [ ] **Step 2: Run typecheck**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/lib/validation/schemas.ts && git commit -m "feat(validation): add createCustomBranchLinkSchema for any-URL Branch links"
```

---

## Task 3: API Endpoint — `/api/branch/custom`

**Files:**
- Create: `src/app/api/branch/custom/route.ts`
- Create: `src/app/api/branch/custom/route.test.ts`

- [ ] **Step 1: Write failing tests** — create `src/app/api/branch/custom/route.test.ts`

```typescript
import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const verifyAdminAuth = mock(async () => ({
  uid: "admin-1",
  email: "admin@youversion.com",
}));
const getSessionUser = mock(async () => ({
  uid: "user-1",
  email: "user@youversion.com",
}));
const expandBranchLink = mock(async () => ({ id: "branch-link-1" }));

mock.module("@/lib/server/admin-auth", () => ({
  verifyAdminAuth,
  getSessionUser,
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
  expandBranchLink,
}));

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/branch/custom", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({}) };
const originalBranchKey = process.env.BRANCH_KEY;
const originalFetch = globalThis.fetch;

describe("POST /api/branch/custom", () => {
  beforeEach(() => {
    mock.restore();
    process.env.BRANCH_KEY = "key_live_test";
    verifyAdminAuth.mockImplementation(async () => ({
      uid: "admin-1",
      email: "admin@youversion.com",
    }));
    getSessionUser.mockImplementation(async () => ({
      uid: "user-1",
      email: "user@youversion.com",
    }));
    expandBranchLink.mockImplementation(async () => ({ id: "branch-link-1" }));
  });

  afterEach(() => {
    process.env.BRANCH_KEY = originalBranchKey;
    globalThis.fetch = originalFetch;
    mock.clearAllMocks();
  });

  test("rejects non-HTTPS URLs before calling Branch", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "http://example.com/page", campaign: "test" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("HTTPS");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects missing campaign", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page" }),
      context,
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("creates Branch link with per-platform URLs", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    const fetchMock = mock(async (_url: string, opts?: RequestInit) => {
      capturedBody = JSON.parse(opts?.body as string) as Record<string, unknown>;
      return Response.json({ url: "https://wayfinder.sc.link/abc" });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({
        url: "https://example.com/page",
        iosUrl: "https://apps.apple.com/app/id123",
        androidUrl: "https://play.google.com/store/apps/details?id=com.example",
        campaign: "test-campaign",
        channel: "social",
      }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.url).toBe("https://wayfinder.sc.link/abc");
    expect(capturedBody?.data).toMatchObject({
      $desktop_url: "https://example.com/page",
      $ios_url: "https://apps.apple.com/app/id123",
      $android_url: "https://play.google.com/store/apps/details?id=com.example",
    });
  });

  test("creates Branch link without optional platform URLs", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    const fetchMock = mock(async (_url: string, opts?: RequestInit) => {
      capturedBody = JSON.parse(opts?.body as string) as Record<string, unknown>;
      return Response.json({ url: "https://wayfinder.sc.link/xyz" });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );

    expect(response.status).toBe(200);
    const data = capturedBody?.data as Record<string, unknown> | undefined;
    expect(data?.["$desktop_url"]).toBe("https://example.com/page");
    expect(data?.["$ios_url"]).toBeUndefined();
    expect(data?.["$android_url"]).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /Users/danluk/repos/wayfinder && bun test src/app/api/branch/custom/route.test.ts
```

Expected: FAIL — `route` module not found

- [ ] **Step 3: Create `src/app/api/branch/custom/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { expandBranchLink } from "@/lib/server/branch-service";
import { createCustomBranchLinkSchema } from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: createCustomBranchLinkSchema },
  async ({ body }) => {
    const { url, iosUrl, androidUrl, campaign, channel, feature, tags } = body;

    const branchKey = process.env.BRANCH_KEY;
    if (!branchKey) {
      throw new ApiError(500, "Branch key is not configured.");
    }

    const platformData: Record<string, string> = {
      $desktop_url: url,
    };
    if (iosUrl) platformData.$ios_url = iosUrl;
    if (androidUrl) platformData.$android_url = androidUrl;

    let response: Response;
    let result: { url?: string; error?: { message?: string } };

    try {
      response = await fetch("https://api2.branch.io/v1/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_key: branchKey,
          channel,
          campaign,
          feature,
          tags: tags || ["wayfinder-next", "custom-qr"],
          data: platformData,
        }),
      });
      result = await response.json();
    } catch (err) {
      const message = err instanceof Error ? err.message : "An error occurred.";
      throw new ApiError(500, message);
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        result?.error?.message || "Failed to create Branch link.",
      );
    }

    const branchUrl = result.url;
    if (!branchUrl) {
      throw new ApiError(500, "Branch did not return a URL.");
    }

    let branchLinkId: string | null = null;
    try {
      const expanded = await expandBranchLink(branchUrl);
      branchLinkId = expanded.id;
    } catch {
      // Non-fatal: link was created, analytics may be limited
    }

    return NextResponse.json({ url: branchUrl, branchLinkId });
  },
);
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd /Users/danluk/repos/wayfinder && bun test src/app/api/branch/custom/route.test.ts
```

Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/app/api/branch/custom/route.ts src/app/api/branch/custom/route.test.ts && git commit -m "feat(api): add /api/branch/custom endpoint with per-platform URL routing"
```

---

## Task 4: `CustomQrPageClient` Component

**Files:**
- Create: `src/components/pages/CustomQrPageClient.tsx`

- [ ] **Step 1: Create `src/components/pages/CustomQrPageClient.tsx`**

```tsx
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { generateQrSvg, downloadQrAsPng } from '@/lib/utils/qr';
import { BRANCH_ANALYTICS_URL } from '@/lib/utils/branch';

export default function CustomQrPageClient() {
  const [url, setUrl] = useState('');
  const [iosUrl, setIosUrl] = useState('');
  const [androidUrl, setAndroidUrl] = useState('');
  const [campaign, setCampaign] = useState('');
  const [channel, setChannel] = useState('');
  const [creating, setCreating] = useState(false);
  const [branchUrl, setBranchUrl] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState('');
  const [copied, setCopied] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (url) {
      generateQrSvg(url, 128).then(setQrSvg);
    } else {
      setQrSvg('');
    }
  }, [url]);

  const generateLink = useCallback(async () => {
    setCreating(true);
    setBranchError(null);
    setBranchUrl(null);

    try {
      const requestBody: Record<string, unknown> = { url, campaign };
      if (channel.trim()) requestBody.channel = channel.trim();
      if (iosUrl.trim()) requestBody.iosUrl = iosUrl.trim();
      if (androidUrl.trim()) requestBody.androidUrl = androidUrl.trim();

      const response = await fetch('/api/branch/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const result = (await response.json()) as {
        url?: string;
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.message || result.error || 'Failed to create Branch link.');
      }

      const newBranchUrl = result.url!;
      setBranchUrl(newBranchUrl);
      const svg = await generateQrSvg(newBranchUrl, 128);
      setQrSvg(svg);
      setCopied(false);
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }, [url, iosUrl, androidUrl, campaign, channel]);

  const copyBranch = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(branchUrl || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // No-op for clipboard failures
    }
  }, [branchUrl]);

  const downloadPng = useCallback(() => {
    if (!qrContainerRef.current) return;
    downloadQrAsPng(qrContainerRef.current, 'custom-qr.png');
  }, []);

  const isReady = url.startsWith('https://') && campaign.trim().length > 0;

  return (
    <div className="yv-page-stack">
      <div className="mb-6">
        <p className="yv-eyebrow mb-2">Custom QR Code</p>
        <h1 className="text-3xl font-bold tracking-tight text-charcoal sm:text-4xl">
          Custom QR Code
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted">
          Generate a tracked Branch link and QR code for any URL. Optionally route iOS and Android
          users to different destinations.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_380px]">
        <div className="space-y-6">
          <section className="yv-panel yv-section">
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">Destination</p>
                <h2 className="yv-heading-md mt-2">Enter your URLs</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-muted">
                The main URL is where all users land by default. Optionally override routing for
                iOS and Android.
              </p>
            </div>

            <div className="space-y-4">
              <div className="yv-field">
                <label className="yv-label" htmlFor="main-url">
                  Main URL *
                </label>
                <input
                  id="main-url"
                  type="url"
                  className="yv-input"
                  placeholder="https://..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <p className="yv-subtle">
                  Desktop users and any platform without a specific override land here.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="yv-field">
                  <label className="yv-label" htmlFor="ios-url">
                    iOS URL{' '}
                    <span className="text-xs font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="ios-url"
                    type="url"
                    className="yv-input"
                    placeholder="https://..."
                    value={iosUrl}
                    onChange={(e) => setIosUrl(e.target.value)}
                  />
                  <p className="yv-subtle">iPhone and iPad users land here instead.</p>
                </div>
                <div className="yv-field">
                  <label className="yv-label" htmlFor="android-url">
                    Android URL{' '}
                    <span className="text-xs font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="android-url"
                    type="url"
                    className="yv-input"
                    placeholder="https://..."
                    value={androidUrl}
                    onChange={(e) => setAndroidUrl(e.target.value)}
                  />
                  <p className="yv-subtle">Android users land here instead.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="yv-panel yv-section">
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">Attribution</p>
                <h2 className="yv-heading-md mt-2">Branch tracking</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-muted">
                Campaign is required for analytics. Channel helps filter by traffic source.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="yv-field sm:col-span-2">
                <label className="yv-label" htmlFor="campaign">
                  Campaign *
                </label>
                <input
                  id="campaign"
                  type="text"
                  className="yv-input"
                  placeholder="e.g., 2026-easter-custom"
                  value={campaign}
                  onChange={(e) => setCampaign(e.target.value)}
                />
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="channel">
                  Channel{' '}
                  <span className="text-xs font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="channel"
                  type="text"
                  className="yv-input"
                  placeholder="e.g., social, email, print"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-[108px] xl:self-start">
          <section className="yv-panel yv-section">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <p className="yv-eyebrow">Output</p>
                <h2 className="yv-heading-md mt-2">QR & Link</h2>
              </div>
              <span className="yv-chip mt-1">Live preview</span>
            </div>

            <div className="space-y-4">
              <div className="yv-result-card">
                <div className="mb-4">
                  <span className="text-sm font-semibold text-charcoal">QR Code</span>
                  <p className="mt-1 text-sm text-muted">
                    Live preview from your main URL. Generate a Branch link to get the tracked
                    version.
                  </p>
                </div>

                <div className="flex items-center justify-center rounded-[var(--yv-radius-card)] border border-dashed border-border bg-cream p-6">
                  {/* qrSvg is generated locally via the qrcode library — safe to render */}
                  <div
                    id="qr-container"
                    ref={qrContainerRef}
                    className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                </div>

                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    className="yv-button-secondary w-full"
                    onClick={downloadPng}
                    disabled={!qrSvg}
                  >
                    Download PNG
                  </button>
                </div>
              </div>

              <div className="yv-result-card yv-result-card-accent">
                <button
                  type="button"
                  className="yv-button-primary w-full"
                  disabled={creating || !isReady}
                  onClick={generateLink}
                >
                  {creating ? 'Creating...' : 'Generate Branch Link'}
                </button>

                {!isReady && !creating && (
                  <p className="mt-2 text-xs text-muted">
                    Enter a main URL (https://) and campaign to continue.
                  </p>
                )}

                {branchUrl && (
                  <div
                    className="mt-4 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                    aria-live="polite"
                  >
                    <div className="flex flex-col items-start gap-3">
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          className="yv-button-secondary !px-3 !py-2 text-xs"
                          onClick={copyBranch}
                        >
                          {copied ? 'Copied!' : 'Copy'}
                        </button>
                        <a
                          className="yv-button-primary !px-3 !py-2 text-xs"
                          href={branchUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open
                        </a>
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                          Branch URL
                        </span>
                        <a
                          className="break-all text-sm font-semibold text-charcoal underline"
                          href={branchUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {branchUrl}
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                {branchError && (
                  <p className="mt-3 text-sm font-medium text-[#7A2629]">{branchError}</p>
                )}

                <div className="mt-4 text-sm">
                  <a
                    className="font-semibold text-charcoal"
                    href={BRANCH_ANALYTICS_URL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View Analytics
                  </a>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/pages/CustomQrPageClient.tsx && git commit -m "feat(ui): add CustomQrPageClient with per-platform URL inputs and QR preview"
```

---

## Task 5: Server Page Component

**Files:**
- Create: `src/app/(authenticated)/custom-qr/page.tsx`

- [ ] **Step 1: Create `src/app/(authenticated)/custom-qr/page.tsx`**

```tsx
import CustomQrPageClient from '@/components/pages/CustomQrPageClient';
import { requireAdminUser } from '@/lib/server/require-admin-user';

export default async function CustomQrPage() {
  await requireAdminUser();
  return <CustomQrPageClient />;
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/app/(authenticated)/custom-qr/page.tsx && git commit -m "feat(pages): add /custom-qr server page component"
```

---

## Task 6: Navigation — Add `/custom-qr` Sub-Tab

**Files:**
- Modify: `src/components/Navigation.tsx`

The navigation has two data structures to update:
1. `linkGeneratorSubItems` — the array of sub-tabs shown under "Deeplinks"
2. `linkGeneratorRoutes` — the Set used to decide whether the sub-tab bar is visible

- [ ] **Step 1: Update `linkGeneratorSubItems` in `Navigation.tsx`**

Find this block (lines 16–21):

```typescript
const linkGeneratorSubItems = [
  { href: '/', label: 'DeepLink Builder', icon: '⟶' },
  { href: '/prayer-builder', label: 'Prayer Builder', icon: '✦' },
  { href: '/audio-bible', label: 'Audio Bible', icon: '♪' },
  { href: '/inventory', label: 'Deeplink Inventory', icon: '≡' },
] as const;

const linkGeneratorRoutes = new Set(['/', '/prayer-builder', '/audio-bible', '/inventory']);
```

Replace it with:

```typescript
const linkGeneratorSubItems = [
  { href: '/', label: 'DeepLink Builder', icon: '⟶' },
  { href: '/prayer-builder', label: 'Prayer Builder', icon: '✦' },
  { href: '/audio-bible', label: 'Audio Bible', icon: '♪' },
  { href: '/inventory', label: 'Deeplink Inventory', icon: '≡' },
  { href: '/custom-qr', label: 'Custom QR', icon: '◎' },
] as const;

const linkGeneratorRoutes = new Set(['/', '/prayer-builder', '/audio-bible', '/inventory', '/custom-qr']);
```

- [ ] **Step 2: Run typecheck**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck
```

Expected: No errors

- [ ] **Step 3: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/Navigation.tsx && git commit -m "feat(nav): add Custom QR sub-tab under Deeplinks"
```

---

## Task 7: Remove Custom URL from Home Page

**Files:**
- Modify: `src/lib/data/home-page-data.ts`
- Modify: `src/components/pages/HomePageClient.tsx`

The previous session added a `__CUSTOM__` template and handling to the DeepLink Builder. This task removes it now that there is a dedicated page.

- [ ] **Step 1: Remove `__CUSTOM__` from `home-page-data.ts`**

In `src/lib/data/home-page-data.ts`, find and remove this line from the TEMPLATES array:

```typescript
  { label: 'Custom URL', template: '__CUSTOM__', description: 'Paste any URL' },
```

Also remove the export at the bottom of the file:

```typescript
export const CUSTOM_URL_TEMPLATE = '__CUSTOM__';
```

The file's `TEMPLATES` array should end at:

```typescript
  { label: 'Partner Guides', template: '__PARTNER_GUIDES__', description: 'Partner-specific content' },
] as const;
```

- [ ] **Step 2: Remove custom URL handling from `HomePageClient.tsx`**

Make the following changes to `src/components/pages/HomePageClient.tsx`:

**2a. Remove `CUSTOM_URL_TEMPLATE` from the imports** (around line 26):

Change:
```typescript
import {
  TEMPLATES,
  PARTNER_PAGE_BASE_URL,
  PARTNER_PAGES,
  PARTNER_GUIDES,
  BIBLE_READING_TEMPLATE,
  AUDIO_BIBLE_TEMPLATE,
  CUSTOM_URL_TEMPLATE,
} from '@/lib/data/home-page-data';
```

To:
```typescript
import {
  TEMPLATES,
  PARTNER_PAGE_BASE_URL,
  PARTNER_PAGES,
  PARTNER_GUIDES,
  BIBLE_READING_TEMPLATE,
  AUDIO_BIBLE_TEMPLATE,
} from '@/lib/data/home-page-data';
```

**2b. Remove the `customUrl` state** (around line 65):

Remove:
```typescript
  const [customUrl, setCustomUrl] = useState('');
```

**2c. Remove `isCustomSelected`** (around line 82):

Remove:
```typescript
  const isCustomSelected = template === CUSTOM_URL_TEMPLATE;
```

**2d. Update `effectiveTemplate` useMemo** — remove the custom URL branch:

Change:
```typescript
  const effectiveTemplate = useMemo(() => {
    if (isCustomSelected) return customUrl;
    if (isPartnerGuidesSelected) return selectedPartnerGuide;
    if (isPartnerPageSelected) {
      return selectedPartnerPageId ? `${PARTNER_PAGE_BASE_URL}/${selectedPartnerPageId}` : '';
    }
    return template;
  }, [isCustomSelected, customUrl, isPartnerGuidesSelected, isPartnerPageSelected, selectedPartnerGuide, selectedPartnerPageId, template]);
```

To:
```typescript
  const effectiveTemplate = useMemo(() => {
    if (isPartnerGuidesSelected) return selectedPartnerGuide;
    if (isPartnerPageSelected) {
      return selectedPartnerPageId ? `${PARTNER_PAGE_BASE_URL}/${selectedPartnerPageId}` : '';
    }
    return template;
  }, [isPartnerGuidesSelected, isPartnerPageSelected, selectedPartnerGuide, selectedPartnerPageId, template]);
```

**2e. Update `primaryUrl` useMemo** — remove the custom URL short-circuit:

Change:
```typescript
  const primaryUrl = useMemo(() => {
    if (isCustomSelected) return customUrl;
    const url = buildResolvedUrl({
      template: effectiveTemplate || '',
      values: resolvedValues,
      utm,
      includeUtm: showUtms,
    });
    if (effectiveTemplate === AUDIO_BIBLE_TEMPLATE && audioBibleChannel === 'email' && url) {
      return appendQuery(url, { suppress_branch_meta: 'true' });
    }
    return url;
  }, [isCustomSelected, customUrl, effectiveTemplate, resolvedValues, showUtms, utm, audioBibleChannel]);
```

To:
```typescript
  const primaryUrl = useMemo(() => {
    const url = buildResolvedUrl({
      template: effectiveTemplate || '',
      values: resolvedValues,
      utm,
      includeUtm: showUtms,
    });
    if (effectiveTemplate === AUDIO_BIBLE_TEMPLATE && audioBibleChannel === 'email' && url) {
      return appendQuery(url, { suppress_branch_meta: 'true' });
    }
    return url;
  }, [effectiveTemplate, resolvedValues, showUtms, utm, audioBibleChannel]);
```

**2f. Remove the custom URL input block** from the JSX. Find and remove this entire block:

```typescript
          {isCustomSelected && (
                <div className="yv-field md:col-span-2">
                  <label className="yv-label" htmlFor="custom-url">
                    Custom URL
                  </label>
                  <input
                    id="custom-url"
                    className={formControlClass}
                    type="url"
                    placeholder="https://..."
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    autoFocus
                  />
                  <p className={subtleTextClass}>
                    Any URL — QR code and Branch link will point to this destination.
                  </p>
                </div>
          )}
```

**2g. Update the placeholder render condition**. Find:

```typescript
          {!isCustomSelected && placeholders.length > 0 && (
```

Replace with:

```typescript
          {placeholders.length > 0 && (
```

- [ ] **Step 3: Run typecheck + lint + tests**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test
```

Expected: All pass. If typecheck fails with "Cannot find name 'isCustomSelected'" or similar, double-check all references to `isCustomSelected` and `customUrl` are removed.

- [ ] **Step 4: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/lib/data/home-page-data.ts src/components/pages/HomePageClient.tsx && git commit -m "refactor(home): remove __CUSTOM__ template in favour of dedicated Custom QR page"
```

---

## Final Verification

- [ ] **Run all quality gates**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass with no errors or warnings about unused variables.

- [ ] **Verify git log has 7 clean commits for this feature**

```bash
cd /Users/danluk/repos/wayfinder && git log --oneline -10
```

Expected commits (in reverse order, newest first):
1. `refactor(home): remove __CUSTOM__ template in favour of dedicated Custom QR page`
2. `feat(nav): add Custom QR sub-tab under Deeplinks`
3. `feat(pages): add /custom-qr server page component`
4. `feat(ui): add CustomQrPageClient with per-platform URL inputs and QR preview`
5. `feat(api): add /api/branch/custom endpoint with per-platform URL routing`
6. `feat(validation): add createCustomBranchLinkSchema for any-URL Branch links`
7. `feat(security): add isAllowedCustomLinkUrl for any HTTPS destination`
