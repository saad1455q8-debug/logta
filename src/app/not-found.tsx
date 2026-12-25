import { getT } from "@/lib/i18n/server";
import { EmptyState } from "@/components/ui";

export default async function NotFound() {
  const t = await getT();
  return <EmptyState title={t("لم نجد هذه الصفحة")} text={t("ربما حُذف الإعلان أو أوقفه صاحبه، أو أن الرابط غير صحيح.")} action={{ href: "/search", label: t("تصفح الإعلانات") }} />;
}
