import type { Picture } from "./pictures";

/** A picture that is only ever as big as the screen it is on needs. */
export const Pic = ({ of, sizes }: { of: Picture; sizes: string }) => (
  <img
    src={of.src}
    srcSet={of.small ? `${of.small} 640w, ${of.src} 1448w` : undefined}
    sizes={sizes}
    style={{ objectPosition: of.focus }}
    alt=""
  />
);
