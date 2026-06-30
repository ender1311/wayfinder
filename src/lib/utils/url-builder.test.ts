import { describe, expect, test } from "bun:test";
import {
  normalizePlaceholderName,
  toTitleCaseFromKey,
  placeholderHint,
  extractPlaceholders,
  substitutePlaceholders,
  appendQuery,
  appendQueryAny,
  buildResolvedUrl,
} from "./url-builder";

describe("normalizePlaceholderName", () => {
  test("strips single braces", () => {
    expect(normalizePlaceholderName("{PLAN_ID}")).toBe("plan_id");
  });

  test("strips double braces", () => {
    expect(normalizePlaceholderName("{{PLAN_ID}}")).toBe("plan_id");
  });

  test("removes Data prefix with dot notation", () => {
    expect(normalizePlaceholderName("{{Data.storyId}}")).toBe("story_id");
  });

  test("removes leading Data. prefix", () => {
    expect(normalizePlaceholderName("Data.planId")).toBe("plan_id");
  });

  test("trims whitespace inside braces", () => {
    expect(normalizePlaceholderName("{  PLAN_ID  }")).toBe("plan_id");
  });

  test("converts camelCase to snake_case", () => {
    expect(normalizePlaceholderName("storyId")).toBe("story_id");
  });

  test("collapses multiple underscores", () => {
    expect(normalizePlaceholderName("plan__id")).toBe("plan_id");
  });

  test("handles empty string", () => {
    expect(normalizePlaceholderName("")).toBe("");
  });

  test("handles dot-separated nested keys", () => {
    expect(normalizePlaceholderName("parent.child.value")).toBe(
      "parent_child_value",
    );
  });
});

describe("toTitleCaseFromKey", () => {
  test("converts snake_case to Title Case", () => {
    expect(toTitleCaseFromKey("plan_id")).toBe("Plan ID");
  });

  test("uppercases standalone 'id'", () => {
    expect(toTitleCaseFromKey("id")).toBe("ID");
  });

  test("handles single word", () => {
    expect(toTitleCaseFromKey("campaign")).toBe("Campaign");
  });

  test("handles id suffix", () => {
    expect(toTitleCaseFromKey("story_id")).toBe("Story ID");
  });

  test("handles empty string", () => {
    expect(toTitleCaseFromKey("")).toBe("");
  });

  test("handles multiple words", () => {
    expect(toTitleCaseFromKey("utm_campaign_name")).toBe("Utm Campaign Name");
  });
});

describe("placeholderHint", () => {
  test("returns hint for USFM", () => {
    expect(placeholderHint("usfm")).toBe("e.g., JHN.3.16 or JHN.3.16-18");
  });

  test("returns hint for LANGUAGE_TAG", () => {
    expect(placeholderHint("language_tag")).toBe("e.g., en or en-US");
  });

  test("returns hint for PLAN_ID", () => {
    expect(placeholderHint("plan_id")).toBe("e.g., 60325 or full plan URL");
  });

  test("returns generic hint for _ID suffix keys", () => {
    expect(placeholderHint("story_id")).toBe(
      "letters, numbers, underscore or hyphen",
    );
  });

  test("returns hint for VERSION_ID (matches _ID suffix)", () => {
    expect(placeholderHint("version_id")).toBe(
      "letters, numbers, underscore or hyphen",
    );
  });

  test("returns empty string for unknown keys", () => {
    expect(placeholderHint("something_else")).toBe("");
  });

  test("is case insensitive", () => {
    expect(placeholderHint("USFM")).toBe("e.g., JHN.3.16 or JHN.3.16-18");
  });
});

describe("extractPlaceholders", () => {
  test("extracts single-brace placeholders", () => {
    const result = extractPlaceholders(
      "https://example.com/{PLAN_ID}/details",
    );
    expect(result).toEqual([{ key: "plan_id", raw: "PLAN_ID" }]);
  });

  test("extracts double-brace placeholders", () => {
    const result = extractPlaceholders("https://example.com/{{storyId}}");
    expect(result).toEqual([{ key: "story_id", raw: "storyId" }]);
  });

  test("extracts multiple placeholders", () => {
    const result = extractPlaceholders(
      "https://example.com/bible/{version_id}/{USFM}",
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ key: "version_id", raw: "version_id" });
    expect(result[1]).toEqual({ key: "usfm", raw: "USFM" });
  });

  test("deduplicates same placeholder used twice", () => {
    const result = extractPlaceholders("{PLAN_ID}/{PLAN_ID}");
    expect(result).toHaveLength(1);
  });

  test("returns empty array when no placeholders", () => {
    expect(extractPlaceholders("https://example.com/plain")).toEqual([]);
  });

  test("handles empty string", () => {
    expect(extractPlaceholders("")).toEqual([]);
  });

  test("handles whitespace inside braces", () => {
    const result = extractPlaceholders("{ PLAN_ID }");
    expect(result).toEqual([{ key: "plan_id", raw: "PLAN_ID" }]);
  });
});

describe("substitutePlaceholders", () => {
  test("substitutes single-brace placeholders", () => {
    const result = substitutePlaceholders(
      "https://example.com/{PLAN_ID}",
      { plan_id: "60325" },
    );
    expect(result).toBe("https://example.com/60325");
  });

  test("substitutes double-brace placeholders", () => {
    const result = substitutePlaceholders(
      "https://example.com/{{storyId}}",
      { story_id: "abc123" },
    );
    expect(result).toBe("https://example.com/abc123");
  });

  test("URI-encodes substituted values", () => {
    const result = substitutePlaceholders(
      "https://example.com/{query}",
      { query: "hello world" },
    );
    expect(result).toBe("https://example.com/hello%20world");
  });

  test("replaces missing values with empty string", () => {
    const result = substitutePlaceholders(
      "https://example.com/{PLAN_ID}",
      {},
    );
    expect(result).toBe("https://example.com/");
  });

  test("handles mixed brace styles", () => {
    const result = substitutePlaceholders(
      "{version_id}/{{Data.storyId}}",
      { version_id: "1", story_id: "abc" },
    );
    expect(result).toBe("1/abc");
  });
});

describe("appendQuery", () => {
  test("appends query parameters to absolute URL", () => {
    const result = appendQuery("https://example.com/path", { foo: "bar" });
    expect(result).toContain("foo=bar");
    expect(result).toMatch(/^https:\/\/example\.com\/path\?foo=bar$/);
  });

  test("skips empty values", () => {
    const result = appendQuery("https://example.com/path", {
      foo: "bar",
      empty: "",
      space: "   ",
    });
    expect(result).toContain("foo=bar");
    expect(result).not.toContain("empty");
    expect(result).not.toContain("space");
  });

  test("returns non-http URLs unchanged", () => {
    const result = appendQuery("/relative/path", { foo: "bar" });
    expect(result).toBe("/relative/path");
  });

  test("merges with existing query params", () => {
    const result = appendQuery("https://example.com?a=1", { b: "2" });
    expect(result).toContain("a=1");
    expect(result).toContain("b=2");
  });

  test("encodes spaces as %20 not +", () => {
    const result = appendQuery("https://example.com", { title: "Good Friday" });
    expect(result).toContain("title=Good%20Friday");
    expect(result).not.toContain("+");
  });

  test("preserves existing %20 encoding in base URL", () => {
    const result = appendQuery("https://example.com?title=A%20Prayer", { tag: "Good Friday" });
    expect(result).toContain("title=A%20Prayer");
    expect(result).toContain("tag=Good%20Friday");
    expect(result).not.toContain("+");
  });
});

describe("appendQueryAny", () => {
  test("handles absolute URLs via appendQuery", () => {
    const result = appendQueryAny("https://example.com/path", { foo: "bar" });
    expect(result).toContain("foo=bar");
  });

  test("handles relative URLs", () => {
    const result = appendQueryAny("/path/to/thing", { key: "val" });
    expect(result).toBe("/path/to/thing?key=val");
  });

  test("handles URLs with fragment", () => {
    const result = appendQueryAny("/path#section", { key: "val" });
    expect(result).toBe("/path?key=val#section");
  });

  test("preserves existing query params on relative URLs", () => {
    const result = appendQueryAny("/path?a=1", { b: "2" });
    expect(result).toContain("a=1");
    expect(result).toContain("b=2");
  });

  test("skips empty values", () => {
    const result = appendQueryAny("/path", { foo: "bar", empty: "" });
    expect(result).toBe("/path?foo=bar");
  });

  test("returns path unchanged when query is empty", () => {
    const result = appendQueryAny("/path", {});
    expect(result).toBe("/path");
  });

  test("encodes spaces as %20 not + for relative URLs", () => {
    const result = appendQueryAny("/path", { title: "Good Friday" });
    expect(result).toContain("title=Good%20Friday");
    expect(result).not.toContain("+");
  });

  test("preserves existing %20 encoding in relative URL query string", () => {
    const result = appendQueryAny("/path?title=A%20Prayer", { tag: "Good Friday" });
    expect(result).toContain("title=A%20Prayer");
    expect(result).toContain("tag=Good%20Friday");
    expect(result).not.toContain("+");
  });
});

describe("buildResolvedUrl", () => {
  test("full pipeline without UTM", () => {
    const result = buildResolvedUrl({
      template: "https://www.bible.com/reading-plans/{PLAN_ID}",
      values: { plan_id: "60325" },
    });
    expect(result).toBe("https://www.bible.com/reading-plans/60325");
  });

  test("full pipeline with UTM included", () => {
    const result = buildResolvedUrl({
      template: "https://www.bible.com/reading-plans/{PLAN_ID}",
      values: { plan_id: "60325" },
      utm: { utm_source: "newsletter", utm_campaign: "summer", utm_medium: "" },
      includeUtm: true,
    });
    expect(result).toContain("utm_source=newsletter");
    expect(result).toContain("utm_campaign=summer");
    expect(result).not.toContain("utm_medium");
  });

  test("UTM not appended when includeUtm is false", () => {
    const result = buildResolvedUrl({
      template: "https://www.bible.com/reading-plans/{PLAN_ID}",
      values: { plan_id: "60325" },
      utm: { utm_source: "newsletter" },
      includeUtm: false,
    });
    expect(result).not.toContain("utm_source");
  });

  test("returns empty string for empty template", () => {
    expect(buildResolvedUrl({ template: "", values: {} })).toBe("");
  });

  test("returns empty string for __PARTNER_GUIDES__ sentinel", () => {
    expect(
      buildResolvedUrl({ template: "__PARTNER_GUIDES__", values: {} }),
    ).toBe("");
  });

  test("handles opt_ prefixed values as query params", () => {
    const result = buildResolvedUrl({
      template: "https://www.bible.com/stories",
      values: { opt_cohort: "kids", opt_empty: "" },
    });
    expect(result).toContain("cohort=kids");
    expect(result).not.toContain("opt_cohort");
    expect(result).not.toContain("opt_empty");
  });

  test("combines substitution, opt_ params, and UTM", () => {
    const result = buildResolvedUrl({
      template: "https://www.bible.com/bible/{version_id}/{USFM}",
      values: { version_id: "1", usfm: "JHN.3.16", opt_highlight: "true" },
      utm: { utm_campaign: "test" },
      includeUtm: true,
    });
    expect(result).toContain("/bible/1/JHN.3.16");
    expect(result).toContain("highlight=true");
    expect(result).toContain("utm_campaign=test");
  });
});
