import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { anonymous, cleanUp, createListing, createUser, JPEG, listingArgs, makeAdmin, service, sql, uploadImage, type TestUser } from "../local-supabase";

let seller: TestUser, buyer: TestUser, admin: TestUser;
const DAY = 86_400_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const expireIn = async (id: string, days: number) => {
  const { error } = await service.from("listings").update({ expires_at: inDays(days) }).eq("id", id);
  if (error) throw error;
};
const expiry = async (id: string) => Date.parse((await service.from("listings").select("expires_at").eq("id", id).single()).data!.expires_at);
const kinds = async (user: TestUser) => {
  const { error } = await user.client.rpc("my_badges");
  if (error) throw error;
  return (await user.client.from("notifications").select("kind").order("id")).data!.map((row) => row.kind);
};

beforeAll(async () => {
  [seller, buyer, admin] = await Promise.all(["seller", "buyer", "boss"].map(createUser));
  await makeAdmin(admin);
  // The daily limit for new accounts has a test of its own.
  await service.from("profiles").update({ created_at: inDays(-30) }).in("id", [seller.id, buyer.id]);
});
beforeEach(() => { sql(`delete from private.rate_events where user_id = '${seller.id}'`); });
afterAll(cleanUp);

describe("posting only through save_listing", () => {
  it("refuses direct writes to listings and photos", async () => {
    const args = await listingArgs(seller);
    const row = { category_id: args.p_category, title: "بدون صور إطلاقاً", description: "تجاوز شروط النشر", price: 5, condition: "good", governorate_id: args.p_governorate, area_id: args.p_area };
    expect((await seller.client.from("listings").insert(row)).error?.code).toBe("42501");
    const id = await createListing(seller);
    expect((await seller.client.from("listings").update({ price: 1 }).eq("id", id)).error?.code).toBe("42501");
    expect((await seller.client.from("listings").update({ expires_at: "2099-01-01" }).eq("id", id)).error?.code).toBe("42501");
    expect((await seller.client.from("listing_images").delete().eq("listing_id", id)).error?.code).toBe("42501");
    expect((await seller.client.from("listing_images").insert({ listing_id: id, path: await uploadImage(seller), position: 3 })).error?.code).toBe("42501");
  });

  it("still edits through save_listing, for the owner only", async () => {
    const id = await createListing(seller);
    const args = await listingArgs(seller, { p_id: id, p_title: `معدل ${randomUUID().slice(0, 6)}` });
    expect((await seller.client.rpc("save_listing", args)).data).toBe(id);
    expect((await buyer.client.rpc("save_listing", { ...args, p_images: [await uploadImage(buyer)] })).error?.message).toContain("forbidden");
  });

  it("does not let an edit copy another listing", async () => {
    const first = await listingArgs(seller);
    await seller.client.rpc("save_listing", first);
    const second = await createListing(seller);
    const { error } = await seller.client.rpc("save_listing", { ...first, p_id: second, p_images: [await uploadImage(seller)] });
    expect(error?.message).toContain("duplicate_listing");
  });

  it("gives day-old accounts a lower daily limit", async () => {
    const fresh = await createUser("fresh");
    for (let i = 0; i < 8; i++) await createListing(fresh);
    await expect(createListing(fresh)).rejects.toMatchObject({ message: expect.stringContaining("rate_limited") });
  });
});

describe("expiry", () => {
  it("gives a new listing the configured life", async () => {
    const id = await createListing(seller);
    expect(Math.abs((await expiry(id)) - Date.now() - 30 * DAY)).toBeLessThan(60_000);
  });

  it("hides an expired listing everywhere public, with nothing running, and keeps it for its owner", async () => {
    const tag = randomUUID().slice(0, 8);
    const id = await createListing(seller, { p_title: `منتهي ${tag}` });
    const search = async () => (await anonymous().rpc("search_page", { p_query: tag })).data;
    expect(await search()).toMatchObject({ total: 1, listings: [{ id }] });
    await expireIn(id, -0.001);
    expect(await search()).toEqual({ total: 0, listings: [] });
    expect((await anonymous().rpc("search_listings", { p_query: tag })).data).toEqual([]);
    for (const client of [anonymous(), buyer.client]) {
      expect((await client.from("listings").select("id").eq("id", id)).data).toEqual([]);
      expect((await client.from("listing_images").select("id").eq("listing_id", id)).data).toEqual([]);
    }
    const { data } = await seller.client.from("listing_cards").select("state, cover_path").eq("id", id).single();
    expect(data).toMatchObject({ state: "expired", cover_path: expect.stringContaining(seller.id) });
  });

  it("closes new contact but keeps old conversations", async () => {
    const id = await createListing(seller);
    const { data: conversation } = await buyer.client.rpc("start_conversation", { p_listing: id, p_body: "متوفر؟" });
    await expireIn(id, -1);
    const late = await createUser("late");
    expect((await late.client.rpc("start_conversation", { p_listing: id, p_body: "متوفر؟" })).error?.message).toContain("not_available");
    expect((await buyer.client.from("messages").insert({ conversation_id: conversation, body: "ما زلت مهتماً" })).error).toBeNull();
    expect((await seller.client.from("messages").select("id").eq("conversation_id", conversation)).data).toHaveLength(2);
  });

  it("lets the owner delete an expired listing", async () => {
    const id = await createListing(seller);
    await expireIn(id, -1);
    expect((await seller.client.from("listings").delete().eq("id", id).select("id")).data).toEqual([{ id }]);
  });
});

describe("renewal", () => {
  it("extends an expired listing by 30 days from now, keeping everything else", async () => {
    const id = await createListing(seller);
    await service.from("listings").update({ expires_at: inDays(-10), views_count: 7, created_at: inDays(-40) }).eq("id", id);
    const before = (await service.from("listings").select("created_at, description").eq("id", id).single()).data;
    expect((await seller.client.rpc("renew_listing", { p_listing: id })).error).toBeNull();
    expect(Math.abs((await expiry(id)) - Date.now() - 30 * DAY)).toBeLessThan(60_000);
    const after = (await service.from("listings").select("created_at, description, views_count, renewed_count, listing_images(path)").eq("id", id).single()).data;
    // The same created_at means the same place in the results: renewing is not a bump.
    expect(after).toMatchObject({ ...before, views_count: 7, renewed_count: 1, listing_images: [expect.anything()] });
  });

  it("adds to the time left inside the last 3 days, once", async () => {
    const id = await createListing(seller);
    await expireIn(id, 2);
    const results = await Promise.all([1, 2, 3].map(() => seller.client.rpc("renew_listing", { p_listing: id })));
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.filter((r) => r.error?.message.includes("renew_early"))).toHaveLength(2);
    expect(Math.abs((await expiry(id)) - Date.now() - 32 * DAY)).toBeLessThan(60_000);
  });

  it("refuses early renewal, strangers, visitors, removed listings and banned sellers", async () => {
    const id = await createListing(seller);
    expect((await seller.client.rpc("renew_listing", { p_listing: id })).error?.message).toContain("renew_early");
    await expireIn(id, -1);
    expect((await buyer.client.rpc("renew_listing", { p_listing: id })).error?.message).toContain("not_renewable");
    expect((await anonymous().rpc("renew_listing", { p_listing: id })).error).not.toBeNull();
    await admin.client.rpc("admin_set_listing_removed", { p_listing: id, p_removed: true, p_reason: "مخالف" });
    expect((await seller.client.rpc("renew_listing", { p_listing: id })).error?.message).toContain("not_renewable");

    const bad = await createUser("bad");
    const other = await createListing(bad);
    await expireIn(other, -1);
    await admin.client.rpc("admin_set_ban", { p_user: bad.id, p_banned: true });
    expect((await bad.client.rpc("renew_listing", { p_listing: other })).error?.message).toContain("forbidden");
  });
});

describe("notifications", () => {
  it("warns before expiry, reports expiry and renewal, and never twice", async () => {
    const user = await createUser("notified");
    const id = await createListing(user);
    expect(await kinds(user)).toEqual([]);
    await expireIn(id, 2.5);
    await Promise.all([kinds(user), kinds(user), kinds(user)]);
    expect(await kinds(user)).toEqual(["listing_expiring"]);
    await expireIn(id, 2.5);
    sql(`update public.listings set expires_at = now() - interval '1 hour' where id = '${id}'`);
    expect((await kinds(user)).filter((k) => k === "listing_expired")).toHaveLength(1);
    await user.client.rpc("renew_listing", { p_listing: id });
    const all = await kinds(user);
    expect(all.filter((k) => k === "listing_renewed")).toHaveLength(1);
    // Renewing settles the warnings, so only the confirmation is unread.
    expect((await user.client.rpc("my_badges")).data).toEqual({ messages: 0, notifications: 1 });
  });

  it("does not warn about paused or sold listings", async () => {
    const user = await createUser("quiet");
    const id = await createListing(user);
    await user.client.from("listings").update({ status: "sold" }).eq("id", id);
    await expireIn(id, 1);
    expect(await kinds(user)).toEqual([]);
  });

  it("keeps one unread notice per conversation and clears it on reading", async () => {
    const [to, from] = await Promise.all([createUser("to"), createUser("from")]);
    const listing = await createListing(to);
    const { data: conversation } = await from.client.rpc("start_conversation", { p_listing: listing, p_body: "1" });
    for (const body of ["2", "3"]) await from.client.from("messages").insert({ conversation_id: conversation, body });
    expect((await to.client.rpc("my_badges")).data).toEqual({ messages: 1, notifications: 1 });
    expect((await from.client.rpc("my_badges")).data).toEqual({ messages: 0, notifications: 0 });
    await to.client.rpc("mark_conversation_read", { p_conversation: conversation });
    expect((await to.client.rpc("my_badges")).data).toEqual({ messages: 0, notifications: 0 });
    await from.client.from("messages").insert({ conversation_id: conversation, body: "4" });
    expect((await to.client.rpc("my_badges")).data).toEqual({ messages: 1, notifications: 1 });
  });

  it("tells the seller about a removal, with the reason", async () => {
    const user = await createUser("removed");
    const id = await createListing(user);
    await admin.client.rpc("admin_set_listing_removed", { p_listing: id, p_removed: true, p_reason: "سلعة مقلدة" });
    expect((await user.client.from("notifications").select("kind, body")).data).toEqual([{ kind: "listing_removed", body: "سلعة مقلدة" }]);
    await admin.client.rpc("admin_delete_listing", { p_listing: id });
    expect((await user.client.from("notifications").select("kind")).data).toHaveLength(2);
  });

  it("belongs to its owner alone, and nobody can write one", async () => {
    await admin.client.rpc("admin_send_notice", { p_body: "تنبيه خاص", p_user: seller.id });
    const { data } = await seller.client.from("notifications").select("id").eq("kind", "admin_notice").single();
    expect((await buyer.client.from("notifications").select().eq("id", data!.id)).data).toEqual([]);
    await buyer.client.rpc("mark_notifications_read", { p_id: data!.id });
    expect((await seller.client.from("notifications").select("read_at").eq("id", data!.id).single()).data?.read_at).toBeNull();
    await seller.client.rpc("mark_notifications_read", { p_id: data!.id });
    expect((await seller.client.from("notifications").select("read_at").eq("id", data!.id).single()).data?.read_at).not.toBeNull();
    expect((await buyer.client.from("notifications").insert({ user_id: seller.id, kind: "admin_notice", body: "وهمي" })).error?.code).toBe("42501");
    expect((await anonymous().from("notifications").select()).error).not.toBeNull();
    expect((await buyer.client.rpc("admin_send_notice", { p_body: "وهمي" })).error).not.toBeNull();
  });
});

describe("view counter", () => {
  it("counts a person once a day per listing, not the owner, not the expired", async () => {
    const id = await createListing(seller);
    const views = async () => (await service.from("listings").select("views_count").eq("id", id).single()).data!.views_count;
    for (let i = 0; i < 5; i++) await buyer.client.rpc("record_view", { p_listing: id });
    expect(await views()).toBe(1);
    for (let i = 0; i < 5; i++) await anonymous().rpc("record_view", { p_listing: id });
    expect(await views()).toBe(2);
    await seller.client.rpc("record_view", { p_listing: id });
    expect(await views()).toBe(2);
    await expireIn(id, -1);
    await admin.client.rpc("record_view", { p_listing: id });
    expect(await views()).toBe(2);
    expect(sql(`select count(*) from private.listing_views where viewer !~ '^[0-9a-f]{64}$'`)).toBe("0");
  });
});

describe("search page", () => {
  const search = async (args: Record<string, unknown>) => {
    const { data, error } = await anonymous().rpc("search_page", args);
    if (error) throw error;
    return data as { total: number; listings: { id: string; price: number }[] };
  };

  it("folds spelling, needs every word, ranks titles first, sorts and pages", async () => {
    const tag = randomUUID().slice(0, 6);
    const inTitle = await createListing(seller, { p_title: `طاولة أكل ${tag}`, p_price: 90 });
    const inText = await createListing(seller, { p_title: `غرفة كاملة ${tag}`, p_description: "معها طاولة أكل كبيرة", p_price: 20 });
    const ids = async (args: Record<string, unknown>) => (await search(args)).listings.map((l) => l.id);
    expect(await ids({ p_query: `الطاوله اكل ${tag}` })).toEqual([inTitle, inText]);
    expect(await ids({ p_query: `طاولة ${tag}`, p_sort: "newest" })).toEqual([inText, inTitle]);
    expect(await ids({ p_query: tag, p_sort: "price_asc" })).toEqual([inText, inTitle]);
    expect(await ids({ p_query: tag, p_sort: "price_desc" })).toEqual([inTitle, inText]);
    expect(await ids({ p_query: `كنبة ${tag}` })).toEqual([]);
    expect(await search({ p_query: tag, p_sort: "price_asc", p_limit: 1, p_offset: 1 })).toMatchObject({ total: 2, listings: [{ id: inTitle }] });
    expect(await ids({ p_query: tag, p_max: 50 })).toEqual([inText]);
  });

  it("never shows paused, sold, removed or hidden listings, even to their owner", async () => {
    const tag = randomUUID().slice(0, 8);
    for (const change of [{ status: "paused" }, { status: "sold" }, { status: "removed" }, { is_hidden: true }]) {
      const id = await createListing(seller, { p_title: `مخفي ${tag} ${Object.values(change)[0]}` });
      await service.from("listings").update(change).eq("id", id);
    }
    expect((await search({ p_query: tag })).total).toBe(0);
    expect((await seller.client.rpc("search_page", { p_query: tag })).data).toMatchObject({ total: 0 });
  });

  it("treats wildcards and quotes as text", async () => {
    for (const p_query of ["%", "_", "\\", "'; drop table listings; --"]) expect((await search({ p_query })).total, p_query).toBe(0);
  });
});

describe("storage", () => {
  const name = (user: TestUser) => `${user.id}/${randomUUID()}.jpg`;
  const put = async (user: TestUser, path: string) => (await user.client.storage.from("listing-images").upload(path, JPEG, { contentType: "image/jpeg" })).error;

  it("does not delete a photo a listing still uses, and deletes it afterwards", async () => {
    const id = await createListing(seller);
    const { data: image } = await seller.client.from("listing_images").select("path").eq("listing_id", id).single();
    const files = [image!.path, image!.path.replace(".jpg", "_t.jpg")];
    const bucket = seller.client.storage.from("listing-images");
    await bucket.remove(files);
    for (const file of files) expect((await service.storage.from("listing-images").exists(file)).data).toBe(true);
    await seller.client.from("listings").delete().eq("id", id);
    expect((await bucket.remove(files)).data).toHaveLength(2);
  });

  it("lists only day-old files nobody uses, per owner", async () => {
    const [mine, theirs, recent] = [await uploadImage(seller), await uploadImage(buyer), await uploadImage(seller)];
    const id = await createListing(seller);
    const { data: used } = await service.from("listing_images").select("path").eq("listing_id", id).single();
    sql(`update storage.objects set created_at = now() - interval '2 days' where name in ('${mine}', '${theirs}', '${used!.path}')`);
    expect((await seller.client.rpc("my_unused_files")).data).toEqual([{ bucket: "listing-images", name: mine }]);
    const all = (await admin.client.rpc("admin_unused_files")).data!.map((f: { name: string }) => f.name);
    expect(all).toEqual(expect.arrayContaining([mine, theirs]));
    expect(all).not.toContain(used!.path);
    expect(all).not.toContain(recent);
    expect((await buyer.client.rpc("admin_unused_files")).error).not.toBeNull();
  });

  it("stops at the storage allowance", async () => {
    const user = await createUser("hoarder");
    const path = await uploadImage(user);
    sql(`update storage.objects set metadata = metadata || '{"size": 52428800}' where name = '${path}'`);
    expect((await user.client.rpc("open_upload", { p_bucket: "listing-images", p_names: [name(user)] })).error?.message).toContain("storage_full");
    expect(await put(user, name(user))).not.toBeNull();
  });

  it("accepts only photos vouched for by the server once its key has been used", async () => {
    try {
      const key = sql("select private.new_upload_key()");
      const open = (user: TestUser, path: string, p_key?: string) => user.client.rpc("open_upload", { p_bucket: "listing-images", p_names: [path], p_key });
      // Nothing changes until the server proves it has the key.
      expect(await put(seller, name(seller))).toBeNull();
      expect((await open(seller, name(seller), "wrong")).error).toBeNull();
      expect(await put(seller, name(seller))).toBeNull();

      const path = name(seller);
      expect((await open(seller, path, key)).error).toBeNull();
      expect(await put(seller, name(seller))).not.toBeNull();
      expect(await put(buyer, path)).not.toBeNull();
      expect(await put(seller, path)).toBeNull();
      expect((await open(buyer, name(buyer), "wrong")).error?.message).toContain("forbidden");
      // After closing, the same name cannot be refilled with unchecked bytes.
      await seller.client.rpc("close_upload", { p_names: [path] });
      await seller.client.storage.from("listing-images").remove([path]);
      expect(await put(seller, path)).not.toBeNull();
    } finally {
      sql("delete from private.upload_guard");
    }
  });
});

describe("sign-up and settings", () => {
  it("creates a unique name when none is given", async () => {
    const make = async () => (await service.auth.admin.createUser({ email: `${randomUUID()}@example.com`, password: "Passw0rd123", user_metadata: { full_name: "Real Name" } })).data.user!.id;
    const ids = [await make(), await make()];
    const { data } = await service.from("profiles").select("username, display_name").in("id", ids);
    expect(new Set(data!.map((p) => p.username)).size).toBe(2);
    for (const profile of data!) expect(profile).toEqual({ username: expect.stringMatching(/^user_[0-9a-f]{10}$/), display_name: expect.stringMatching(/^مستخدم \d{4}$/) });
    for (const id of ids) await service.auth.admin.deleteUser(id);
  });

  it("lets only an admin change durations, within sane limits, and applies them", async () => {
    const change = (user: TestUser, values: Record<string, number>) => user.client.from("site_settings").update(values).eq("id", true).select("id");
    expect((await change(seller, { listing_days: 90 })).data).toEqual([]);
    expect((await change(admin, { notice_days: 30 })).error?.code).toBe("23514");
    try {
      expect((await change(admin, { listing_days: 10, renew_days: 5, notice_days: 2 })).error).toBeNull();
      const id = await createListing(seller);
      expect(Math.round(((await expiry(id)) - Date.now()) / DAY)).toBe(10);
      await expireIn(id, -1);
      await seller.client.rpc("renew_listing", { p_listing: id });
      expect(Math.round(((await expiry(id)) - Date.now()) / DAY)).toBe(5);
    } finally {
      await change(admin, { listing_days: 30, renew_days: 30, notice_days: 3 });
    }
    expect((await admin.client.from("admin_log").select("action").eq("target", "site_settings").eq("admin_id", admin.id)).data!.length).toBeGreaterThan(0);
  });

  it("reports expired, expiring and renewed listings to admins", async () => {
    const stats = (await admin.client.rpc("admin_stats")).data;
    expect(stats).toMatchObject({ expired: expect.any(Number), expiring: expect.any(Number), storage_bytes: expect.any(Number), database_bytes: expect.any(Number) });
    expect(stats.renewed).toBeGreaterThan(0);
  });
});
