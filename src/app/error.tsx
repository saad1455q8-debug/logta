"use client";

import { useEffect } from "react";
import { LogoMark } from "@/components/logo";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-20 text-center">
      <LogoMark className="size-14 text-sage" />
      <h1 className="text-xl">تعذر تحميل الصفحة</h1>
      <p className="text-muted">تحقق من اتصالك بالإنترنت ثم أعد المحاولة.</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary mt-2">إعادة المحاولة</button>
    </div>
  );
}
