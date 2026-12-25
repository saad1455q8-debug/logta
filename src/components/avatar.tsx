import Image from "next/image";
import { avatarUrl } from "@/lib/format";

export function Avatar({ name, path, size = 40 }: { name: string; path: string | null; size?: number }) {
  if (path) {
    return <Image src={avatarUrl(path)} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-tint font-display font-semibold text-accent" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      <bdi>{[...name][0]?.toUpperCase()}</bdi>
    </span>
  );
}
