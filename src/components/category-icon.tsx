import { Baby, Bike, BookOpen, Building, Camera, Car, Dumbbell, Gamepad2, Laptop, Package, PawPrint, Shirt, Smartphone, Sofa, Watch, Wrench, type LucideIcon } from "lucide-react";

/** Icons an admin can choose for a category. */
export const CATEGORY_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  car: { icon: Car, label: "سيارة" },
  smartphone: { icon: Smartphone, label: "جوال" },
  laptop: { icon: Laptop, label: "لابتوب" },
  camera: { icon: Camera, label: "كاميرا" },
  sofa: { icon: Sofa, label: "أثاث" },
  building: { icon: Building, label: "مبنى" },
  shirt: { icon: Shirt, label: "ملابس" },
  watch: { icon: Watch, label: "ساعة" },
  baby: { icon: Baby, label: "طفل" },
  gamepad: { icon: Gamepad2, label: "ألعاب" },
  book: { icon: BookOpen, label: "كتب" },
  dumbbell: { icon: Dumbbell, label: "رياضة" },
  bike: { icon: Bike, label: "دراجة" },
  paw: { icon: PawPrint, label: "حيوانات" },
  wrench: { icon: Wrench, label: "أدوات" },
  package: { icon: Package, label: "صندوق" },
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const { icon: Icon } = CATEGORY_ICONS[name] ?? CATEGORY_ICONS.package;
  return <Icon className={className} strokeWidth={1.6} aria-hidden="true" />;
}
