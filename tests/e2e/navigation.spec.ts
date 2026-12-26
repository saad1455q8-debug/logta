import { expect, type Page } from "@playwright/test";
import { cleanUp, createListing, createUser, PASSWORD, sql } from "../local-supabase";
import { signIn, test } from "./helpers";

test.afterAll(cleanUp);
const tag = () => Math.random().toString(36).slice(2, 8);
/** Ready to be pressed once the visit has been noted. */
const ready = (page: Page) => page.waitForFunction(() => {
  const trail = JSON.parse(sessionStorage.getItem("logta_trail") ?? "null");
  return document.readyState === "complete" && trail?.urls[trail.at] === (location.pathname + location.search).replace(/^\/en(?=\/|$)/, "").replace(/^(?=\?|$)/, "/");
});
const back = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^(رجوع|Back)$/ });
const place = (page: Page) => page.evaluate(() => Math.round(scrollY));
const near = (page: Page, y: number) => expect.poll(async () => Math.abs((await place(page).catch(() => -9999)) - y), { timeout: 8000 }).toBeLessThan(4);
const address = (page: Page) => expect.poll(() => decodeURIComponent(new URL(page.url()).pathname + new URL(page.url()).search));
async function fillLogin(page: Page, email: string) {
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form").getByRole("button", { name: "دخول", exact: true }).click();
}
/** Opens the last result, and tells where the page stood. */
async function openLast(page: Page) {
  const card = page.locator("main article a").last();
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const y = await place(page);
  expect(y).toBeGreaterThan(150);
  await card.click();
  await page.waitForURL(/\/(listing|demo)\//);
  await expect.poll(() => place(page)).toBe(0);
  return y;
}

/** Browsers from before the Navigation API, such as an iPhone that has not been updated. */
const forget = () => { Object.defineProperty(window, "navigation", { value: undefined, configurable: true }); };

for (const old of [false, true]) test.describe(old ? "older browser" : "new browser", () => {
  test.beforeEach(async ({ context }) => { if (old) await context.addInitScript(forget); });

  for (const { name, prefix } of [{ name: "Arabic", prefix: "" }, { name: "English", prefix: "/en" }]) {
    test(`${name}: back from a listing keeps the search, its filters and the place on the page @mobile`, async ({ page }) => {
      await expect(async () => { await page.goto(`${prefix}/category/vehicles`); }).toPass();
      const category = await openLast(page);
      await ready(page);
      await back(page).click();
      await address(page).toBe(`${prefix}/category/vehicles`);
      await near(page, category);
      await page.goForward();
      await page.waitForURL(/\/demo\/|\/listing\//);
      await page.goBack();
      await near(page, category);

      const query = "/search?q=a&min=5&sort=price_asc";
      await page.goto(prefix + query);
      if (await page.locator("main article").count() === 0) await page.goto(prefix + "/search?min=5&sort=price_asc");
      const search = new URL(page.url()).pathname + new URL(page.url()).search;
      const y = await openLast(page);
      await page.reload();
      await ready(page);
      await back(page).click();
      await address(page).toBe(search);
      await near(page, y);
      await expect(page.locator("main select[name=sort]")).toHaveValue("price_asc");
      await expect(page.locator("main input[name=min]")).toHaveValue("5");
    });
  }

  test("back finds its place on a slow connection, after a change that emptied the cache @mobile", async ({ page }) => {
    const user = await createUser("nav_slow");
    await signIn(page, user);
    await page.goto("/search?sort=newest");
    const y = await openLast(page);
    await page.goBack();
    await near(page, y);
    await page.locator("main article").last().getByRole("button", { name: /المفضلة/ }).or(page.locator("main article a").last()).first().waitFor();
    await openLast(page);
    await page.route("**/*", async (route) => { await new Promise((done) => setTimeout(done, 700)); await route.continue(); });
    await page.reload();
    await page.goBack();
    await near(page, y);
    await expect(page.locator("main article").first()).toBeVisible();
    await address(page).toBe("/search?sort=newest");
  });

  test("someone who arrives straight at a page goes up, and never in circles @mobile", async ({ page }) => {
    await page.goto("/demo/tahoe-2021");
    await ready(page);
    await back(page).click();
    await address(page).toBe("/category/vehicles");
    await ready(page);
    await back(page).click();
    await address(page).toBe("/");
    await expect(back(page)).toHaveCount(0);
    for (const path of ["/search", "/today", "/feedback", "/p/safety", "/login", "/en/p/terms"]) {
      const visitor = await page.context().newPage();
      await visitor.goto(path);
      await ready(visitor);
      await back(visitor).click();
      await address(visitor).toBe(path.startsWith("/en") ? "/en" : "/");
      await visitor.close();
    }
  });

  test("signing in leaves no trace in the history @mobile", async ({ page, isMobile }) => {
    const [seller, user] = await Promise.all([createUser("nav_s"), createUser("nav_u")]);
    const listing = await createListing(seller, { p_title: `مكتبة ${tag()}` });
    await page.goto(`/u/${seller.username}`);
    await page.locator("main article a").first().click();
    await page.waitForURL("**/listing/*");
    await page.getByRole("banner").getByRole("link", { name: "دخول" }).click();
    // Round the sign-in pages and back again.
    await page.getByRole("link", { name: "إنشاء حساب جديد" }).click();
    await page.waitForURL("**/signup*");
    await page.locator("form").getByRole("link", { name: "سجّل الدخول" }).click();
    await page.waitForURL("**/login*");
    await fillLogin(page, user.email);
    await page.waitForURL(`**/listing/${listing}`);
    await expect(page.getByRole("button", { name: "إرسال الرسالة" })).toBeVisible();
    await expect(page.locator("header details")).toBeVisible();
    // One step back is the page before the listing.
    await page.goBack();
    await address(page).toBe(`/u/${seller.username}`);
    await expect(page.locator("header details")).toBeVisible();
    if (!isMobile) return;
    // The page that asked for signing in takes the place of the sign-in page.
    const other = await page.context().browser()!.newContext({ baseURL: "http://127.0.0.1:3000", locale: "ar-KW" });
    const second = await other.newPage();
    if (old) await second.addInitScript(forget);
    await second.goto("/today");
    await ready(second);
    await second.goto("/dashboard/settings");
    await second.waitForURL("**/login?next=*");
    await fillLogin(second, user.email);
    await second.waitForURL("**/dashboard/settings");
    await ready(second);
    await back(second).click();
    await address(second).toBe("/today");
    await other.close();
  });

  test("changing the language does not trap the visitor @mobile", async ({ page }) => {
    await page.goto("/search");
    // An older browser cannot tell of a page that was left before it was ready.
    if (old) await ready(page);
    await page.goto("/category/vehicles");
    await page.getByRole("banner").getByRole("link", { name: /English/ }).click();
    await page.waitForURL("**/en/category/vehicles");
    await page.goBack();
    await address(page).toBe("/en/search");
    await page.goForward();
    await address(page).toBe("/en/category/vehicles");
    await expect(back(page)).toHaveAccessibleName("Back");
    await ready(page);
    await back(page).click();
    await address(page).toBe("/en/search");
  });

  test("account pages, a chat and a finished form @mobile", async ({ page }) => {
    const [seller, buyer] = await Promise.all([createUser("nav_f"), createUser("nav_b")]);
    const listing = await createListing(seller, { p_title: `طاولة ${tag()}` });
    sql(`update public.listings set subcategory_id = (select id from public.subcategories s where s.category_id = listings.category_id order by sort_order desc limit 1) where id = '${listing}'`);
    await buyer.client.rpc("start_conversation", { p_listing: listing, p_body: "متوفر؟" });
    await signIn(page, seller);
    await page.goto("/dashboard");
    const menu = page.getByRole("navigation", { name: "لوحة التحكم" });
    await menu.getByRole("link", { name: "الإعدادات" }).click();
    await page.waitForURL("**/settings");
    await ready(page);
    await back(page).click();
    await address(page).toBe("/dashboard");
    await menu.getByRole("link", { name: /المحادثات/ }).click();
    await page.waitForURL("**/messages");
    await page.locator("main").getByRole("link", { name: /مستخدم nav_b/ }).click();
    await page.waitForURL("**/messages/*");
    // The arrow in the chat goes back too, instead of adding the inbox once more.
    await page.getByRole("link", { name: "كل المحادثات" }).click();
    await address(page).toBe("/dashboard/messages");
    await ready(page);
    await back(page).click();
    await address(page).toBe("/dashboard");

    await menu.getByRole("link", { name: "إعلاناتي" }).click();
    await page.waitForURL("**/dashboard/listings");
    await page.locator("main").getByRole("link", { name: "تعديل" }).click();
    await page.waitForURL("**/edit");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await page.waitForURL(`**/listing/${listing}`);
    await ready(page);
    await back(page).click();
    await address(page).toBe("/dashboard/listings");

    if (old) await ready(page);
    // From the listing itself: the form goes away and the changed listing is what is left.
    await page.goto(`/listing/${listing}`);
    if (old) await ready(page);
    await page.getByRole("link", { name: "تعديل الإعلان" }).click();
    await page.waitForURL("**/edit");
    const title = `طاولة معدلة ${tag()}`;
    await page.getByLabel("العنوان").fill(title);
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await page.waitForURL(`**/listing/${listing}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await ready(page);
    await back(page).click();
    await address(page).toBe("/dashboard/listings");
  });
});
