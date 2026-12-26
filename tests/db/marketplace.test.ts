import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonymous, cleanUp, createListing, createUser, listingArgs, makeAdmin, service, sql, type TestUser } from "../local-supabase";

const code = (error: { message: string } | null) => /LOGTA:(\w+)/.exec(error?.message ?? "")?.[1] ?? error?.message ?? "none";
const offer = (user: TestUser, listing: string, amount: number) => user.client.rpc("make_offer", { p_listing: listing, p_amount: amount });
const answer = (user: TestUser, id: string, what: string, amount?: number) => user.client.rpc("answer_offer", { p_offer: id, p_answer: what, p_amount: amount });
const notices = async (user: TestUser) => (await user.client.from("notifications").select("kind, title, body, amount, link, listing_id, read_at").order("id")).data!;
const kinds = async (user: TestUser) => (await notices(user)).map((n) => n.kind);
const aged = (user: TestUser) => sql(`update public.profiles set created_at = now() - interval '5 days' where id = '${user.id}'`);
const recheck = (user: TestUser) => { sql(`delete from private.alert_checks where user_id = '${user.id}'`); return user.client.rpc("my_status"); };

/** Offer, accept, both confirm. */
async function deal(seller: TestUser, buyer: TestUser, price = 100) {
  const listing = await createListing(seller, { p_price: price });
  const { data: id } = await offer(buyer, listing, price * 0.9);
  expect((await answer(seller, id!, "accept")).error).toBeNull();
  const { data } = await seller.client.from("deals").select("id").eq("listing_id", listing).single();
  return { listing, deal: data!.id };
}
async function completed(seller: TestUser, buyer: TestUser) {
  const made = await deal(seller, buyer);
  expect((await buyer.client.rpc("confirm_deal", { p_deal: made.deal })).error).toBeNull();
  expect((await seller.client.rpc("confirm_deal", { p_deal: made.deal })).error).toBeNull();
  return made;
}

afterAll(cleanUp);

describe("offers", () => {
  let seller: TestUser, buyer: TestUser, other: TestUser;
  beforeAll(async () => {
    [seller, buyer, other] = await Promise.all([createUser("of_s"), createUser("of_b"), createUser("of_o")]);
    for (const user of [seller, buyer, other]) aged(user);
  });

  it("goes back and forth to an agreement, and tells each side", async () => {
    const listing = await createListing(seller, { p_price: 100 });
    const { data: first } = await offer(buyer, listing, 70);
    expect(await kinds(seller)).toContain("offer_received");
    expect((await answer(seller, first!, "counter", 90)).error).toBeNull();
    expect(await kinds(buyer)).toContain("offer_countered");
    const pending = async () => (await buyer.client.from("offers").select("id, amount, by_seller").eq("listing_id", listing).eq("status", "pending").single()).data!;
    const second = await pending();
    expect(second).toMatchObject({ amount: 90, by_seller: true });
    expect(code((await answer(buyer, second.id, "counter", 95)).error)).toBe("counter_high");
    expect(code((await answer(buyer, second.id, "counter", 65)).error)).toBe("offer_not_higher");
    expect((await answer(buyer, second.id, "counter", 80)).error).toBeNull();
    expect((await answer(seller, (await pending()).id, "accept")).error).toBeNull();
    expect((await notices(buyer)).at(-1)).toMatchObject({ kind: "offer_accepted", amount: 80 });
    expect((await buyer.client.from("deals").select("price").eq("listing_id", listing).single()).data!.price).toBe(80);
    // A chat is ready for both, and nobody else can take the item meanwhile.
    expect((await buyer.client.from("conversations").select("id").eq("listing_id", listing)).data).toHaveLength(1);
    expect(code((await offer(other, listing, 99)).error)).toBe("offer_taken");
    expect((await anonymous().rpc("listing_taken", { p_listing: listing })).data).toBe(true);
  });

  it("refuses silly, repeated and impossible offers", async () => {
    const listing = await createListing(seller, { p_price: 200 });
    expect(code((await offer(seller, listing, 150)).error)).toBe("own_offer");
    expect(code((await offer(buyer, listing, 59)).error)).toBe("offer_too_low");
    expect(code((await offer(buyer, listing, 201)).error)).toBe("offer_too_high");
    expect((await anonymous().rpc("make_offer", { p_listing: listing, p_amount: 150 })).error).not.toBeNull();
    for (const amount of [100, 110, 120]) {
      const { data: id, error } = await offer(buyer, listing, amount);
      expect(error).toBeNull();
      expect(code((await offer(buyer, listing, amount + 1)).error)).toBe("offer_pending");
      expect((await answer(seller, id!, "reject")).error).toBeNull();
      if (amount < 120) expect(code((await offer(buyer, listing, amount)).error)).toBe("offer_not_higher");
    }
    expect(code((await offer(buyer, listing, 130)).error)).toBe("offer_limit");
    expect(code((await offer(buyer, await createListing(seller, { p_negotiable: false }), 100)).error)).toBe("offer_fixed_price");
    expect(code((await offer(buyer, await createListing(seller, { p_price: 0 }), 1)).error)).toBe("offer_fixed_price");
  });

  it("limits how many offers a new account sends in a day", async () => {
    const fresh = await createUser("of_new");
    const listings = [];
    const shop = await createUser("of_shop");
    for (let i = 0; i < 6; i++) listings.push(await createListing(shop, { p_price: 100 + i }));
    for (const listing of listings.slice(0, 5)) expect((await offer(fresh, listing, 90)).error).toBeNull();
    expect(code((await offer(fresh, listings[5], 90)).error)).toBe("rate_limited");
  });

  it("keeps each side to its own answers, and outsiders out", async () => {
    const listing = await createListing(seller, { p_price: 300 });
    const { data: id } = await offer(buyer, listing, 250);
    expect(code((await answer(buyer, id!, "accept")).error)).toBe("forbidden");
    expect(code((await answer(seller, id!, "withdraw")).error)).toBe("forbidden");
    expect(code((await answer(other, id!, "accept")).error)).toBe("forbidden");
    expect((await other.client.from("offers").select().eq("id", id!)).data).toEqual([]);
    expect((await anonymous().from("offers").select()).error).not.toBeNull();
    expect((await buyer.client.from("offers").update({ amount: 1 }).eq("id", id!)).error).not.toBeNull();
    expect((await buyer.client.from("offers").insert({ listing_id: listing, buyer_id: buyer.id, seller_id: seller.id, by_seller: false, amount: 5 })).error).not.toBeNull();
    expect((await buyer.client.from("deals").insert({ listing_title: "x", buyer_id: buyer.id, seller_id: seller.id, price: 5 })).error).not.toBeNull();
    expect((await answer(buyer, id!, "withdraw")).error).toBeNull();
    expect(code((await answer(seller, id!, "accept")).error)).toBe("not_available");
  });

  it("only one of two buyers can be accepted", async () => {
    const listing = await createListing(seller, { p_price: 400 });
    const [a, b] = [(await offer(buyer, listing, 350)).data!, (await offer(other, listing, 360)).data!];
    const results = await Promise.all([answer(seller, a, "accept"), answer(seller, b, "accept")]);
    expect(results.map((r) => code(r.error)).sort()).toEqual(["none", "offer_taken"]);
  });

  it("closes when it runs out, the price falls below it, the listing goes or someone is blocked or banned", async () => {
    const status = (id: string) => sql(`select status from public.offers where id = '${id}'`);
    const args = await listingArgs(seller, { p_price: 500 });
    const listing = (await seller.client.rpc("save_listing", args)).data!;
    const { data: old } = await offer(buyer, listing, 450);
    sql(`update public.offers set expires_at = now() - interval '1 minute' where id = '${old}'`);
    expect(code((await answer(seller, old!, "accept")).error)).toBe("not_available");
    const { data: next } = await offer(buyer, listing, 460);
    expect(status(old!)).toBe("expired");
    await seller.client.rpc("save_listing", { ...args, p_id: listing, p_price: 440 });
    expect(status(next!)).toBe("cancelled");
    const { data: last } = await offer(buyer, listing, 430);
    await seller.client.from("listings").update({ status: "paused" }).eq("id", listing);
    expect(status(last!)).toBe("cancelled");
    expect((await notices(buyer)).filter((n) => n.kind === "offer_closed")).toHaveLength(2);

    const [foe, bad] = await Promise.all([createUser("of_foe"), createUser("of_bad")]);
    const another = await createListing(seller, { p_price: 510 });
    const fromFoe = (await offer(foe, another, 400)).data!, fromBad = (await offer(bad, another, 400)).data!;
    await seller.client.from("blocks").insert({ blocked_id: foe.id });
    expect(status(fromFoe)).toBe("cancelled");
    expect(code((await offer(foe, another, 410)).error)).toBe("blocked");
    sql(`update public.user_accounts set is_banned = true where user_id = '${bad.id}'`);
    expect(status(fromBad)).toBe("cancelled");
    expect(code((await offer(bad, another, 420)).error)).toBe("forbidden");
  });
});

describe("deals and reviews", () => {
  let seller: TestUser, buyer: TestUser, admin: TestUser;
  const review = (user: TestUser, id: string, rating = 5, comment = "بائع محترم") => user.client.rpc("add_review", { p_deal: id, p_rating: rating, p_comment: comment });
  beforeAll(async () => {
    [seller, buyer, admin] = await Promise.all([createUser("rv_s"), createUser("rv_b"), createUser("rv_a")]);
    await makeAdmin(admin);
    for (const user of [seller, buyer]) aged(user);
  });

  it("needs both sides, then allows one review by the buyer", async () => {
    const made = await deal(seller, buyer);
    expect(code((await review(buyer, made.deal)).error)).toBe("review_unconfirmed");
    await buyer.client.rpc("confirm_deal", { p_deal: made.deal });
    await buyer.client.rpc("confirm_deal", { p_deal: made.deal });
    // Pressing twice asks the seller once, and does not stand in for the seller.
    expect((await kinds(seller)).filter((kind) => kind === "deal_confirm")).toHaveLength(1);
    expect(code((await review(buyer, made.deal)).error)).toBe("review_unconfirmed");
    await seller.client.rpc("confirm_deal", { p_deal: made.deal });
    expect(sql(`select status from public.listings where id = '${made.listing}'`)).toBe("sold");
    expect(code((await buyer.client.rpc("cancel_deal", { p_deal: made.deal })).error)).toBe("not_available");
    expect(code((await review(seller, made.deal)).error)).toBe("review_unconfirmed");
    expect((await review(buyer, made.deal, 9)).error).not.toBeNull();
    expect((await review(buyer, made.deal, 4)).error).toBeNull();
    expect(code((await review(buyer, made.deal)).error)).toBe("review_done");
    expect((await notices(seller)).at(-1)).toMatchObject({ kind: "review_received", amount: 4 });
    expect((await anonymous().from("seller_ratings").select().eq("seller_id", seller.id).single()).data).toMatchObject({ average: 4, total: 1 });
    // A visitor sees the review, but not which deal it came from.
    expect((await anonymous().from("reviews").select("rating, comment").eq("seller_id", seller.id)).data).toHaveLength(1);
    expect((await anonymous().from("reviews").select("deal_id")).error).not.toBeNull();
  });

  it("does not count the same buyer again within a month, nor a day-old account, nor one phone behind both", async () => {
    const again = await completed(seller, buyer);
    expect(code((await review(buyer, again.deal)).error)).toBe("review_repeat");

    const fresh = await createUser("rv_new");
    const first = await completed(seller, fresh);
    expect(code((await review(fresh, first.deal)).error)).toBe("review_new_account");
    aged(fresh);
    await service.from("profile_contacts").update({ whatsapp_phone: "96555512345" }).in("user_id", [fresh.id, seller.id]);
    expect(code((await review(fresh, first.deal)).error)).toBe("review_same_person");
  });

  it("cannot be written directly, or against someone else's deal", async () => {
    const made = await completed(await createUser("rv_s2"), buyer);
    expect(code((await review(seller, made.deal)).error)).toBe("review_unconfirmed");
    const row = { deal_id: made.deal, seller_id: seller.id, reviewer_id: buyer.id, rating: 5 };
    expect((await buyer.client.from("reviews").insert(row)).error).not.toBeNull();
    expect((await seller.client.from("reviews").delete().eq("seller_id", seller.id)).error).not.toBeNull();
    expect((await buyer.client.from("deals").update({ completed_at: new Date().toISOString() }).eq("id", made.deal)).error).not.toBeNull();
  });

  it("accepts a sale agreed in the chat only after both have written", async () => {
    const listing = await createListing(seller, { p_price: 77 });
    const { data: chat } = await buyer.client.rpc("start_conversation", { p_listing: listing, p_body: "متوفر؟" });
    expect(code((await seller.client.rpc("sell_to_buyer", { p_conversation: chat! })).error)).toBe("deal_no_talk");
    expect(code((await buyer.client.rpc("sell_to_buyer", { p_conversation: chat! })).error)).toBe("forbidden");
    await seller.client.from("messages").insert({ conversation_id: chat!, body: "نعم" });
    const { data: id, error } = await seller.client.rpc("sell_to_buyer", { p_conversation: chat! });
    expect(error).toBeNull();
    expect((await buyer.client.from("deals").select("completed_at, seller_confirmed_at").eq("id", id!).single()).data).toMatchObject({ completed_at: null });
    expect((await buyer.client.rpc("cancel_deal", { p_deal: id! })).error).toBeNull();
    expect((await notices(seller)).at(-1)).toMatchObject({ kind: "offer_closed", body: "deal" });
  });

  it("can be reported, hidden by the administration, and disappears with a banned author", async () => {
    const { data: row } = await seller.client.from("reviews").select("id").eq("seller_id", seller.id).single();
    expect((await seller.client.from("reports").insert({ review_id: row!.id, reason: "offensive" })).error).toBeNull();
    // A report about the person stays possible beside one about the review.
    expect((await seller.client.from("reports").insert({ reported_user_id: buyer.id, reason: "other" })).error).toBeNull();
    expect((await seller.client.from("reports").insert({ review_id: row!.id, reason: "offensive" })).error?.code).toBe("23505");
    const { data: report } = await admin.client.from("reports").select("subject, reported_user_id").eq("review_id", row!.id).single();
    expect(report).toMatchObject({ subject: "بائع محترم", reported_user_id: buyer.id });
    expect((await admin.client.rpc("admin_review_context", { p_reviews: [row!.id] })).data![0]).toMatchObject({ rating: 4, from_offer: true, author_reviews: 1 });
    expect(code((await seller.client.rpc("admin_review_context", { p_reviews: [row!.id] })).error)).toBe("forbidden");
    expect(code((await seller.client.rpc("admin_set_review_hidden", { p_review: row!.id, p_hidden: true })).error)).toBe("forbidden");
    const visible = async () => (await anonymous().from("seller_ratings").select("total").eq("seller_id", seller.id)).data!.length;
    await admin.client.rpc("admin_set_review_hidden", { p_review: row!.id, p_hidden: true });
    expect(await visible()).toBe(0);
    await admin.client.rpc("admin_set_review_hidden", { p_review: row!.id, p_hidden: false });
    expect(await visible()).toBe(1);
    await admin.client.rpc("admin_set_ban", { p_user: buyer.id, p_banned: true });
    expect(await visible()).toBe(0);
    await admin.client.rpc("admin_set_ban", { p_user: buyer.id, p_banned: false });
    expect(await visible()).toBe(1);
  });
});

describe("subcategories and their details", () => {
  let seller: TestUser;
  const sub = (category: string, slug: string) => {
    const [id, parent] = sql(`select s.id || ' ' || s.category_id from public.subcategories s join public.categories c on c.id = s.category_id where c.slug = '${category}' and s.slug = '${slug}'`).split(" ").map(Number);
    return { p_category: parent, p_subcategory: id };
  };
  beforeAll(async () => { seller = await createUser("sub_s"); });

  it("stores only details that belong, with possible values", async () => {
    const cars = sub("vehicles", "cars");
    const id = await createListing(seller, { ...cars, p_attributes: { make: "toyota", year: 2018, mileage: 90000, battery: 90 } });
    const { data } = await anonymous().from("listings").select("attributes, subcategory_id").eq("id", id).single();
    expect(data).toEqual({ attributes: { make: "toyota", year: 2018, mileage: 90000 }, subcategory_id: cars.p_subcategory });
    for (const bad of [{ year: 1800 }, { year: "2018" }, { year: 2018.5 }, { make: "spaceship" }, { make: 5 }]) {
      const { error } = await seller.client.rpc("save_listing", await listingArgs(seller, { ...cars, p_attributes: bad }));
      expect(code(error)).toBe("invalid_input");
    }
    const mixed = { ...cars, p_category: sub("furniture", "sofas").p_category };
    expect(code((await seller.client.rpc("save_listing", await listingArgs(seller, mixed))).error)).toBe("invalid_category");
  });

  it("filters by subcategory, choice and range, and ignores listings without the detail", async () => {
    const phones = sub("electronics", "phones");
    const mark = `جهاز${Date.now()}`;
    for (const [n, attributes] of [{ brand: "apple", storage: "256", battery: 95 }, { brand: "apple", storage: "128", battery: 80 }, { brand: "samsung", storage: "256" }].entries())
      await createListing(seller, { ...phones, p_title: `${mark} رقم ${n}`, p_attributes: attributes });
    await createListing(seller, { p_title: `${mark} قديم` });
    const total = async (extra: object) => ((await anonymous().rpc("search_page", { p_query: mark, ...extra })).data as { total: number }).total;
    expect(await total({})).toBe(4);
    expect(await total({ p_subcategory: phones.p_subcategory })).toBe(3);
    expect(await total({ p_attributes: { brand: "apple" } })).toBe(2);
    expect(await total({ p_attributes: { brand: "apple", battery: { min: 90 } } })).toBe(1);
    expect(await total({ p_attributes: { battery: { max: 90 } } })).toBe(1);
    // Nonsense finds nothing and breaks nothing.
    expect(await total({ p_attributes: { brand: { min: 1 } } })).toBe(0);
    expect(await total({ p_attributes: { nothing: "x" } })).toBe(0);
  });

  it("an edit from an older page keeps the details, and a new category drops them", async () => {
    const args = await listingArgs(seller, { ...sub("vehicles", "motorcycles"), p_attributes: { year: 2020 } });
    const id = (await seller.client.rpc("save_listing", args)).data!;
    const older = { ...args } as Record<string, unknown>;
    delete older.p_subcategory;
    delete older.p_attributes;
    const read = async () => (await service.from("listings").select("attributes, subcategory_id").eq("id", id).single()).data!;
    expect((await seller.client.rpc("save_listing", { ...older, p_id: id, p_price: 99 } as never)).error).toBeNull();
    expect((await read()).attributes).toEqual({ year: 2020 });
    expect((await seller.client.rpc("save_listing", { ...older, p_id: id, p_category: sub("furniture", "sofas").p_category } as never)).error).toBeNull();
    expect(await read()).toEqual({ attributes: {}, subcategory_id: null });
  });

  it("lets only the administration change the list", async () => {
    expect((await seller.client.from("subcategories").update({ name_ar: "تغيير" }).gt("id", 0).select()).data).toEqual([]);
    expect((await anonymous().from("subcategories").delete().gt("id", 0)).error).not.toBeNull();
  });
});

describe("alerts", () => {
  let seller: TestUser, fan: TestUser;
  beforeAll(async () => { [seller, fan] = await Promise.all([createUser("al_s"), createUser("al_f")]); });

  it("reports new results of a saved search once, not old, own or expired ones", async () => {
    const mark = `بحث${Date.now()}`;
    await createListing(seller, { p_title: `${mark} سابق` });
    const saved = { name: mark, query: `q=${mark}`, filters: { p_query: mark, p_max: 200 } };
    expect((await fan.client.from("saved_searches").insert(saved)).error).toBeNull();
    expect((await fan.client.from("saved_searches").insert(saved)).error?.code).toBe("23505");
    await recheck(fan);
    expect(await kinds(fan)).toEqual([]);
    await createListing(seller, { p_title: `${mark} رخيص`, p_price: 100 });
    await createListing(seller, { p_title: `${mark} غالي`, p_price: 900 });
    await createListing(fan, { p_title: `${mark} لي`, p_price: 100 });
    await recheck(fan);
    await recheck(fan);
    expect(await notices(fan)).toMatchObject([{ kind: "search_match", title: mark, amount: 1, link: `/search?q=${mark}` }]);
    await createListing(seller, { p_title: `${mark} آخر`, p_price: 101 });
    // Within two minutes the database does not look again.
    await fan.client.rpc("my_status");
    expect((await notices(fan))[0].amount).toBe(1);
    await recheck(fan);
    expect(await notices(fan)).toMatchObject([{ kind: "search_match", amount: 2 }]);
  });

  it("keeps saved searches private, few and valid", async () => {
    expect((await seller.client.from("saved_searches").select()).data).toEqual([]);
    expect(code((await fan.client.from("saved_searches").insert({ name: "خطأ", query: "q=1", filters: { p_min: "abc" } })).error)).toBe("invalid_input");
    for (let i = 0; i < 9; i++) expect((await fan.client.from("saved_searches").insert({ name: `ب${i}`, query: `min=${i + 1}`, filters: { p_min: i + 1 } })).error).toBeNull();
    expect(code((await fan.client.from("saved_searches").insert({ name: "زائد", query: "min=99", filters: { p_min: 99 } })).error)).toBe("search_limit");
    await fan.client.from("saved_searches").delete().neq("name", "");
  });

  it("tells about a real price drop, and not about raising it first", async () => {
    const args = await listingArgs(seller, { p_price: 100 });
    const id = (await seller.client.rpc("save_listing", args)).data!;
    await fan.client.from("favorites").insert({ listing_id: id });
    const price = (value: number) => seller.client.rpc("save_listing", { ...args, p_id: id, p_price: value });
    const drops = async () => { await recheck(fan); return (await notices(fan)).filter((n) => n.kind === "price_drop"); };
    await price(150); await price(100);
    expect(await drops()).toEqual([]);
    await price(99);
    expect(await drops()).toEqual([]);
    await price(80);
    expect(await drops()).toMatchObject([{ listing_id: id, amount: 80, body: "100.000" }]);
    await price(70);
    // At most once a day for one listing.
    expect(await drops()).toMatchObject([{ amount: 80 }]);
    sql(`update public.notifications set created_at = now() - interval '2 days' where kind = 'price_drop' and user_id = '${fan.id}'`);
    expect(await drops()).toMatchObject([{ amount: 70, body: "80.000" }]);
  });

  it("tells followers about new listings, and a block ends the following", async () => {
    expect((await fan.client.from("follows").insert({ seller_id: fan.id })).error).not.toBeNull();
    expect((await fan.client.from("follows").insert({ seller_id: seller.id })).error).toBeNull();
    expect((await seller.client.rpc("my_followers")).data).toBe(1);
    // The seller learns how many, not who.
    expect((await seller.client.from("follows").select()).data).toEqual([]);
    const id = await createListing(seller, { p_title: `جديد ${Date.now()}` });
    await recheck(fan);
    expect((await notices(fan)).filter((n) => n.kind === "new_listings")).toMatchObject([{ listing_id: id, amount: 1, link: `/u/${seller.username}` }]);
    await seller.client.from("blocks").insert({ blocked_id: fan.id });
    expect((await fan.client.from("follows").select()).data).toEqual([]);
    expect(code((await fan.client.from("follows").insert({ seller_id: seller.id })).error)).toBe("blocked");
  });
});

describe("feedback", () => {
  it("comes from anyone, a few times a day, and only the administration reads it", async () => {
    const [user, admin] = await Promise.all([createUser("fb_u"), createUser("fb_a")]);
    await makeAdmin(admin);
    const send = (client = user.client) => client.rpc("send_feedback", { p_ease: 4, p_liked: "سهل", p_problem: "", p_idea: "", p_device: "test" });
    expect((await send(anonymous())).error).toBeNull();
    for (let i = 0; i < 5; i++) expect((await send()).error).toBeNull();
    expect(code((await send()).error)).toBe("rate_limited");
    expect((await user.client.from("feedback").select("id")).data).toEqual([]);
    expect((await anonymous().from("feedback").select("id")).error).not.toBeNull();
    expect((await admin.client.from("feedback").select("id").eq("user_id", user.id)).data).toHaveLength(5);
    expect((await admin.client.from("feedback").select("sender")).error).not.toBeNull();
    sql("delete from public.feedback where device = 'test'");
  });
});

it("demonstration listings cannot take part in any of it", async () => {
  const { data } = await service.from("demo_listings").select("key").limit(1).single();
  const user = await createUser("demo_try");
  expect((await user.client.rpc("make_offer", { p_listing: data!.key, p_amount: 50 })).error).not.toBeNull();
  expect(sql(`select count(*) from information_schema.table_constraints t join information_schema.constraint_column_usage u using (constraint_name)
    where t.constraint_type = 'FOREIGN KEY' and u.table_name = 'demo_listings'`)).toBe("0");
});
