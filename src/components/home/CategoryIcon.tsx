import {
  Baby,
  CupSoda,
  Droplets,
  Palette,
  Smartphone,
  Sparkles,
  Speaker,
  Wrench,
} from "lucide-react";
import type { CategoryIconKey } from "@/data/categories";

export function CategoryIcon({
  icon,
  className = "h-7 w-7",
}: {
  icon: CategoryIconKey;
  className?: string;
}) {
  const props = { className, strokeWidth: 1.65, "aria-hidden": true as const };

  switch (icon) {
    case "smartphone":
      return <Smartphone {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "speaker":
      return <Speaker {...props} />;
    case "droplets":
      return <Droplets {...props} />;
    case "baby":
      return <Baby {...props} />;
    case "palette":
      return <Palette {...props} />;
    case "wrench":
      return <Wrench {...props} />;
    case "cup":
      return <CupSoda {...props} />;
  }
}
