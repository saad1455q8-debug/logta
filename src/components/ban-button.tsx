import { banUser } from "@/app/actions/admin";
import { ActionButton } from "./action-button";

export function BanButton({ userId, banned }: { userId: string; banned: boolean }) {
  if (banned) return <ActionButton action={banUser.bind(null, userId, false)}>إلغاء الحظر</ActionButton>;
  return (
    <ActionButton action={banUser.bind(null, userId, true)} className="btn btn-sm text-danger hover:bg-danger-100"
      confirm={{ title: "حظر المستخدم؟", text: "تختفي إعلاناته، ولن يستطيع النشر أو المراسلة.", button: "حظر", reasonLabel: "السبب الذي يظهر للمستخدم" }}>حظر المستخدم</ActionButton>
  );
}
