import { SUPABASE_URL } from "./env";
import type { ListingState, ListingStatus } from "./types";

const LOCALE = "ar-u-nu-latn";
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" });
const time = new Intl.DateTimeFormat(LOCALE, { timeStyle: "short", timeZone: "Asia/Kuwait" });
const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });

export const formatNumber = (value: number) => number.format(value);
export const formatPrice = (value: number) => (value === 0 ? "مجاناً" : `${number.format(value)} د.ك`);
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));

const days = new Intl.NumberFormat(LOCALE, { style: "unit", unit: "day", unitDisplay: "long" });
export const formatDays = (count: number) => days.format(count);
/** "باقي 5 أيام". Counts the current day as a whole one, so the last hours read as a day left. */
export function formatRemaining(iso: string, now = Date.now()) {
  const left = Date.parse(iso) - now;
  return left <= 0 ? "انتهت المدة" : `باقي ${days.format(Math.ceil(left / 86_400_000))}`;
}

/** The same rule as the `state` column of listing_cards, for pages that read the listing itself. */
export function listingState({ status, expires_at }: { status: ListingStatus; expires_at: string }, noticeDays: number, now = Date.now()): ListingState {
  if (status !== "active") return status;
  const left = Date.parse(expires_at) - now;
  return left <= 0 ? "expired" : left <= noticeDays * 86_400_000 ? "expiring" : "active";
}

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
