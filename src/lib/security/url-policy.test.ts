import { describe, expect, test } from "bun:test";

import {
  isAllowedBranchFallbackUrl,
  isAllowedCustomLinkUrl,
  isAllowedTeamsWebhookUrl,
  redactWebhookUrl,
} from "./url-policy";

describe("isAllowedBranchFallbackUrl", () => {
  test("allows HTTPS Bible and YouVersion destinations", () => {
    expect(
      isAllowedBranchFallbackUrl("https://www.bible.com/reading-plans/81"),
    ).toBe(true);
    expect(isAllowedBranchFallbackUrl("https://app.bible.com/")).toBe(true);
    expect(isAllowedBranchFallbackUrl("https://youversion.com/app")).toBe(true);
  });

  test("rejects non-HTTPS and non-allowlisted fallback destinations", () => {
    expect(isAllowedBranchFallbackUrl("http://www.bible.com/reading-plans/81")).toBe(false);
    expect(isAllowedBranchFallbackUrl("https://bible.com.evil.example/path")).toBe(false);
    expect(isAllowedBranchFallbackUrl("https://example.com/reading-plans/81")).toBe(false);
  });
});

describe("isAllowedTeamsWebhookUrl", () => {
  test("allows HTTPS Teams webhook hosts documented by Microsoft", () => {
    expect(
      isAllowedTeamsWebhookUrl("https://example.webhook.office.com/secret/path"),
    ).toBe(true);
    expect(
      isAllowedTeamsWebhookUrl(
        "https://prod-00.westus.logic.azure.com:443/workflows/secret",
      ),
    ).toBe(true);
  });

  test("rejects non-HTTPS and lookalike webhook hosts", () => {
    expect(isAllowedTeamsWebhookUrl("http://example.webhook.office.com/secret")).toBe(false);
    expect(isAllowedTeamsWebhookUrl("https://logic.azure.com.evil.example/workflows/secret")).toBe(false);
    expect(isAllowedTeamsWebhookUrl("https://example.com/webhook")).toBe(false);
  });
});

describe("redactWebhookUrl", () => {
  test("preserves only the origin and removes path secrets", () => {
    expect(
      redactWebhookUrl("https://example.webhook.office.com/very/secret/path"),
    ).toBe("https://example.webhook.office.com/...");
  });
});

describe("isAllowedCustomLinkUrl", () => {
  test("allows public HTTPS URLs on the default port", () => {
    expect(isAllowedCustomLinkUrl("https://example.com/path")).toBe(true);
    expect(isAllowedCustomLinkUrl("https://app.example.com/deep?foo=bar")).toBe(true);
    expect(isAllowedCustomLinkUrl("https://example.com:443/path")).toBe(true);
  });

  test("rejects HTTP and non-URL values", () => {
    expect(isAllowedCustomLinkUrl("http://example.com/path")).toBe(false);
    expect(isAllowedCustomLinkUrl("ftp://example.com/file")).toBe(false);
    expect(isAllowedCustomLinkUrl("not-a-url")).toBe(false);
  });

  test("rejects URLs with embedded credentials", () => {
    expect(isAllowedCustomLinkUrl("https://user:pass@example.com/")).toBe(false);
  });

  test("rejects non-default ports", () => {
    expect(isAllowedCustomLinkUrl("https://example.com:8443/path")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://example.com:22/path")).toBe(false);
  });

  test("rejects internal, loopback, and metadata hosts (SSRF/redirect defense)", () => {
    expect(isAllowedCustomLinkUrl("https://localhost/path")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://127.0.0.1/path")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://10.0.0.5/admin")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://192.168.1.1/")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://172.16.0.1/")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://[::1]/")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://service.internal/")).toBe(false);
  });

  test("rejects IPv6 unique-local and link-local literals", () => {
    expect(isAllowedCustomLinkUrl("https://[fc00::1]/")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://[fd12:3456::1]/")).toBe(false);
    expect(isAllowedCustomLinkUrl("https://[fe80::1]/")).toBe(false);
  });

  test("allows public domains that merely begin with fc/fd/fe (not IPv6 literals)", () => {
    expect(isAllowedCustomLinkUrl("https://fcbarcelona.com/path")).toBe(true);
    expect(isAllowedCustomLinkUrl("https://fdic.gov/")).toBe(true);
    expect(isAllowedCustomLinkUrl("https://fedex.com/track")).toBe(true);
  });

  test("rejects IPv4-mapped IPv6 and long-form IPv6 loopback encodings", () => {
    // IPv4-mapped IPv6 pointing at the cloud metadata endpoint / loopback.
    expect(
      isAllowedCustomLinkUrl("https://[::ffff:169.254.169.254]/latest/meta-data"),
    ).toBe(false);
    expect(isAllowedCustomLinkUrl("https://[::ffff:127.0.0.1]/")).toBe(false);
    // Fully-expanded IPv6 loopback.
    expect(isAllowedCustomLinkUrl("https://[0:0:0:0:0:0:0:1]/")).toBe(false);
    expect(
      isAllowedCustomLinkUrl("https://[0000:0000:0000:0000:0000:0000:0000:0001]/"),
    ).toBe(false);
  });
});
