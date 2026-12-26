import { expect, test as base, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { PASSWORD, status, type TestUser } from "../local-supabase";

/** Fails a test on any page crash, CSP violation or console error. */
export const test = base.extend<{ watch: void; expectedError: RegExp | null }>({
  /** Console errors a test causes on purpose. */
  expectedError: [null, { option: true }],
  watch: [async ({ context, expectedError }, run) => {
    const problems: string[] = [];
    context.on("weberror", (error) => problems.push(error.error().message));
    context.on("console", (message) => {
      if (message.type() === "error" && !/status of (400|401|403|404|422)/.test(message.text()) && !expectedError?.test(message.text())) problems.push(message.text());
    });
    await run();
    expect(problems).toEqual([]);
  }, { auto: true }],
});

export async function signIn(page: Page, user: Pick<TestUser, "email">, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(user.email);
  await page.getByLabel("كلمة المرور").fill(password);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await page.waitForURL("**/dashboard");
}

export async function signedInPage(browser: Browser, user: TestUser) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, user);
  return page;
}

export async function photo(name: string, color: string) {
  const buffer = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: color } }).jpeg().toBuffer();
  return { name, mimeType: "image/jpeg", buffer };
}

/** Reads the code from the newest message of its kind, and checks that the message has nothing to press or load. */
async function emailedCode(address: string, subject: string, not: string): Promise<string> {
  let code = "";
  await expect.poll(async () => {
    const found = await (await fetch(`${status.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`)).json();
    const newest = found.messages?.find((item: { Subject: string }) => item.Subject.includes(subject));
    if (!newest) return false;
    const message = await (await fetch(`${status.MAILPIT_URL}/api/v1/message/${newest.ID}`)).json();
    expect(message.HTML).not.toMatch(/<a\b|<img|https?:|href=|src=|url\(/i);
    code = />\s*(\d{8})\s*</.exec(message.HTML)?.[1] ?? "";
    expect(message.Subject).not.toContain(code);
    return !!code && code !== not;
  }, { timeout: 10_000 }).toBe(true);
  return code;
}

export const recoveryCode = (address: string, not = "") => emailedCode(address, "Your LOGTA password code", not);
export const signupCode = (address: string, not = "") => emailedCode(address, "Your LOGTA activation code", not);

/** Types an emailed code and goes on. */
export async function enterCode(page: Page, code: string) {
  await page.getByLabel(/^(رمز (الاستعادة|التفعيل)|(Recovery|Activation) code)$/).fill(code);
  await page.getByRole("button", { name: /^(متابعة|Continue)$/ }).click();
}
