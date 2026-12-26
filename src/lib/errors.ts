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
  offer_fixed_price: "سعر هذا الإعلان ثابت، ولا يستقبل البائع عروضاً عليه.",
  own_offer: "هذا إعلانك، فلا يمكنك السوم عليه.",
  offer_too_low: "السوم أقل من الحد المقبول، وهو 30% من السعر المطلوب.",
  offer_too_high: "السوم لا يتجاوز السعر المطلوب.",
  offer_not_higher: "ارفع سومك عن المبلغ السابق.",
  offer_pending: "لديك سوم بانتظار الرد على هذا الإعلان.",
  offer_limit: "قدّمت 3 عروض على هذا الإعلان، وهو الحد الأقصى خلال 30 يوماً. يمكنك مراسلة البائع.",
  offer_taken: "البائع متفق مع مشترٍ آخر على هذا الإعلان حالياً.",
  counter_low: "اكتب مبلغاً أعلى من سوم المشتري.",
  counter_high: "اكتب مبلغاً أقل من عرض البائع، أو اقبل عرضه.",
  deal_no_talk: "تأكيد البيع من المحادثة يحتاج رسالة من كل طرف على الأقل.",
  review_unconfirmed: "التقييم متاح للمشتري بعد أن يؤكد الطرفان إتمام البيع.",
  review_late: "انتهت مدة التقييم، وهي 60 يوماً من إتمام البيع.",
  review_done: "قيّمت هذا التعامل من قبل.",
  review_new_account: "حسابك جديد. يمكنك التقييم بعد مرور يوم على إنشائه.",
  review_repeat: "قيّمت هذا البائع خلال آخر 30 يوماً، ولا يُحتسب أكثر من تقييم واحد في هذه المدة.",
  review_same_person: "لا يمكن تقييم حساب يحمل رقم الهاتف نفسه.",
  follow_limit: "وصلت إلى الحد الأقصى، وهو متابعة 200 بائع.",
  search_limit: "يمكنك حفظ 10 عمليات بحث. احذف واحدة ثم حاول مرة أخرى.",
  invalid_input: "تحقق من البيانات المدخلة.",
  unconfirmed: "أكّد بريدك الإلكتروني أولاً لتتمكن من نشر إعلان.",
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
