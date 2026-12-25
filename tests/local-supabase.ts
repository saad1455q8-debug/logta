import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Status = { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string; MAILPIT_URL: string };

const raw = execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
export const status: Status = JSON.parse(raw.slice(raw.indexOf("{")));
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(status.API_URL)) throw new Error("Tests only run against a local Supabase.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = createClient(status.API_URL, status.SECRET_KEY, options);
export const anonymous = () => createClient(status.API_URL, status.PUBLISHABLE_KEY, options);

/** Runs SQL as the project owner would in the SQL editor. */
export const sql = (query: string) =>
  execFileSync("docker", ["exec", "supabase_db_logta", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-Atc", query], { encoding: "utf8" }).trim();

export const PASSWORD = "Passw0rd123";
export type TestUser = { id: string; email: string; username: string; client: SupabaseClient };

const created: string[] = [];

/** Deletes the accounts this run made, with their listings and files. */
export async function cleanUp() {
  for (const id of created) {
    await service.from("listings").delete().eq("seller_id", id);
    const bucket = service.storage.from("listing-images");
    const { data } = await bucket.list(id, { limit: 100 });
    if (data?.length) await bucket.remove(data.map((file) => `${id}/${file.name}`));
    await service.auth.admin.deleteUser(id);
  }
}

export async function createUser(name = "u"): Promise<TestUser> {
  const username = `${name}_${randomUUID().slice(0, 8)}`;
  const email = `${username}@example.com`;
  const { data, error } = await service.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true, user_metadata: { username, display_name: `مستخدم ${name}` },
  });
  if (error) throw error;
  created.push(data.user.id);
  const client = anonymous();
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, email, username, client };
}

// A 1x1 JPEG is enough: these tests check permissions, not pictures.
export const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

/** Stored by the service, as the website's own server would after checking the photo. */
export async function uploadImage(user: TestUser, folder = user.id) {
  const base = `${folder}/${randomUUID()}`;
  for (const suffix of ["", "_t"]) {
    const { error } = await service.storage.from("listing-images").upload(`${base}${suffix}.jpg`, JPEG, { contentType: "image/jpeg" });
    if (error) throw error;
  }
  return `${base}.jpg`;
}

export async function listingArgs(user: TestUser, extra: Record<string, unknown> = {}) {
  const { data: area } = await service.from("areas").select("id, governorate_id").eq("name_ar", "السالمية").single();
  const { data: category } = await service.from("categories").select("id").eq("slug", "electronics").single();
  return {
    p_id: null, p_category: category!.id, p_title: `آيفون مستعمل ${randomUUID().slice(0, 6)}`,
    p_description: "جهاز نظيف مع الكرتون والشاحن", p_price: 120.5, p_negotiable: true, p_condition: "good",
    p_governorate: area!.governorate_id, p_area: area!.id, p_whatsapp: false, p_images: [await uploadImage(user)], ...extra,
  };
}

export async function createListing(user: TestUser, extra: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await user.client.rpc("save_listing", await listingArgs(user, extra));
  if (error) throw error;
  return data;
}

export async function makeAdmin(user: TestUser) {
  const { error } = await service.from("user_accounts").update({ role: "admin" }).eq("user_id", user.id);
  if (error) throw error;
}
