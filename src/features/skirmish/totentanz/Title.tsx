// Hand-cut title lettering. Keep the silhouette, including the cuts in
// the second line, when the preview is opened without the web fonts.
const letter: Record<string, string> = {
  W: "M0 0H10L12 32 16 12H23L27 32 29 0H39L34 50H24L19.5 30 15 50H5Z",
  H: "M0 0H11V19H19V0H30V50H19V29H11V50H0Z",
  O: "M7 0H24L31 7V43L24 50H7L0 43V7ZM11 10V40H20V10Z",
  C: "M7 0H31L28 10H11V40H31V43L24 50H7L0 43V7Z",
  E: "M0 0H31L28 10H11V19H26V29H11V40H31L27 50H0Z",
  G: "M7 0H32L29 10H11V40H21V30H16V21H32V44L26 50H7L0 43V7Z",
  M: "M0 0H13L21 19 29 0H42V50H31V22L23 40H19L11 22V50H0Z",
  I: "M0 0H12V50H0Z",
  N: "M0 0H10L21 25V0H31V50H21L10 26V50H0Z",
  S: "M7 0H31L27 10H11V18L30 25V43L23 50H0L3 40H19V32L0 25V7Z",
  F: "M0 0H32L28 10H12V21H26V31H12V50H0Z",
  R: "M0 0H25L32 7V25L25 31 34 50H21L13 32H11V50H0ZM11 10V22H20V10Z",
  T: "M0 0H35V10H23V50H11V10H0Z",
};
const words = (text: string, positions: number[]) =>
  [...text].map((c, i) => (
    <path key={i} transform={"translate(" + positions[i] + " 0)"} d={letter[c]} />
  ));
export function Title() {
  return (
    <h1>
      <span className="sr-only">Two Fingers of Chrome</span>
      <svg viewBox="0 0 326 141" fillRule="evenodd" aria-hidden>
        <defs>
          <linearGradient id="tz-gilt" x2="0%" y2="100%">
            <stop stopColor="#ffe39e" />
            <stop offset=".48" stopColor="#ffc963" />
            <stop offset=".49" stopColor="#ffb942" />
            <stop offset="1" stopColor="#ff9c36" />
          </linearGradient>
        </defs>
        <g transform="translate(22 1) skewX(-9)">
          <g fill="#fff4e6" transform="scale(.88 1)">
            {words("TWOFINGERS", [0, 38, 80, 126, 161, 176, 210, 245, 278, 314])}
          </g>
          <g fill="currentColor" transform="translate(0 62) scale(.597 .76)">
            {words("OF", [0, 35])}
          </g>
          <path fill="#ff354d" d="M0 107H37V117H0ZM0 123H37V133H0Z" />
          <g fill="url(#tz-gilt)" transform="translate(44 55) scale(1.204 1.64)">
            {words("CHROME", [0, 34, 68, 104, 139, 184])}
          </g>
          <path fill="#180c16" d="M43 95 196 99 43 98ZM228 121 304 119 304 123Z" />
          <path fill="#ff314e" d="M159 99H255L207 101H170ZM240 129 297 127 251 130Z" />
        </g>
      </svg>
    </h1>
  );
}
