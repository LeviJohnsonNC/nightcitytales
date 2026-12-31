import { useState } from "react";
import { Package, Shirt } from "lucide-react";
import { itemArt } from "@/features/chargen/art";

export function HardwareArt({
  kind,
  id,
  name,
  head = false,
  large = false,
}: {
  kind: string;
  id: string;
  name: string;
  head?: boolean;
  large?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const base = `${kind}.${id}`;
  const src = (head && itemArt(base + ".head", name).src) || itemArt(base, name).src;
  if (!src || failed === src) {
    const Icon = kind === "fashion" ? Shirt : Package;
    return (
      <span className="cs-fallback" aria-hidden>
        <Icon />
      </span>
    );
  }
  return (
    <img
      src={src}
      srcSet={large ? undefined : (itemArt(head ? base + ".head" : base, name).srcSet ?? undefined)}
      sizes={large ? undefined : "(max-width: 800px) 100px, 200px"}
      onError={() => setFailed(src)}
      alt=""
      decoding="async"
    />
  );
}
