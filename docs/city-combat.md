# Fighting across Night City

Try `/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo`.
This opens a fight at Air without writing a campaign. Swap `g2` for any key below.
For the wider view, use `/scene-review?at=g2&seed=5&actors=1&reveal=0`.

| Place                | Key | What to look for                                                   |
| -------------------- | --- | ------------------------------------------------------------------ |
| Air                  | g2  | A pale ring in the polished tile below each hanging light          |
| The Afterlife        | b1  | Green strips along the bar and a red break in the backlit wall     |
| Woodchipper’s Garage | v7  | Oil, rough aggregate and violet light across the service bay       |
| The Paper Lantern    | h7  | Warm wood grain and narrow slats in front of the painting          |
| 1st Night City Bank  | g1  | Chandeliers reflected in veined stone, soft light on the carpet    |
| Short Circuit        | a11 | Cold strips and worn metal underfoot                               |
| Club Atlantis        | g6  | Reflected rings on the hard floor that disappear across the carpet |
| Xanadu               | t10 | The grain of the rink under the coloured lights                    |

![The Afterlife, Woodchipper’s Garage, The Paper Lantern and 1st Night City Bank in full-room view](city-combat/places.webp)

## The same address in both views

The playable test used to drop the place key between composing a Life fight and
drawing its board. Air had its name but got a generic club. A Life scene now
supplies its address to the review fixture. Plain layout templates still need
an explicit place because their location keys are placeholders.

![Same opening at Air in the playable test, before above and after below](city-combat/air.webp)

The Afterlife and Air at 390 × 844. The action tray, percentages and melee
warning stay in view on both floors.

![The Afterlife and Air with the same first turn at phone width](city-combat/phone.webp)

## What changed

- 155 of the [157 named interiors](place-looks.md) use one shared sheet for grain
  and the small, 640-pixel edition of their own dossier painting. Totentanz and
  Continental Brands Offices keep their custom art. Exteriors, including Heywood
  Docks, keep their existing rendering.
- The floor and wall painters work in metres. The palette, joints, room wear and
  movement markings stay in place. Lamp reflections follow the material under each
  fixture. A generated room uses its own finishes without borrowing a nearby picture.
- A lightbox fits a continuous run of wall, clear of doors. It uses the upper part
  of the painting, framed in wood, metal or glass. Its light stays inside the
  adjoining room. The existing light switch controls it. The lightbox adds no
  cover, blockers or targets. Shooting the bars at Air and Bear’s still takes
  down the masks and the bear.
- Both images decode alongside the other scene sources. The board bakes the
  materials and reflections at setup. If either image is missing, the existing
  painters can draw the scene without it. No new animation loop, rules, saved
  data or AI calls.

## Review

Automated checks cover the named locations, their small images, the wall behind
each lightbox, the spill bounds, unchanged maps, the test fight and the fallback.
For manual checks in scene review, append `&lights=0`, `&night=0` or
`&damage=destroyed` separately. Try `&inside=flat&light=dark` at Air to see an
upstairs flat. Compare the fighter outlines and floor markers on pale tile,
dark metal and worn concrete. The local browser uses software rendering.
Hardware timing and a first-time player check are still [open](cinematic-combat.md).

## Texture source

Built-in ImageGen supplied a 1254 × 1254 original. The game ships only
[grain.webp](../public/images/combat/places/grain.webp), 768 × 768 and 155,728 bytes,
packed with `magick original.png -resize 768x768 -quality 82 grain.webp`.
The venue paintings already belonged to the atlas. Existing combat materials
at Totentanz and Continental Brands informed the texture brief.

<details>
<summary>Final generation prompt</summary>

> Generate ONE square game material atlas for Night City Tales, a gritty cyberpunk isometric tactics game. Follow the existing project's combat surface sheets shown above for realism and tactile grain, with bespoke materials below. Required delivery: an exact 2 by 2 grid of four different seamless square flat surface textures meeting precisely at the 50% boundaries. Full bleed quadrant to quadrant, zero gaps, borders, frames or labels. A straight orthographic top-down scan, directly usable as albedo detail maps. Each material covers about four meters. The image is almost entirely grayscale with mid-gray average brightness in each quadrant, strong varied material detail both fine and coarse, natural wear. No perspective, shadows of objects, lighting gradient, vignettes, scenery, neon colors, reflections, people, objects or text. Upper left: exquisite smoke-gray marble, striking thin wispy branching pale mineral veins and darker strata drift diagonally across a single continuous cut stone slab with subtle depth, no seams. Upper right: continuous satin ash wood veneer surface, prominent flowing horizontal tight and loose wavy grain, dark annual figuring across long elegant swirls, absolutely no plank seams. Lower left: heavily serviced steel-gray concrete, coarse exposed aggregate with spalled grit, patchy darker grease stains, scuff arcs, thin shallow hairline cracks and ground-in dirt, continuous unbroken surface, no joints. Lower right: machined gunmetal deck plating with numerous small closely packed raised non-slip diagonal diamond treads, rubbed silver edges, dark fine recessed grime and a few incidental diagonal tooling scratches scuffed over them. No big panels or borders. Every material fills its entire square right to the edge, even illumination. High-end physical game textures, crisp and detailed at thumbnail scale.

</details>
