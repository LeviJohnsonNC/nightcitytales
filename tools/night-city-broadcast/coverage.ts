/// <reference types="node" />
/** Optional publication audit. Run with bun tools/night-city-broadcast/coverage.ts.
 * Synthetic events stop at the actual paper. Only its output reaches tune(). */
import assert from "node:assert/strict";
import { DISTRICTS } from "../../src/engine/geography";
import { PLACE_FLAGS } from "../../src/engine/placeState";
import { placeChangedEventData } from "../../src/engine/ledger";
import { generateJob } from "../../src/engine/missions/generator";
import { screamsheet, type SheetEvent } from "../../src/engine/screamsheet";
import { tune } from "../../src/features/broadcast/feed";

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
  leaks = 0;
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
  if (mission.investigation && mission.offer) {
    const leaked = { ...data, evidenceEnding: "leaked" };
    assert.equal(verify({ ...job, data: leaked })?.item.kicker, "LEAKED FILE");
    leaks++;
  }
}
assert.ok(leaks && place.inPrint && place.archive && place.empty);
console.log({ place, quiet, leaks });
