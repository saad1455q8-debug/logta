import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const folder = "supabase/templates/";
const types: Record<string, string> = { "confirmation.html": "email", "recovery.html": "recovery", "email_change.html": "email_change" };

describe("email templates", () => {
  it("covers every kind of message", () => expect(readdirSync(folder).sort()).toEqual(Object.keys(types).sort()));

  it.each(Object.keys(types))("%s speaks both languages and links only to our own site", (file) => {
    const html = readFileSync(folder + file, "utf8").replaceAll("{{ .SiteURL }}", "https://logta.example").replaceAll("{{ .TokenHash }}", "abc123");
    const links = [...html.matchAll(/href="([^"]*)"/g)].map((match) => new URL(match[1]));
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.origin).toBe("https://logta.example");
      expect(link.pathname).toBe("/auth/confirm");
      expect(link.searchParams.get("token_hash")).toBe("abc123");
      expect(link.searchParams.get("type")).toBe(types[file]);
    }
    expect(html).toContain('lang="ar" dir="rtl"');
    expect(html).toContain('lang="en" dir="ltr"');
    // No pictures or scripts that report an opened message, and nothing about the account itself.
    expect(html).not.toMatch(/<img|<script|src=|@import|url\(/i);
    expect(html).not.toMatch(/{{/);
    // Hidden text is a habit of spam.
    expect(html).not.toMatch(/display:\s*none|visibility:\s*hidden|font-size:\s*0/i);
  });
});
