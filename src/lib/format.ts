import { SUPABASE_URL } from "./env";
import type { ListingState, ListingStatus } from "./types";

type Locale = "ar" | "en";
const formatters = (tag: string) => ({
  date: new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" }),
  time: new Intl.DateTimeFormat(tag, { timeStyle: "short", timeZone: "Asia/Kuwait" }),
  relative: new Intl.RelativeTimeFormat(tag, { numeric: "auto" }),
  days: new Intl.NumberFormat(tag, { style: "unit", unit: "day", unitDisplay: "long" }),
});
const FORMAT = { ar: formatters("ar-u-nu-latn"), en: formatters("en-GB") };
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

export const formatNumber = (value: number) => number.format(value);
export const formatPrice = (value: number, locale: Locale = "ar") =>
  value === 0 ? (locale === "en" ? "Free" : "مجاناً") : locale === "en" ? `KWD ${number.format(value)}` : `${number.format(value)} د.ك`;
export const formatDate = (iso: string, locale: Locale = "ar") => FORMAT[locale].date.format(new Date(iso));
export const formatTime = (iso: string, locale: Locale = "ar") => FORMAT[locale].time.format(new Date(iso));
export const formatDays = (count: number, locale: Locale = "ar") => FORMAT[locale].days.format(count);

/** "باقي 5 أيام". Counts the current day as a whole one, so the last hours read as a day left. */
export function formatRemaining(iso: string, now = Date.now(), locale: Locale = "ar") {
  const left = Date.parse(iso) - now;
  if (left <= 0) return locale === "en" ? "Expired" : "انتهت المدة";
  const days = formatDays(Math.ceil(left / 86_400_000), locale);
  return locale === "en" ? `${days} left` : `باقي ${days}`;
}

/** The same rule as the `state` column of listing_cards, for pages that read the listing itself. */
export function listingState({ status, expires_at }: { status: ListingStatus; expires_at: string }, noticeDays: number, now = Date.now()): ListingState {
  if (status !== "active") return status;
  const left = Date.parse(expires_at) - now;
  return left <= 0 ? "expired" : left <= noticeDays * 86_400_000 ? "expiring" : "active";
}

export const isFeatured = (until: string | null) => !!until && Date.parse(until) > Date.now();

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86_400], ["hour", 3_600], ["minute", 60]];

/** "قبل 3 ساعات" for the last month, then a plain date. */
export function formatAge(iso: string, now = Date.now(), locale: Locale = "ar") {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (seconds > 30 * 86_400) return formatDate(iso, locale);
  for (const [unit, size] of STEPS) {
    if (seconds >= size) return FORMAT[locale].relative.format(-Math.floor(seconds / size), unit);
  }
  return locale === "en" ? "Just now" : "الآن";
}

const publicFile = (bucket: string, path: string) => `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
export const thumbPath = (path: string) => path.replace(/\.(webp|jpg)$/, "_t.$1");
export const imageUrl = (path: string) => publicFile("listing-images", path);
export const thumbUrl = (path: string) => publicFile("listing-images", thumbPath(path));
export const avatarUrl = (path: string) => publicFile("avatars", path);
