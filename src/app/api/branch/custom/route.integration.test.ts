/**
 * Integration tests for the Custom QR Branch link per-platform URL routing.
 *
 * These tests call the real Branch.io API and require credentials.
 * Run with: bun test --env-file=.env.local src/app/api/branch/custom/route.integration.test.ts
 */

import { describe, expect, test } from "bun:test";

const BRANCH_KEY = process.env.BRANCH_KEY;
const BRANCH_SECRET = process.env.BRANCH_SECRET;
const hasCredentials = Boolean(BRANCH_KEY && BRANCH_SECRET);

// Test URLs — real public URLs, no login required
const DESKTOP_URL = "https://www.youversion.com/the-bible-app/";
const IOS_URL = "https://apps.apple.com/app/bible/id282935706";
const ANDROID_URL =
  "https://play.google.com/store/apps/details?id=com.sirma.mobile.bible.android";

async function createLink(params: {
  url: string;
  iosUrl?: string;
  androidUrl?: string;
  campaign: string;
}): Promise<string> {
  const platformData: Record<string, string> = { $desktop_url: params.url };
  if (params.iosUrl) platformData.$ios_url = params.iosUrl;
  if (params.androidUrl) platformData.$android_url = params.androidUrl;

  const res = await fetch("https://api2.branch.io/v1/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      branch_key: BRANCH_KEY,
      campaign: params.campaign,
      feature: "wayfinder-e2e-test",
      data: platformData,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Branch create failed ${res.status}: ${err}`);
  }

  const json = (await res.json()) as { url?: string };
  if (!json.url) throw new Error("Branch did not return a url field");
  return json.url;
}

async function inspectLink(branchUrl: string): Promise<Record<string, unknown>> {
  const params = new URLSearchParams({
    url: branchUrl,
    branch_key: BRANCH_KEY!,
    branch_secret: BRANCH_SECRET!,
  });
  const res = await fetch(`https://api2.branch.io/v1/url?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Branch inspect failed ${res.status}`);
  }
  const json = (await res.json()) as { data?: Record<string, unknown> };
  return json.data ?? {};
}

describe.skipIf(!hasCredentials)(
  "Branch per-platform URL routing (real API)",
  () => {
    test(
      "desktop + iOS + Android — all three platform URLs stored correctly",
      async () => {
        const branchUrl = await createLink({
          url: DESKTOP_URL,
          iosUrl: IOS_URL,
          androidUrl: ANDROID_URL,
          campaign: "e2e-all-platforms",
        });

        expect(branchUrl).toMatch(/^https:\/\//);

        const data = await inspectLink(branchUrl);

        expect(data.$desktop_url).toBe(DESKTOP_URL);
        expect(data.$ios_url).toBe(IOS_URL);
        expect(data.$android_url).toBe(ANDROID_URL);
      },
      20_000,
    );

    test(
      "desktop only — no iOS or Android overrides stored",
      async () => {
        const branchUrl = await createLink({
          url: DESKTOP_URL,
          campaign: "e2e-desktop-only",
        });

        const data = await inspectLink(branchUrl);

        expect(data.$desktop_url).toBe(DESKTOP_URL);
        expect(data.$ios_url).toBeUndefined();
        expect(data.$android_url).toBeUndefined();
      },
      20_000,
    );

    test(
      "iOS override only — Android remains unset",
      async () => {
        const branchUrl = await createLink({
          url: DESKTOP_URL,
          iosUrl: IOS_URL,
          campaign: "e2e-ios-only",
        });

        const data = await inspectLink(branchUrl);

        expect(data.$desktop_url).toBe(DESKTOP_URL);
        expect(data.$ios_url).toBe(IOS_URL);
        expect(data.$android_url).toBeUndefined();
      },
      20_000,
    );

    test(
      "Android override only — iOS remains unset",
      async () => {
        const branchUrl = await createLink({
          url: DESKTOP_URL,
          androidUrl: ANDROID_URL,
          campaign: "e2e-android-only",
        });

        const data = await inspectLink(branchUrl);

        expect(data.$desktop_url).toBe(DESKTOP_URL);
        expect(data.$ios_url).toBeUndefined();
        expect(data.$android_url).toBe(ANDROID_URL);
      },
      20_000,
    );
  },
);
