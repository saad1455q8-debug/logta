/** Grey shapes in the place of what is loading. */
export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul aria-hidden="true" className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="panel overflow-hidden">
          <div className="skeleton aspect-[4/3] rounded-none" />
          <div className="space-y-2.5 p-3.5"><div className="skeleton h-5 w-2/5" /><div className="skeleton h-4 w-11/12" /><div className="skeleton h-4 w-3/5" /></div>
        </li>
      ))}
    </ul>
  );
}

export function PanelSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-6">
      <div className="skeleton h-9 w-48" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
      <div className="skeleton h-72 rounded-2xl" />
    </div>
  );
}
