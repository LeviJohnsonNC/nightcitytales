# Character study

One playable character from the owner’s apartment reference, built as an isolated visual study. This branch is independent of #594. The earlier draft stays paused for art review.

## Local review

From the repository root with the frozen Bun dependencies installed, run `bun tools/art/hero/proof.mjs /tmp/hero.html`. Open the resulting file in a browser with WebGL 2. Drag to rotate the model or use the arrow keys. Press G for the removable glasses.

The page works offline. It bundles the game’s Body, the measured mesh, its own material shader and original multi-view textures. It loads no campaign and makes no portrait or model requests. No game route imports the tool.

For matched apartment frames, start `bun run dev --host 127.0.0.1 --port 5837` and run `node tools/scenes/hero-study.mjs http://127.0.0.1:5837 /tmp/hero-room control at=6.99,2.42`. On a Mac with supported Chromium use `--metal`. The tool visits `/test-home`, walks the stock Solo to the requested spot, and takes the comparison before fitting the prototype. It applies the alternate draw and relaxed pose to that fixture instance, including the role picker image, then restores them. The room still owns the view, lamps and shadows. The full figure has separate portrait and room meshes.

The current proof covers one reference man. It does not address every haircut, skin tone, build, implant, expression, lighting condition or supported phone. The goal is to judge one moving character carefully before deciding what to carry across the cast.
