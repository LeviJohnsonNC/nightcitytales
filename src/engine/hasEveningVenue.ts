// Keep the browser's availability check separate from the private cast.
// eveningVenue.test.ts checks these keys against every profile in the atlas.
const locations = new Set(["t10", "g6", "t9"]);

export function hasEveningVenue(location: string): boolean {
  return locations.has(location);
}
