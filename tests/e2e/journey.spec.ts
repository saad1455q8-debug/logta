import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { service, sql } from "../local-supabase";
import { enterCode, photo, recoveryCode, signIn, signupCode, test } from "./helpers";

// Two new people, from sign-up to a finished conversation, using nothing but the pages and their mail.
const run = randomUUID().slice(0, 6);
const people = { seller: { email: `journey_s_${run}@example.com`, name: "بائع التجربة" }, buyer: { email: `journey_b_${run}@example.com`, name: "مشتري التجربة" } };

test.afterAll(async () => {
  for (const { email } of Object.values(people)) {
    const id = sql(`select id from auth.users where email = '${email}'`);
    if (!id) continue;
    await service.from("listings").delete().eq("seller_id", id);
    const { data } = await service.storage.from("listing-images").list(id);
    if (data?.length) await service.storage.from("listing-images").remove(data.map((file) => `${id}/${file.name}`));
    await service.auth.admin.deleteUser(id);
  }
});

const clearMail = (email: string) =>
  fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`, { method: "DELETE" });

async function signUp(page: Page, { email, name }: { email: string; name: string }) {
  await page.goto("/signup");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور").fill("Passw0rd123");
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.getByRole("heading", { name: "أكّد بريدك" })).toBeVisible();

  // Nothing works before the address is confirmed.
  const early = await page.context().newPage();
  await early.goto("/login");
  await early.getByLabel("البريد الإلكتروني").fill(email);
  await early.getByLabel("كلمة المرور").fill("Passw0rd123");
  await early.getByRole("button", { name: "دخول", exact: true }).click();
  await expect(early.getByLabel("رمز التفعيل")).toBeVisible();
  await expect(early).toHaveURL(/\/login/);
  await early.close();

  await enterCode(page, await signupCode(email));
  await page.waitForURL("**/dashboard");
  await expect(page.locator("header details")).toBeVisible();
  await page.goto("/dashboard/settings");
  await page.getByLabel("الاسم الظاهر").fill(name);
  await page.getByRole("button", { name: "حفظ الملف" }).click();
  await expect(page.locator("main").getByRole("status")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: `أهلاً ${name}` })).toBeVisible();
}

test("two people sign up, recover a password, post, talk and see each other's messages @mobile", async ({ page: seller, browser }, info) => {
  test.setTimeout(90_000);
  for (const person of Object.values(people)) person.email = person.email.replace("@", `_${info.project.name}@`);
  const buyer = await (await browser.newContext({ locale: "ar-KW" })).newPage();
  await signUp(seller, people.seller);
  await signUp(buyer, people.buyer);

  // The buyer forgets the password: the old one stops working and the new one works.
  await buyer.getByLabel("قائمة الحساب").click();
  await buyer.getByRole("button", { name: "تسجيل الخروج" }).click();
  await expect(buyer.getByRole("link", { name: "دخول", exact: true })).toBeVisible();
  await clearMail(people.buyer.email);
  await buyer.goto("/forgot-password");
  await buyer.getByLabel("البريد الإلكتروني").fill(people.buyer.email);
  await buyer.getByRole("button", { name: "إرسال الرمز" }).click();
  await buyer.getByLabel("رمز الاستعادة").fill(await recoveryCode(people.buyer.email));
  await buyer.getByRole("button", { name: "متابعة" }).click();
  await buyer.getByLabel("كلمة المرور الجديدة").fill("Changed456");
  await buyer.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await buyer.waitForURL("**/dashboard");
  await buyer.context().clearCookies();
  await buyer.goto("/login");
  await buyer.getByLabel("البريد الإلكتروني").fill(people.buyer.email);
  await buyer.getByLabel("كلمة المرور").fill("Passw0rd123");
  await buyer.getByRole("button", { name: "دخول", exact: true }).click();
  await expect(buyer.locator("main").getByRole("alert")).toBeVisible();
  await signIn(buyer, people.buyer, "Changed456");

  // The seller posts; the buyer finds it by searching.
  const title = `كاميرا رحلة ${run}${info.project.name.length}`;
  await seller.goto("/sell");
  await seller.locator("input[type=file]").setInputFiles([await photo("a.jpg", "#335577")]);
  await expect(seller.getByRole("img", { name: "الصورة 1" })).toBeVisible();
  await seller.getByLabel("العنوان").fill(title);
  await seller.getByLabel("القسم", { exact: true }).selectOption({ label: "الإلكترونيات والجوالات" });
  await seller.getByLabel("القسم الفرعي").selectOption({ label: "أخرى" });
  await seller.getByLabel("الحالة").selectOption("good");
  await seller.getByLabel("السعر بالدينار الكويتي").fill("80");
  await seller.getByLabel("الوصف").fill("كاميرا نظيفة مع الشاحن والحقيبة");
  await seller.getByLabel("المحافظة").selectOption({ label: "حولي" });
  await seller.getByLabel("المنطقة").selectOption({ label: "السالمية" });
  await seller.getByRole("button", { name: "نشر الإعلان" }).click();
  await seller.waitForURL("**/listing/*");

  await buyer.goto(`/search?q=${encodeURIComponent(title)}`);
  await buyer.getByRole("link", { name: title }).click();
  await buyer.waitForURL("**/listing/*");
  await buyer.getByLabel("رسالة للبائع").fill("السلام عليكم، متوفرة؟");
  await buyer.getByRole("button", { name: "إرسال الرسالة" }).click();
  await buyer.waitForURL("**/dashboard/messages/*");

  await seller.goto("/dashboard/notifications");
  await seller.getByRole("link", { name: /رسالة جديدة من مشتري التجربة/ }).click();
  await expect(seller.getByText("السلام عليكم، متوفرة؟")).toBeVisible();
  await seller.getByLabel("اكتب رسالتك").fill("نعم متوفرة، حياك");
  await seller.getByRole("button", { name: "إرسال" }).click();
  // Arrives without reloading.
  await expect(buyer.getByText("نعم متوفرة، حياك")).toBeVisible();
  await buyer.getByLabel("اكتب رسالتك").fill("تمام، باجر العصر");
  await buyer.getByRole("button", { name: "إرسال" }).click();
  await expect(seller.getByText("تمام، باجر العصر")).toBeVisible();
  await buyer.context().close();
});
