# Character study

One playable character from the owner’s apartment reference, built as an isolated visual study. This branch is independent of #594. The earlier draft stays paused for art review.

## Local review

From the repository root with the frozen Bun dependencies installed, run `bun tools/art/hero/proof.mjs /tmp/hero.html`. Open the resulting file in a browser with WebGL 2. Drag to rotate the model or use the arrow keys. Press G for the removable glasses.

The page works offline. It bundles the game’s Body, the measured mesh, its own material shader and original multi-view textures. It loads no campaign and makes no portrait or model requests. No game route imports the tool.

The current proof covers the face first. It does not address every haircut, skin tone, build, implant, expression, lighting condition or supported phone. The goal is to judge one moving character carefully before deciding what to carry across the cast.
