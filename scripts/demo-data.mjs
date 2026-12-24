// Fills the LOCAL database with demo accounts and listings: npm run demo
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Baby, Bike, Building, Camera, Car, Dumbbell, Gamepad2, Laptop, Package, Shirt, Smartphone, Sofa, Watch } from "lucide-react";
import sharp from "sharp";

const raw = execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const status = JSON.parse(raw.slice(raw.indexOf("{")));
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(status.API_URL)) throw new Error("Demo data is for a local Supabase only.");

const options = { auth: { persistSession: false } };
const service = createClient(status.API_URL, status.SECRET_KEY, options);
const must = ({ data, error }) => { if (error) throw error; return data; };

const PASSWORD = "Demo12345";
const USERS = [["admin", "مدير تجريبي"], ["bader", "بدر العنزي"], ["noura", "نورة"], ["yousef", "يوسف"]];
const LISTINGS = [
  ["noura", "furniture", "كنبة ثلاثية بيج بحالة ممتازة", 85, "like_new", "الجابرية", Sofa, "#E4EBE7", "#456054"],
  ["bader", "vehicles", "تويوتا كامري 2019 فل كامل", 4250, "good", "العارضية", Car, "#24404F", "#F4D9A2"],
  ["yousef", "electronics", "آيفون 15 برو 256 جيجا", 215, "like_new", "السالمية", Smartphone, "#F9E9C9", "#172A36"],
  ["yousef", "electronics", "كاميرا كانون مع عدستين", 160, "good", "بيان", Camera, "#6C877B", "#F7F5F0"],
  ["noura", "kids", "عربة أطفال قابلة للطي", 25, "good", "صباح السالم", Baby, "#F4D9A2", "#172A36"],
  ["bader", "sports", "دمبلز 20 كيلو مع حامل", 18.5, "fair", "الفحيحيل", Dumbbell, "#172A36", "#F7F5F0"],
  ["yousef", "games-hobbies", "بلايستيشن 5 مع يدين وثلاث ألعاب", 120, "good", "حولي", Gamepad2, "#E4EBE7", "#172A36"],
  ["noura", "fashion", "ساعة نسائية جديدة بالكرتون", 45, "new", "الشامية", Watch, "#24404F", "#F7F5F0"],
  ["bader", "real-estate", "شقة للإيجار غرفتين وصالة", 380, null, "المهبولة", Building, "#F9E9C9", "#7A5A17"],
  ["yousef", "electronics", "لابتوب ديل للدراسة", 95, "good", "الجهراء", Laptop, "#6C877B", "#F4D9A2"],
  ["bader", "sports", "دراجة هوائية مقاس 26", 30, "fair", "القرين", Bike, "#F4D9A2", "#456054"],
  ["noura", "misc", "كراتين نقل عفش نظيفة", 0, "good", "الرميثية", Package, "#E4EBE7", "#7A5A17"],
  ["noura", "fashion", "جاكيت شتوي رجالي مقاس لارج", 12, "like_new", "كيفان", Shirt, "#F9E9C9", "#456054"],
];

async function upload(client, userId, Icon, background, ink) {
  const icon = renderToStaticMarkup(createElement(Icon, { size: 560, strokeWidth: 0.9, color: ink }));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="${background}"/><ellipse cx="600" cy="735" rx="330" ry="26" fill="${ink}" opacity=".14"/><g transform="translate(320 155)">${icon}</g></svg>`;
  const base = `${userId}/${randomUUID()}`;
  for (const [suffix, width] of [["", 1200], ["_t", 480]]) {
    const file = await sharp(Buffer.from(svg)).resize(width).webp({ quality: 85 }).toBuffer();
    must(await client.storage.from("listing-images").upload(`${base}${suffix}.webp`, file, { contentType: "image/webp" }));
  }
  return `${base}.webp`;
}

const clients = {};
for (const [name, display_name] of USERS) {
  const email = `${name}@demo.local`;
  const created = await service.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { username: `${name}_kw`, display_name } });
  if (created.error && created.error.code !== "email_exists") throw created.error;
  const client = createClient(status.API_URL, status.PUBLISHABLE_KEY, options);
  const { user } = must(await client.auth.signInWithPassword({ email, password: PASSWORD }));
  clients[name] = { client, id: user.id };
}
must(await service.from("user_accounts").update({ role: "admin" }).eq("user_id", clients.admin.id));
must(await clients.noura.client.from("profile_contacts").update({ whatsapp_phone: "96555500000", share_whatsapp: true }).eq("user_id", clients.noura.id));

const categories = must(await service.from("categories").select("id, slug"));
const areas = must(await service.from("areas").select("id, name_ar, governorate_id"));
for (const [owner, slug, title, price, condition, areaName, Icon, background, ink] of [...LISTINGS].reverse()) {
  const { client, id } = clients[owner];
  const area = areas.find((a) => a.name_ar === areaName);
  const image = await upload(client, id, Icon, background, ink);
  const { error } = await client.rpc("save_listing", {
    p_id: null, p_category: categories.find((c) => c.slug === slug).id, p_title: title,
    p_description: `${title}.\nبيانات تجريبية للعرض المحلي فقط.\nالتسليم في ${areaName}.`,
    p_price: price, p_negotiable: price > 50, p_condition: condition, p_governorate: area.governorate_id, p_area: area.id,
    p_whatsapp: owner === "noura", p_images: [image, await upload(client, id, Icon, ink, background)],
  });
  if (error) console.warn(`Skipped "${title}": ${error.message}`);
}
console.log(`Done. Sign in with admin@demo.local, bader@demo.local, noura@demo.local or yousef@demo.local. Password: ${PASSWORD}`);
