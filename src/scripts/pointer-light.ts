/**
 * The pointer as a light for the background scene: where it is, and whether it shines. A mouse
 * shines from its first move until it leaves the page; a finger shines while it touches, and a
 * touch that turns into a scroll lets it fade.
 */
export const pointerLight = { x: -1e4, y: -1e4, shining: false };

const place = (event: PointerEvent) => {
  pointerLight.x = event.clientX;
  pointerLight.y = event.clientY;
  pointerLight.shining = true;
};
const release = (event: PointerEvent) => {
  if (event.pointerType !== "mouse") pointerLight.shining = false;
};

addEventListener("pointermove", place, { passive: true });
addEventListener("pointerdown", place, { passive: true });
addEventListener("pointerup", release, { passive: true });
addEventListener("pointercancel", release, { passive: true });
document.documentElement.addEventListener("pointerleave", () => (pointerLight.shining = false));
