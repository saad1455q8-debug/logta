import { expect, type Page } from "@playwright/test";
import { cleanUp, createUser, PASSWORD, service, sql, status } from "../local-supabase";
import { signIn, test } from "./helpers";

test.afterAll(cleanUp);

async function newest(address: string, subject: RegExp) {
  let message: { Subject: string; HTML: string; Text: string } | undefined;
  await expect.poll(async () => {
    const found = await (await fetch(`${status.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`)).json();
    const match = found.messages?.find((item: { Subject: string }) => subject.test(item.Subject));
    if (match) message = await (await fetch(`${status.MAILPIT_URL}/api/v1/message/${match.ID}`)).json();
    return !!message;
  }, { timeout: 10_000 }).toBe(true);
  const links = [...message!.HTML.matchAll(/href="([^"]+)"/g)].map((match) => match[1].replaceAll("&amp;", "&"));
  // Both buttons are the same link, straight to the site.
  expect(links).toHaveLength(2);
  expect(links[0]).toBe(links[1]);
  expect(links[0]).toMatch(/^http:\/\/127\.0\.0\.1:3000\/auth\/confirm\?token_hash=\w+&type=\w+&next=\//);
  return { ...message!, link: links[0] };
}
async function askForPassword(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByRole("button", { name: "إرسال الرابط" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  return newest(email, /Change your LOGTA password/);
}
const expired = (page: Page) => expect(page.locator("main").getByRole("alert")).toContainText("انتهت صلاحية الرابط");

test("an account cannot sign in or sell until its email is confirmed @mobile", async ({ page, browser }) => {
  const email = `mail_${Math.random().toString(36).slice(2, 10)}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور").fill(PASSWORD);
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.getByRole("heading", { name: "أكّد بريدك" })).toBeVisible();
  const message = await newest(email, /Confirm your LOGTA email/);
  expect(message.Subject).toBe("أكّد بريدك في لُقطة | Confirm your LOGTA email");
  for (const text of ["تأكيد البريد", "Confirm email", "لُقطة", "LOGTA"]) expect(message.HTML).toContain(text);

  // Browsing is open, selling is not.
  await page.goto("/search");
  await expect(page.locator("main article").first()).toBeVisible();
  await page.goto("/sell");
  await page.waitForURL("**/login?next=*");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await expect(page.getByRole("button", { name: /إعادة إرسال رسالة التأكيد/ })).toBeVisible();

  // Opened from the mail app, in another browser than the one that signed up.
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(message.link);
  await phone.waitForURL("**/dashboard");
  await phone.goto("/sell");
  await expect(phone.getByRole("button", { name: "نشر الإعلان" })).toBeVisible();
  await page.goto(message.link);
  await expired(page);
  const { data } = await service.auth.admin.listUsers({ perPage: 1000 });
  await service.auth.admin.deleteUser(data.users.find((user) => user.email === email)!.id);
});

test("a password link works once, in any browser, and only while it is fresh @mobile", async ({ page, browser }) => {
  const user = await createUser("mail");
  const first = await askForPassword(page, user.email);
  sql(`update auth.users set recovery_sent_at = now() - interval '2 hours' where id = '${user.id}'`);
  await page.goto(first.link);
  await expired(page);

  await fetch(`${status.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${user.email}`)}`, { method: "DELETE" });
  const second = await askForPassword(page, user.email);
  expect(second.link).not.toBe(first.link);
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(second.link);
  await phone.getByLabel("كلمة المرور الجديدة").fill("Changed456");
  await phone.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await phone.waitForURL("**/dashboard");
  await page.goto(second.link);
  await expired(page);
  expect((await user.client.auth.signInWithPassword({ email: user.email, password: PASSWORD })).error).not.toBeNull();
  await signIn(page, user, "Changed456");
});
