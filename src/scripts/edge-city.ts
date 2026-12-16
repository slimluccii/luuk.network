import { bunnyRegions } from "~/data/bunny-regions";

/**
 * The city of a Bunny edge location, from the PoP code in its `Server` header. The header numbers
 * the servers of a region ("DE1" is region "DE"), so the code is tried as it is and then without
 * its trailing digits. An unknown code is returned as it came, which still says something.
 */
export function edgeCity(code: string) {
  return bunnyRegions[code] ?? bunnyRegions[code.replace(/\d+$/, "")] ?? code;
}
