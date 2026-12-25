import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { Link } from "@/components/link";
import { AdminListingActions } from "@/components/admin-listing-actions";
import { Cover } from "@/components/listing-card";
import { StatusBadge } from "@/components/my-listing-row";
import { Pagination } from "@/components/pagination";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { STATES } from "@/lib/labels";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { ListingCard, ListingState } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("الإعلانات") };
}
const SIZE = 25;
const FILTERS = { ...STATES, renewed: "تم تجديده" };

export default async function AdminListingsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string }> }) {
  const t = await getT();
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const status = params.status && Object.hasOwn(FILTERS, params.status) ? params.status : "";
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1);
  const supabase = await createClient();
  const categories = unwrap(await supabase.from("categories").select("id, slug, name_ar, name_en").order("sort_order"));
  const category = categories.find(({ slug }) => slug === params.category);
  let query = supabase.from("listing_cards").select("*", { count: "exact" });
  if (q) query = query.ilike("title", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (category) query = query.eq("category_id", category.id);
  if (status === "renewed") query = query.gt("renewed_count", 0);
  else if (status === "active") query = query.in("state", ["active", "expiring"]);
  else if (status) query = query.eq("state", status as ListingState);
  const result = await query.order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  const rows = result.error?.code === "PGRST103" ? [] : (unwrap(result) as ListingCard[]);
  const sellers = rows.length
    ? new Map(unwrap(await supabase.from("profiles").select("id, username, display_name").in("id", rows.map((r) => r.seller_id))).map((p) => [p.id, p]))
    : new Map();
  const href = (next: number) => `/admin/listings?${new URLSearchParams({ q, status, category: category?.slug ?? "", page: String(next) })}`;

  return (
    <>
      <PageTitle title={t("الإعلانات")} />
      <form className="mb-5 flex flex-wrap gap-2">
        <input name="q" type="search" defaultValue={q} aria-label={t("ابحث بالعنوان")} placeholder={t("ابحث بالعنوان")} className="input max-w-52 max-sm:max-w-none" />
        <select name="status" defaultValue={status} aria-label={t("حالة الإعلان")} className="input w-auto">
          <option value="">{t("كل الإعلانات")}</option>
          {Object.entries(FILTERS).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
        </select>
        <select name="category" defaultValue={category?.slug ?? ""} aria-label={t("القسم")} className="input w-auto">
          <option value="">{t("كل الأقسام")}</option>
          {categories.map((row) => <option key={row.id} value={row.slug}>{t.label(row)}</option>)}
        </select>
        <button className="btn btn-primary">{t("بحث")}</button>
      </form>
      {rows.length === 0 ? <EmptyState title={t("لا توجد إعلانات")} text={t("غيّر كلمة البحث أو الحالة.")} /> : (
        <ul className="panel divide-y divide-line">
          {rows.map((listing) => {
            const seller = sellers.get(listing.seller_id);
            return (
              <li key={listing.id} className="flex flex-wrap items-center gap-4 p-4">
                <Cover path={listing.cover_path} alt="" className="size-16 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 basis-64">
                  <Link href={`/listing/${listing.id}`} className="line-clamp-1 font-medium hover:underline"><bdi>{listing.title}</bdi></Link>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                    <span>{t.price(listing.price)}</span><StatusBadge state={listing.state} />
                    {listing.is_hidden && <span className="badge bg-danger-soft text-danger">{t("مخفي: البائع محظور")}</span>}
                    {seller && <Link href={`/admin/users?q=${seller.username}`} className="link"><bdi>{seller.display_name}</bdi></Link>}
                    <span>{t.pick(listing.category_name, listing.category_name_en)}</span><span>{t.age(listing.created_at)}</span>
                    <span>{listing.state === "expired" ? t("انتهى") : t("ينتهي")} {t.date(listing.expires_at)}</span>
                    {listing.renewed_count > 0 && <span>{t("جُدد")} {formatNumber(listing.renewed_count)} {t("مرة")}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2"><AdminListingActions id={listing.id} status={listing.status} featured={listing.is_featured} /></div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} pages={Math.ceil((result.count ?? 0) / SIZE)} href={href} />
    </>
  );
}
