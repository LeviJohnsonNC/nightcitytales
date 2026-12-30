/** bun tools/shops/stock.ts — matched shelves, without purchases, friendships or supply shocks.
 * Report the local layer alongside the unchanged ordinary list. Seeing a return is not a discovery. */
import {
  PLACE_SHOPS,
  getVendor,
  placeVendorId,
  shopStock,
  stockItemKey,
  localFindWeek,
} from "../../src/engine";
import { strict as assert } from "node:assert";

const vendors = PLACE_SHOPS.map((s) => getVendor(placeVendorId(s.vendor, s.place)));
const pilots = new Set(["street@k3", "gun_shop@d3", "home@h3"]);
const stats = Object.fromEntries(
  [...pilots].map((id) => [
    id,
    {
      eligible: 0,
      specials: 0,
      first: 0,
      returned: 0,
      firstUnderOrAt50: 0,
      quiet: 0,
      gotOneByWeek8: 0,
      laterRegularFirsts: 0,
      laterLocalFirsts: 0,
    },
  ]),
);
let allQuiet = 0;
for (let seedIndex = 0; seedIndex < 100; seedIndex++) {
  const seed = "shopping-review-" + seedIndex;
  const quiet = Array<boolean>(8).fill(true);
  for (const vendor of vendors) {
    const seen = new Set<string>();
    let last = false,
      found = false;
    for (let week = 0; week < 8; week++) {
      const stock = shopStock({ vendor, day: 1 + week * 7, seed });
      const extras = stock.filter((i) => i.layer === "local");
      const statsFor = stats[vendor.id];
      if (!statsFor) {
        assert(!extras.length);
        continue;
      }
      if (!last) statsFor.eligible++;
      const special = extras.some((i) => i.key === "special");
      assert.equal(special, localFindWeek(seed, vendor.id, week));
      assert(!(special && last));
      if (special) {
        statsFor.specials++;
        quiet[week] = false;
        found = true;
      } else statsFor.quiet++;
      last = special;
      for (const item of stock) {
        if (!item.available) continue;
        const key = stockItemKey(item);
        if (!seen.has(key)) {
          if (item.layer === "local") {
            statsFor.first++;
            if (item.price <= 50) statsFor.firstUnderOrAt50++;
            if (week >= 2) statsFor.laterLocalFirsts++;
          } else if (week >= 2) statsFor.laterRegularFirsts++;
          seen.add(key);
        } else if (item.key === "special") statsFor.returned++;
      }
    }
    if (found && stats[vendor.id]) stats[vendor.id]!.gotOneByWeek8++;
  }
  allQuiet += quiet.filter(Boolean).length;
}
console.log(
  JSON.stringify(
    { vendors: vendors.length, observations: vendors.length * 800, allQuiet, stats },
    null,
    2,
  ),
);
