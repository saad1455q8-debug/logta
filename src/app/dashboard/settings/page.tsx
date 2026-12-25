import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { AvatarForm, ContactForm, DeleteAccount, PasswordReset, ProfileForm } from "@/components/settings-forms";
import { PageTitle } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { unwrap } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("الإعدادات") };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel p-5 md:p-6"><h2 className="mb-5 text-xl">{title}</h2>{children}</section>;
}

export default async function SettingsPage() {
  const t = await getT();
  const viewer = await requireViewer();
  const supabase = await createClient();
  const [profile, contact] = await Promise.all([
    supabase.from("profiles").select("bio").eq("id", viewer.id).single(),
    supabase.from("profile_contacts").select("whatsapp_phone, share_whatsapp").eq("user_id", viewer.id).single(),
  ]);
  const { whatsapp_phone, share_whatsapp } = unwrap(contact);
  return (
    <div className="max-w-2xl space-y-6">
      <PageTitle title={t("الإعدادات")} />
      <Section title={t("الملف الشخصي")}>
        <div className="mb-6"><AvatarForm viewer={viewer} /></div>
        <ProfileForm username={viewer.username} displayName={viewer.displayName} bio={unwrap(profile).bio} />
      </Section>
      <Section title={t("واتساب")}><ContactForm phone={whatsapp_phone?.slice(3) ?? ""} share={share_whatsapp} /></Section>
      <Section title={t("كلمة المرور")}><PasswordReset email={viewer.email} /></Section>
      {!viewer.isBanned && <Section title={t("حذف الحساب")}><p className="mb-4 text-muted">{t("يُحذف كل ما يخصك من الموقع نهائياً.")}</p><DeleteAccount /></Section>}
    </div>
  );
}
