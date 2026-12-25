const MESSAGES: Record<string, string> = {
  rate_limited: "وصلت إلى الحد المسموح حالياً. حاول مرة أخرى لاحقاً.",
  banned_term: "يحتوي النص على كلمة أو عبارة ممنوعة. عدّل النص ثم حاول مرة أخرى.",
  duplicate_listing: "لديك إعلان بنفس العنوان والسعر. عدّل الإعلان الموجود بدلاً من تكراره.",
  condition_required: "اختر حالة الغرض.",
  invalid_category: "هذا القسم غير متاح حالياً. اختر قسماً آخر.",
  invalid_image: "تعذر حفظ الصور. أعد اختيارها ثم حاول مرة أخرى.",
  reserved_name: "هذا الاسم محجوز. اختر اسماً آخر.",
  own_listing: "هذا إعلانك، فلا يمكنك مراسلة نفسك.",
  blocked: "لا يمكن التواصل مع هذا المستخدم.",
  not_available: "لم يعد هذا متاحاً. حدّث الصفحة.",
  spam: "أرسلت الرسالة نفسها إلى عدة أشخاص. اكتب رسالة مختلفة.",
  not_renewable: "لا يمكن تجديد هذا الإعلان.",
  renew_early: "الإعلان ساري. يمكنك تجديده قرب انتهاء مدته.",
  storage_full: "وصلت إلى الحد الأقصى لمساحة صورك. احذف إعلانات قديمة ثم حاول مرة أخرى.",
  invalid_input: "تحقق من البيانات المدخلة.",
  forbidden: "لا تملك صلاحية تنفيذ هذا الإجراء.",
};

export const GENERIC_ERROR = "تعذر تنفيذ الطلب. حاول مرة أخرى.";

type DatabaseError = { message: string; code?: string };

/** Turns a database error into text for the user. Unknown details are logged, never shown. */
export function describeError(error: DatabaseError): string {
  const code = /LOGTA:(\w+)/.exec(error.message)?.[1];
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (error.code === "42501") return MESSAGES.forbidden;
  if (error.code === "23505") return "هذا مسجل من قبل.";
  if (error.code === "23503") return "لا يمكن الحذف لوجود بيانات مرتبطة. يمكنك إيقافه بدلاً من ذلك.";
  console.error("Unexpected database error", error.code, error.message);
  return GENERIC_ERROR;
}
