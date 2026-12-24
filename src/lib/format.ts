import { SUPABASE_URL } from "./env";

const LOCALE = "ar-u-nu-latn";
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" });
const time = new Intl.DateTimeFormat(LOCALE, { timeStyle: "short", timeZone: "Asia/Kuwait" });
const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });

export const formatNumber = (value: number) => number.format(value);
export const formatPrice = (value: number) => (value === 0 ? "مجاناً" : `${number.format(value)} د.ك`);
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86_400], ["hour", 3_600], ["minute", 60]];

/** "قبل 3 ساعات" for the last month, then a plain date. */
export function formatAge(iso: string, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (seconds > 30 * 86_400) return formatDate(iso);
  for (const [unit, size] of STEPS) {
    if (seconds >= size) return relative.format(-Math.floor(seconds / size), unit);
  }
  return "الآن";
}

const publicFile = (bucket: string, path: string) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
export const thumbPath = (path: string) => path.replace(/\.(webp|jpg)$/, "_t.$1");
export const imageUrl = (path: string) => publicFile("listing-images", path);
export const thumbUrl = (path: string) => publicFile("listing-images", thumbPath(path));
export const avatarUrl = (path: string) => publicFile("avatars", path);
