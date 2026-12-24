import type { Metadata } from "next";
import Link from "next/link";
import { BanButton } from "@/components/ban-button";
import { EmptyState, PageTitle, Pagination } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatNumber } from "@/lib/format";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "المستخدمون" };
const SIZE = 25;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; banned?: string; page?: string }> }) {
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
      <PageTitle title="المستخدمون" />
      <form className="mb-5 flex flex-wrap items-center gap-3">
        <input name="q" type="search" defaultValue={q} aria-label="ابحث بالاسم أو البريد" placeholder="الاسم أو اسم المستخدم أو البريد" className="input max-w-xs" />
        <label className="flex items-center gap-2"><input type="checkbox" name="banned" value="1" defaultChecked={banned} className="size-5 accent-navy" />المحظورون فقط</label>
        <button className="btn btn-primary">بحث</button>
      </form>
      {users.length === 0 ? <EmptyState title="لا يوجد مستخدمون" text="غيّر كلمة البحث." /> : (
        <ul className="panel divide-y divide-line">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1 basis-72">
                <p className="flex flex-wrap items-center gap-2"><Link href={`/u/${user.username}`} className="font-medium hover:underline">{user.display_name}</Link>
                  {user.role === "admin" && <span className="badge bg-navy text-white">مدير</span>}{user.is_banned && <span className="badge bg-danger-100 text-danger">محظور</span>}</p>
                <p className="truncate text-sm text-muted"><bdi>@{user.username}</bdi> <span aria-hidden="true">·</span> <bdi>{user.email}</bdi></p>
                <p className="text-sm text-muted">انضم {formatDate(user.created_at)} <span aria-hidden="true">·</span> الإعلانات: {formatNumber(user.listings_count)} <span aria-hidden="true">·</span> البلاغات ضده: {formatNumber(user.reports_count)}</p>
                {user.ban_reason && <p className="text-sm text-danger">سبب الحظر: {user.ban_reason}</p>}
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
