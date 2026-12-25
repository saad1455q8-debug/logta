import { getT } from "@/lib/i18n/server";
import { banUser } from "@/app/actions/admin";
import { ActionButton } from "./action-button";

export async function BanButton({ userId, banned }: { userId: string; banned: boolean }) {
  const t = await getT();
  if (banned) return <ActionButton action={banUser.bind(null, userId, false)}>{t("إلغاء الحظر")}</ActionButton>;
  return (
    <ActionButton action={banUser.bind(null, userId, true)} className="btn btn-sm text-danger hover:bg-danger-soft"
      confirm={{ title: t("حظر المستخدم؟"), text: t("تختفي إعلاناته، ولن يستطيع النشر أو المراسلة."), button: t("حظر المستخدم"), reasonLabel: t("السبب الذي يظهر للمستخدم") }}>{t("حظر المستخدم")}</ActionButton>
  );
}
