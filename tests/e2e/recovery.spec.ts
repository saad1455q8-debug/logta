import { expect, type Page } from "@playwright/test";
import { cleanUp, createUser, PASSWORD, sql } from "../local-supabase";
import { recoveryCode, signIn, test } from "./helpers";

test.afterAll(cleanUp);
const other = (code: string) => String((Number(code) + 1) % 1e8).padStart(8, "0");
const alert = (page: Page) => page.locator("main").getByRole("alert");
async function ask(page: Page, email: string) {
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByRole("button", { name: "إرسال الرمز" }).click();
  await expect(page.getByLabel("رمز الاستعادة")).toBeVisible();
}
async function enter(page: Page, code: string) {
  await page.getByLabel("رمز الاستعادة").fill(code);
  await page.getByRole("button", { name: "متابعة" }).click();
}
async function choose(page: Page, password: string) {
  await page.waitForURL("**/reset-password");
  await page.getByLabel("كلمة المرور الجديدة").fill(password);
  await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await page.waitForURL("**/dashboard");
}

test("a code opens the page for a new password, and going back is never a trap @mobile", async ({ page, browser }) => {
  const user = await createUser("code");
  const elsewhere = await (await browser.newContext({ locale: "ar-KW" })).newPage();
  await signIn(elsewhere, user);

  await page.goto("/today");
  await page.goto("/category/vehicles");
  await page.waitForFunction(() => history.state?.logta !== undefined);
  await page.getByRole("banner").getByRole("link", { name: "دخول" }).click();
  await page.getByRole("link", { name: "نسيت كلمة المرور؟" }).click();
  await page.waitForURL("**/forgot-password");
  await ask(page, ` ${user.email.toUpperCase()} `);
  const code = await recoveryCode(user.email);

  // Away in the mail app: the phone may reload the page, and going back and forward keeps the step.
  await page.reload();
  await expect(page.getByLabel("رمز الاستعادة")).toBeVisible();
  await page.goBack();
  await page.waitForURL("**/category/vehicles");
  await page.goForward();
  await expect(page.getByLabel("رمز الاستعادة")).toBeVisible();
  expect(page.url()).toMatch(/\/forgot-password$/);

  await enter(page, "12ab");
  await expect(alert(page)).toContainText("أرقام فقط");
  await enter(page, other(code));
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");
  await page.goto("/reset-password");
  await page.waitForURL("**/login?next=*");
  await page.goto("/forgot-password");
  // Typed with an Arabic keyboard and a space.
  await enter(page, `${code.slice(0, 4)} ${code.slice(4)}`.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]));
  await choose(page, "Changed456");

  // Neither the form nor the used code is left behind.
  await page.goto("/forgot-password");
  await expect(page.getByLabel("البريد الإلكتروني")).toHaveValue("");
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(user.email);
  await page.getByLabel("كلمة المرور").fill(PASSWORD);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await expect(alert(page)).toBeVisible();
  await signIn(page, user, "Changed456");
  await elsewhere.context().close();
});

test("back after recovery leads to the page before signing in @mobile", async ({ page }) => {
  const user = await createUser("code");
  await page.goto("/category/vehicles");
  await page.waitForFunction(() => history.state?.logta !== undefined);
  await page.getByRole("banner").getByRole("link", { name: "دخول" }).click();
  await page.getByRole("link", { name: "نسيت كلمة المرور؟" }).click();
  await page.waitForURL("**/forgot-password");
  await ask(page, user.email);
  await enter(page, await recoveryCode(user.email));
  await choose(page, "Changed456");
  await page.goBack();
  await expect(page).toHaveURL(/\/category\/vehicles$/);
  await expect(page.locator("header details")).toBeVisible();
});

test("wrong, expired, used, replaced and other people's codes are refused @mobile", async ({ page, browser }) => {
  const [user, neighbour] = await Promise.all([createUser("code"), createUser("code")]);
  await page.goto("/forgot-password");
  await ask(page, neighbour.email);
  const theirs = await recoveryCode(neighbour.email);
  await page.getByRole("button", { name: "تغيير البريد" }).click();
  await ask(page, user.email);
  const code = await recoveryCode(user.email);
  await enter(page, theirs);
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");
  sql(`update auth.users set recovery_sent_at = now() - interval '61 minutes' where id = '${user.id}'`);
  await enter(page, code);
  await expect(page.getByRole("button", { name: "متابعة" })).toBeEnabled();
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");

  // A newer code replaces the old one.
  const second = await (await browser.newContext({ locale: "ar-KW" })).newPage();
  await second.goto("/forgot-password");
  await ask(second, user.email);
  const fresh = await recoveryCode(user.email, code);
  await enter(second, code);
  await expect(alert(second)).toContainText("غير صحيح أو انتهت");
  await enter(second, fresh);
  await second.waitForURL("**/reset-password");
  // Used: on another device it is worth nothing. After five wrong tries the form asks for a new code.
  for (let i = 0; i < 3; i++) {
    await expect(page.getByRole("button", { name: "متابعة" })).toBeEnabled();
    const answered = page.waitForResponse(/\/auth\/v1\/verify/);
    await enter(page, fresh);
    expect((await answered).status()).toBe(403);
  }
  await expect(alert(page)).toContainText("اطلب رمزاً جديداً");
  await expect(page.getByRole("button", { name: "متابعة" })).toBeDisabled();
  await expect(page.getByRole("button", { name: /إرسال رمز جديد بعد \d+ ثانية/ })).toBeDisabled();
  await second.context().close();
});

test.describe("refusals from the mail side", () => {
test.use({ expectedError: /status of (429|500)/ });

test("an unknown address, or one asked for twice, looks like any other @mobile", async ({ page }) => {
  const user = await createUser("code");
  const seen: string[] = [];
  for (const email of [user.email, user.email, `nobody_${Date.now()}@example.com`]) {
    await page.goto("/forgot-password");
    const change = page.getByRole("button", { name: "تغيير البريد" });
    if (seen.length) await change.click();
    // Supabase answers a second request within a minute differently, but only for real accounts.
    if (seen.length === 1) sql(`update auth.users set recovery_sent_at = now() + interval '50 seconds' where id = '${user.id}'`);
    await ask(page, email);
    seen.push((await page.locator("main").innerText()).replace(email, "@").replace(/\d+/g, "#"));
  }
  expect(new Set(seen).size).toBe(1);
  await enter(page, "12345678");
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");
});

test("too many tries from one address say so, and do not blame the code @mobile", async ({ page }) => {
  await page.goto("/forgot-password");
  await ask(page, `nobody_${Date.now()}@example.com`);
  // The local Supabase does not count by address, so its answer is played here.
  await page.route("**/auth/v1/verify*", (route) => route.fulfill({ status: 429, json: { code: 429, error_code: "over_request_rate_limit", msg: "Request rate limit reached" } }));
  await enter(page, "12345678");
  await expect(alert(page)).toContainText("محاولات كثيرة. انتظر");
});

test("English, and a mail server that is down @mobile", async ({ page }) => {
  const user = await createUser("code");
  await page.goto("/en/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.waitForURL("**/en/forgot-password");
  await page.route("**/auth/v1/recover*", (route) => route.fulfill({ status: 500, json: { code: 500, error_code: "unexpected_failure", msg: "Error sending recovery email" } }), { times: 1 });
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("Recovery code")).toBeVisible();
  await page.getByRole("button", { name: "Change email" }).click();
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Recovery code").fill(other(await recoveryCode(user.email)));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(alert(page)).toHaveText("The code is wrong or has expired.");
  await page.getByLabel("Recovery code").fill(await recoveryCode(user.email));
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL("**/en/reset-password");
});
});

test("the password page needs a fresh code or link, not just an open account @mobile", async ({ page, browser }) => {
  const user = await createUser("code");
  await signIn(page, user);
  await page.goto("/reset-password");
  await page.waitForURL("**/forgot-password");
  // From the settings, with the same code step.
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "تغيير كلمة المرور" }).click();
  await enter(page, await recoveryCode(user.email));
  await choose(page, "Changed456");

  // Messages already sent with a link, before the template changes, still work, once.
  await user.client.auth.resetPasswordForEmail(user.email);
  await recoveryCode(user.email);
  const link = `/auth/confirm?token_hash=${sql(`select recovery_token from auth.users where id = '${user.id}'`)}&type=recovery&next=/reset-password`;
  const phone = await (await browser.newContext({ locale: "ar-KW" })).newPage();
  await phone.goto(link);
  await choose(phone, "Changed789");
  await phone.context().clearCookies();
  await phone.goto(link);
  await expect(alert(phone)).toContainText("انتهت صلاحية الرابط");
  await phone.context().close();
});
