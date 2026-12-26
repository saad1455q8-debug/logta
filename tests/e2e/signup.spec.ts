import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { anonymous, cleanUp, createUser, PASSWORD, service, sql } from "../local-supabase";
import { enterCode, recoveryCode, signIn, signupCode, test } from "./helpers";

const made: string[] = [];
const newEmail = () => { const email = `code_${randomUUID().slice(0, 8)}@example.com`; made.push(email); return email; };
test.afterAll(async () => {
  await cleanUp();
  if (made.length) sql(`delete from auth.users where email in (${made.map((email) => `'${email}'`).join()})`);
});
const other = (code: string) => String((Number(code) + 1) % 1e8).padStart(8, "0");
const alert = (page: Page) => page.locator("main").getByRole("alert");
const account = (email: string) => sql(`select (email_confirmed_at is not null)::text from auth.users where email = '${email}'`);

async function register(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور").fill(password);
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.getByLabel("رمز التفعيل")).toBeVisible();
}
const signsIn = async (email: string, password: string) => !(await anonymous().auth.signInWithPassword({ email, password })).error;

test("a code activates the account and leads back to selling @mobile", async ({ page }) => {
  const email = newEmail();
  await page.goto("/category/vehicles");
  await page.waitForFunction(() => history.state?.logta !== undefined);
  await page.goto("/sell");
  await page.waitForURL("**/login?next=*");
  await page.getByRole("link", { name: "إنشاء حساب جديد" }).click();
  await page.waitForURL("**/signup?next=*");
  await register(page, email);
  const code = await signupCode(email);
  await enterCode(page, "12ab");
  await expect(alert(page)).toContainText("أرقام فقط");
  await enterCode(page, other(code));
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");
  expect(account(email)).toBe("false");
  expect(await signsIn(email, PASSWORD)).toBe(false);
  await enterCode(page, `${code.slice(0, 4)} ${code.slice(4)}`.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]));
  await page.waitForURL("**/sell");
  await expect(page.locator("header details")).toBeVisible();
  expect(account(email)).toBe("true");
  expect(await signsIn(email, PASSWORD)).toBe(true);
  // The code page is not left behind.
  await page.goBack();
  await expect(page).toHaveURL(/\/category\/vehicles$/);
});

test("a reload while in the mail app keeps the step, and asks for the password again @mobile", async ({ page }) => {
  const email = newEmail();
  await page.goto("/signup?next=/search");
  await register(page, email);
  const code = await signupCode(email);
  await page.reload();
  await expect(page.getByLabel("رمز التفعيل")).toBeVisible();
  await page.getByLabel("كلمة المرور لحسابك").fill("short");
  await enterCode(page, code);
  await expect(alert(page)).toContainText("8 أحرف");
  // The code was not spent on a password that is too short.
  await page.getByLabel("كلمة المرور لحسابك").fill(PASSWORD);
  await enterCode(page, code);
  await page.waitForURL("**/search");
  await expect(page.locator("header details")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /أهلاً/ })).toBeVisible();
  expect(await signsIn(email, PASSWORD)).toBe(true);
});

test("someone who signed up with my address first does not keep their password @mobile", async ({ page }) => {
  for (const reload of [false, true]) {
    const email = newEmail();
    expect((await anonymous().auth.signUp({ email, password: "Stranger123" })).error).toBeNull();
    const first = await signupCode(email);
    sql(`update auth.users set confirmation_sent_at = now() - interval '5 minutes' where email = '${email}'`);
    await page.context().clearCookies();
    await page.goto("/signup");
    await register(page, email, "Mine12345");
    const mine = await signupCode(email, first);
    if (reload) {
      await page.reload();
      await page.getByLabel("كلمة المرور لحسابك").fill("Mine12345");
    }
    await enterCode(page, mine);
    await page.waitForURL("**/dashboard");
    await expect(page.locator("header details")).toBeVisible();
    expect(await signsIn(email, "Stranger123")).toBe(false);
    expect(await signsIn(email, "Mine12345")).toBe(true);
  }
});

test("wrong, expired, used, replaced and other people's codes are refused @mobile", async ({ page, browser }) => {
  const [email, neighbour] = [newEmail(), newEmail()];
  await page.goto("/signup");
  await register(page, neighbour);
  const theirs = await signupCode(neighbour);
  await page.getByRole("button", { name: "تغيير البريد" }).click();
  await register(page, email);
  const code = await signupCode(email);
  await enterCode(page, theirs);
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");
  sql(`update auth.users set confirmation_sent_at = now() - interval '61 minutes' where email = '${email}'`);
  await enterCode(page, code);
  await expect(page.getByRole("button", { name: "متابعة" })).toBeEnabled();
  await expect(alert(page)).toContainText("غير صحيح أو انتهت");

  // Later, on another device: signing in leads to the code, and a new one can be sent at once.
  const phone = await (await browser.newContext({ locale: "ar-KW" })).newPage();
  await phone.goto("/login?next=/search");
  await phone.getByLabel("البريد الإلكتروني").fill(email);
  await phone.getByLabel("كلمة المرور").fill(PASSWORD);
  await phone.getByRole("button", { name: "دخول", exact: true }).click();
  await phone.getByRole("button", { name: "إرسال رمز جديد" }).click();
  await expect(phone.getByText("أرسلنا رسالة جديدة")).toBeVisible();
  const fresh = await signupCode(email, code);
  await enterCode(phone, code);
  await expect(alert(phone)).toContainText("غير صحيح أو انتهت");
  await enterCode(phone, fresh);
  await phone.waitForURL("**/search");
  await expect(phone.locator("header details")).toBeVisible();
  await phone.context().close();

  for (let i = 0; i < 3; i++) {
    await expect(page.getByRole("button", { name: "متابعة" })).toBeEnabled();
    const answered = page.waitForResponse(/\/auth\/v1\/verify/);
    await enterCode(page, fresh);
    expect((await answered).status()).toBe(403);
  }
  await expect(alert(page)).toContainText("اطلب رمزاً جديداً");
  await expect(page.getByRole("button", { name: "متابعة" })).toBeDisabled();
});

test("an address that has an account looks like a new one, and stays untouched @mobile", async ({ page }) => {
  const user = await createUser("code");
  const seen: string[] = [];
  for (const email of [user.email, newEmail()]) {
    await page.goto("/signup");
    if (seen.length) await page.getByRole("button", { name: "تغيير البريد" }).click();
    await register(page, email, "Other12345");
    await enterCode(page, "12345678");
    await expect(alert(page)).toContainText("غير صحيح أو انتهت");
    seen.push((await page.locator("main").innerText()).replace(email, "@").replace(/\d+/g, "#"));
  }
  expect(seen[0]).toBe(seen[1]);
  expect(await signsIn(user.email, PASSWORD)).toBe(true);
  expect(await signsIn(user.email, "Other12345")).toBe(false);
  await signIn(page, user);
});

test("links in messages already sent still activate the account, once @mobile", async ({ page, browser }) => {
  const email = newEmail();
  await page.goto("/signup?next=/search");
  await register(page, email);
  await signupCode(email);
  const link = `/auth/confirm?token_hash=${sql(`select confirmation_token from auth.users where email = '${email}'`)}&type=email&next=/dashboard`;
  await page.goto(link);
  await page.waitForURL("**/search");
  await expect(page.locator("header details")).toBeVisible();
  const phone = await (await browser.newContext({ locale: "ar-KW" })).newPage();
  await phone.goto(link);
  await expect(alert(phone)).toContainText("انتهت صلاحية الرابط");
  await phone.context().close();
});

test("forgetting the password before activating works too", async ({ page }) => {
  const email = newEmail();
  await service.auth.admin.createUser({ email, password: "Forgotten1", email_confirm: false });
  await page.goto("/forgot-password");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByRole("button", { name: "إرسال الرمز" }).click();
  await enterCode(page, await recoveryCode(email));
  await page.waitForURL("**/reset-password");
  expect(account(email)).toBe("true");
});

test.describe("refusals from the mail side", () => {
  test.use({ expectedError: /status of (429|500)/ });

  test("English, asking twice, and limits @mobile", async ({ page }) => {
    const email = newEmail();
    await page.goto("/en/signup");
    const send = async () => {
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(PASSWORD);
      await page.getByRole("button", { name: "Create account" }).click();
    };
    // Nothing was created, so the form says so and stays.
    await page.route("**/auth/v1/signup*", (route) => route.fulfill({ status: 500, json: { code: 500, error_code: "unexpected_failure", msg: "Error sending confirmation email" } }), { times: 1 });
    await send();
    await expect(alert(page)).toBeVisible();
    await expect(page.getByLabel("Activation code")).toHaveCount(0);
    await send();
    await expect(page.getByLabel("Activation code")).toBeVisible();
    const code = await signupCode(email);
    // The same address again within a minute: the message already sent is enough.
    sql(`update auth.users set confirmation_sent_at = now() + interval '50 seconds' where email = '${email}'`);
    await page.getByRole("button", { name: "Change email" }).click();
    await send();
    await expect(page.getByLabel("Activation code")).toBeVisible();
    await page.route("**/auth/v1/verify*", (route) => route.fulfill({ status: 429, json: { code: 429, error_code: "over_request_rate_limit", msg: "Request rate limit reached" } }), { times: 1 });
    await enterCode(page, code);
    await expect(alert(page)).toContainText("Too many attempts");
    await enterCode(page, code);
    await page.waitForURL("**/en/dashboard");
  });
});
