import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/reem-kufi/600.css";
import "@fontsource-variable/alexandria";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n/client";
import { getDictionary, getRequestPath, getT, getTheme } from "@/lib/i18n/server";
import { HistoryTracker } from "@/components/back-button";
import { BadgesProvider } from "@/components/badges";
import { BottomNav } from "@/components/bottom-nav";
import { Feedback } from "@/components/feedback";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { getViewer } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { getBadges, getCategories, getSettings } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const description = t("سوق الكويت للأغراض المستعملة. اعرض أغراضك مجاناً وتواصل مع المشترين مباشرة.");
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("لُقطة | سوق المستعمل في الكويت"), template: t("%s | لُقطة") },
    description,
    openGraph: { siteName: t("لُقطة"), locale: t.locale === "en" ? "en_KW" : "ar_KW", type: "website", description },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#172A36" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const [viewer, settings, badges, categories, theme, path] = await Promise.all([getViewer(), getSettings(), getBadges(), getCategories(), getTheme(), getRequestPath()]);
  const announcement = t.pick(settings.announcement, settings.announcement_en);
  return (
    // The visitor may change the theme before React starts.
    <html lang={t.locale} dir={t.locale === "ar" ? "rtl" : "ltr"} data-theme={theme === "system" ? undefined : theme} data-scroll-behavior="smooth" suppressHydrationWarning>
      {/* The address is for leftWhileLoading() in lib/history.ts. */}
      <body data-path={path} className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3">
          {t("انتقل إلى المحتوى")}
        </a>
        {announcement && <p className="bg-gold text-navy px-4 py-2 text-center text-sm font-medium">{announcement}</p>}
        {viewer?.isBanned && (
          <p role="alert" className="bg-danger-fill px-4 py-2 text-center text-sm text-white">
            {t("حسابك موقوف، ولا يمكنك النشر أو المراسلة.")}{viewer.banReason && <> {t("السبب:")} {viewer.banReason}</>}
          </p>
        )}
        <I18nProvider locale={t.locale} dictionary={await getDictionary(t.locale)}><BadgesProvider signedIn={!!viewer} initial={badges}>
          <Header viewer={viewer} />
          <main id="main" className="flex-1">{children}</main>
          <Footer categories={categories} />
          <BottomNav />
          <Suspense><HistoryTracker /></Suspense>
          <Feedback />
        </BadgesProvider></I18nProvider>
      </body>
    </html>
  );
}
