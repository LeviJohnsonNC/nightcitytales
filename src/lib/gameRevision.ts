// Vite supplies a reproducible public source ID to each bundle at build time.
export const gameRevision = import.meta.env["VITE_GAME_REVISION"] as string | undefined;
