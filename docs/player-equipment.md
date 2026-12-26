# Player equipment at home and in combat

Open the apartment and press the shield button, **Inspect equipment**. Drag to turn, flip to the
back, zoom in and switch on neon lighting. The list shows the condition of the worn body and head
pieces separately. The panel is read-only. The character sheet's **Appearance** editor still
controls the person underneath.

![Ember in a damaged Heavy Armorjack and light helmet, and the back of Echo’s Bodyweight Suit on a phone](player-equipment/apartment.webp)

## Try the same character in both scenes

Open these paths on the preview. The examples use the game renderer without an account. They do
not change a saved character.

```text
/test-home?model=ember&body=heavy_armorjack&head=light_armorjack&sp=5&guns=assault_rifle,heavy_pistol,heavy_melee&carry=medtech_bag
/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=ember&body=heavy_armorjack&head=light_armorjack&sp=5&guns=assault_rifle,heavy_pistol,heavy_melee&carry=medtech_bag
```

1. At home, check the red shoulder plates and blue helmet. The coat has 5 of 13 SP. The helmet
   still has 11 of 11. Flip around to see the medical pack and rifle.
2. In combat, press the current weapon to cycle from rifle to pistol to sword. Watch the stock
   rise over the shoulder when the rifle goes away. A drawn weapon leaves its mount.
3. Try `sp=0` and `sp=13` at home. The plates show different wear and keep their shape.
   Remove `head=light_armorjack` to see Ember's hair again. Try `model=rook` and `model=echo`
   to compare a broad and a lean build.

![Crops of live combat frames showing rifle, pistol and sword in the player's hands](player-equipment/combat.webp)

## What the figure represents

![Eight armor types on the same character, with matching headgear where available](player-equipment/armor.webp)

- The apartment and moving fight use the same eight body styles. The Bodyweight Suit has no
  matching helmet. Other helmets can be worn with it. A lost point of protection never turns
  a heavy plate into a different item. Plating under the skin cannot create a helmet.
- A sling, holster and sheath each have room for one model. Overflow appears as **Packed**.
  Several weapons share a model by class. Armor, hands and packs move on the character's
  skeleton. Small items share pouches. Some carried items have no separate visible model.
- Purchased clothes and starting outfits select a cut and colors. Armor can cover them.
  Equipped eyewear and breathing masks sit over the face. A saved portrait stays as it was.
  The [wardrobe](player-style.md) can put outer gear aside in the apartment. The equipment
  inspector and fights still show what is equipped.
- The older fixed-pose combat board uses the closest available outfit and headgear drawings
  on newly created encounters. It has no 3D attachments. The apartment and moving board
  also show [installed cyberware](player-cyberware.md).

![The same Heavy Armorjack at 13, 6 and zero SP with an undamaged helmet](player-equipment/condition.webp)

## Where the data comes from

`liveInventory` uses the campaign rows, with the sheet fallback for older campaigns. It resolves
starting packages before `wornLayers` selects the same equipped rows used by `armorLoadout`.
Where the fight records armor source IDs and gun rows, those identify the pieces. The moving
board applies the displayed strike tally to the starting body SP, including after reopening a
fight. The apartment reads the resulting inventory condition and refreshes when repairs land.
Neither view writes gear, grants protection or changes the encounter.

`src/features/likeness/equipment.ts` selects the pieces. The clothes and sheaths are baked with
the project's people tools. `armor.ts` fits armor and packs, `mounts.ts` places stowed weapons,
and the renderer shades wear in the scene. The same clothing code dresses the inspector.

For final player review, visit home in a campaign, compare both armor slots with inventory,
start a fight, switch weapons, reload the fight after a hit and return home. Check the same
outfit and the remaining SP again after repair. Include a physical phone in that pass.
