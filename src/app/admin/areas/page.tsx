import type { Metadata } from "next";
import { deleteArea } from "@/app/actions/admin";
import { ActionButton } from "@/components/action-button";
import { AreaForm, GovernorateForm } from "@/components/admin-forms";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "المحافظات والمناطق" };

export default async function AdminAreasPage() {
  await requireAdmin();
  const supabase = await createClient();
  const governorates = unwrap(await supabase.from("governorates").select("*, areas(*)").order("sort_order").order("name_ar", { referencedTable: "areas" }));
  return (
    <>
      <PageTitle title="المحافظات والمناطق" />
      <div className="space-y-4">
        {governorates.map(({ areas, ...governorate }) => (
          <details key={governorate.id} className="panel">
            <summary className="flex min-h-14 items-center gap-3 px-5"><span className="font-display text-lg font-semibold">{governorate.name_ar}</span>
              {!governorate.is_active && <span className="badge bg-ivory text-muted">مخفية</span>}<span className="ms-auto text-sm text-muted">المناطق: {areas.length}</span></summary>
            <div className="border-t border-line p-5">
              <GovernorateForm governorate={governorate} />
              <h2 className="mt-6 mb-3 text-lg">المناطق</h2>
              <ul className="divide-y divide-line">
                {areas.map((area) => (
                  <li key={area.id} className="flex flex-wrap items-center gap-3 py-3">
                    <AreaForm area={area} governorateId={governorate.id} />
                    <ActionButton action={deleteArea.bind(null, area.id)} className="btn btn-sm text-danger hover:bg-danger-100"
                      confirm={{ title: `حذف ${area.name_ar}؟`, text: "إذا كانت فيها إعلانات فأخفها بدلاً من حذفها.", button: "حذف المنطقة" }}>حذف</ActionButton>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-line pt-4"><AreaForm governorateId={governorate.id} /></div>
            </div>
          </details>
        ))}
      </div>
      <section className="panel mt-6 p-5"><h2 className="mb-4 text-xl">محافظة جديدة</h2><GovernorateForm /></section>
    </>
  );
}
