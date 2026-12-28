import { expect, type Page } from "@playwright/test";
import { cleanUp, createListing, createUser, service, type TestUser } from "../local-supabase";
import { signIn, test } from "./helpers";

let seller: TestUser, buyer: TestUser, id: string;
test.beforeAll(async () => {
  [seller, buyer] = await Promise.all([createUser("share"), createUser("share")]);
  id = await createListing(seller);
});
test.afterAll(cleanUp);

const SITE = "http://127.0.0.1:3000";
type Shared = { shared: unknown[]; refuse?: string };
/** Stands in for the phone's share sheet, and notes what it was handed. */
const withShareSheet = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as Shared;
  w.shared = [];
  navigator.share = async (data) => { w.shared.push(data); if (w.refuse) throw new DOMException("", w.refuse); };
});
const shared = (page: Page) => page.evaluate(() => (window as unknown as Shared).shared);
const refuse = (page: Page, name: string) => page.evaluate((name) => { (window as unknown as Shared).refuse = name; }, name);

for (const [prefix, share, copy, copied] of [["", "مشاركة", "نسخ الرابط", "نُسخ الرابط"], ["/en", "Share", "Copy link", "Link copied"]]) {
  test(`shares and copies the listing's own address, only when asked (${prefix || "/ar"}) @mobile`, async ({ page, context, browser }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await withShareSheet(page);
    const sent: string[] = [];
    page.on("request", (request) => { if (request.method() !== "GET") sent.push(request.url()); });
    // What messaging apps and old searches add to an address is not passed on.
    await page.goto(`${prefix}/listing/${id}?utm_source=x&fbclid=secret#photo`);
    const url = `${SITE}${prefix}/listing/${id}`;
    const button = page.getByRole("button", { name: share, exact: true });
    await expect(button).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await shared(page)).toEqual([]);
    sent.length = 0;

    await button.click();
    expect(await shared(page)).toEqual([{ title: expect.any(String), url }]);
    await page.getByRole("button", { name: copy }).click();
    await expect(page.getByRole("button", { name: copied })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
    expect(sent).toEqual([]);

    // Whoever receives it needs no account.
    const friend = await (await browser.newContext({ locale: "ar-KW" })).newPage();
    expect((await friend.goto(url))!.status()).toBe(200);
    await expect(friend).toHaveURL(url);
    await expect(friend.getByRole("heading", { level: 1 })).toBeVisible();
    await friend.context().close();
  });
}

test("closing the share sheet is quiet, and a refused copy leaves the link to take by hand @mobile", async ({ page }) => {
  await withShareSheet(page);
  await page.goto(`/listing/${id}`);
  const button = page.getByRole("button", { name: "مشاركة", exact: true });
  const link = page.getByLabel(/انسخ الرابط من هنا/);
  await page.waitForLoadState("networkidle");
  await refuse(page, "AbortError");
  await button.click();
  expect(await shared(page)).toHaveLength(1);
  await expect(link).toHaveCount(0);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); });
  await refuse(page, "NotAllowedError");
  await button.click();
  await expect(link).toHaveValue(`${SITE}/listing/${id}`);
});

test("without a share sheet there is only the copy button; a hidden listing offers neither", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await page.goto(`/listing/${id}`);
  await expect(page.getByRole("button", { name: "نسخ الرابط" })).toBeVisible();
  await expect(page.getByRole("button", { name: "مشاركة", exact: true })).toHaveCount(0);

  const old = await createListing(seller);
  await service.from("listings").update({ expires_at: new Date(Date.now() - 86_400_000).toISOString() }).eq("id", old);
  await signIn(page, seller);
  await expect(page.locator("header details")).toBeVisible();
  await page.goto(`/listing/${old}`);
  await expect(page.getByRole("link", { name: "تعديل الإعلان" })).toBeVisible();
  await expect(page.getByRole("button", { name: "نسخ الرابط" })).toHaveCount(0);
});

test("safety reminders come before the ways to reach the seller @mobile", async ({ page }) => {
  const above = async (contact: RegExp) => {
    const reminders = page.getByRole("region", { name: /^(قبل ما تتواصل|Before you get in touch)$/ });
    await expect(reminders.getByRole("listitem")).toHaveCount(3);
    const [first, second] = await Promise.all([reminders.boundingBox(), page.getByRole("link", { name: contact }).or(page.getByRole("button", { name: contact })).boundingBox()]);
    expect(first!.y + first!.height).toBeLessThanOrEqual(second!.y);
    return reminders;
  };
  await page.goto(`/listing/${id}`);
  await (await above(/سجّل الدخول لمراسلة البائع/)).getByRole("link", { name: "نصائح الأمان" }).click();
  await page.waitForURL("**/p/safety");
  await page.goBack();
  await page.waitForURL(`**/listing/${id}`);

  await signIn(page, buyer);
  await expect(page.locator("header details")).toBeVisible();
  await page.goto(`/listing/${id}`);
  await above(/^إرسال الرسالة$/);
  await page.getByRole("button", { name: "إرسال الرسالة" }).click();
  await page.waitForURL("**/dashboard/messages/*");
  // The site remembers the language, so English comes last.
  await page.context().clearCookies();
  await page.goto(`/en/listing/${id}`);
  await above(/Sign in to message the seller/);
});

test("guests are told that signing up is for posting, and can go on browsing @mobile", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => history.state?.logta !== undefined);
  await expect(page.getByText("تصفّح بدون حساب.")).toBeVisible();
  await page.getByRole("link", { name: "سجّل لتنشر إعلانك مجاناً" }).click();
  await page.waitForURL("**/signup?next=%2Fsell");
  await expect(page.getByRole("heading", { name: "إنشاء حساب" })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("تصفّح بدون حساب.")).toBeVisible();
  await page.goto("/search");
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.locator("main article").first()).toBeVisible();

  await signIn(page, buyer);
  await expect(page.locator("header details")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "أضف إعلانك مجاناً" }).first()).toBeVisible();
  await expect(page.getByText("تصفّح بدون حساب.")).toHaveCount(0);
  await page.context().clearCookies();
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Sign up to post your listing for free" })).toHaveAttribute("href", "/en/signup?next=%2Fsell");
});
