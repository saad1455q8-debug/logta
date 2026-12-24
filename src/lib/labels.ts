import type { Condition, ListingStatus, ReportReason, ReportStatus } from "./types";

export const CONDITIONS: Record<Condition, string> = {
  new: "جديد",
  like_new: "شبه جديد",
  good: "مستعمل نظيف",
  fair: "مستعمل",
  for_parts: "يحتاج إصلاح",
};

export const STATUSES: Record<ListingStatus, string> = {
  active: "نشط",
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
