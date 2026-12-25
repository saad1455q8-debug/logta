import { getT } from "@/lib/i18n/server";
import { deleteListingAsAdmin, featureListing, setListingRemoved } from "@/app/actions/admin";
import type { ListingStatus } from "@/lib/types";
import { ActionButton } from "./action-button";

export async function AdminListingActions({ id, status, featured }: { id: string; status: ListingStatus; featured?: boolean }) {
  const t = await getT();
  return (
    <>
      {featured !== undefined && status === "active" && (
        <ActionButton action={featureListing.bind(null, id, featured ? 0 : 7)}>{featured ? t("إلغاء التمييز") : t("تمييز 7 أيام")}</ActionButton>
      )}
      {status === "removed"
        ? <ActionButton action={setListingRemoved.bind(null, id, false)}>{t("استعادة")}</ActionButton>
        : <ActionButton action={setListingRemoved.bind(null, id, true)}
            confirm={{ title: t("إزالة الإعلان؟"), text: t("يختفي الإعلان من الموقع ويرى صاحبه السبب. يمكنك استعادته لاحقاً."), button: t("إزالة"), reasonLabel: t("السبب الذي يظهر لصاحب الإعلان") }}>{t("إزالة")}</ActionButton>}
      <ActionButton action={deleteListingAsAdmin.bind(null, id)} className="btn btn-sm text-danger hover:bg-danger-soft"
        confirm={{ title: t("حذف الإعلان نهائياً؟"), text: t("سيُحذف الإعلان وصوره، ولا يمكن استعادته."), button: t("حذف نهائي") }}>{t("حذف")}</ActionButton>
    </>
  );
}
