import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonymous, cleanUp, createListing, createUser, JPEG, listingArgs, makeAdmin, service, uploadImage, type TestUser } from "../local-supabase";

let seller: TestUser, buyer: TestUser, stranger: TestUser, admin: TestUser;
let listing: string;

beforeAll(async () => {
  [seller, buyer, stranger, admin] = await Promise.all(["seller", "buyer", "stranger", "boss"].map(createUser));
  await makeAdmin(admin);
  listing = await createListing(seller);
});

afterAll(cleanUp);

describe("accounts", () => {
  it("creates profile, account and contact rows at sign-up", async () => {
    const { data } = await seller.client.from("profiles").select("username").eq("id", seller.id).single();
    expect(data?.username).toBe(seller.username);
    const { data: account } = await seller.client.from("user_accounts").select("role, is_banned").single();
    expect(account).toEqual({ role: "user", is_banned: false });
  });

  it("does not let users promote themselves or change others", async () => {
    expect((await stranger.client.from("user_accounts").update({ role: "admin" }).eq("user_id", stranger.id)).error).not.toBeNull();
    const { data } = await stranger.client.from("profiles").update({ display_name: "مخترق" }).eq("id", seller.id).select();
    expect(data).toEqual([]);
  });

  it("hides account state and phone numbers from everyone else", async () => {
    await seller.client.from("profile_contacts").update({ whatsapp_phone: "96555512345", share_whatsapp: true }).eq("user_id", seller.id);
    expect((await stranger.client.from("profile_contacts").select()).data?.map((r) => r.user_id)).toEqual([stranger.id]);
    expect((await admin.client.from("profile_contacts").select().eq("user_id", seller.id)).data).toEqual([]);
    expect((await stranger.client.from("user_accounts").select().eq("user_id", seller.id)).data).toEqual([]);
    expect((await anonymous().from("profile_contacts").select()).error).not.toBeNull();
  });

  it("rejects reserved names and foreign avatar paths", async () => {
    const own = stranger.client.from("profiles");
    expect((await own.update({ username: "logta_support" }).eq("id", stranger.id)).error?.message).toContain("reserved_name");
    expect((await own.update({ display_name: "إدارة لُقطة" }).eq("id", stranger.id)).error?.message).toContain("reserved_name");
    expect((await own.update({ avatar_path: `${seller.id}/${crypto.randomUUID()}.jpg` }).eq("id", stranger.id)).error).not.toBeNull();
  });

  it("still signs up someone whose username is taken", async () => {
    const { data, error } = await service.auth.admin.createUser({
      email: `${crypto.randomUUID()}@example.com`, password: "Passw0rd123", user_metadata: { username: seller.username.toUpperCase() },
    });
    expect(error).toBeNull();
    const { data: profile } = await service.from("profiles").select("username").eq("id", data.user!.id).single();
    expect(profile?.username).toMatch(/^user_/);
  });

  it("lets a user delete their own account with its listings", async () => {
    const leaver = await createUser("leaver");
    const id = await createListing(leaver);
    expect((await leaver.client.rpc("delete_my_account")).error).toBeNull();
    expect((await service.from("listings").select().eq("id", id)).data).toEqual([]);
  });
});

describe("listings", () => {
  it("shows active listings to visitors", async () => {
    const { data } = await anonymous().from("listing_cards").select("id, area_name, cover_path").eq("id", listing).single();
    expect(data?.area_name).toBe("السالمية");
    expect(data?.cover_path).toContain(seller.id);
  });

  it("blocks visitors from posting", async () => {
    expect((await anonymous().rpc("save_listing", await listingArgs(seller))).error).not.toBeNull();
  });

  it("blocks others from editing or deleting", async () => {
    const args = await listingArgs(stranger, { p_id: listing });
    expect((await stranger.client.rpc("save_listing", args)).error).not.toBeNull();
    expect((await stranger.client.from("listings").delete().eq("id", listing).select()).data).toEqual([]);
  });

  it("does not let owners set protected columns", async () => {
    for (const change of [{ featured_until: "2099-01-01" }, { views_count: 9999 }, { is_hidden: false }, { seller_id: stranger.id }]) {
      expect((await seller.client.from("listings").update(change).eq("id", listing)).error?.code).toBe("42501");
    }
  });

  it("hides paused listings from others and keeps them for the owner", async () => {
    const id = await createListing(seller);
    await seller.client.from("listings").update({ status: "paused" }).eq("id", id);
    expect((await anonymous().from("listings").select("id").eq("id", id)).data).toEqual([]);
    expect((await anonymous().from("listing_images").select("id").eq("listing_id", id)).data).toEqual([]);
    expect((await seller.client.from("listings").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("validates price, area, condition, images, banned terms and duplicates", async () => {
    const attempt = async (extra: Record<string, unknown>) =>
      (await seller.client.rpc("save_listing", await listingArgs(seller, extra))).error?.message ?? "saved";
    expect(await attempt({ p_price: -1 })).toContain("price");
    const { data: jahra } = await service.from("governorates").select("id").eq("name_ar", "الجهراء").single();
    expect(await attempt({ p_governorate: jahra!.id })).toContain("foreign key");
    expect(await attempt({ p_condition: null })).toContain("condition_required");
    expect(await attempt({ p_images: [] })).toContain("invalid_image");
    expect(await attempt({ p_images: [`${seller.id}/${crypto.randomUUID()}.jpg`] })).toContain("invalid_image");
    expect(await attempt({ p_images: [await uploadImage(stranger)] })).toContain("invalid_image");
    expect(await attempt({ p_description: "ربحٌ مضمـون كل شهر بدون تعب" })).toContain("banned_term");
    const { data: existing } = await service.from("listings").select("title, price").eq("id", listing).single();
    expect(await attempt({ p_title: existing!.title, p_price: existing!.price })).toContain("duplicate_listing");
  });

  it("drops the condition where the category has none", async () => {
    const { data: category } = await service.from("categories").select("id").eq("slug", "real-estate").single();
    const id = await createListing(seller, { p_category: category!.id, p_title: "شقة للإيجار في السالمية" });
    expect((await service.from("listings").select("condition").eq("id", id).single()).data?.condition).toBeNull();
  });

  it("limits listings per day even when old ones are deleted", async () => {
    const spammer = await createUser("spammer");
    let error: string | undefined;
    for (let i = 0; i < 16 && !error; i++) {
      const result = await spammer.client.rpc("save_listing", await listingArgs(spammer));
      error = result.error?.message;
      if (result.data) await spammer.client.from("listings").delete().eq("id", result.data);
    }
    expect(error).toContain("rate_limited");
  });
});

describe("search", () => {
  const find = async (args: Record<string, unknown>) => {
    const { data, error } = await anonymous().rpc("search_listings", args);
    if (error) throw error;
    return (data as { id: string }[]).map((r) => r.id);
  };

  it("matches Arabic spelling variants, all words, and filters", async () => {
    const tag = Math.random().toString(36).slice(2, 8);
    const id = await createListing(seller, { p_title: `طاولة أكل خشبيّة ${tag}`, p_price: 75 });
    expect(await find({ p_query: `طاوله اكل ${tag}` })).toEqual([id]);
    expect(await find({ p_query: `الطاولة ${tag}` })).toEqual([id]);
    expect(await find({ p_query: `كرسي ${tag}` })).toEqual([]);
    expect(await find({ p_query: tag, p_min: 70, p_max: 80 })).toEqual([id]);
    expect(await find({ p_query: tag, p_min: 76 })).toEqual([]);
    expect(await find({ p_query: tag, p_condition: "new" })).toEqual([]);
  });

  it("treats wildcard characters as plain text", async () => {
    expect(await find({ p_query: "%" })).toEqual([]);
    expect(await find({ p_query: "'; drop table listings; --" })).toEqual([]);
  });
});

describe("storage", () => {
  it("accepts only images in the user's own folder", async () => {
    const bucket = stranger.client.storage.from("listing-images");
    const upload = async (path: string, contentType = "image/jpeg") => (await bucket.upload(path, JPEG, { contentType })).error;
    expect(await upload(`${seller.id}/${crypto.randomUUID()}.jpg`)).not.toBeNull();
    expect(await upload(`${stranger.id}/page.html`, "text/html")).not.toBeNull();
    expect(await upload(`${stranger.id}/${crypto.randomUUID()}.jpg`, "image/svg+xml")).not.toBeNull();
    expect(await upload(`${stranger.id}/${crypto.randomUUID()}.jpg`)).toBeNull();
    expect((await anonymous().storage.from("listing-images").upload(`${stranger.id}/${crypto.randomUUID()}.jpg`, JPEG, { contentType: "image/jpeg" })).error).not.toBeNull();
  });

  it("does not delete someone else's files", async () => {
    const path = await uploadImage(seller);
    await stranger.client.storage.from("listing-images").remove([path]);
    const { data } = await service.storage.from("listing-images").exists(path);
    expect(data).toBe(true);
  });
});

describe("messaging", () => {
  let conversation: string;
  beforeAll(async () => {
    const { data, error } = await buyer.client.rpc("start_conversation", { p_listing: listing, p_body: "هل متوفر؟" });
    if (error) throw error;
    conversation = data;
  });

  it("delivers to the seller and tracks unread state", async () => {
    expect((await seller.client.rpc("unread_conversations")).data).toBe(1);
    expect((await seller.client.rpc("my_conversations")).data?.[0]).toMatchObject({ id: conversation, other_id: buyer.id, unread: true });
    await seller.client.rpc("mark_conversation_read", { p_conversation: conversation });
    expect((await seller.client.rpc("unread_conversations")).data).toBe(0);
  });

  it("reuses the same conversation", async () => {
    const { data } = await buyer.client.rpc("start_conversation", { p_listing: listing, p_body: "كم آخر سعر؟" });
    expect(data).toBe(conversation);
  });

  it("keeps outsiders, visitors and admins out", async () => {
    for (const user of [stranger, admin]) {
      expect((await user.client.from("conversations").select().eq("id", conversation)).data).toEqual([]);
      expect((await user.client.from("messages").select().eq("conversation_id", conversation)).data).toEqual([]);
      expect((await user.client.from("messages").insert({ conversation_id: conversation, body: "تطفل" })).error).not.toBeNull();
    }
    expect((await anonymous().from("messages").select()).error).not.toBeNull();
  });

  it("does not let a user pose as another sender or edit messages", async () => {
    expect((await buyer.client.from("messages").insert({ conversation_id: conversation, body: "x", sender_id: seller.id })).error).not.toBeNull();
    expect((await buyer.client.from("messages").update({ body: "y" }).eq("conversation_id", conversation)).error).not.toBeNull();
  });

  it("refuses to message your own listing", async () => {
    expect((await seller.client.rpc("start_conversation", { p_listing: listing, p_body: "أنا" })).error?.message).toContain("own_listing");
  });

  it("stops messages after a block, in both directions", async () => {
    const other = await createUser("blocked");
    const { data: id } = await other.client.rpc("start_conversation", { p_listing: listing, p_body: "السلام عليكم" });
    await seller.client.from("blocks").insert({ blocked_id: other.id });
    expect((await other.client.from("messages").insert({ conversation_id: id, body: "رد علي" })).error).not.toBeNull();
    expect((await other.client.rpc("start_conversation", { p_listing: listing, p_body: "رد علي" })).error?.message).toContain("blocked");
    expect((await seller.client.from("messages").insert({ conversation_id: id, body: "لا" })).error).not.toBeNull();
  });

  it("limits message floods", async () => {
    const flooder = await createUser("flooder");
    const { data: id } = await flooder.client.rpc("start_conversation", { p_listing: listing, p_body: "1" });
    let error: string | undefined;
    for (let i = 0; i < 25 && !error; i++) error = (await flooder.client.from("messages").insert({ conversation_id: id, body: `${i}` })).error?.message;
    expect(error).toContain("rate_limited");
  });

  it("pushes new messages in realtime to participants only", async () => {
    const received: Record<string, string[]> = { seller: [], stranger: [] };
    const listen = async (key: string, user: TestUser) => {
      await user.client.realtime.setAuth((await user.client.auth.getSession()).data.session!.access_token);
      await new Promise<void>((resolve, reject) => {
        user.client.channel(`test-${key}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation}` },
            (event) => received[key].push(event.new.body as string))
          .on("system", {}, (event: { status: string }) => event.status === "ok" && resolve())
          .subscribe((state, error) => error && reject(error));
      });
    };
    await Promise.all([listen("seller", seller), listen("stranger", stranger)]);
    await buyer.client.from("messages").insert({ conversation_id: conversation, body: "رسالة فورية" });
    await expect.poll(() => received.seller, { timeout: 8000 }).toEqual(["رسالة فورية"]);
    expect(received.stranger).toEqual([]);
    await Promise.all([seller.client.removeAllChannels(), stranger.client.removeAllChannels()]);
  });
});

describe("whatsapp", () => {
  it("needs seller consent on both the account and the listing, and a signed-in user", async () => {
    const other = await createUser("wa");
    const id = await createListing(other, { p_whatsapp: true });
    expect((await anonymous().rpc("listing_has_whatsapp", { p_listing: id })).data).toBe(false);
    await other.client.from("profile_contacts").update({ whatsapp_phone: "96566612345", share_whatsapp: true }).eq("user_id", other.id);
    expect((await anonymous().rpc("listing_has_whatsapp", { p_listing: id })).data).toBe(true);
    expect((await anonymous().rpc("get_seller_whatsapp", { p_listing: id })).error).not.toBeNull();
    expect((await buyer.client.rpc("get_seller_whatsapp", { p_listing: id })).data).toBe("96566612345");
    // This seller shares a number, but not on this listing.
    expect((await buyer.client.rpc("get_seller_whatsapp", { p_listing: listing })).error?.message).toContain("not_available");
  });

  it("accepts Kuwaiti mobile numbers only", async () => {
    expect((await buyer.client.from("profile_contacts").update({ whatsapp_phone: "966512345678" }).eq("user_id", buyer.id)).error).not.toBeNull();
  });
});

describe("administration", () => {
  it("refuses every admin function to normal users and visitors", async () => {
    const calls: [string, Record<string, unknown>][] = [
      ["admin_stats", {}], ["admin_list_users", {}], ["admin_set_ban", { p_user: seller.id, p_banned: true }],
      ["admin_set_listing_removed", { p_listing: listing, p_removed: true }], ["admin_delete_listing", { p_listing: listing }],
      ["admin_set_featured", { p_listing: listing, p_days: 7 }], ["admin_close_report", { p_report: 1, p_status: "resolved" }],
    ];
    for (const [name, args] of calls) {
      expect((await stranger.client.rpc(name, args)).error, name).not.toBeNull();
      expect((await anonymous().rpc(name, args)).error, name).not.toBeNull();
    }
    expect((await stranger.client.from("categories").insert({ slug: "hack", name_ar: "اختراق" })).error).not.toBeNull();
    expect((await stranger.client.from("site_settings").update({ announcement: "x" }).eq("id", true).select()).data).toEqual([]);
    for (const table of ["banned_terms", "admin_log", "reports"]) {
      expect((await stranger.client.from(table).select()).data, table).toEqual([]);
    }
  });

  it("removes and restores a listing, and the owner cannot undo a removal", async () => {
    const id = await createListing(seller);
    expect((await admin.client.rpc("admin_set_listing_removed", { p_listing: id, p_removed: true, p_reason: "مخالف" })).error).toBeNull();
    expect((await anonymous().from("listings").select("id").eq("id", id)).data).toEqual([]);
    expect((await seller.client.from("listings").select("removal_reason").eq("id", id).single()).data?.removal_reason).toBe("مخالف");
    expect((await seller.client.from("listings").update({ status: "active" }).eq("id", id).select()).data).toEqual([]);
    expect((await admin.client.rpc("admin_set_listing_removed", { p_listing: id, p_removed: false })).error).toBeNull();
    expect((await anonymous().from("listings").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("bans a user everywhere and restores them", async () => {
    const bad = await createUser("bad");
    const id = await createListing(bad);
    expect((await admin.client.rpc("admin_set_ban", { p_user: bad.id, p_banned: true, p_reason: "احتيال" })).error).toBeNull();
    expect((await anonymous().from("listings").select("id").eq("id", id)).data).toEqual([]);
    expect((await bad.client.rpc("start_conversation", { p_listing: listing, p_body: "مرحبا" })).error).not.toBeNull();
    expect((await bad.client.from("listings").update({ status: "sold" }).eq("id", id).select()).data).toEqual([]);
    await expect(createListing(bad)).rejects.toBeTruthy();
    expect((await bad.client.rpc("delete_my_account")).error).not.toBeNull();
    await admin.client.rpc("admin_set_ban", { p_user: bad.id, p_banned: false });
    expect((await anonymous().from("listings").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("does not ban admins", async () => {
    expect((await admin.client.rpc("admin_set_ban", { p_user: admin.id, p_banned: true })).error).not.toBeNull();
  });

  it("handles reports and logs the actions", async () => {
    expect((await buyer.client.from("reports").insert({ listing_id: listing, reason: "fraud", details: "سعر مشبوه" })).error).toBeNull();
    expect((await buyer.client.from("reports").insert({ listing_id: listing, reason: "fraud" })).error?.code).toBe("23505");
    expect((await seller.client.from("reports").insert({ listing_id: listing, reason: "other" })).error).not.toBeNull();
    const { data: report } = await admin.client.from("reports").select().eq("listing_id", listing).single();
    expect(report).toMatchObject({ reported_user_id: seller.id, status: "open" });
    expect((await admin.client.rpc("admin_close_report", { p_report: report!.id, p_status: "dismissed" })).error).toBeNull();
    const { data: log } = await admin.client.from("admin_log").select("action").eq("admin_id", admin.id);
    expect(log?.map((r) => r.action)).toEqual(expect.arrayContaining(["ban_user", "remove_listing", "close_report"]));
  });

  it("features a listing for a set time", async () => {
    await admin.client.rpc("admin_set_featured", { p_listing: listing, p_days: 7 });
    expect((await anonymous().from("listing_cards").select("is_featured").eq("id", listing).single()).data?.is_featured).toBe(true);
    expect((await admin.client.rpc("admin_stats")).data).toMatchObject({ banned: expect.any(Number), by_category: expect.any(Array) });
    expect((await admin.client.rpc("admin_list_users", { p_query: seller.email })).data?.[0].email).toBe(seller.email);
  });
});
