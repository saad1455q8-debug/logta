import { expect, type Page } from "@playwright/test";
import { cleanUp, createListing, createUser, makeAdmin, sql, uploadImage } from "../local-supabase";
import { signIn, test } from "./helpers";

test.afterAll(cleanUp);

/** Visible Arabic outside the logo, the switch to Arabic, Arabic texts being edited, and what users wrote themselves. */
const strayArabic = (page: Page) => page.evaluate(() => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const found: string[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (/[\u0600-\u06ff]/.test(node.data) && !node.parentElement!.closest("script, textarea, bdi, [lang=ar], [dir=auto], .font-logo")) found.push(node.data.trim());
  }
  return found;
});
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const PUBLIC = ["/", "/search", "/category/vehicles", "/demo/iphone-15-pro", "/login", "/signup", "/forgot-password", "/credits", "/p/about", "/p/safety", "/p/terms", "/p/privacy"];
const PRIVATE = ["/dashboard", "/dashboard/listings", "/dashboard/messages", "/dashboard/notifications", "/dashboard/favorites", "/dashboard/settings", "/sell",
  "/admin", "/admin/reports", "/admin/listings", "/admin/users", "/admin/categories", "/admin/areas", "/admin/demos", "/admin/settings", "/admin/content", "/admin/log"];

for (const [locale, colorScheme] of [["ar", "dark"], ["en", "light"]] as const) {
  const prefix = locale === "en" ? "/en" : "";
  test.describe(`${locale}, ${colorScheme}`, () => {
    test.use({ colorScheme });
    const visit = async (page: Page, paths: string[]) => {
      for (const path of paths) {
        const response = await page.goto(prefix + (path === "/" && prefix ? "" : path));
        expect(response?.status(), path).toBe(200);
        const html = page.locator("html");
        await expect(html).toHaveAttribute("lang", locale);
        await expect(html).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        expect(await overflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
        if (locale === "en") expect(await strayArabic(page), path).toEqual([]);
        // Photos of listings are left out: other tests delete theirs meanwhile.
        const broken = await page.evaluate(() => [...document.images].filter((image) => image.complete && image.currentSrc && !image.currentSrc.includes("/storage/") && !image.naturalWidth).map((image) => image.currentSrc));
        expect(broken, `${path} has broken pictures`).toEqual([]);
      }
    };
    test("public pages are complete @mobile", async ({ page }) => visit(page, PUBLIC));
    test("signed-in and admin pages are complete @mobile", async ({ page }) => {
      const user = await createUser("reader");
      await makeAdmin(user);
      sql(`update public.profiles set display_name = 'Reader' where id = '${user.id}'`);
      const listing = await createListing(user, { p_title: "Wooden table" });
      await signIn(page, user);
      await visit(page, [...PRIVATE, `/listing/${listing}`, `/dashboard/listings/${listing}/edit`, `/u/${user.username}`]);
    });
  });
}

test("remembers the language and moves between the same page in both @mobile", async ({ page, context }) => {
  await page.goto("/category/vehicles?sort=price_asc");
  await page.getByRole("banner").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/category\/vehicles\?sort=price_asc$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cars & Vehicles");
  await page.goto("/search");
  await expect(page).toHaveURL(/\/en\/search$/);
  await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveCount(1);
  await page.getByRole("banner").getByRole("link", { name: "العربية" }).click();
  await expect(page).toHaveURL(/:3000\/search$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect((await context.cookies()).find((cookie) => cookie.name === "locale")?.value).toBe("ar");
});

test("follows the device until dark mode is chosen, then remembers it", async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await (await page.goto("/"), background());
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(background).not.toBe(light);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(background).toBe(light);
  await page.getByRole("banner").getByRole("button", { name: "تبديل الوضع الليلي" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/search");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await background()).not.toBe(light);
  await page.getByRole("contentinfo").getByRole("button", { name: "حسب الجهاز" }).click();
  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /./);
  expect(await background()).toBe(light);
});

test("a photo opens full screen, zooms and closes @mobile", async ({ page }) => {
  const seller = await createUser("photos");
  const listing = await createListing(seller, { p_images: [await uploadImage(seller), await uploadImage(seller)] });
  await page.goto(`/listing/${listing}`);
  await page.getByRole("button", { name: "تكبير الصورة" }).first().click();
  const viewer = page.getByRole("dialog");
  await expect(viewer).toBeVisible();
  await viewer.getByRole("button", { name: "تقريب" }).click();
  await expect(viewer.getByRole("button", { name: "تصغير" })).toBeVisible();
  await viewer.getByRole("button", { name: "إغلاق" }).click();
  await expect(viewer).toBeHidden();
});

test.describe("demo listings", () => {
  test.describe.configure({ mode: "serial" });
  const KEY = "zz-test";

  test("are marked, cannot be contacted and stay out of search engines @mobile", async ({ page, request }) => {
    await page.goto("/demo/iphone-15-pro");
    await expect(page.getByRole("main").getByText("هذا إعلان تجريبي، وليس معروضاً للبيع فعلياً.")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
    await expect(page.locator('main a[href*="whatsapp"], main a[href*="wa.me"], main a[href^="tel:"]')).toHaveCount(0);
    expect(await page.getByRole("main").innerText()).not.toMatch(/(?:\+?965)?[569]\d{7}/);
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/demo/");
    await page.goto("/en/search?q=iphone 15 pro");
    await expect(page.getByRole("link", { name: /iPhone 15 Pro/ }).first()).toBeVisible();
  });

  test("the administration hides, shows, edits and deletes them", async ({ page, browser }, info) => {
    test.skip(info.project.name !== "desktop");
    sql(`delete from public.demo_listings where key = '${KEY}'; insert into public.demo_listings (key, category_id, area_id, title_ar, title_en, description_ar, description_en, price, specs, photos, sort_order)
      select '${KEY}', category_id, area_id, 'تجربة الاختبار', 'Test example', 'وصف طويل بما يكفي', 'A long enough description', 5, specs, photos, 99 from public.demo_listings where key = 'tool-set'`);
    try {
      const admin = await createUser("curator");
      await makeAdmin(admin);
      await signIn(page, admin);
      await page.goto("/admin/demos");
      const row = page.getByRole("listitem").filter({ hasText: "تجربة الاختبار" });
      const visitor = await (await browser.newContext()).newPage();
      const status = async () => (await visitor.goto(`/demo/${KEY}`))!.status();
      // Added behind the site's back, so the first change here is what refreshes the stored list.
      await row.getByRole("button", { name: "إخفاء" }).click();
      await expect(row.getByRole("button", { name: "إظهار" })).toBeVisible();
      expect(await status()).toBe(404);
      await row.getByRole("button", { name: "إظهار" }).click();
      await expect(row.getByRole("button", { name: "إخفاء" })).toBeVisible();
      expect(await status()).toBe(200);

      await row.getByRole("link", { name: "تعديل" }).click();
      await page.locator("#title_ar").fill("تجربة الاختبار المعدلة");
      await page.locator("#price").fill("7");
      await page.getByRole("button", { name: "حفظ" }).click();
      await expect(page.getByText("حُفظ الإعلان التجريبي.")).toBeVisible();
      await visitor.goto(`/demo/${KEY}`);
      await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("تجربة الاختبار المعدلة");

      await page.goto("/admin/demos");
      await page.getByRole("button", { name: "إخفاء الكل" }).click();
      await expect(page.getByRole("button", { name: "إظهار الكل" })).toBeVisible();
      expect((await visitor.goto("/demo/iphone-15-pro"))!.status()).toBe(404);
      await page.getByRole("button", { name: "إظهار الكل" }).click();
      await expect(page.getByRole("button", { name: "إظهار الكل" })).toHaveCount(0);
      expect((await visitor.goto("/demo/iphone-15-pro"))!.status()).toBe(200);

      await row.getByRole("button", { name: "حذف" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "حذف", exact: true }).click();
      await expect(row).toHaveCount(0);
      expect(await status()).toBe(404);
      expect(Number(sql("select count(*) from public.demo_listings"))).toBe(27);
    } finally {
      sql(`delete from public.demo_listings where key = '${KEY}'; update public.demo_listings set is_visible = true`);
    }
  });
});

for (const { prefix, real, demo, onlyDemos, none, item } of [
  { prefix: "", real: "إعلانات حقيقية: ", demo: "إعلانات تجريبية: ", onlyDemos: "لا توجد إعلانات حقيقية حالياً، وهذه أمثلة مطابقة لبحثك", none: "لا توجد إعلانات مطابقة", item: "آيفون 15 برو" },
  { prefix: "/en", real: "Real listings: ", demo: "Demo listings: ", onlyDemos: "There are no real listings right now. Here are examples that match your search", none: "No matching listings", item: "iPhone 15 Pro" },
]) test(`search shows real listings, then matching examples, and says "none" only when there are none ${prefix} @mobile`, async ({ page }) => {
  const main = page.getByRole("main");
  const cards = main.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) });
  const search = (word: string) => page.goto(`${prefix}/search?q=${encodeURIComponent(word)}`);

  await search("تاهو");
  await expect(main.getByRole("status")).toContainText(`${real}0`);
  await expect(main.getByRole("status")).toContainText(`${demo}1`);
  await expect(main.getByText(onlyDemos)).toBeVisible();
  await expect(main.getByText(none)).toHaveCount(0);
  await expect(cards).toHaveCount(1);

  const seller = await createUser("phones");
  const title = `آيفون مستعمل ${Date.now()}`;
  await createListing(seller, { p_title: title });
  for (const word of ["ايفون", "آيفون", "iPhone"]) {
    await search(word);
    await expect(main.getByRole("status"), word).toContainText(new RegExp(`${real}[1-9]`));
    await expect(main.getByRole("status"), word).toContainText(`${demo}1`);
    await expect(main.getByText(title), word).toBeVisible();
    // The example comes after every real listing.
    await expect(cards.last(), word).toContainText(item);
    await expect(main.getByText(onlyDemos)).toHaveCount(0);
    await expect(main.getByText(none)).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }

  await search("زقزقزقزق");
  await expect(main.getByText(none)).toBeVisible();
  await expect(cards).toHaveCount(0);
  await expect(main.getByText(onlyDemos)).toHaveCount(0);
});
