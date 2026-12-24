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

export async function uploadPhoto(userId: string, photo: PreparedPhoto): Promise<string> {
  const bucket = createClient().storage.from("listing-images");
  const path = `${userId}/${crypto.randomUUID()}.${extension(photo.full)}`;
  const options = { cacheControl: "31536000" };
  const results = await Promise.all([
    bucket.upload(path, photo.full, { ...options, contentType: photo.full.type }),
    bucket.upload(thumbPath(path), photo.thumb, { ...options, contentType: photo.thumb.type }),
  ]);
  if (results.some((result) => result.error)) throw new ImageError("تعذر رفع الصور. تحقق من الاتصال وحاول مرة أخرى.");
  return path;
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const bitmap = await decode(file);
  const blob = await resize(bitmap, 320, 300_000, true).finally(() => bitmap.close());
  const path = `${userId}/${crypto.randomUUID()}.${extension(blob)}`;
  const { error } = await createClient().storage.from("avatars").upload(path, blob, { cacheControl: "31536000", contentType: blob.type });
  if (error) throw new ImageError("تعذر رفع الصورة. حاول مرة أخرى.");
  return path;
}
