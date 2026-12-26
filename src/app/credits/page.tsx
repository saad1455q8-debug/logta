import type { Metadata } from "next";
import { alternates, getT } from "@/lib/i18n/server";
import { getDemos } from "@/lib/demos";
import { PHOTO_CREDITS } from "@/lib/photo-credits";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("مصادر الصور"), alternates: await alternates("/credits") };
}

/** Naming the photographers is a condition of the free licences the demonstration photos came under. */
export default async function CreditsPage() {
  const t = await getT();
  const demos = new Map((await getDemos()).map((demo) => [demo.key, demo]));
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 md:py-14">
      <h1 className="text-3xl md:text-4xl">{t("مصادر الصور")}</h1>
      <p className="mt-3 text-muted">{t("صور الإعلانات التجريبية من مصورين نشروها برخص مجانية تسمح باستخدامها. قصصنا الصور وصغّرناها وأخفينا لوحات السيارات، والنسخ المعدلة متاحة بالرخصة نفسها. لا علاقة للمصورين بلُقطة.")}</p>
      <ul className="panel mt-8 divide-y divide-line">
        {PHOTO_CREDITS.map(({ key, photo, author, license, licenseUrl, source }) => {
          const demo = demos.get(key);
          return (
            <li key={`${key}-${photo}`} className="flex items-center gap-4 p-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- already a small WebP file */}
              <img src={`/demo/${key}-${photo}_t.webp`} alt="" loading="lazy" width={64} height={48} className="h-12 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 text-sm">
                {demo && <p className="font-medium">{t.pick(demo.title_ar, demo.title_en)}</p>}
                <p className="text-muted"><bdi>{author}</bdi></p>
                <p className="flex flex-wrap gap-x-4">
                  <a href={source} rel="noopener nofollow" target="_blank" className="link">{t("الصورة الأصلية")}</a>
                  {licenseUrl ? <a href={licenseUrl} rel="noopener nofollow" target="_blank" className="link"><bdi>{license}</bdi></a> : <bdi>{license}</bdi>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
