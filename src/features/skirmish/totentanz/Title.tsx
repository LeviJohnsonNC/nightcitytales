// Hand-cut title lettering. Keep the silhouette, including the cuts in
// the second line, when the preview is opened without the web fonts.
const letter: Record<string, string> = {
  W: "M0 0H10L12 32 16 12H23L27 32 29 0H39L34 50H24L19.5 30 15 50H5Z",
  H: "M0 0H11V19H19V0H30V50H19V29H11V50H0Z",
  O: "M7 0H24L31 7V43L24 50H7L0 43V7ZM11 10V40H20V10Z",
  B: "M0 0H24L30 6V20L26 24 31 29V44L25 50H0ZM11 10V20H19V10ZM11 29V40H20V29Z",
  L: "M0 0H11V40H26V50H0Z",
  I: "M0 0H12V50H0Z",
  N: "M0 0H10L21 25V0H31V50H21L10 26V50H0Z",
  K: "M0 0H11V19L20 0H33L20 24 33 50H20L11 30V50H0Z",
  S: "M7 0H31L27 10H11V18L30 25V43L23 50H0L3 40H19V32L0 25V7Z",
  F: "M0 0H32L28 10H12V21H26V31H12V50H0Z",
  R: "M0 0H25L32 7V25L25 31 34 50H21L13 32H11V50H0ZM11 10V22H20V10Z",
  T: "M0 0H35V10H23V50H11V10H0Z",
  "?": "M6 0H25L32 7V22L20 33V36H9V28L20 17V10H11V17H0V6ZM9 40H20V50H9Z",
};
const words = (text: string, positions: number[]) =>
  [...text].map((c, i) => (
    <path key={i} transform={"translate(" + positions[i] + " 0)"} d={letter[c]} />
  ));
export function Title() {
  return (
    <h1>
      <span className="sr-only">Who blinks first?</span>
      <svg viewBox="0 0 317 140" fillRule="evenodd" aria-hidden>
        <g transform="translate(22 1) skewX(-9)">
          <g fill="#fff4e6">{words("WHOBLINKS", [0, 42, 76, 123, 157, 186, 201, 235, 270])}</g>
          <g fill="currentColor" transform="translate(0 55) scale(1.56 1.65)">
            {words("FIRST?", [0, 34, 50, 87, 120, 159])}
          </g>
          <path fill="#0d0911" d="M-1 95 180 99 0 98ZM228 121 302 119 301 123Z" />
          <path fill="#ff314e" d="M159 99H255L207 101H170ZM240 129 297 127 251 130Z" />
        </g>
      </svg>
    </h1>
  );
}
