import type { T } from "./i18n/core";
import type { Attributes, CategoryField, FieldFilters } from "./types";
import { formatNumber } from "./format";

/** The details a category asks for: all of them until a subcategory is chosen, then only its own. */
export const fieldsFor = (fields: CategoryField[], categoryId: number, sub?: string) =>
  fields.filter((field) => field.category_id === categoryId && (!sub || !field.subcategories || field.subcategories.includes(sub)));

const label = (t: T, field: CategoryField) => t.pick(field.label_ar, field.label_en);
const unit = (t: T, field: CategoryField) => { const text = t.pick(field.unit_ar, field.unit_en); return text === "%" ? text : text && ` ${text}`; };
/** A year is not a quantity, so it has no separator. */
const amount = (field: CategoryField, value: number) => (field.key === "year" ? String(value) : formatNumber(value));

export function showValue(t: T, field: CategoryField, value: string | number) {
  if (typeof value === "number") return amount(field, value) + unit(t, field);
  const option = field.options.find((o) => o.value === value);
  return option ? t.pick(option.ar, option.en) : value;
}

/** [name, value] pairs in the category's order. */
export const listAttributes = (t: T, fields: CategoryField[], categoryId: number, attributes: Attributes) =>
  fields.filter((field) => field.category_id === categoryId && field.key in attributes).map((field) => [label(t, field), showValue(t, field, attributes[field.key])]);

/** The two or three details people compare first, for a card. */
const ON_CARD = ["make", "year", "mileage", "brand", "storage", "deal", "rooms", "size", "platform", "age"];
export const cardAttributes = (t: T, fields: CategoryField[], categoryId: number, attributes: Attributes) =>
  ON_CARD.flatMap((key) => {
    const field = key in attributes ? fields.find((f) => f.category_id === categoryId && f.key === key) : undefined;
    if (!field) return [];
    const text = showValue(t, field, attributes[key]);
    return [field.kind === "number" && key === "rooms" ? `${label(t, field)}: ${text}` : text];
  }).slice(0, 3).join(" · ");

export function describeFilters(t: T, fields: CategoryField[], wanted: FieldFilters) {
  return fields.filter((field) => field.key in wanted).map((field) => {
    const value = wanted[field.key];
    if (typeof value === "string") return showValue(t, field, value);
    const { min, max } = value;
    const range = [min, max].map((n) => (n === undefined ? "" : amount(field, n)));
    return `${label(t, field)} ${min !== undefined && max !== undefined ? t("من {0} إلى {1}", ...range) : min !== undefined ? t("من {0}", range[0]) : t("حتى {0}", range[1])}${unit(t, field)}`;
  });
}
