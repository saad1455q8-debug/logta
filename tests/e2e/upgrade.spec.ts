import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import sharp from "sharp";
import { cleanUp, createListing, createUser, makeAdmin, PASSWORD, service, sql, status } from "../local-supabase";
import { photo, signedInPage, signIn, test } from "./helpers";

test.afterAll(cleanUp);
const tag = () => randomUUID().slice(0, 6);
const expire = (id: string, days: number) => service.from("listings").update({ expires_at: new Date(Date.now() + days * 86_400_000).toISOString() }).eq("id", id);

test("resends the confirmation email after a countdown", async ({ page }) => {
  await page.clock.install();
  const email = `resend_${tag()}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور").fill(PASSWORD);
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  const button = page.getByRole("button", { name: /إعادة إرسال الرسالة/ });
  await expect(button).toBeDisabled();
  // Only the page's clock jumps, so the mail server's own limit is stepped over in the database.
  sql(`update auth.users set confirmation_sent_at = now() - interval '5 minutes' where email = '${email}'`);
  await page.clock.fastForward(61_000);
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.getByText("أرسلنا رسالة جديدة")).toBeVisible();
  await expect(button).toBeDisabled();
  const mail = await (await fetch(`${status.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
  expect(mail.messages).toHaveLength(2);
  sql(`delete from auth.users where email = '${email}'`);
});

test("explains login problems and returns to the same page @mobile", async ({ page }) => {
  const user = await createUser("back");
  await page.goto("/search?q=abc&sort=price_asc");
  await page.getByRole("link", { name: "دخول", exact: true }).click();
  await page.waitForURL("**/login?next=*");
  await page.getByLabel("البريد الإلكتروني").fill(user.email);
  await page.getByLabel("كلمة المرور").fill("wrong-pass-1");
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await page.getByLabel("كلمة المرور").fill(PASSWORD);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await page.waitForURL("**/search?q=abc&sort=price_asc");
  await expect(page.locator("header details")).toBeVisible();
  await page.goto("/login?next=/.//evil.com");
  await expect(page).toHaveURL(/127\.0\.0\.1:3000\/dashboard$/);
});

test("warns, expires and renews a listing @mobile", async ({ page, browser }) => {
  const seller = await createUser("renew");
  const word = `تجديد${tag()}`;
  const id = await createListing(seller, { p_title: `دراجة ${word}` });
  const visitor = await (await browser.newContext()).newPage();
  await signIn(page, seller);

  await page.goto("/dashboard/listings");
  await expect(page.getByText("باقي 30 يومًا")).toBeVisible();
  await expect(page.getByRole("button", { name: "تجديد الإعلان" })).toHaveCount(0);

  await expire(id, 2.5);
  await page.goto("/dashboard/notifications");
  await expect(page.getByText("قارب على الانتهاء")).toBeVisible();
  await expect(page.getByRole("link", { name: "الإشعارات" }).first()).toContainText("1");

  await expire(id, -1);
  expect((await visitor.goto(`/listing/${id}`))?.status()).toBe(404);
  await visitor.goto(`/search?q=${encodeURIComponent(word)}`);
  await expect(visitor.getByText("لا توجد إعلانات مطابقة")).toBeVisible();

  await page.goto("/dashboard/notifications");
  await page.getByRole("link", { name: /انتهت مدة إعلانك/ }).click();
  await page.waitForURL(`**/listing/${id}`);
  await expect(page.getByText("حالته: منتهي")).toBeVisible();
  await page.getByRole("button", { name: "تجديد الإعلان" }).click();
  await expect(page.getByText(/تم تجديد إعلانك حتى/)).toBeVisible();
  await expect(page.getByRole("button", { name: "تجديد الإعلان" })).toHaveCount(0);
  expect((await visitor.goto(`/listing/${id}`))?.status()).toBe(200);
  await visitor.goto(`/search?q=${encodeURIComponent(word)}`);
  await expect(visitor.locator("article h3")).toHaveCount(1);

  await page.goto("/dashboard/notifications");
  await expect(page.getByText("تم تجديد إعلانك")).toBeVisible();
  await page.getByRole("button", { name: "تحديد الكل كمقروء" }).click();
  await expect(page.getByRole("button", { name: "تحديد الكل كمقروء" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("غير مقروء:")).toHaveCount(0);
});

test.describe("bad connection", () => {
test.use({ expectedError: /status of 502/ });
test("keeps a draft, and survives losing the connection while posting", async ({ page, context }) => {
  const seller = await createUser("draft");
  await signIn(page, seller);
  await page.goto("/sell");
  const title = `كنبة ${tag()}`;
  await page.getByLabel("العنوان").fill(title);
  await page.getByLabel("القسم", { exact: true }).selectOption({ label: "الأثاث والمنزل" });
  await page.getByLabel("القسم الفرعي").selectOption({ label: "أخرى" });
  await page.getByLabel("الحالة").selectOption("good");
  await page.getByLabel("السعر بالدينار الكويتي").fill("70");
  await page.getByLabel("المحافظة").selectOption({ label: "حولي" });
  await page.getByLabel("المنطقة").selectOption({ label: "السالمية" });
  await page.getByLabel("الوصف").fill("كنبة ثلاثية نظيفة جداً");
  await page.reload();
  await page.getByRole("button", { name: "أكمل الكتابة" }).click();
  await expect(page.getByLabel("العنوان")).toHaveValue(title);
  await expect(page.getByLabel("المنطقة").locator("option:checked")).toHaveText("السالمية");
  await expect(page.getByLabel("الوصف")).toHaveValue("كنبة ثلاثية نظيفة جداً");

  await page.locator("input[type=file]").setInputFiles([await photo("a.jpg", "#884422"), await photo("b.jpg", "#224488")]);
  await expect(page.getByRole("img", { name: "الصورة 2" })).toBeVisible();
  // The second photo fails for good, the first one is already stored.
  let calls = 0;
  await page.route("**/api/photos", (route) => (++calls === 1 ? route.continue() : route.fulfill({ status: 502, json: {} })));
  await page.getByRole("button", { name: "نشر الإعلان" }).click();
  await expect(page.getByText("تعذر رفع الصور")).toBeVisible({ timeout: 20_000 });
  expect(calls).toBe(4);
  await expect(page.getByLabel("العنوان")).toHaveValue(title);

  await context.setOffline(true);
  await expect(page.getByText("لا يوجد اتصال بالإنترنت")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("لا يوجد اتصال بالإنترنت")).toBeHidden();

  await page.unroute("**/api/photos");
  let uploads = 0;
  page.on("request", (request) => { if (request.url().endsWith("/api/photos")) uploads++; });
  await page.getByRole("button", { name: "نشر الإعلان" }).click();
  await page.waitForURL("**/listing/*");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  expect(uploads).toBe(1);
  await page.goto("/sell");
  await expect(page.getByLabel("العنوان")).toHaveValue("");
  await expect(page.getByRole("button", { name: "أكمل الكتابة" })).toHaveCount(0);
});
});

test("the photo service strips location, checks content and honours its key", async ({ page, request }) => {
  const user = await createUser("exif");
  const post = (buffer: Buffer, name = "x.jpg", mimeType = "image/jpeg", from = page.request) => from.post("/api/photos", { multipart: { kind: "listing", file: { name, mimeType, buffer } } });
  const original = await sharp({ create: { width: 2000, height: 1500, channels: 3, background: "#a33" } })
    .withExif({ IFD0: { Make: "SecretPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "29/1 22/1 0/1" } }).jpeg().toBuffer();
  expect((await sharp(original).metadata()).exif).toBeDefined();
  expect((await post(original, "x.jpg", "image/jpeg", request)).status()).toBe(401);
  await signIn(page, user);

  const { path } = await (await post(original)).json();
  for (const [name, side] of [[path, 1600], [path.replace(".webp", "_t.webp"), 480]] as const) {
    const { data } = await service.storage.from("listing-images").download(name);
    const bytes = Buffer.from(await data!.arrayBuffer());
    const meta = await sharp(bytes).metadata();
    expect(meta).toMatchObject({ format: "webp", width: side });
    expect(meta.exif).toBeUndefined();
    expect(bytes.includes("SecretPhone")).toBe(false);
  }
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><script>alert(1)</script></svg>`);
  const gif = await sharp({ create: { width: 90, height: 90, channels: 3, background: "#000" } }).gif().toBuffer();
  for (const bad of [Buffer.from("<html><script>alert(1)</script></html>"), svg, gif, original.subarray(0, 400), Buffer.alloc(0)]) expect((await post(bad)).status()).toBe(400);
  expect((await post(Buffer.alloc(4_100_000, 1))).status()).toBe(413);
});

test("an admin changes durations and sends a notice", async ({ page, browser }) => {
  const [admin, user] = await Promise.all([createUser("limits"), createUser("told")]);
  await makeAdmin(admin);
  await signIn(page, admin);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "المساحة المجانية" })).toBeVisible();
  await page.goto("/admin/settings");
  await page.getByLabel("التنبيه قبل الانتهاء").fill("30");
  await page.getByRole("button", { name: "حفظ المدد" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("أقصر");
  await page.getByLabel("التنبيه قبل الانتهاء").fill("3");
  await page.getByRole("button", { name: "حفظ المدد" }).click();
  await expect(page.getByText("حُفظت المدد.")).toBeVisible();

  await page.getByLabel("اسم المستخدم").fill(user.username);
  await page.getByLabel("نص الإشعار").fill("مرحباً من الإدارة");
  await page.getByRole("button", { name: "إرسال الإشعار" }).click();
  await expect(page.getByText("أُرسل الإشعار.")).toBeVisible();
  const other = await signedInPage(browser, user);
  await other.goto("/dashboard/notifications");
  await expect(other.getByText("مرحباً من الإدارة")).toBeVisible();

  const id = await createListing(user, { p_title: `قديم ${tag()}` });
  await expire(id, -2);
  await page.goto("/admin/listings?status=expired");
  await expect(page.locator(`a[href="/listing/${id}"]`)).toBeVisible();
});

test("search engines get only live listings, with details", async ({ page, request }) => {
  const seller = await createUser("seo");
  const id = await createListing(seller, { p_title: `كتاب </script> ${tag()}`, p_price: 7 });
  await page.goto(`/listing/${id}`);
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(data).toMatchObject({ "@type": "Product", offers: { price: 7, priceCurrency: "KWD" } });
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /listing-images/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  await page.goto("/category/electronics");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /الإلكترونيات/);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/category/electronics");
});
