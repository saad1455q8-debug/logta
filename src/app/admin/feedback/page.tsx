import type { Metadata } from "next";
import { setBetaOpen, setFeedbackDone } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { CopyButton } from "@/components/copy-button";
import { Link } from "@/components/link";
import { Pagination } from "@/components/pagination";
import { Stars } from "@/components/rating";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { getT } from "@/lib/i18n/server";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("ملاحظات المستخدمين") };
}
const SIZE = 20;

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ done?: string; page?: string }> }) {
  const t = await getT();
  await requireAdmin();
  const params = await searchParams;
  const done = params.done === "1";
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const supabase = await createClient();
  const [settings, result] = await Promise.all([
    supabase.from("site_settings").select("beta_open").single(),
    supabase.from("feedback").select("id, ease, liked, problem, idea, device, is_done, created_at, author:profiles(username, display_name)", { count: "exact" })
      .eq("is_done", done).order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1),
  ]);
  const open = unwrap(settings).beta_open;
  const items = result.error?.code === "PGRST103" ? [] : unwrap(result);
  const invitation = t("هلا! نجرب موقع لُقطة، سوق كويتي للأغراض المستعملة، قبل إطلاقه. نحتاج رأيك: ادخل الرابط واتبع الخطوات، تأخذ حوالي 10 دقائق.\n{0}", `${SITE_URL}${t.path("/beta")}`);
  return (
    <>
      <PageTitle title={t("ملاحظات المستخدمين")} />
      <section className="panel mb-6 p-5">
        <h2 className="text-lg">{t("الإطلاق التجريبي")} <span className={`badge ms-1 align-middle ${open ? "bg-success-soft text-success" : "bg-tint text-muted"}`}>{open ? t("يعمل") : t("متوقف")}</span></h2>
        <p className="mt-1 text-muted">{t("عند تشغيله تظهر في الصفحة الرئيسية دعوة لإرسال الملاحظات. أرسل الدعوة إلى 10 أشخاص تعرفهم.")}</p>
        <p className="mt-3 rounded-xl bg-tint/60 p-4 text-sm break-words whitespace-pre-line">{invitation}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton action={setBetaOpen.bind(null, !open)} className={`btn btn-sm ${open ? "btn-outline" : "btn-primary"}`}>{open ? t("إيقاف التجربة") : t("تشغيل التجربة")}</ActionButton>
          <CopyButton text={invitation}>{t("نسخ الدعوة")}</CopyButton>
          <Link href="/beta" className="btn btn-outline btn-sm">{t("دليل التجربة")}</Link>
        </div>
      </section>
      <nav aria-label={t("حالة الملاحظة")} className="mb-4 flex flex-wrap gap-2">
        {[[false, t("جديدة")], [true, t("تمت المعالجة")]].map(([value, label]) => (
          <Link key={String(value)} href={value ? "?done=1" : "/admin/feedback"} aria-current={value === done ? "page" : undefined} className="btn btn-outline btn-sm aria-[current=page]:border-ink aria-[current=page]:bg-brand aria-[current=page]:text-on-brand">{label}</Link>
        ))}
      </nav>
      {items.length === 0 ? <EmptyState title={t("لا توجد ملاحظات")} text={t("تصل هنا ملاحظات الزوار من صفحة «شاركنا رأيك».")} /> : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.id} className="panel p-5">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <Stars value={item.ease} />
                {item.author ? <Link href={`/admin/users?q=${item.author.username}`} className="link"><bdi>{item.author.display_name}</bdi></Link> : <span>{t("زائر")}</span>}
                <bdi>{item.device}</bdi><span>{t.age(item.created_at)}</span>
              </p>
              <dl className="mt-3 space-y-2">
                {[[t("المشكلة"), item.problem], [t("أعجبه"), item.liked], [t("اقتراح"), item.idea]].filter(([, text]) => text).map(([label, text]) => (
                  <div key={label}><dt className="text-sm text-muted">{label}</dt><dd dir="auto" className="break-words whitespace-pre-line">{text}</dd></div>
                ))}
              </dl>
              <div className="mt-4"><ActionButton action={setFeedbackDone.bind(null, item.id, !item.is_done)}>{item.is_done ? t("إعادة فتحها") : t("تمت المعالجة")}</ActionButton></div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pages={Math.ceil((result.count ?? 0) / SIZE)} href={(next) => `?${done ? "done=1&" : ""}page=${next}`} />
    </>
  );
}
