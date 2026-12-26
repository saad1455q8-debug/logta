import type { Metadata } from "next";
import { HandCoins } from "lucide-react";
import { Link } from "@/components/link";
import { Cover } from "@/components/listing-card";
import { NegotiationStatus, OfferHistory } from "@/components/negotiation";
import { EmptyState, PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { getNegotiations, turnOf } from "@/lib/negotiations";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("السوم والتعاملات") };
}

export default async function OffersPage() {
  const t = await getT();
  const viewer = await requireViewer();
  const all = await getNegotiations(viewer.id);
  const sections = [
    { turn: "you", title: t("تحتاج إجراء منك") },
    { turn: "them", title: t("بانتظار الطرف الآخر") },
    { turn: "done", title: t("السابقة") },
  ].map((section) => ({ ...section, items: all.filter((n) => turnOf(n, viewer.id) === section.turn) })).filter(({ items }) => items.length);

  return (
    <>
      <PageTitle title={t("السوم والتعاملات")} />
      {all.length === 0 && <EmptyState icon={<HandCoins strokeWidth={1.5} aria-hidden="true" />} title={t("لا توجد عروض")} text={t("اضغط «قدّم سومك» في أي إعلان سعره قابل للتفاوض. وعروض المشترين على إعلاناتك تظهر هنا أيضاً.")} action={{ href: "/search", label: t("تصفح الإعلانات") }} />}
      <div className="space-y-8">
        {sections.map(({ turn, title, items }) => (
          <section key={turn} aria-labelledby={turn}>
            <h2 id={turn} className="mb-3 text-lg">{title} ({items.length})</h2>
            <ul className="space-y-3">
              {items.map((item) => {
                const isSeller = item.seller.id === viewer.id;
                const other = isSeller ? item.buyer : item.seller;
                return (
                  <li key={item.key} className="panel p-4">
                    <div className="flex items-start gap-4">
                      <Cover path={item.listing?.cover ?? null} alt="" className="size-16 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 font-medium">{item.listing ? <Link href={`/listing/${item.listing.id}`} className="hover:underline"><bdi>{item.title}</bdi></Link> : <bdi>{item.title}</bdi>}</p>
                        <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                          <span>{isSeller ? t("المشتري:") : t("البائع:")} <Link href={`/u/${other.username}`} className="link"><bdi>{other.display_name}</bdi></Link></span>
                          {item.listing && <span>{t("السعر المطلوب: {0}", t.price(item.listing.price))}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 border-t border-line pt-4">
                      <NegotiationStatus negotiation={item} viewerId={viewer.id} />
                      <OfferHistory negotiation={item} viewerId={viewer.id} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
