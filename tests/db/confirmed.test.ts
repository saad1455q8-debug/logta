import { afterAll, expect, it } from "vitest";
import { anonymous, cleanUp, createListing, createUser, JPEG, listingArgs, sql } from "../local-supabase";

afterAll(cleanUp);

it("lets only confirmed accounts sell, even with a working session", async () => {
  const user = await createUser("conf");
  const listing = await createListing(user);
  const args = await listingArgs(user);
  const upload = () => user.client.storage.from("listing-images").upload(`${user.id}/${crypto.randomUUID()}.jpg`, JPEG, { contentType: "image/jpeg" });
  expect((await upload()).error).toBeNull();

  sql(`update auth.users set email_confirmed_at = null where id = '${user.id}'`);
  expect((await user.client.rpc("save_listing", args)).error?.message).toContain("LOGTA:unconfirmed");
  expect((await upload()).error).not.toBeNull();
  // Looking around needs no account at all.
  expect((await user.client.from("listings").select("id").eq("id", listing)).data).toHaveLength(1);
  expect((await anonymous().from("listings").select("id").eq("id", listing)).data).toHaveLength(1);
  expect((await anonymous().rpc("save_listing", args)).error).not.toBeNull();

  sql(`update auth.users set email_confirmed_at = now() where id = '${user.id}'`);
  expect((await user.client.rpc("save_listing", args)).error).toBeNull();
});
