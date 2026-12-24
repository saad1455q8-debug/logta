import { deleteListingAsAdmin, featureListing, setListingRemoved } from "@/app/actions/admin";
import type { ListingStatus } from "@/lib/types";
import { ActionButton } from "./action-button";

export function AdminListingActions({ id, status, featured }: { id: string; status: ListingStatus; featured?: boolean }) {
  return (
    <>
      {featured !== undefined && status === "active" && (
        <ActionButton action={featureListing.bind(null, id, featured ? 0 : 7)}>{featured ? "إلغاء التمييز" : "تمييز 7 أيام"}</ActionButton>
      )}
      {status === "removed"
        ? <ActionButton action={setListingRemoved.bind(null, id, false)}>استعادة</ActionButton>
        : <ActionButton action={setListingRemoved.bind(null, id, true)}
            confirm={{ title: "إزالة الإعلان؟", text: "يختفي الإعلان من الموقع ويرى صاحبه السبب. يمكنك استعادته لاحقاً.", button: "إزالة", reasonLabel: "السبب الذي يظهر لصاحب الإعلان" }}>إزالة</ActionButton>}
      <ActionButton action={deleteListingAsAdmin.bind(null, id)} className="btn btn-sm text-danger hover:bg-danger-100"
        confirm={{ title: "حذف الإعلان نهائياً؟", text: "سيُحذف الإعلان وصوره، ولا يمكن استعادته.", button: "حذف نهائي" }}>حذف</ActionButton>
    </>
  );
}
