import { CONDITION_KEYS, toLatinDigits } from "./validation";
import type { Condition, FieldFilters } from "./types";

export const PAGE_SIZE = 24;
export const SORTS = { best: "الأنسب", newest: "الأحدث", price_asc: "السعر: الأقل أولاً", price_desc: "السعر: الأعلى أولاً" } as const;
export type Sort = keyof typeof SORTS;

export type SearchFilters = {
  q: string;
  category: string;
  sub: string;
  /** Details of the category, such as { make: "toyota", year: { min: 2015 } }. */
  fields: FieldFilters;
  governorate: number | null;
  area: number | null;
  min: number | null;
  max: number | null;
  condition: Condition | null;
  sort: Sort;
  page: number;
};

export type RawParams = Record<string, string | string[] | undefined>;

/** Reads filters from the URL. Bad values are ignored, so an edited link never breaks the page. */
export function parseFilters(params: RawParams): SearchFilters {
  const text = (key: string) => {
    const value = params[key];
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
  };
  const number = (key: string, max: number) => {
    const raw = toLatinDigits(text(key));
    const value = Number(raw);
    return raw !== "" && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
  };
  const id = (key: string) => {
    const value = number(key, 2_147_483_647);
    return value && Number.isInteger(value) ? value : null;
  };
  let min = number("min", 9_999_999);
  let max = number("max", 9_999_999);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const category = /^[a-z0-9-]{2,40}$/.test(text("category")) ? text("category") : "";
  const fields: FieldFilters = {};
  for (const name of category ? Object.keys(params) : []) {
    const [, key, bound] = /^f_([a-z_]{2,30}?)(?:_(min|max))?$/.exec(name) ?? [];
    if (!key || Object.keys(fields).length >= 12) continue;
    if (!bound) {
      if (/^[a-z0-9_-]{1,30}$/.test(text(name))) fields[key] = text(name);
      continue;
    }
    const value = number(name, 9_999_999);
    const range = typeof fields[key] === "object" ? fields[key] : {};
    if (value !== null) fields[key] = { ...range, [bound]: value };
  }
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === "object" && value.min !== undefined && value.max !== undefined && value.min > value.max) fields[key] = { min: value.max, max: value.min };
  }
  const sort = text("sort");
  const condition = text("condition") as Condition;
  return {
    q: text("q").slice(0, 100),
    category,
    sub: category && /^[a-z0-9-]{2,40}$/.test(text("sub")) ? text("sub") : "",
    fields,
    governorate: id("governorate"),
    area: id("area"),
    min,
    max,
    condition: CONDITION_KEYS.includes(condition) ? condition : null,
    sort: Object.hasOwn(SORTS, sort) ? (sort as Sort) : "best",
    page: Math.min(id("page") ?? 1, 500),
  };
}

export function searchHref(filters: Partial<SearchFilters>) {
  const query = new URLSearchParams();
  const { fields = {}, ...plain } = filters;
  for (const [key, value] of Object.entries(plain)) {
    if (value === null || value === "" || value === undefined) continue;
    if ((key === "sort" && value === "best") || (key === "page" && value === 1)) continue;
    query.set(key, String(value));
  }
  for (const key of Object.keys(fields).sort()) {
    const value = fields[key];
    if (typeof value === "string") query.set(`f_${key}`, value);
    else for (const bound of ["min", "max"] as const) if (value[bound] !== undefined) query.set(`f_${key}_${bound}`, String(value[bound]));
  }
  const text = query.toString();
  return text ? `/search?${text}` : "/search";
}
