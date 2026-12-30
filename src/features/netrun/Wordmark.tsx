/** Hand-lettered title. Keep the accessible name on the heading. */
export function Wordmark() {
  return (
    <h1 className="nr-title">
      <span className="sr-only">After Hours</span>
      <svg viewBox="0 0 427 184" aria-hidden="true" fill="currentColor" fillRule="evenodd">
        <g transform="translate(38 0) skewX(-12)">
          <path d="M0 88 21 1H64L74 88H48L47 73H29L26 88ZM34 54H46L44 21H42Z" />
          <path d="M81 88V1H146L141 22H107V37H136V57H107V88Z" />
          <path d="M151 1H218V22H198V88H171V22H146Z" />
          <path d="M224 1H288V22H250V34H283L279 53H250V66H287V88H224Z" />
          <path d="M294 88V1H354L365 11V46L351 55L366 88H338L326 59H320V88ZM320 21V39H337L340 36V24L337 21Z" />
          <path d="M372 1H388L372 21Z" fill="var(--nr-red)" />
          <g fill="var(--nr-mint)" transform="translate(0 94)">
            <path d="M0 0H26V32H47V0H73V88H47V54H26V88H0Z" />
            <path d="M80 11 92 0H142L154 11V76L141 88H93L80 76ZM106 24V63L110 67H124L128 63V24L124 21H110Z" />
            <path d="M161 0H187V63L191 67H205L209 63V0H235V76L222 88H174L161 76Z" />
            <path d="M242 88V0H302L313 10V46L299 55L314 88H286L274 59H268V88ZM268 21V39H285L288 36V24L285 21Z" />
            <path d="M320 12 333 0H396L391 21H346V32L379 38L390 48V76L378 88H314L319 67H364V56L331 50L320 40Z" />
          </g>
        </g>
      </svg>
    </h1>
  );
}
