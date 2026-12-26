import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonymous, cleanUp, createUser, PASSWORD, sql, status, type TestUser } from "../local-supabase";

// How Supabase Auth itself treats recovery codes, whatever the website does. Speaks to it the way anyone could.
const reset = async (email: string) => {
  const client = anonymous();
  const { error } = await client.auth.resetPasswordForEmail(email);
  if (error) throw error;
};
async function code(email: string, not = "") {
  for (let i = 0; i < 40; i++) {
    const found = await (await fetch(`${status.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (found.messages?.[0]) {
      const { HTML } = await (await fetch(`${status.MAILPIT_URL}/api/v1/message/${found.messages[0].ID}`)).json();
      const digits = />\s*(\d{8})\s*</.exec(HTML)?.[1];
      if (digits && digits !== not) return digits;
    }
    await new Promise((done) => setTimeout(done, 150));
  }
  throw new Error("No code");
}
const verify = (email: string, token: string, client = anonymous()) => client.auth.verifyOtp({ email, token, type: "recovery" });
const other = (token: string) => String((Number(token) + 1) % 1e8).padStart(8, "0");

afterAll(cleanUp);

describe("recovery codes", () => {
  let one: TestUser, two: TestUser;
  beforeAll(async () => { [one, two] = await Promise.all([createUser("rc_a"), createUser("rc_b")]); });

  it("refuses wrong codes, another account's code and unknown addresses with the same answer", async () => {
    await Promise.all([reset(one.email), reset(two.email)]);
    const [first, second] = await Promise.all([code(one.email), code(two.email)]);
    const answers = await Promise.all([
      verify(one.email, other(first)), verify(two.email, first), verify(one.email, second),
      verify(`nobody_${Date.now()}@example.com`, first), verify(one.email, ""),
    ]);
    for (const { data, error } of answers) { expect(error).not.toBeNull(); expect(data.session).toBeNull(); }
    expect(new Set(answers.slice(0, 4).map(({ error }) => `${error!.status} ${error!.code} ${error!.message}`)).size).toBe(1);
    // Wrong attempts did not spoil the right one, which works once.
    const client = anonymous();
    const right = await verify(one.email, first, client);
    expect(right.data.user?.id).toBe(one.id);
    expect((await verify(one.email, first)).error?.code).toBe("otp_expired");
    expect((await client.auth.updateUser({ password: "Changed456" })).error).toBeNull();
    expect((await anonymous().auth.signInWithPassword({ email: one.email, password: PASSWORD })).error).not.toBeNull();
    expect((await anonymous().auth.signInWithPassword({ email: one.email, password: "Changed456" })).error).toBeNull();
  });

  it("replaces the code with each request, and lets it expire", async () => {
    const user = await createUser("rc_c");
    await reset(user.email);
    const old = await code(user.email);
    await new Promise((done) => setTimeout(done, 1100));
    await reset(user.email);
    const fresh = await code(user.email, old);
    expect((await verify(user.email, old)).error?.code).toBe("otp_expired");
    sql(`update auth.users set recovery_sent_at = now() - interval '61 minutes' where id = '${user.id}'`);
    expect((await verify(user.email, fresh)).error?.code).toBe("otp_expired");
  });

  it("does not store the code itself", async () => {
    const user = await createUser("rc_d");
    await reset(user.email);
    const digits = await code(user.email);
    expect(sql(`select recovery_token from auth.users where id = '${user.id}'`)).not.toContain(digits);
  });

  it("answers a request the same for unknown addresses", async () => {
    const user = await createUser("rc_e");
    const [known, unknown] = await Promise.all([user.email, `nobody_${Date.now()}@example.com`].map((email) => anonymous().auth.resetPasswordForEmail(email)));
    expect(known).toEqual(unknown);
  });

  it("refuses a new password without a session, or from an ordinary one", async () => {
    const user = await createUser("rc_f");
    expect((await anonymous().auth.updateUser({ password: "Changed456" })).error).not.toBeNull();
    expect((await user.client.auth.updateUser({ password: "Changed456" })).error?.code).toBe("current_password_required");
    expect((await anonymous().auth.signInWithPassword({ email: user.email, password: PASSWORD })).error).toBeNull();
  });
});
