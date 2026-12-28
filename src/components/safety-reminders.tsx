import { ShieldAlert } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { Link } from "./link";

/** What to keep in mind before writing to a seller or meeting them. Shown above the ways to reach them. */
export async function SafetyReminders() {
  const t = await getT();
  return (
    <section aria-labelledby="safety" className="mb-4 rounded-xl bg-gold-soft px-4 py-3.5 text-sm">
      <h2 id="safety" className="flex items-center gap-2 text-base"><ShieldAlert className="size-5 shrink-0 text-accent" aria-hidden="true" />{t("قبل ما تتواصل")}</h2>
      <ul className="mt-2 list-disc space-y-1 ps-5">
        <li>{t("قابل البائع في مكان عام.")}</li>
        <li>{t("لا تحوّل أي مبلغ قبل استلام الغرض وفحصه.")}</li>
        <li>{t("لا تعطِ أحداً رمز تحقق أو بيانات بطاقتك.")}</li>
      </ul>
      <Link href="/p/safety" className="link mt-2 inline-block">{t("نصائح الأمان")}</Link>
    </section>
  );
}
