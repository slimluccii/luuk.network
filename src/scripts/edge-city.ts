import { bunnyCitiesInDutch, bunnyRegions } from "~/data/bunny-regions";

/**
 * The city of a Bunny edge location, from the PoP code in its `Server` header, in the page's
 * language. The header numbers the servers of a region ("DE1" is region "DE"), so the code is
 * tried as it is and then without its trailing digits. An unknown code is returned as it came,
 * which still says something.
 */
export function edgeCity(code: string, locale = "en") {
  const city = bunnyRegions[code] ?? bunnyRegions[code.replace(/\d+$/, "")];
  if (!city) return code;
  return locale.startsWith("nl") ? (bunnyCitiesInDutch[city] ?? city) : city;
}
