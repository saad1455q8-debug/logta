import { z } from "zod";

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const toLatinDigits = (text: string) => text.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d))).replace("٫", ".");

/** An emailed code, whatever keyboard or spacing it was typed with, or null. Supabase allows 6 to 10 digits. */
export function parseCode(input: string): string | null {
  const code = toLatinDigits(input).replace(/[\s\u200e\u200f-]/g, "");
  return /^\d{6,10}$/.test(code) ? code : null;
}

/** Accepts the ways people write a Kuwaiti mobile and returns 965XXXXXXXX, or null. */
export function parseKuwaitPhone(input: string): string | null {
  const digits = toLatinDigits(input).replace(/\D/g, "").replace(/^00/, "");
  const local = digits.length === 11 && digits.startsWith("965") ? digits.slice(3) : digits;
  return /^[4569]\d{7}$/.test(local) ? `965${local}` : null;
}

/**
 * Only same-site paths may be used after login, so a link cannot send users elsewhere.
 * The check is made on the resolved path as well: "/.//evil.com" looks harmless but resolves to "//evil.com".
 */
export function safeNext(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || value.length > 2000 || !/^\/(?!\/)/.test(value) || /[\\\u0000-\u001f]/.test(value)) return fallback;
  const base = "http://site.invalid";
  if (!URL.canParse(value, base)) return fallback;
  const url = new URL(value, base);
  const path = url.pathname + url.search;
  if (url.origin !== base || path.startsWith("//") || new URL(path, base).origin !== base) return fallback;
  // Sending someone back to a sign-in page would only loop.
  return /^(\/en)?\/(login|signup|auth|forgot-password)(\/|$)/.test(url.pathname) ? fallback : path;
}

const id = z.coerce.number().int().positive();
const uuid = z.guid("طلب غير صالح");
export const phone = z.string().transform((value, ctx) => {
  const parsed = parseKuwaitPhone(value);
  if (!parsed) ctx.addIssue({ code: "custom", message: "أدخل رقم واتساب كويتياً من 8 أرقام" });
  return parsed ?? "";
});

export const CONDITION_KEYS = ["new", "like_new", "good", "fair", "for_parts"] as const;
export const MAX_IMAGES = 8;

export const listingSchema = z.object({
  id: uuid.nullable(),
  categoryId: id,
  subcategoryId: id.nullable(),
  /** Checked against the category by the database. */
  attributes: z.record(z.string().regex(/^[a-z_]{2,30}$/), z.union([z.string().max(30), z.number()])),
  title: z.string().trim().min(4, "اكتب عنواناً من 4 أحرف على الأقل").max(80, "العنوان أطول من 80 حرفاً"),
  description: z.string().trim().min(10, "اكتب وصفاً من 10 أحرف على الأقل").max(3000, "الوصف أطول من 3000 حرف"),
  price: z
    .string()
    .transform((value) => toLatinDigits(value).replace(/[,،\s]/g, ""))
    .refine((value) => /^\d{1,7}(\.\d{1,3})?$/.test(value) && Number(value) <= 5_000_000, "أدخل سعراً صحيحاً بالدينار الكويتي")
    .transform(Number),
  negotiable: z.boolean(),
  condition: z.enum(CONDITION_KEYS).nullable(),
  governorateId: id,
  areaId: id,
  allowWhatsapp: z.boolean(),
  images: z.array(z.string().max(120)).min(1, "أضف صورة واحدة على الأقل").max(MAX_IMAGES, "الحد الأقصى 8 صور"),
});
export type ListingInput = z.input<typeof listingSchema>;

export const username = z.string().trim().regex(/^[a-zA-Z0-9_]{3,20}$/, "اكتب اسم المستخدم بحروف إنجليزية أو أرقام، من 3 إلى 20، بدون مسافات أو نقاط. مثال: ahmad120");
export const displayName = z.string().trim().min(2, "اكتب اسماً من حرفين على الأقل").max(40, "الاسم أطول من 40 حرفاً");
export const email = z.email("تحقق من البريد الإلكتروني. مثال: name@gmail.com");
/** Phone keyboards add a space or a full stop after an address, and copying from Arabic text adds hidden direction marks. */
export const cleanEmail = (value: string) => value.replace(/[\s\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\.+$/, "");
export const password = z
  .string()
  .min(8, "كلمة المرور 8 أحرف على الأقل")
  .max(72, "كلمة المرور أطول من 72 حرفاً")
  .regex(/[a-zA-Z]/, "أضف حرفاً إنجليزياً واحداً على الأقل إلى كلمة المرور")
  .regex(/\d/, "أضف رقماً واحداً على الأقل إلى كلمة المرور");

export const profileSchema = z.object({
  username,
  display_name: displayName,
  bio: z.string().trim().max(300, "النبذة أطول من 300 حرف"),
});

export const reportSchema = z.object({
  target: z.enum(["listing", "user", "review"]),
  id: z.union([uuid, z.string().regex(/^\d{1,15}$/)], "طلب غير صالح"),
  reason: z.enum(["fraud", "prohibited", "wrong_info", "duplicate", "offensive", "other"], "اختر سبب البلاغ"),
  details: z.string().trim().max(1000, "التفاصيل أطول من 1000 حرف"),
});

export const messageBody = z.string().trim().min(1, "اكتب رسالة").max(2000, "الرسالة أطول من 2000 حرف");

/** An amount in dinars as people type it, with up to three decimals. */
export const amount = z.string().transform((value) => toLatinDigits(value).replace(/[,،\s]/g, ""))
  .refine((value) => /^\d{1,7}(\.\d{1,3})?$/.test(value) && Number(value) > 0, "اكتب مبلغاً صحيحاً بالدينار الكويتي").transform(Number);

export const reviewSchema = z.object({
  rating: z.coerce.number("اختر عدد النجوم").int().min(1, "اختر عدد النجوم").max(5),
  comment: z.string().trim().max(500, "التعليق أطول من 500 حرف"),
});

export const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "تحقق من البيانات المدخلة.";
