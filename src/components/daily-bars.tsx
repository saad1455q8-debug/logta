import { formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

/** One bar a day, from the oldest day to today in the reading direction. The table under it holds the same figures. */
export async function DailyBars({ title, days }: { title: string; days: { label: string; value: number }[] }) {
  const t = await getT();
  const total = days.reduce((sum, { value }) => sum + value, 0);
  const max = Math.max(...days.map(({ value }) => value));
  return (
    <figure className="panel p-5">
      <figcaption className="flex items-baseline justify-between gap-3"><span className="font-medium">{title}</span><span className="font-display text-2xl font-semibold">{formatNumber(total)}</span></figcaption>
      {total === 0 ? <p className="grid h-32 place-items-center text-sm text-muted">{t("لا يوجد نشاط في هذه المدة.")}</p> : (
        <>
          <div aria-hidden="true" className="relative mt-4 h-32 border-b border-line">
            <span className="absolute start-0 top-0 bg-surface pe-1 text-[0.7rem] leading-none text-muted">{formatNumber(max)}</span>
            <div className="flex h-full items-end gap-0.5 pt-4">
              {days.map(({ label, value }, index) => (
                <div key={label} className="group relative flex h-full flex-1 items-end hover:bg-tint">
                  <div className="w-full rounded-t-sm bg-chart" style={{ height: `${(value / max) * 100}%` }} />
                  <span className={`pointer-events-none absolute -top-9 z-10 hidden rounded-lg bg-navy px-2.5 py-1 text-xs whitespace-nowrap text-white shadow-lift group-hover:block ${index < days.length / 2 ? "start-0" : "end-0"}`}>{label}: <b>{formatNumber(value)}</b></span>
                </div>
              ))}
            </div>
          </div>
          <p aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-muted"><span>{days[0].label}</span><span>{days.at(-1)?.label}</span></p>
        </>
      )}
      <details className="mt-3 text-sm">
        <summary className="link w-fit">{t("عرض الأرقام في جدول")}</summary>
        <table className="mt-2 w-full"><tbody>{days.filter(({ value }) => value > 0).map(({ label, value }) => <tr key={label} className="border-t border-line"><th scope="row" className="py-1.5 text-start font-normal">{label}</th><td className="text-end tabular-nums">{formatNumber(value)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
