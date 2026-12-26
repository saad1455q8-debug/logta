import type { Database } from "./supabase/database.types";

type Tables = Database["public"]["Tables"];
export type Condition = Database["public"]["Enums"]["listing_condition"];
export type ListingStatus = Database["public"]["Enums"]["listing_status"];
export type ReportReason = Database["public"]["Enums"]["report_reason"];
export type ReportStatus = Database["public"]["Enums"]["report_status"];

export type Category = Tables["categories"]["Row"];
export type Subcategory = Tables["subcategories"]["Row"];
export type FieldOption = { value: string; ar: string; en: string };
export type CategoryField = Omit<Tables["category_fields"]["Row"], "options" | "kind"> & { kind: "choice" | "number"; options: FieldOption[] };
export type Attributes = Record<string, string | number>;
export type FieldFilters = Record<string, string | { min?: number; max?: number }>;
export type Offer = Tables["offers"]["Row"];
export type OfferStatus = Database["public"]["Enums"]["offer_status"];
export type Deal = Tables["deals"]["Row"];
export type Governorate = Tables["governorates"]["Row"];
export type Area = Tables["areas"]["Row"];
export type Demo = Tables["demo_listings"]["Row"];
export type Notification = Tables["notifications"]["Row"];
export type Message = Tables["messages"]["Row"];

/** Postgres reports every view column as nullable; these are the ones that really can be. */
type CardRow = Database["public"]["Views"]["listing_cards"]["Row"];
type NullableCardColumn = "condition" | "cover_path" | "featured_until" | "removal_reason" | "last_renewed_at";
/** The stored status, with "active" split by how much of the listing's life is left. */
export type ListingState = ListingStatus | "expiring" | "expired";
export type ListingCard = {
  [K in keyof CardRow]: K extends "state" ? ListingState : K extends "attributes" ? Attributes : K extends NullableCardColumn ? CardRow[K] : NonNullable<CardRow[K]>;
};

export type Viewer = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  /** Still carrying the name the system made up at sign-up. */
  needsName: boolean;
  isAdmin: boolean;
  isBanned: boolean;
  banReason: string | null;
};

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
