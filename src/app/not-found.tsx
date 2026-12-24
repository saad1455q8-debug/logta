import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return <EmptyState title="لم نجد هذه الصفحة" text="ربما حُذف الإعلان أو أوقفه صاحبه، أو أن الرابط غير صحيح." action={{ href: "/search", label: "تصفح الإعلانات" }} />;
}
