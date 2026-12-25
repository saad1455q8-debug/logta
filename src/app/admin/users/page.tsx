import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { BanButton } from "@/components/ban-button";
import { Pagination } from "@/components/pagination";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("المستخدمون") };
}
const SIZE = 25;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; banned?: string; page?: string }> }) {
  const t = await getT();
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const banned = params.banned === "1";
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const supabase = await createClient();
  const users = unwrap(await supabase.rpc("admin_list_users", { p_query: q, p_banned: banned, p_limit: SIZE, p_offset: (page - 1) * SIZE }));
  const href = (next: number) => `/admin/users?${new URLSearchParams({ q, ...(banned && { banned: "1" }), page: String(next) })}`;
  return (
    <>
      <PageTitle title={t("المستخدمون")} />
      <form className="mb-5 flex flex-wrap items-center gap-3">
        <input name="q" type="search" defaultValue={q} aria-label={t("ابحث بالاسم أو البريد")} placeholder={t("الاسم أو اسم المستخدم أو البريد")} className="input max-w-xs" />
        <label className="flex items-center gap-2"><input type="checkbox" name="banned" value="1" defaultChecked={banned} className="size-5 accent-brand" />{t("المحظورون فقط")}</label>
        <button className="btn btn-primary">{t("بحث")}</button>
      </form>
      {users.length === 0 ? <EmptyState title={t("لا يوجد مستخدمون")} text={t("غيّر كلمة البحث.")} /> : (
        <ul className="panel divide-y divide-line">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1 basis-72">
                <p className="flex flex-wrap items-center gap-2"><Link href={`/u/${user.username}`} className="font-medium hover:underline"><bdi>{user.display_name}</bdi></Link>
                  {user.role === "admin" && <span className="badge bg-brand text-on-brand">{t("مدير")}</span>}{user.is_banned && <span className="badge bg-danger-soft text-danger">{t("محظور")}</span>}</p>
                <p className="truncate text-sm text-muted"><bdi>@{user.username}</bdi> <span aria-hidden="true">·</span> <bdi>{user.email}</bdi></p>
                <p className="text-sm text-muted">{t("انضم")} {t.date(user.created_at)} <span aria-hidden="true">·</span> {t("الإعلانات:")} {formatNumber(user.listings_count)} <span aria-hidden="true">·</span> {t("البلاغات ضده:")} {formatNumber(user.reports_count)}</p>
                {user.ban_reason && <p className="text-sm text-danger">{t("سبب الحظر:")} {user.ban_reason}</p>}
              </div>
              {user.role !== "admin" && <BanButton userId={user.id} banned={user.is_banned} />}
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pages={Math.ceil((users[0]?.total ?? 0) / SIZE)} href={href} />
    </>
  );
}
