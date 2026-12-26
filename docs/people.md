# Everybody in a fight

The owner, 22 December 2026: "can you do a better job with a decent variety of people? Later
on I want my own character to look exactly like me." And: "remember this is a cyberpunk setting
so keep that style in mind, but make sure they're distinguishable from each other."

Everybody used to be drawn as the same armored mercenary, a young nurse included. Now each
person on the board is dressed as they were written, and their face in the turn order is cut
from the same drawing.

## See them

`/scene-review` composes a real fight in Life and draws it. No account, nothing saved:

`/scene-review?at=l1&where=the ward&fight=The young nurse:fists@the desk,A guard:pistol&also=An old man in a green coat@the beds&crowd=packed`

`fight` is who comes at the player, each `name:kind@where`; `also` is who is just there.
Add `outside=` or `inside=` as in [place-looks.md](place-looks.md).

## How somebody gets their look

1. **The GM says it**, off closed lists (`src/data/cast/people-looks.json`, `houseRule: true`):
   `as` (31 kinds of clothes), `color`, `hair`, `hair_color`, `gender`, and `by`, the thing they
   are standing at.
2. **Their name says it** where the GM did not: "the old man in the green coat"
   (`lookFromWords`, `engine/personLook.ts`).
3. **What they fight with says it** when nobody did.
4. **One of the cast looks like their portrait** (`cast` in `src/data/cast/people-drawn.json`).

`features/play/people/appearance.ts` then dresses the whole room at once, so nobody nearby has
the same clothes in the same color, or the same glow, unless it is a uniform. The same person
looks the same every time. The player wears the style, hairstyle and shades picked in
creation, and plate over it when they wear plate (`playerLook`).

A look is a picture and never a rule: no roll, price or prompt reads it.

## Where they stand

`by` puts somebody within a step of the thing they were at (`engine/standingAt.ts`), and the
player faces them there. If the thing is one an alley can have (an open utility cabinet, a
stall, a fire), it is put on the map even when the GM forgot to list it.

## How they are drawn

There is no image model in this. `tools/art/people` holds a small sculptor: bodies, heads and
weapons as solid shapes, posed and lit from the board's own angle.

- 36 outfits and about 45 heads for each of two builds, 10 weapons, 25 poses, front and back.
- Each part is two small files in `public/images/people`: how the light falls, and what each
  pixel is made of (skin, cloth, trim, hair, glow). The board colors them (`peoplePaint.ts`),
  so one drawing gives any number of people.
- `peopleAtlas.ts` puts one person together, and keeps a half-size sheet for when they are
  small on the screen. `peoplePose.ts` picks the pose.

```sh
bun run tools/art/people/try.ts out.png nurse-w short-w   # look at one
bun run tools/art/people/bake.ts body/nurse               # draw them for the game
```

A new outfit is a shape in `figure.ts`, a row in `wardrobe.ts`, its colors in
`people-drawn.json`, and a look that wears it in `people-looks.json`. `people.test.ts` fails if a
list names a drawing that is not there.

[The player's appearance](character-likeness.md) can be edited from the character sheet.
The apartment and moving combat figures use the same fitted head and body. The older
pose sheets select the closest available hair, headgear and outfit drawings and use the saved
skin and hair colors. [Player equipment](player-equipment.md) describes how both scenes select
armor, carry weapons and show damage. [Installed cyberware](player-cyberware.md) uses the
same skeleton, down to the bone a built-in weapon slides out of.

The [new fight](skirmish.md), which most of the game now uses, cuts moving figures from the same
shapes instead of drawing poses: every outfit and head here has one, and `lifeCast.ts` dresses people
in them from the same look. On `/test-fight`, its ten characters and the people sent after them wear outfits and heads of their own: [skirmish.md](skirmish.md), "The people move".

## Not done

- The older pose sheets still have two basic frames and a fixed set of poses.
- A description alone cannot give a walk-on a custom scar or face.
- The people a job was written around keep the badges and colors they had.
