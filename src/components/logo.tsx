/** Viewfinder corners around the two dots of the letter ق. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path d="M3 10V3h7M22 3h7v7M29 22v7h-7M10 29H3v-7" stroke="currentColor" strokeWidth="2.6" />
      <circle cx="11.6" cy="16" r="3" className="fill-gold" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="20.4" cy="16" r="3" className="fill-gold" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-[1.7rem] leading-none font-semibold">لُقطة</span>
    </span>
  );
}
