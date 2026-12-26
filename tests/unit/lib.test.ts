import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "key";
});
import { describeError, GENERIC_ERROR } from "@/lib/errors";
import { formatAge, formatPrice, formatRemaining, listingState, thumbUrl } from "@/lib/format";
import { parseFilters, searchHref } from "@/lib/search";
import { cleanEmail, email, listingSchema, parseCode, parseKuwaitPhone, safeNext } from "@/lib/validation";
import { matchesSearch, normalize, SEARCH_GROUPS } from "@/lib/search-words";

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
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)", undefined, ["/a"],
    // These only turn into "//evil.com" once the browser resolves the dots.
    "/.//evil.com", "/x/..//evil.com", "/%2e//evil.com", "/x/%2E%2e//evil.com/a?b=c", "/./\\evil.com", "/login", "/login?next=/login", "/auth/confirm", "http:evil.com", "/ok\n//evil.com"])("replaces %j", (value) => {
    expect(safeNext(value)).toBe("/dashboard");
  });
});

describe("listing life", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  const at = (days: number) => new Date(now + days * 86_400_000).toISOString();
  it.each([[10, "active"], [3.01, "active"], [3, "expiring"], [0.01, "expiring"], [0, "expired"], [-5, "expired"]])("%s days left is %s", (days, state) => {
    expect(listingState({ status: "active", expires_at: at(days) }, 3, now)).toBe(state);
  });
  it.each(["paused", "sold", "removed"] as const)("%s stays %s whatever the date", (status) => {
    expect(listingState({ status, expires_at: at(-1) }, 3, now)).toBe(status);
  });
  it("says how long is left", () => {
    expect(formatRemaining(at(0.1), now)).toBe("باقي يوم");
    expect(formatRemaining(at(2), now)).toBe("باقي يومان");
    expect(formatRemaining(at(4.5), now)).toBe("باقي 5 أيام");
    expect(formatRemaining(at(-1), now)).toBe("انتهت المدة");
  });
});

describe("parseFilters", () => {
  it("ignores bad values", () => {
    expect(parseFilters({ min: "abc", area: "-1", sort: "drop", condition: "x", page: "0", category: "../a" })).toMatchObject({
      min: null, area: null, sort: "best", condition: null, page: 1, category: "",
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

describe("matchesSearch", () => {
  const iphone = ["آيفون 15 برو iPhone 15 Pro", "الإلكترونيات والجوالات Electronics & Mobiles"] as const;
  it.each(["ايفون", "آيفون", "أيفون", "iPhone", "IPHONE", "ايفون ١٥", "الايفون", "جوالات", ""])("finds the iPhone by %j", (query) =>
    expect(matchesSearch(query, ...iphone)).toBe(true));
  it.each(["تاهو", "زقزقزق", "ايفون زقزقزق"])("does not find it by %j", (query) => expect(matchesSearch(query, ...iphone)).toBe(false));
  it("finds an Arabic text by an English word and by another Arabic one", () => {
    expect(matchesSearch("handbag", "شنطة جلد", "")).toBe(true);
    expect(matchesSearch("شنطه", "حقيبة نسائية", "")).toBe(true);
  });
  it("writes every group in the normalised spelling", () => expect(SEARCH_GROUPS.flat().filter((word) => normalize(word) !== word)).toEqual([]));
});

describe("recovery codes", () => {
  it("accepts any keyboard and spacing, and only digits", () => {
    expect(parseCode(" 4820 1593 ")).toBe("48201593");
    expect(parseCode("٤٨٢٠١٥٩٣")).toBe("48201593");
    expect(parseCode("482-015")).toBe("482015");
    for (const wrong of ["", "12345", "12345678901", "4820159a"]) expect(parseCode(wrong)).toBeNull();
  });
});
