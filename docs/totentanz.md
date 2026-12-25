# Totentanz combat art

The club's lighting rack controls the moving beams and their reflections. Destroy it and the show stops.
The underlying room stays lit so you can still see the next move. The shot, cover damage, shock victims
and injuries come from the usual Skirmish events. This adds no combat rules or saved state.

## Play the exchange

Open `/test-fight?seed=5&fight=club&who=solo` and choose **One team**. With the pointer off the
board, press Right five times, Up twice, then Enter. On round two, press R and then E three times to select
**Lighting rack**. Look for **Catches Bulwark**. Press Enter to fire. Check the flash on the floor,
the arc to Bulwark and the missing stage beams. Check that the next action is still readable.
Use seed 12 for the wide opening view.

## In the browser

[Opening at 1440 × 900](totentanz/02-Desktop.webp) · [Opening at 390 × 844](totentanz/04-Phone.webp) · [Rack discharge](totentanz/07-Arc.webp)

## How it is drawn

- The club loads [three WebP images](../public/images/combat/totentanz) through the existing
  optional image loader. [Exact prompts and export settings](totentanz-prompts.json) accompany them.
  They were generated with the built-in image tool and resized and encoded for the web.
- The sign and windows follow contiguous stretches of real wall. The ceramic, vinyl, metal and
  speaker textures use the game's existing floor and prop geometry. The room can draw without the files.
- Phaser reuses two small masks for haze and broken reflections. Reduced motion holds the beams
  still, omits the added shot reflections and shortens the electrical effect.
- The camera only widens if the fighters still fit at tactical scale. At small scales the health
  plates clear the figures. The plate change applies to all Skirmishes, as does the quicker server
  discharge in the tower. The tower keeps its own server name and lighting.
