# Everybody in a fight

The owner, 22 December 2026: "can you do a better job with a decent variety of people? Later
on I want my own character to look exactly like me." And: "remember this is a cyberpunk setting
so keep that style in mind, but make sure they're distinguishable from each other."

## Where to see them

Start a local fight with `/test-fight?seed=5&fight=club&who=solo`. Select the team and
choose **Shoot**. Switch between Saint and Bulwark. Their faces come from the people
on the board, including Bulwark’s mask. The text, chances and commands also work if
there is no picture. Short landscape screens give that space to the firing controls.

For people who come from a place, try
`/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=ember`.
These fixtures run without an account and save nothing. See the
[cast review](character-models/REVIEW.md) for home, gear and phone examples.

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

The apartment, equipment mirror and [fight](skirmish.md#the-people-move) fit
the same face and clothes to a moving skeleton. At a distance the smaller mesh
keeps the profile and colors. Close up, the eyes, moving lids, hair, hands,
cloth and chrome get more detail.

- `src/features/likeness/models/casting.ts` and `residents.ts` fit the familiar
  people. `stranger.ts` gives unnamed people stable features from their identity.
  They share a library of heads. A new line of prose does not create a new sculpt.
- `design.ts` selects the face, hair, silhouette and equipment from each look.
  A saved [player appearance](character-likeness.md) takes precedence over a
  Role’s demonstration model. The [equipment](player-equipment.md) and
  [implants](player-cyberware.md) use the campaign inventory.
- `tools/art/models/` builds the meshes in `public/images/people/models/`.
  See the [build and review steps](character-models/REVIEW.md#reproduce-the-checks)
  before changing the geometry. The smaller `.fig` assets still cover missing
  parts, some props and individual model failures.
- The chosen target uses one still from the loaded fight. Life can draw a small
  face for someone without their own art. Existing player portraits and
  [painted scenes](faces-of-night-city/README.md) stay in place. The painted
  layers in `peopleAtlas.ts` still work as a fallback for Life portraits.

A description can suggest an outfit or hair color. A walk-on still draws from the
features in the library. Only the player has a full appearance editor.
