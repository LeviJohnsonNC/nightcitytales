# Cyberware catalog art

All 96 catalog items have dedicated illustrations at two sizes. The [fitting view](character-sheet/CYBERWARE.md) uses the same item art as the character sheet. The first-night selection still follows `first-chrome.json`.

## Adding a device

1. Name the transparent source `<id>.png` with the exact ID from `src/data/rules/catalog.json`. Draw a single piece of hardware with a clear silhouette. Show internal devices as sealed modules.
2. Keep the original outside the conversion directory. Run `node tools/art/webp.mjs <directory> --widths=1024,512` on working copies. This removes the converted PNGs.
3. Put `<id>.webp` and `<id>-512.webp` in `public/images/cyberware/`. Register `cyberware.<id>` under `itemArt` in `src/data/art/manifest.json`. Give the item its own key even if a gear entry uses the same ID.
4. Run `bun run test src/features/chargen/__tests__/artFiles.test.ts`. This checks every catalog key against the resolver and verifies both files.
5. Check the item in the catalog, on its [scan](art-style.md#the-cyberware-scan) and in the parts list at desktop and phone sizes. Keep the silhouette clear against all three scan colors.
