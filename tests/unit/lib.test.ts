import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "key";
});
import { describeError, GENERIC_ERROR } from "@/lib/errors";
import { formatAge, formatPrice, thumbUrl } from "@/lib/format";
import { parseFilters, searchHref } from "@/lib/search";
import { cleanEmail, email, listingSchema, parseKuwaitPhone, safeNext } from "@/lib/validation";

describe("parseKuwaitPhone", () => {
  it.each(["55512345", "+965 5551 2345", "0096555512345", "٥٥٥١٢٣٤٥", "965-5551-2345"])("accepts %s", (input) => {
    expect(parseKuwaitPhone(input)).toBe("96555512345");
  });
  it.each(["", "5551234", "12345678", "+966512345678", "555123456"])("rejects %j", (input) => {
    expect(parseKuwaitPhone(input)).toBeNull();
  });
});

describe("safeNext", () => {
  it("keeps paths on this site", () => expect(safeNext("/listing/1?x=2")).toBe("/listing/1?x=2"));
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)", undefined, ["/a"]])("replaces %j", (value) => {
    expect(safeNext(value)).toBe("/dashboard");
  });
});

describe("parseFilters", () => {
  it("ignores bad values", () => {
    expect(parseFilters({ min: "abc", area: "-1", sort: "drop", condition: "x", page: "0", category: "../a" })).toMatchObject({
      min: null, area: null, sort: "newest", condition: null, page: 1, category: "",
    });
  });
  it("reads Arabic digits and swaps a reversed price range", () => {
    expect(parseFilters({ min: "٥٠٠", max: "100" })).toMatchObject({ min: 100, max: 500 });
  });
  it("round-trips through the link", () => {
    const filters = parseFilters({ q: "آيفون 15", min: "0", sort: "price_asc", page: "3" });
    const url = new URL(searchHref(filters), "http://x");
    expect(parseFilters(Object.fromEntries(url.searchParams))).toEqual(filters);
  });
});

describe("listingSchema price", () => {
  const price = (value: string) => listingSchema.shape.price.safeParse(value);
  it("reads the ways people write prices", () => {
    expect(price("١٢٫٥").data).toBe(12.5);
    expect(price("1,250").data).toBe(1250);
    expect(price("0").data).toBe(0);
  });
  it.each(["", "-5", "1.2345", "abc", "5000001"])("rejects %j", (value) => expect(price(value).success).toBe(false));
});

describe("formatting", () => {
  it("shows prices in dinars", () => {
    expect(formatPrice(1250.5)).toBe("1,250.5 د.ك");
    expect(formatPrice(0)).toBe("مجاناً");
  });
  it("shows recent dates as an age", () => {
    const now = Date.parse("2026-01-10T12:00:00Z");
    expect(formatAge("2026-01-10T11:59:30Z", now)).toBe("الآن");
    expect(formatAge("2026-01-10T09:00:00Z", now)).toContain("3");
  });
  it("builds thumbnail links", () => expect(thumbUrl("u/a.webp")).toBe("https://demo.supabase.co/storage/v1/object/public/listing-images/u/a_t.webp"));
});

describe("describeError", () => {
  it("translates known errors and hides unknown ones", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(describeError({ message: "LOGTA:own_listing" })).toContain("إعلانك");
    expect(describeError({ message: 'relation "secret" does not exist' })).toBe(GENERIC_ERROR);
    log.mockRestore();
  });
});

describe("cleanEmail", () => {
  it.each(["a.b1@gmail.com. ", " a.b1@gmail.com", "\u200fa.b1@gmail.com\u200e", "a.b1@gmail.com."])("repairs %j", (typed) => {
    expect(cleanEmail(typed)).toBe("a.b1@gmail.com");
    expect(email.safeParse(cleanEmail(typed)).success).toBe(true);
  });
  it("does not hide a real mistake", () => expect(email.safeParse(cleanEmail("a..b@gmail.com")).success).toBe(false));
});
