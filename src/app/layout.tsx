import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/reem-kufi/600.css";
import "./globals.css";
import { BottomNav } from "@/components/bottom-nav";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { getViewer } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { getSettings, getUnreadCount } from "@/lib/queries";

const description = "سوق الكويت للأغراض المستعملة. اعرض أغراضك مجاناً وتواصل مع المشترين مباشرة.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "لُقطة | سوق المستعمل في الكويت", template: "%s | لُقطة" },
  description,
  openGraph: { siteName: "لُقطة", locale: "ar_KW", type: "website", description },
};

export const viewport: Viewport = { themeColor: "#172A36" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [viewer, settings, unread] = await Promise.all([getViewer(), getSettings(), getUnreadCount()]);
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
        <Header viewer={viewer} unread={unread} />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        <BottomNav unread={unread} />
      </body>
    </html>
  );
}
