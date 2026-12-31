import type { KitLine } from "./saved";
import { useState } from "react";
import { Package, ScanHeart, Shirt } from "lucide-react";
import { itemArt } from "@/features/chargen/art";

export function HardwareArt({
  kind,
  id,
  name,
  head = false,
  large = false,
  worn = false,
}: {
  kind: string;
  id: string;
  name: string;
  head?: boolean;
  large?: boolean;
  worn?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const base = `${kind}.${id}`;
  const helmet = head && itemArt(base + ".head", name);
  const art = helmet && helmet.src ? helmet : itemArt(base, name);
  const damagedJacket = worn && !head && base === "armor.light_armorjack";
  const src = damagedJacket ? "/images/sheet/worn-armorjack.webp" : art.src;
  if (!src || failed === src) {
    const Icon = kind === "cyberware" ? ScanHeart : kind === "fashion" ? Shirt : Package;
    return (
      <span className="cs-fallback" aria-hidden>
        <Icon />
      </span>
    );
  }
  return (
    <img
      src={src}
      srcSet={damagedJacket ? undefined : (art.srcSet ?? undefined)}
      sizes={large ? "(max-width: 860px) 85vw, 30vw" : "(max-width: 800px) 100px, 200px"}
      onError={() => setFailed(src)}
      alt=""
      decoding="async"
    />
  );
}

export function damaged({ item, currentSp }: KitLine) {
  return !!(item && "sp" in item && item.sp != null && currentSp != null && currentSp < item.sp);
}
