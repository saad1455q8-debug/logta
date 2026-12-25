import { createClient } from "./supabase/client";
import { thumbPath } from "./format";

const MAX_INPUT_BYTES = 25 * 1024 * 1024;
export const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

export class ImageError extends Error {}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ImageError("تعذرت معالجة الصورة."))), type, quality));
}

/** Redraws the photo smaller. This also drops its metadata, including the GPS position phones embed. */
async function resize(source: ImageBitmap, maxSide: number, maxBytes: number, square = false) {
  const side = Math.min(source.width, source.height);
  const [width, height] = square ? [side, side] : [source.width, source.height];
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new ImageError("تعذرت معالجة الصورة.");
  // Transparent PNGs would turn black when saved as JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, (source.width - width) / 2, (source.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.82, 0.65, 0.45]) {
    let blob = await toBlob(canvas, "image/webp", quality);
    // Safari cannot write WebP and silently returns PNG.
    if (blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", quality);
    if (blob.size <= maxBytes) return blob;
  }
  throw new ImageError("الصورة كبيرة جداً. اختر صورة أصغر.");
}

async function decode(file: File) {
  if (!IMAGE_TYPES.split(",").includes(file.type)) throw new ImageError("استخدم صور JPG أو PNG أو WebP.");
  if (file.size > MAX_INPUT_BYTES) throw new ImageError("حجم الصورة أكبر من 25 ميجابايت.");
  return createImageBitmap(file).catch(() => { throw new ImageError("تعذر فتح الصورة. جرّب صورة أخرى."); });
}

export type PreparedPhoto = { full: Blob; thumb: Blob };

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const bitmap = await decode(file);
  try {
    const full = await resize(bitmap, 1600, 1_500_000);
    return { full, thumb: await resize(bitmap, 480, 200_000) };
  } finally {
    bitmap.close();
  }
}

const extension = (blob: Blob) => (blob.type === "image/webp" ? "webp" : "jpg");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends one photo to the site's server, trying again when the connection drops. Null means the server cannot process photos. */
async function send(blob: Blob, kind: "listing" | "avatar"): Promise<string | null> {
  for (let attempt = 1; ; attempt++) {
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", blob, `photo.${extension(blob)}`);
    const response = await fetch("/api/photos", { method: "POST", body: form, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (response?.status === 501) return null;
    const answer: { path?: string; error?: string } = await response?.json().catch(() => ({})) ?? {};
    if (response?.ok && answer.path) return answer.path;
    // The server's refusals are final. Dropped connections and server faults are worth another try.
    if (attempt === 3 || (response && response.status < 500)) {
      throw new ImageError(answer.error || "تعذر رفع الصور. تحقق من الاتصال ثم اضغط الزر مرة أخرى.");
    }
    await wait(attempt * 1500);
  }
}

/** Straight to storage. Drawing the photo again above has already removed its metadata. */
async function storeDirectly(bucket: "listing-images" | "avatars", path: string, files: [string, Blob][]) {
  const results = await Promise.all(files.map(([name, blob]) =>
    createClient().storage.from(bucket).upload(name, blob, { cacheControl: "604800", contentType: blob.type })));
  if (results.some((result) => result.error)) throw new ImageError("تعذر رفع الصور. تحقق من الاتصال وحاول مرة أخرى.");
  return path;
}

export async function uploadPhoto(userId: string, photo: PreparedPhoto): Promise<string> {
  const stored = await send(photo.full, "listing");
  if (stored) return stored;
  const path = `${userId}/${crypto.randomUUID()}.${extension(photo.full)}`;
  return storeDirectly("listing-images", path, [[path, photo.full], [thumbPath(path), photo.thumb]]);
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const bitmap = await decode(file);
  const blob = await resize(bitmap, 320, 300_000, true).finally(() => bitmap.close());
  const stored = await send(blob, "avatar");
  if (stored) return stored;
  const path = `${userId}/${crypto.randomUUID()}.${extension(blob)}`;
  return storeDirectly("avatars", path, [[path, blob]]);
}
