import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "key";
});
import { createT, localePath, stripLocale } from "@/lib/i18n/core";
import en from "@/lib/i18n/en";

const ARABIC = /[\u0600-\u06ff]/;
/** format.ts holds both languages itself, and search-words.ts holds words people type, not interface texts. Letters used for spelling rules and digits, and labels that are Arabic in both languages. */
const NOT_INTERFACE = new Set(["العربية", "ع", "ا", "ه", "ي", "٠١٢٣٤٥٦٧٨٩", "٫"]);
const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/i18n|manifest|lib\/format|search-words|logo\.tsx|database\.types/.test(file));

function arabicTexts(file: string) {
  const found: string[] = [];
  const source = ts.createSourceFile(file, readFileSync(`src/${file}`, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  (function visit(node: ts.Node) {
    if (ts.isStringLiteralLike(node) && ARABIC.test(node.text)) found.push(node.text);
    ts.forEachChild(node, visit);
  })(source);
  return found;
}

describe("translations", () => {
  it("has English for every Arabic text in the code", () => {
    const missing = files.flatMap((file) => arabicTexts(file).filter((text) => !NOT_INTERFACE.has(text) && !en[text]).map((text) => `${file}: ${text}`));
    expect(missing).toEqual([]);
  });
  it("has no leftovers, no Arabic in the English, and the same placeholders", () => {
    const used = new Set(files.flatMap(arabicTexts));
    const slots = (text: string) => (text.match(/\{\d\}|%s/g) ?? []).sort();
    for (const [arabic, english] of Object.entries(en)) {
      expect(used, arabic).toContain(arabic);
      expect(english).not.toMatch(ARABIC);
      expect(slots(english), arabic).toEqual(slots(arabic));
    }
  });
  it("fills values, and picks stored versions with a fallback", () => {
    const [ar, english] = [createT("ar", {}), createT("en", en)];
    expect(ar("إعلانك «{0}» قارب على الانتهاء", "طاولة")).toBe("إعلانك «طاولة» قارب على الانتهاء");
    expect(english("السبب: {0}", "spam")).toBe("Reason: spam");
    expect(english.pick("عربي", null)).toBe("عربي");
    expect(english.label({ name_ar: "السالمية", name_en: "Salmiya" })).toBe("Salmiya");
    expect(ar.label({ name_ar: "السالمية", name_en: "Salmiya" })).toBe("السالمية");
    expect(english.price(11500)).toContain("KWD");
  });
  it.each([["/", "/en"], ["/search?q=a", "/en/search?q=a"], ["/en/sell", "/en/sell"], ["/entry", "/en/entry"]])("moves %s to %s and back", (path, expected) => {
    expect(localePath("en", path)).toBe(expected);
    expect(localePath("ar", path)).toBe(path);
    expect(stripLocale(expected)).toBe(stripLocale(path));
  });
});
