import type { Condition, ListingState, OfferStatus, ReportReason, ReportStatus } from "./types";

export const CONDITIONS: Record<Condition, string> = {
  new: "جديد",
  like_new: "شبه جديد",
  good: "مستعمل نظيف",
  fair: "مستعمل",
  for_parts: "يحتاج إصلاح",
};

export const STATES: Record<ListingState, string> = {
  active: "نشط",
  expiring: "قارب على الانتهاء",
  expired: "منتهي",
  paused: "متوقف",
  sold: "تم البيع",
  removed: "أزالته الإدارة",
};

export const REPORT_REASONS: Record<ReportReason, string> = {
  fraud: "احتيال أو نصب",
  prohibited: "غرض ممنوع",
  wrong_info: "معلومات غير صحيحة",
  duplicate: "إعلان مكرر",
  offensive: "محتوى مسيء",
  other: "سبب آخر",
};

export const REPORT_STATUSES: Record<ReportStatus, string> = {
  open: "مفتوح",
  resolved: "تمت المعالجة",
  dismissed: "مرفوض",
};

export const OFFER_STATES: Record<OfferStatus, string> = {
  pending: "بانتظار الرد",
  accepted: "مقبول",
  rejected: "مرفوض",
  countered: "رُدّ عليه بعرض",
  withdrawn: "سُحب",
  cancelled: "أُلغي",
  expired: "انتهت مدته",
};
