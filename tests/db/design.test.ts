import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonymous, cleanUp, createListing, createUser, makeAdmin, service, sql, type TestUser } from "../local-supabase";
import { SEARCH_GROUPS } from "@/lib/search-words";

let seller: TestUser, admin: TestUser;
beforeAll(async () => {
  [seller, admin] = await Promise.all(["seller", "boss"].map(createUser));
  await makeAdmin(admin);
});
afterAll(cleanUp);

const demos = async (client = anonymous()) => (await client.from("demo_listings").select("id, key, title_ar, is_visible")).data!;
/** Runs a statement as a signed-in user and undoes it. */
const pretend = (user: TestUser, statement: string) =>
  sql(`begin; select set_config('request.jwt.claims', '{"sub":"${user.id}","role":"authenticated"}', true); set local role authenticated; ${statement}; rollback`);

it("widens a search over demo listings with the same words as one over real listings", () => {
  expect(SEARCH_GROUPS).toEqual(JSON.parse(sql("select json_agg(words order by id) from private.search_groups")));
});

describe("demo listings", () => {
  it("has three marked examples in each of the nine categories", async () => {
    const { data } = await anonymous().from("demo_listings").select("is_demo, title_en, description_en, area_id, category_id, photos");
    expect(data).toHaveLength(27);
    expect(data!.every((row) => row.is_demo && row.title_en && row.description_en && row.area_id && row.photos > 0)).toBe(true);
    const perCategory = Map.groupBy(data!, (row) => row.category_id);
    expect([...perCategory.values()].map((rows) => rows.length)).toEqual(Array(9).fill(3));
    expect(new Set(data!.map((row) => row.area_id)).size).toBeGreaterThan(20);
  });

  it("only the administration changes or deletes them", async () => {
    const [demo] = await demos();
    for (const client of [anonymous(), seller.client]) {
      await client.from("demo_listings").update({ is_visible: false }).eq("id", demo.id);
      await client.from("demo_listings").delete().eq("id", demo.id);
      expect((await client.from("demo_listings").insert({ key: "x", title_ar: "x" })).error?.code).toBe("42501");
    }
    expect(await demos()).toHaveLength(27);
    expect((await admin.client.from("demo_listings").update({ is_demo: false }).eq("id", demo.id)).error?.code).toBe("42501");

    expect((await admin.client.from("demo_listings").update({ is_visible: false }).eq("id", demo.id)).error).toBeNull();
    expect((await demos()).map((row) => row.id)).not.toContain(demo.id);
    expect((await demos(admin.client)).map((row) => row.id)).toContain(demo.id);
    await admin.client.from("demo_listings").update({ is_visible: true }).eq("id", demo.id);
    expect(await demos()).toHaveLength(27);
  });

  it("deleting every demo leaves real listings alone", async () => {
    const id = await createListing(seller);
    const result = pretend(admin, `with gone as (delete from public.demo_listings where is_demo returning 1) select 'deleted ' || count(*) from gone; select 'left ' || count(*) from public.demo_listings; select 'real ' || count(*) from public.listings where id = '${id}'`);
    expect(result).toContain("deleted 27");
    expect(result).toContain("left 0");
    expect(result).toContain("real 1");
  });

  it("stay out of search results and statistics", async () => {
    const { data: found } = await anonymous().rpc("search_page", { p_query: "تاهو 2021" });
    expect(JSON.stringify(found)).not.toContain("شفروليه تاهو 2021");
    const { data: stats, error } = await admin.client.rpc("admin_stats");
    expect(error).toBeNull();
    const { count } = await service.from("listings").select("id", { count: "exact", head: true });
    expect(Object.values(stats as Record<string, unknown>)).toContain(count);
  });
});

describe("two languages", () => {
  it("names every category, governorate, area and page in English", () => {
    for (const table of ["categories", "governorates", "areas"]) expect(sql(`select count(*) from public.${table} where coalesce(name_en, '') = ''`), table).toBe("0");
    expect(sql("select count(*) from public.site_pages where coalesce(title_en, '') = '' or coalesce(body_en, '') = ''")).toBe("0");
  });

  it("finds an Arabic listing from English words, and the reverse", async () => {
    const mark = `z${Date.now().toString(36)}`;
    const arabic = await createListing(seller, { p_title: `آيفون نظيف ${mark}` });
    const english = await createListing(seller, { p_title: `iPhone clean ${mark}` });
    for (const query of [`iphone ${mark}`, `ايفون ${mark}`, `Salmiya ${mark}`, `السالمية ${mark}`]) {
      const { data, error } = await anonymous().rpc("search_page", { p_query: query });
      expect(error).toBeNull();
      for (const id of [arabic, english]) expect(JSON.stringify(data), query).toContain(id);
    }
  });
});

it("shows daily figures to the administration only", async () => {
  expect((await anonymous().rpc("admin_trends", { p_days: 30 })).error).not.toBeNull();
  expect((await seller.client.rpc("admin_trends", { p_days: 30 })).error).not.toBeNull();
  const { data, error } = await admin.client.rpc("admin_trends", { p_days: 30 });
  expect(error).toBeNull();
  expect(JSON.stringify(data).length).toBeGreaterThan(100);
});
