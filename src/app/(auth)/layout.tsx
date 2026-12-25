import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-14">
      <div className="mb-6 flex justify-center" aria-hidden="true"><Logo /></div>
      <div className="panel rounded-3xl p-6 shadow-lift sm:p-9">{children}</div>
    </div>
  );
}
