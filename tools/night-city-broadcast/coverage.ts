/// <reference types="node" />
/** Optional publication audit. Run with bun tools/night-city-broadcast/coverage.ts.
 * Synthetic events stop at the actual paper. Only its output reaches tune(). */
import assert from "node:assert/strict";
import { DISTRICTS } from "../../src/engine/geography";
import { PLACE_FLAGS } from "../../src/engine/placeState";
import { placeChangedEventData } from "../../src/engine/ledger";
import { generateJob } from "../../src/engine/missions/generator";
import { GROUNDS, OUTDOOR_HOURS } from "../../src/engine/outdoors";
import { groundScene } from "../../src/engine/placeLayout";
import { screamsheet, type SheetEvent } from "../../src/engine/screamsheet";
import { tune } from "../../src/features/broadcast/feed";
import { backFaces } from "../../src/features/play/courtyard/backWalls";
import { exposedSpans } from "../../src/features/play/courtyard/frontage";

const handle = "PRIVATE-SENDER";
function verify(event: SheetEvent, district?: string) {
  const items = screamsheet({ events: [event], handle });
  const { paper, lineup } = tune([...items, ...items], { day: 8, minute: 15 }, district);
  const slot = lineup.find((p) => p.show === "desk");
  assert.equal(paper.size, items.length);
  assert.equal(!!slot, !!items.length);
  assert.ok(!JSON.stringify(lineup).includes(handle));
  if (slot) {
    const { key, kicker, headline, deck, placeName, day } = items[0]!;
    assert.deepEqual(slot.item, { key, kicker, headline, deck, placeName, day });
    assert.equal(paper.get(key), slot.item);
    assert.equal(slot.archive, day !== 8 && day !== 7);
    const elsewhere = tune(items, { day: 8, minute: 840 }, "the_glen");
    assert.deepEqual(
      elsewhere.lineup.find((p) => p.show === "desk"),
      slot,
    );
  }
  return slot;
}

const place = { cases: 0, inPrint: 0, archive: 0, empty: 0 };
for (const district of DISTRICTS)
  for (const venue of district.locations)
    for (const flag of PLACE_FLAGS)
      for (const set of [true, false])
        for (const day of [undefined, 1, 7, 8])
          for (let i = 0; i < 4; i++) {
            const result = verify(
              {
                id: `case-${venue.key}-${flag}-${i}`,
                seq: 4,
                type: "place_changed",
                data: placeChangedEventData({ placeKey: venue.key, flag, day, set }),
              },
              district.key,
            );
            place.cases++;
            if (!result) place.empty++;
            else if (result.archive) place.archive++;
            else place.inPrint++;
          }

let quiet = 0,
  told = 0;
for (let seed = 1; seed <= 128; seed++) {
  const mission = generateJob(seed);
  const data = {
    missionId: mission.id,
    day: 8,
    findings: [{ observation: "clean", count: 1, because: handle }],
    payment: { agreed: 500, paid: 500 },
  };
  const job = { id: "job-" + seed, seq: 1, type: "job_settled", data };
  assert.equal(verify(job), undefined);
  quiet++;
  // A story writes its own headline, whoever did it.
  const story = {
    id: "test",
    title: "Unprinted",
    news: { headline: "A sign", deck: "It is lit." },
  };
  assert.equal(verify({ ...job, data: { ...data, story } })?.item.kicker, "FRONT PAGE");
  told++;
}
assert.ok(told && place.inPrint && place.archive && place.empty);
console.log({ place, quiet, told });
// Optional layout census. "here" uses the venue's own map. Other values
// describe possible nearby spots. These counts precede camera and light culling.
if (process.argv.includes("--streets")) {
  for (const at of GROUNDS) {
    const venues = new Set<string>(),
      districts = new Set<string>();
    const counts = { boards: 0, exposed: 0, tall: 0, maxHung: 0 };
    for (const district of DISTRICTS)
      for (const venue of district.locations)
        for (const hour of OUTDOOR_HOURS) {
          counts.boards++;
          const { arena } = groundScene(
            venue.key,
            { at, weather: "rain", things: [] },
            hour,
          ).layout;
          const env = arena.environment;
          if (!env?.outdoors) continue;
          let hung = 0;
          const surfaces = new Set<string>();
          for (const { structure, edge, screens } of backFaces(arena)) {
            for (const panel of screens ?? []) {
              hung++;
              const spans = exposedSpans(structure, edge, env.structures);
              if (!spans.some(([a, b]) => a <= panel.s - panel.w / 2 && b >= panel.s + panel.w / 2))
                continue;
              const key = [structure.id, edge, panel.n].join("/");
              assert(!surfaces.has(key), key);
              surfaces.add(key);
              if (panel.h > panel.w) counts.tall++;
              venues.add(venue.key);
              districts.add(district.key);
            }
          }
          assert(hung <= 4);
          counts.maxHung = Math.max(counts.maxHung, hung);
          counts.exposed += surfaces.size;
        }
    console.log({ at, venues: venues.size, districts: districts.size, ...counts });
  }
}
