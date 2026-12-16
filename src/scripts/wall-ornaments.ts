/**
 * The carvings on the wall behind the page, one style per section. Each draws in white on black
 * into a 2D canvas of the panel's size: white is cut into the stone, the rest is the wall face.
 * Shapes stay clear of religious symbols and of anything that reads as an eye.
 */

const TAU = Math.PI * 2;
const PHI = (1 + Math.sqrt(5)) / 2;

type Context = CanvasRenderingContext2D;

function arc(c: Context, x: number, y: number, r: number, a0: number, a1: number, w: number) {
  c.lineWidth = w;
  c.beginPath();
  c.arc(x, y, r, a0, a1);
  c.stroke();
}

function ring(c: Context, x: number, y: number, r: number, w: number) {
  arc(c, x, y, r, 0, TAU, w);
}

function line(c: Context, x0: number, y0: number, x1: number, y1: number, w: number) {
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}

function dot(c: Context, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** A pointed arch from x0 to x1, springing at y: two arcs centred inside the span meet at the apex. */
function lancet(c: Context, x0: number, x1: number, y: number, w: number, bottom: number) {
  const r = (x1 - x0) * 0.85;
  const mid = (x0 + x1) / 2;
  const left = x0 + r;
  const right = x1 - r;
  const apex = y - Math.sqrt(r * r - (mid - left) ** 2);
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x0, bottom);
  c.lineTo(x0, y);
  c.arc(left, y, r, Math.PI, Math.atan2(apex - y, mid - left) + TAU);
  c.arc(right, y, r, Math.atan2(apex - y, mid - right), 0);
  c.lineTo(x1, bottom);
  c.stroke();
}

/** Round lobes inside a circle, as in gothic tracery. */
function foil(c: Context, x: number, y: number, r: number, lobes: number, w: number) {
  const lobe = (r * Math.sin(Math.PI / lobes)) / (1 + Math.sin(Math.PI / lobes));
  for (let i = 0; i < lobes; i++) {
    const a = -Math.PI / 2 + (i / lobes) * TAU;
    arc(
      c,
      x + Math.cos(a) * (r - lobe),
      y + Math.sin(a) * (r - lobe),
      lobe,
      a - Math.PI * 0.62,
      a + Math.PI * 0.62,
      w,
    );
  }
}

/** A band of meander (key pattern) between two rules. */
function meander(c: Context, x0: number, x1: number, y: number, u: number) {
  c.lineWidth = 2;
  c.beginPath();
  for (let x = x0; x + 4 * u <= x1; x += 4 * u) {
    c.moveTo(x, y + 3 * u);
    c.lineTo(x, y);
    c.lineTo(x + 3 * u, y);
    c.lineTo(x + 3 * u, y + 2 * u);
    c.lineTo(x + u, y + 2 * u);
    c.lineTo(x + u, y + u);
    c.lineTo(x + 2 * u, y + u);
    c.moveTo(x, y + 3 * u);
    c.lineTo(x + 4 * u, y + 3 * u);
  }
  c.stroke();
  line(c, x0, y - 10, x1, y - 10, 1.2);
  line(c, x0, y + 3 * u + 10, x1, y + 3 * u + 10, 1.2);
}

/** A row of invented angular marks; not a real script. */
function marks(c: Context, x0: number, x1: number, y: number, count: number) {
  const step = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const x = x0 + i * step + step / 2;
    const s = 13;
    const seed = (i * PHI) % 1;
    line(c, x, y - s, x, y + s, 2);
    if (seed > 0.3) line(c, x, y - s * 0.4, x + s * 0.7, y - s * (seed > 0.6 ? 1 : 0.1), 2);
    if (seed < 0.7) line(c, x, y + s * 0.3, x - s * 0.7, y + s * (seed > 0.4 ? 0.9 : -0.2), 2);
    if (i % 3 === 0) arc(c, x, y + s * 0.2, s * 0.45, 0, Math.PI, 1.6);
  }
}

/** Gothic tracery: a row of lancet windows with foiled roundels inside a double frame. */
function gothic(c: Context, W: number, H: number) {
  const m = Math.min(W, H) * 0.06;
  c.lineWidth = 3;
  c.strokeRect(m, m, W - 2 * m, H - 2 * m);
  c.lineWidth = 2;
  c.strokeRect(m + 10, m + 10, W - 2 * m - 20, H - 2 * m - 20);
  const n = Math.max(3, Math.round(W / 320));
  const gap = 26;
  const bw = (W - 2 * m - 80 - gap * (n - 1)) / n;
  const top = m + 60 + bw * 0.9;
  const bottom = H - m - 30;
  for (let i = 0; i < n; i++) {
    const x0 = m + 40 + i * (bw + gap);
    const x1 = x0 + bw;
    const mid = (x0 + x1) / 2;
    lancet(c, x0, x1, top, 3, bottom);
    lancet(c, x0 + 12, x1 - 12, top + 14, 1.6, bottom - 10);
    lancet(c, x0 + 22, mid - 4, top + bw * 0.62, 1.4, bottom - 24);
    lancet(c, mid + 4, x1 - 22, top + bw * 0.62, 1.4, bottom - 24);
    const r = bw * 0.2;
    ring(c, mid, top + bw * 0.18, r, 1.6);
    foil(c, mid, top + bw * 0.18, r * 0.9, i % 2 ? 4 : 3, 1.4);
    for (let k = 0; k < 9; k++) dot(c, x0 + 8 + (k * (bw - 16)) / 8, bottom + 14, 1.6);
  }
  c.lineWidth = 1.5;
  c.beginPath();
  for (let x = m + 20, k = 0; x < W - m - 20; x += 18, k++) c.lineTo(x, m + 30 + (k % 2 ? 10 : 0));
  c.stroke();
  line(c, m + 20, m + 50, W - m - 20, m + 50, 1.5);
}

/** Frieze: meander bands top and bottom, a row of medallions and a line of marks. */
function frieze(c: Context, W: number, H: number) {
  const m = Math.min(W, H) * 0.07;
  const u = 14;
  meander(c, m, W - m, m + 10, u);
  meander(c, m, W - m, H - m - 3 * u - 10, u);
  const count = Math.max(3, Math.round(W / 420));
  const cy = H * 0.47;
  const R = Math.min(W / (count * 2.7), H * 0.2);
  for (let k = 0; k < count; k++) {
    const cx = (W * (k + 0.5)) / count;
    const big = k === Math.floor(count / 2);
    const r = big ? R * 1.25 : R;
    ring(c, cx, cy, r, 3);
    ring(c, cx, cy, r * 0.86, 1.4);
    ring(c, cx, cy, r / PHI ** 2, 2.2);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      const l = i % 4 ? 6 : 13;
      line(
        c,
        cx + Math.cos(a) * r,
        cy + Math.sin(a) * r,
        cx + Math.cos(a) * (r + l),
        cy + Math.sin(a) * (r + l),
        1.2,
      );
    }
    const n = big ? 12 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const b = ((i + 0.5) / n) * TAU;
      const r0 = r / PHI ** 2;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.quadraticCurveTo(
        cx + Math.cos(b) * r * 0.62,
        cy + Math.sin(b) * r * 0.62,
        cx + Math.cos(a + TAU / n) * r0,
        cy + Math.sin(a + TAU / n) * r0,
      );
      c.moveTo(cx + Math.cos(b) * r0 * 1.2, cy + Math.sin(b) * r0 * 1.2);
      c.lineTo(cx + Math.cos(b) * r * 0.84, cy + Math.sin(b) * r * 0.84);
      c.stroke();
    }
    dot(c, cx, cy, 5);
  }
  marks(c, m + 30, W - m - 30, H * 0.76, Math.round(W / 85));
}

/** Celestial: graduated rings with a twelve-point star, orbits, a crescent and arcs of dots. */
function celestial(c: Context, W: number, H: number) {
  const cx = W * 0.62;
  const cy = H * 0.55;
  const R = Math.min(W, H) * 0.4;
  for (const [k, w] of [
    [1, 3],
    [1 / PHI, 2.4],
    [1 / PHI ** 2, 2],
    [1 / PHI ** 3, 2.4],
  ]) {
    ring(c, cx, cy, R * k, w);
  }
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    const l = i % 10 === 0 ? 18 : i % 5 === 0 ? 11 : 6;
    line(
      c,
      cx + Math.cos(a) * R,
      cy + Math.sin(a) * R,
      cx + Math.cos(a) * (R + l),
      cy + Math.sin(a) * (R + l),
      1.3,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * TAU;
    const b = a + (5 / 12) * TAU;
    const r = R * 0.94;
    line(
      c,
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r,
      cx + Math.cos(b) * r,
      cy + Math.sin(b) * r,
      1.1,
    );
    dot(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2);
  }
  const ox = W * 0.2;
  const oy = H * 0.28;
  for (let k = 1; k <= 3; k++) {
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(ox, oy, 40 * k * PHI, 16 * k, -0.35, 0, TAU);
    c.stroke();
  }
  dot(c, ox, oy, 6);
  const mx = W * 0.14;
  const my = H * 0.72;
  arc(c, mx, my, 34, -1.9, 1.9, 2.6);
  arc(c, mx + 14, my, 28, -1.75, 1.75, 1.6);
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 60; i++) {
      const a = Math.PI * 0.75 + (i / 60) * Math.PI * 0.8;
      const r = R * (1.12 + row * 0.06);
      dot(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.6 - row * 0.25);
    }
  }
}

/** Portal: one tall doorway of nested arches between columns, on steps, under a roundel. */
function portal(c: Context, W: number, H: number) {
  const mid = W / 2;
  const half = Math.min(W * 0.22, H * 0.3);
  const springing = H * 0.42;
  const floor = H * 0.86;
  for (let k = 0; k < 4; k++) {
    const inset = k * 18;
    lancet(
      c,
      mid - half + inset,
      mid + half - inset,
      springing + inset * 0.6,
      k === 0 ? 3.2 : 1.6,
      floor,
    );
  }
  for (const side of [-1, 1]) {
    const x = mid + side * (half + 40);
    c.lineWidth = 2;
    c.strokeRect(x - 14, springing - 40, 28, floor - springing + 40);
    c.strokeRect(x - 22, springing - 56, 44, 16);
    for (let y = springing; y < floor; y += 22) line(c, x - 14, y, x + 14, y, 1);
  }
  const r = half * 0.42;
  const top = springing - half * 1.05;
  ring(c, mid, top, r, 2.4);
  foil(c, mid, top, r * 0.9, 6, 1.4);
  dot(c, mid, top, 4);
  for (let s = 0; s < 3; s++) {
    const w = half + 70 + s * 34;
    line(c, mid - w, floor + 12 + s * 14, mid + w, floor + 12 + s * 14, 2);
  }
  marks(c, mid - half * 0.8, mid + half * 0.8, floor - 40, 7);
}

/** Fan vault: cones of ribs hanging from the top, with bosses where the ribs meet the rings. */
function vault(c: Context, W: number, H: number) {
  const count = Math.max(2, Math.round(W / 480));
  const R = Math.min(W / (count * 2), H * 0.55);
  const top = H * 0.12;
  for (let k = 0; k < count; k++) {
    const cx = (W * (k + 0.5)) / count;
    for (let j = 0; j <= 14; j++) {
      const a = Math.PI * (0.08 + (j / 14) * 0.84);
      const ex = cx + Math.cos(a) * R;
      const ey = top + Math.sin(a) * R;
      c.lineWidth = j % 2 ? 1.4 : 2.2;
      c.beginPath();
      c.moveTo(cx, top);
      c.quadraticCurveTo(
        cx + Math.cos(a) * R * 0.5 + (ex - cx) * 0.1,
        top + Math.sin(a) * R * 0.35,
        ex,
        ey,
      );
      c.stroke();
    }
    for (const f of [1 / PHI ** 2, 1 / PHI, 1])
      arc(c, cx, top, R * f, Math.PI * 0.08, Math.PI * 0.92, f === 1 ? 3 : 1.6);
    for (let j = 0; j <= 7; j++) {
      const a = Math.PI * (0.08 + (j / 7) * 0.84);
      dot(c, cx + Math.cos(a) * (R / PHI), top + Math.sin(a) * (R / PHI), 4);
    }
    ring(c, cx, top, 10, 2.4);
  }
  line(c, W * 0.05, top, W * 0.95, top, 3);
  marks(c, W * 0.12, W * 0.88, H * 0.84, Math.round(W / 90));
}

/** Colonnade: fluted columns under an entablature with dentils. */
function colonnade(c: Context, W: number, H: number) {
  const m = Math.min(W, H) * 0.08;
  const top = H * 0.24;
  const bottom = H * 0.86;
  const count = Math.max(4, Math.round(W / 220));
  const step = (W - 2 * m) / count;
  line(c, m, top - 60, W - m, top - 60, 3);
  line(c, m, top - 20, W - m, top - 20, 2);
  for (let x = m; x < W - m - 10; x += 16) c.strokeRect(x, top - 56, 9, 12);
  marks(c, m + 20, W - m - 20, top - 92, Math.round(W / 70));
  line(c, m, top - 120, W - m, top - 120, 2);
  for (let k = 0; k < count; k++) {
    const cx = m + step * (k + 0.5);
    const half = Math.min(28, step * 0.18);
    c.lineWidth = 2;
    c.strokeRect(cx - half - 12, top - 20, 2 * half + 24, 16);
    c.strokeRect(cx - half - 10, bottom, 2 * half + 20, 14);
    for (let f = -2; f <= 2; f++)
      line(c, cx + (f * half) / 2.5, top, cx + (f * half) / 2.5, bottom, f === 0 ? 1.2 : 1.6);
    line(c, cx - half, top, cx - half, bottom, 2.2);
    line(c, cx + half, top, cx + half, bottom, 2.2);
  }
  line(c, m, bottom + 30, W - m, bottom + 30, 2.4);
}

/** Orrery: tilted orbits around a centre, each carrying a body, inside a graduated arc. */
function orrery(c: Context, W: number, H: number) {
  const cx = W * 0.4;
  const cy = H * 0.5;
  const R = Math.min(W * 0.36, H * 0.42);
  arc(c, cx, cy, R * 1.08, -Math.PI * 0.85, Math.PI * 0.35, 2.6);
  for (let i = 0; i <= 60; i++) {
    const a = -Math.PI * 0.85 + (i / 60) * Math.PI * 1.2;
    const l = i % 5 ? 7 : 15;
    line(
      c,
      cx + Math.cos(a) * R * 1.08,
      cy + Math.sin(a) * R * 1.08,
      cx + Math.cos(a) * (R * 1.08 + l),
      cy + Math.sin(a) * (R * 1.08 + l),
      1.2,
    );
  }
  for (let k = 1; k <= 5; k++) {
    const rx = (R * k) / 5;
    const ry = rx * 0.42;
    c.lineWidth = k === 5 ? 2.4 : 1.6;
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, -0.32, 0, TAU);
    c.stroke();
    const a = k * 2.4;
    const bx = cx + Math.cos(a) * rx * Math.cos(-0.32) - Math.sin(a) * ry * Math.sin(-0.32);
    const by = cy + Math.cos(a) * rx * Math.sin(-0.32) + Math.sin(a) * ry * Math.cos(-0.32);
    dot(c, bx, by, 3 + k * 0.8);
    if (k % 2) ring(c, bx, by, 9 + k, 1.2);
  }
  ring(c, cx, cy, 16, 2.6);
  dot(c, cx, cy, 7);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 40; i++) dot(c, W * 0.7 + row * 26, H * 0.18 + (i * H * 0.64) / 40, 1.5);
  }
  marks(c, W * 0.66, W * 0.94, H * 0.88, 9);
}

export const WALL_STYLES = { gothic, frieze, celestial, portal, vault, colonnade, orrery } as const;
export type WallStyle = keyof typeof WALL_STYLES;
