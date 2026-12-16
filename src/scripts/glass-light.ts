/**
 * Lets glass catch the mouse as a light: every glass surface on screen within reach of the
 * pointer gets the pointer's position in its own box, which glass.css turns into a glint on
 * the rim and the surface. A finger does not light the glass, it would only flash under a tap.
 */

/** Matches --glass-light-reach in glass.css. */
const REACH = 220;

type Box = { left: number; top: number; right: number; bottom: number };

/** The pointer's place inside a box, or null when its light does not reach the box. */
export const lightIn = (box: Box, x: number, y: number, reach = REACH) =>
  x < box.left - reach || x > box.right + reach || y < box.top - reach || y > box.bottom + reach
    ? null
    : { x: x - box.left, y: y - box.top };

export const startGlassLight = () => {
  const onScreen = new Set<HTMLElement>();
  const lit = new Set<HTMLElement>();
  let pointer: { x: number; y: number } | null = null;
  let queued = false;

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) onScreen.add(target as HTMLElement);
      else onScreen.delete(target as HTMLElement);
    }
  });
  document.querySelectorAll<HTMLElement>(".glass").forEach((glass) => observer.observe(glass));

  const dim = (glass: HTMLElement) => {
    glass.style.removeProperty("--glass-light-x");
    glass.style.removeProperty("--glass-light-y");
    lit.delete(glass);
  };

  const shine = () => {
    queued = false;
    if (!pointer) return lit.forEach(dim);
    const { x, y } = pointer;
    // Measure everything before writing anything, so the page lays out once.
    const places = [...onScreen].map(
      (glass) => [glass, lightIn(glass.getBoundingClientRect(), x, y)] as const,
    );
    for (const [glass, place] of places) {
      if (!place) {
        if (lit.has(glass)) dim(glass);
        continue;
      }
      glass.style.setProperty("--glass-light-x", `${Math.round(place.x)}px`);
      glass.style.setProperty("--glass-light-y", `${Math.round(place.y)}px`);
      lit.add(glass);
    }
    for (const glass of lit) if (!onScreen.has(glass)) dim(glass);
  };

  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(shine);
  };

  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      queue();
    },
    { passive: true },
  );
  // The glass moves under a still pointer while the page scrolls.
  addEventListener("scroll", () => pointer && queue(), { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    pointer = null;
    queue();
  });
};
