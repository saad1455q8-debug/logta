export function UnreadBadge({ count, label }: { count: number; label: string }) {
  if (!count) return null;
  return (
    <span className="absolute -end-1 -top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-danger-fill px-1 text-[0.68rem] leading-none font-semibold text-white">
      {count > 9 ? "+9" : count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}
