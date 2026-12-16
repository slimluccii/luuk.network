/**
 * Whether ambient motion plays. A visitor's own choice is remembered; without
 * one, motion follows prefers-reduced-motion. The background reports whether
 * it can run at all, so a pause control only shows when there is motion to pause.
 */

const STORAGE_KEY = "motion";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

let paused = readStored() === null ? reducedMotion.matches : readStored() === "paused";
let available = false;
const pauseListeners = new Set<(paused: boolean) => void>();
const availableListeners = new Set<() => void>();

reducedMotion.addEventListener("change", () => {
  if (readStored() === null) update(reducedMotion.matches);
});

function update(value: boolean) {
  paused = value;
  pauseListeners.forEach((listener) => listener(paused));
}

export const isMotionPaused = () => paused;

export function setMotionPaused(value: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, value ? "paused" : "playing");
  } catch {
    // Storage can be blocked; the choice then lasts for this page only.
  }
  update(value);
}

export function onMotionPausedChange(listener: (paused: boolean) => void) {
  pauseListeners.add(listener);
}

export function markMotionAvailable() {
  available = true;
  availableListeners.forEach((listener) => listener());
}

export function onMotionAvailable(listener: () => void) {
  if (available) listener();
  else availableListeners.add(listener);
}
