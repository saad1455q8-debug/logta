import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/reem-kufi/600.css";
import "./globals.css";
import { BadgesProvider } from "@/components/badges";
import { BottomNav } from "@/components/bottom-nav";
import { Feedback } from "@/components/feedback";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { getViewer } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { getBadges, getSettings } from "@/lib/queries";

const description = "سوق الكويت للأغراض المستعملة. اعرض أغراضك مجاناً وتواصل مع المشترين مباشرة.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "لُقطة | سوق المستعمل في الكويت", template: "%s | لُقطة" },
  description,
  openGraph: { siteName: "لُقطة", locale: "ar_KW", type: "website", description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#172A36" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [viewer, settings, badges] = await Promise.all([getViewer(), getSettings(), getBadges()]);
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
          انتقل إلى المحتوى
        </a>
        {settings.announcement && <p className="bg-gold px-4 py-2 text-center text-sm font-medium">{settings.announcement}</p>}
        {viewer?.isBanned && (
          <p role="alert" className="bg-danger px-4 py-2 text-center text-sm text-white">
            حسابك موقوف، ولا يمكنك النشر أو المراسلة.{viewer.banReason && ` السبب: ${viewer.banReason}`}
          </p>
        )}
        <BadgesProvider signedIn={!!viewer} initial={badges}>
          <Header viewer={viewer} />
          <main id="main" className="flex-1">{children}</main>
          <Footer />
          <BottomNav />
          <Feedback />
        </BadgesProvider>
      </body>
    </html>
  );
}
