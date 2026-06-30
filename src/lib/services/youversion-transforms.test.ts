import { describe, expect, test } from "bun:test";
import {
  buildPlanUrl,
  extractDays,
  extractPublisher,
  LANGUAGE_MAP,
  mapLanguageTag,
} from "./youversion-transforms";

// ---------------------------------------------------------------------------
// extractPublisher
// ---------------------------------------------------------------------------
describe("extractPublisher", () => {
  test("returns author when present", () => {
    expect(extractPublisher({ author: "John Doe" })).toBe("John Doe");
  });

  test("returns publisher when author is absent", () => {
    expect(extractPublisher({ publisher: "Life.Church" })).toBe("Life.Church");
  });

  test("prefers author over publisher", () => {
    expect(
      extractPublisher({ author: "Author Name", publisher: "Publisher Name" }),
    ).toBe("Author Name");
  });

  test("extracts from copyright '© Year Publisher' pattern", () => {
    expect(
      extractPublisher({
        copyright: { text: "© 2024 Acme Publishing." },
      }),
    ).toBe("Acme Publishing");
  });

  test("extracts from copyright '© Year Publisher' with dotted name", () => {
    // The regex (.+?) stops at the first period, so "Life.Church." yields "Life"
    expect(
      extractPublisher({
        copyright: { text: "© 2024 Life.Church." },
      }),
    ).toBe("Life");
  });

  test("extracts from copyright 'Copyright © Publisher' pattern", () => {
    expect(
      extractPublisher({
        copyright: { text: "Copyright © Acme Publishing." },
      }),
    ).toBe("Acme Publishing");
  });

  test("extracts from 'thank X for providing' pattern", () => {
    expect(
      extractPublisher({
        copyright: {
          text: "We would like to thank Life.Church for providing this plan.",
        },
      }),
    ).toBe("Life.Church");
  });

  test("extracts from copyright.text object with 'en' key", () => {
    expect(
      extractPublisher({
        copyright: { text: { en: "© 2023 Some Publisher." } },
      }),
    ).toBe("Some Publisher");
  });

  test("extracts from copyright.text object with 'default' key", () => {
    expect(
      extractPublisher({
        copyright: { text: { default: "© 2023 Default Pub." } },
      }),
    ).toBe("Default Pub");
  });

  test("falls back to publisher_url domain", () => {
    expect(
      extractPublisher({
        publisher_url: "https://www.example.com/about",
      }),
    ).toBe("example.com");
  });

  test("strips www. from publisher_url domain", () => {
    expect(
      extractPublisher({
        publisher_url: "https://www.lifechurch.org",
      }),
    ).toBe("lifechurch.org");
  });

  test("returns undefined for invalid publisher_url", () => {
    expect(
      extractPublisher({
        publisher_url: "not-a-url",
      }),
    ).toBeUndefined();
  });

  test("returns undefined for null input", () => {
    expect(extractPublisher(null)).toBeUndefined();
  });

  test("returns undefined for undefined input", () => {
    expect(extractPublisher(undefined)).toBeUndefined();
  });

  test("returns undefined for non-object input", () => {
    expect(extractPublisher("string")).toBeUndefined();
    expect(extractPublisher(42)).toBeUndefined();
  });

  test("returns undefined for empty object", () => {
    expect(extractPublisher({})).toBeUndefined();
  });

  test("returns undefined when copyright has no matching patterns", () => {
    expect(
      extractPublisher({
        copyright: { text: "Some text with no pattern" },
      }),
    ).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// extractDays
// ---------------------------------------------------------------------------
describe("extractDays", () => {
  test("returns total_days number directly", () => {
    expect(extractDays(undefined, 14)).toBe(14);
  });

  test("parses total_days string to number", () => {
    expect(extractDays(undefined, "21")).toBe(21);
  });

  test("falls back to days when total_days is undefined", () => {
    expect(extractDays(7, undefined)).toBe(7);
  });

  test("falls back to days when total_days is null", () => {
    expect(extractDays(7, null)).toBe(7);
  });

  test("parses days string to number", () => {
    expect(extractDays("10", undefined)).toBe(10);
  });

  test("total_days takes priority over days", () => {
    expect(extractDays(5, 30)).toBe(30);
  });

  test("returns 0 for NaN total_days string", () => {
    expect(extractDays(undefined, "not-a-number")).toBe(0);
  });

  test("returns 0 for NaN days string", () => {
    expect(extractDays("abc", undefined)).toBe(0);
  });

  test("returns 0 for NaN number total_days", () => {
    expect(extractDays(undefined, NaN)).toBe(0);
  });

  test("returns 0 when both are undefined", () => {
    expect(extractDays(undefined, undefined)).toBe(0);
  });

  test("returns 0 when both are null", () => {
    expect(extractDays(null, null)).toBe(0);
  });

  test("handles zero total_days", () => {
    expect(extractDays(undefined, 0)).toBe(0);
  });

  test("handles zero days", () => {
    expect(extractDays(0, undefined)).toBe(0);
  });

  test("handles zero total_days string", () => {
    expect(extractDays(undefined, "0")).toBe(0);
  });

  test("handles boolean inputs gracefully (returns 0)", () => {
    // booleans are not number or string, so should return 0
    expect(extractDays(true, undefined)).toBe(0);
    expect(extractDays(undefined, false)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// mapLanguageTag
// ---------------------------------------------------------------------------
describe("mapLanguageTag", () => {
  test("maps es-LA to es", () => {
    expect(mapLanguageTag("es-LA")).toBe("es");
  });

  test("maps pt-BR to pt", () => {
    expect(mapLanguageTag("pt-BR")).toBe("pt");
  });

  test("maps zh-CN to zh_CN", () => {
    expect(mapLanguageTag("zh-CN")).toBe("zh_CN");
  });

  test("maps all entries in LANGUAGE_MAP", () => {
    for (const [input, expected] of Object.entries(LANGUAGE_MAP)) {
      expect(mapLanguageTag(input)).toBe(expected);
    }
  });

  test("passes through unmapped tags unchanged", () => {
    expect(mapLanguageTag("en")).toBe("en");
    expect(mapLanguageTag("fr")).toBe("fr");
    expect(mapLanguageTag("de")).toBe("de");
  });

  test("passes through unknown compound tags", () => {
    expect(mapLanguageTag("xx-YY")).toBe("xx-YY");
  });
});

// ---------------------------------------------------------------------------
// buildPlanUrl
// ---------------------------------------------------------------------------
describe("buildPlanUrl", () => {
  test("constructs a valid plan URL", () => {
    expect(buildPlanUrl("12345")).toBe(
      "https://www.bible.com/reading-plans/12345",
    );
  });

  test("works with string plan IDs", () => {
    expect(buildPlanUrl("999")).toBe(
      "https://www.bible.com/reading-plans/999",
    );
  });

  test("handles non-numeric plan IDs", () => {
    expect(buildPlanUrl("some-slug")).toBe(
      "https://www.bible.com/reading-plans/some-slug",
    );
  });
});
