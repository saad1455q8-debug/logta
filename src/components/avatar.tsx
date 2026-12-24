import Image from "next/image";
import { avatarUrl } from "@/lib/format";

export function Avatar({ name, path, size = 40 }: { name: string; path: string | null; size?: number }) {
  if (path) {
    return <Image src={avatarUrl(path)} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-sage-100 font-display font-semibold text-sage-ink" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
