import type { Database } from "./supabase/database.types";

type Tables = Database["public"]["Tables"];
export type Condition = Database["public"]["Enums"]["listing_condition"];
export type ListingStatus = Database["public"]["Enums"]["listing_status"];
export type ReportReason = Database["public"]["Enums"]["report_reason"];
export type ReportStatus = Database["public"]["Enums"]["report_status"];

export type Category = Tables["categories"]["Row"];
export type Governorate = Tables["governorates"]["Row"];
export type Area = Tables["areas"]["Row"];
export type Message = Tables["messages"]["Row"];

/** Postgres reports every view column as nullable; these are the ones that really can be. */
type CardRow = Database["public"]["Views"]["listing_cards"]["Row"];
type NullableCardColumn = "condition" | "cover_path" | "featured_until" | "removal_reason";
export type ListingCard = {
  [K in keyof CardRow]: K extends NullableCardColumn ? CardRow[K] : NonNullable<CardRow[K]>;
};

export type Viewer = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarPath: string | null;
  isAdmin: boolean;
  isBanned: boolean;
  banReason: string | null;
};

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
