import { randomUUID } from "node:crypto";
import { getT } from "@/lib/i18n/server";
import { getViewer } from "@/lib/auth";
import { describeError } from "@/lib/errors";
import { thumbPath } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 26;

// Netlify functions take about 6 MB, a third of which goes on encoding. The browser shrinks photos far below this.
const MAX_BYTES = 4_000_000;
const fail = (status: number, error: string) => Response.json({ error }, { status });
const NOT_AN_IMAGE = "الملف ليس صورة صالحة. استخدم صور JPG أو PNG أو WebP.";

/**
 * Stores one photo. It is decoded and drawn again as WebP, so whatever arrives, only pixels are kept:
 * no location, no device details, and nothing hidden inside the file.
 */
export async function POST(request: Request) {
  const t = await getT();
  const viewer = await getViewer();
  if (!viewer) return fail(401, t("انتهت الجلسة. سجّل الدخول مرة أخرى."));
  if (viewer.isBanned) return fail(403, t("حسابك موقوف."));
  if (Number(request.headers.get("content-length")) > MAX_BYTES + 10_000) return fail(413, t("الصورة كبيرة جداً. اختر صورة أصغر."));
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const bucket = form?.get("kind") === "avatar" ? "avatars" : "listing-images";
  if (!(file instanceof File)) return fail(400, NOT_AN_IMAGE);
  if (file.size > MAX_BYTES) return fail(413, t("الصورة كبيرة جداً. اختر صورة أصغر."));

  // 501 tells the browser to store the photo itself, so posting keeps working if the image library cannot start.
  const sharp = await import("sharp").then((module) => module.default, (error) => {
    console.error("sharp is unavailable", error);
    return null;
  });
  if (!sharp) return fail(501, "");

  const path = `${viewer.id}/${randomUUID()}.webp`;
  let files: { name: string; body: Buffer }[];
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000, failOn: "error" });
    const { format, width, height } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || Math.min(width, height) < 50) return fail(400, NOT_AN_IMAGE);
    const upright = image.rotate().flatten({ background: "#fff" });
    if (bucket === "avatars") {
      files = [{ name: path, body: await upright.resize(320, 320, { fit: "cover" }).webp({ quality: 80 }).toBuffer() }];
    } else {
      const fit = { fit: "inside", withoutEnlargement: true } as const;
      const [full, thumb] = await Promise.all([
        upright.clone().resize(1600, 1600, fit).webp({ quality: 80 }).toBuffer(),
        upright.clone().resize(480, 480, fit).webp({ quality: 72 }).toBuffer(),
      ]);
      files = [{ name: path, body: full }, { name: thumbPath(path), body: thumb }];
    }
  } catch {
    return fail(400, NOT_AN_IMAGE);
  }

  const supabase = await createClient();
  const names = files.map(({ name }) => name);
  const opened = await supabase.rpc("open_upload", { p_bucket: bucket, p_names: names, p_key: process.env.LOGTA_UPLOAD_KEY || undefined });
  if (opened.error) return fail(400, describeError(opened.error));
  const store = supabase.storage.from(bucket);
  // A week, not forever: photos of deleted listings should not linger in caches.
  const results = await Promise.all(files.map(({ name, body }) => store.upload(name, body, { contentType: "image/webp", cacheControl: "604800" })));
  const failed = results.find((result) => result.error)?.error;
  await Promise.all([
    supabase.rpc("close_upload", { p_names: names }),
    failed ? store.remove(names) : null,
  ]);
  if (failed) {
    console.error("Could not store a photo", failed.message);
    return fail(502, t("تعذر حفظ الصورة. حاول مرة أخرى."));
  }
  return Response.json({ path });
}
