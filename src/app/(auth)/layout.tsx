export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-md px-4 py-10 md:py-16"><div className="viewfinder p-5 [--ink:var(--color-sage)] sm:p-8">{children}</div></div>;
}
