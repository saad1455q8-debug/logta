import type { Metadata } from "next";
import { Link } from "@/components/link";
import { PageTitle } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("دليل التجربة"), robots: { index: false } };
}

/** What we ask the first people to try. Opened by an invitation link. */
export default async function BetaPage() {
  const t = await getT();
  const steps = [
    { title: t("سجّل حسابك"), text: t("ببريدك، ثم افتح رسالة التأكيد. إن لم تجدها فابحث في «غير المرغوب فيه»."), href: "/signup", link: t("إنشاء حساب") },
    { title: t("انشر إعلاناً حقيقياً"), text: t("غرض تملكه وترغب في بيعه فعلاً. جرّب المعاينة قبل النشر."), href: "/sell", link: t("أضف إعلان") },
    { title: t("ابحث واحفظ بحثك"), text: t("استخدم الفلاتر، ثم اضغط «احفظ البحث»."), href: "/search", link: t("البحث") },
    { title: t("قدّم سومك أو راسل بائعاً"), text: t("على إعلان يهمك فعلاً. جرّب الرد بعرض مقابل."), href: "/dashboard/offers", link: t("السوم والتعاملات") },
    { title: t("أخبرنا برأيك"), text: t("ما الذي أربكك؟ وأين توقفت؟ كل ملاحظة تفيد، حتى الصغيرة."), href: "/feedback", link: t("شاركنا رأيك") },
  ];
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:py-12">
      <PageTitle title={t("شكراً لأنك من أوائل المجربين")} />
      <p className="-mt-3 mb-6 text-muted">{t("هذه نسخة تجريبية، وقد تجد أخطاء. الإعلانات المكتوب عليها «إعلان تجريبي» أمثلة وليست للبيع.")}</p>
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step.href} className="panel flex flex-wrap items-center gap-4 p-5">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-gold font-display text-lg font-semibold text-navy">{index + 1}</span>
            <div className="min-w-0 flex-1 basis-52"><h2 className="text-lg">{step.title}</h2><p className="text-muted">{step.text}</p></div>
            <Link href={step.href} className="btn btn-outline btn-sm">{step.link}</Link>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted">{t("لا تدفع قبل فحص الغرض، وقابل الطرف الآخر في مكان عام.")} <Link href="/p/safety" className="link">{t("نصائح الأمان")}</Link></p>
    </div>
  );
}
