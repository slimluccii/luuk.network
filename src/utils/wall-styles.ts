import { WALL_STYLES, type WallStyle } from "~/scripts/wall-ornaments";

/** A small deterministic generator, so one build gives every page the same order on every render. */
function random(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * The order of the wall's carvings for a page: every style once, shuffled per page and per build.
 * Section n of the page gets style n, so no style repeats on a page while there are enough styles.
 */
export function wallStylesFor(pathname: string, seed = __WALL_SEED__): WallStyle[] {
  const next = random(`${seed}:${pathname}`);
  const styles = Object.keys(WALL_STYLES) as WallStyle[];
  for (let i = styles.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [styles[i], styles[j]] = [styles[j], styles[i]];
  }
  return styles;
}
