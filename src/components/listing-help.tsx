"use client";

import { Camera, Check, Circle } from "lucide-react";
import { useT } from "@/lib/i18n/client";

const PHOTOS = ["صوّر في ضوء النهار وخلفية مرتبة.", "ابدأ بصورة تظهر الغرض كاملاً، ثم صوّر التفاصيل.", "صوّر أي خدش أو عيب بوضوح، فالصراحة تختصر الأسئلة.", "لا تظهر رقم هاتفك أو لوحة سيارتك أو أوراقك الشخصية."];
const WRITING = ["اكتب الاسم والموديل والسعة أو المقاس في العنوان.", "اذكر مدة الاستخدام، وسبب البيع، وما يأتي مع الغرض."];
/** What buyers of each kind ask first. */
const BY_CATEGORY: Record<string, string[]> = {
  vehicles: ["صوّر السيارة من الجهات الأربع والداخل والعداد.", "اذكر الحوادث والصبغ والصيانة ومدة التأمين الباقية."],
  electronics: ["صوّر الشاشة وهي تعمل، وصفحة معلومات الجهاز بدون الرقم التسلسلي.", "سجّل خروجك من حساباتك قبل التسليم، واذكر صحة البطارية."],
  furniture: ["اكتب المقاسات بالسنتيمتر: الطول والعرض والارتفاع.", "اذكر هل يحتاج الغرض إلى فك ونقل، ومن يتحمله."],
  "real-estate": ["صوّر كل غرفة والواجهة والمواقف.", "اذكر القطعة والمساحة والدور، والشروط والرسوم إن وجدت."],
  fashion: ["صوّر بطاقة المقاس والقماش.", "اذكر عدد مرات الاستخدام، وهل القطعة أصلية."],
  kids: ["اذكر العمر المناسب، وهل القطعة نظيفة ومكتملة.", "لا تنشر صوراً يظهر فيها الأطفال."],
};

export function ListingTips({ slug }: { slug?: string }) {
  const t = useT();
  const special = (slug && BY_CATEGORY[slug]) || [];
  return (
    <details className="panel group px-5 py-4">
      <summary className="flex items-center gap-2.5 font-medium"><Camera className="size-5 text-accent" aria-hidden="true" />{t("كيف تكتب إعلاناً يجذب المشتري؟")}<span className="link ms-auto text-sm group-open:hidden">{t("عرض")}</span></summary>
      <ul className="mt-3 list-disc space-y-1.5 ps-5 text-sm marker:text-gold">
        {[...special, ...PHOTOS, ...WRITING].map((tip) => <li key={tip}>{t(tip)}</li>)}
      </ul>
    </details>
  );
}

export type Progress = { photos: number; title: number; description: number; details: number; asked: number };

/** Suggestions only: none of these stops anyone from posting. */
export function ListingChecklist({ photos, title, description, details, asked }: Progress) {
  const t = useT();
  const items = [
    [photos >= 3, t("3 صور أو أكثر")],
    [title >= 15, t("عنوان يوضح النوع والموديل")],
    [description >= 60, t("وصف كافٍ (60 حرفاً أو أكثر)")],
    ...(asked ? [[details >= Math.min(asked, 3), t("المواصفات معبأة")]] : []),
  ] as [boolean, string][];
  return (
    <section aria-label={t("ليكون إعلانك أوضح")} className="rounded-2xl bg-tint/60 p-5">
      <h2 className="font-sans text-base font-medium">{t("ليكون إعلانك أوضح")}</h2>
      <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
        {items.map(([done, text]) => (
          <li key={text} className={`flex items-center gap-2 ${done ? "" : "text-muted"}`}>
            {done ? <Check className="size-4 text-success" aria-hidden="true" /> : <Circle className="size-4" aria-hidden="true" />}{text}<span className="sr-only">{done ? t("(مكتمل)") : t("(اقتراح)")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
