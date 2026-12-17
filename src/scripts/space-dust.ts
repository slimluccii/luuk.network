/**
 * Fine space dust you drift through, with invisible black holes that lens the
 * dust behind them and a light that follows the pointer.
 *
 * Every rhythm derives from one anchor, a 10 s flutter, through Kolmogorov
 * scaling (period ∝ size^⅔) with sizes a factor φ⁴ apart: flutter 10 s,
 * vortex 36 s, route bend 58 s, currents 130 s. The whole simulation then
 * runs φ² slower. Orientations and phases follow the golden angle, so the
 * grains never clump and the motion never visibly loops.
 */

import { pointerLight } from "./pointer-light";
import { createWall, type WallPanel } from "./space-wall";

const TAU = Math.PI * 2;
const PHI = (1 + Math.sqrt(5)) / 2;
const GOLDEN_ANGLE = TAU * (1 - 1 / PHI);
const SLOWDOWN = PHI ** 2;

const SCALE_VORTEX = PHI ** -4;
const SCALE_FLUTTER = PHI ** -8;
const PERIOD_FLUTTER = 10;
const PERIOD_VORTEX = PERIOD_FLUTTER * (SCALE_VORTEX / SCALE_FLUTTER) ** (2 / 3);
const PERIOD_CURRENTS = PERIOD_FLUTTER * (1 / SCALE_FLUTTER) ** (2 / 3);
const PERIOD_BEND = PERIOD_VORTEX * PHI;

const CURRENT_SIZE = 3.2;
const CURRENT_SPEED = CURRENT_SIZE / PERIOD_CURRENTS;
const VORTEX_SPEED = ((CURRENT_SIZE * SCALE_VORTEX) / PERIOD_VORTEX) * 1.6;
const FLUTTER_SIZE = (CURRENT_SIZE * SCALE_FLUTTER) / 2;
const FLIGHT_SPEED = 0.06;
const BEND = 0.45;
const LENS_STRENGTH = 0.048;
const LIGHT_RADIUS = 0.25;
// The light grows with the screen up to a laptop's height. Past that it stays a lamp in the hand:
// on a large monitor it would otherwise light half the wall at once.
const LIGHT_SCREEN = 900;
// Grains per screen stay as in the 680×440 prototype (1600 grains): the count
// scales with the focal length squared, capped so large screens stay smooth.
const PROTOTYPE_GRAINS = 1600;
const PROTOTYPE_FOCAL = 264;
// Just under a 60 Hz frame, so a 60 Hz screen never skips one.
const MIN_FRAME = 14;
const MIN_GRAINS = 1200;
const MAX_GRAINS = 8000;
// Motes: a few large, out-of-focus grains just in front of the viewer, drawn over the page.
// They pass by far faster than the dust behind, which is what makes the page read as deep.
const MOTE_NEAR = 0.05;
const MOTE_FAR = 0.24;
const MOTE_AREA = 90000;
const MIN_MOTES = 6;
const MAX_MOTES = 18;
const MOTE_ALPHA = 0.09;

// The scene's colors per theme. In the dark the dust is light: cool far away, white up close.
// In the light theme it is what dust is in a sunlit room: dark, warm motes on the paper.
const PALETTES = {
  dark: { far: [183, 220, 255], near: [245, 245, 242], motes: [245, 240, 230] },
  light: { far: [150, 138, 118], near: [84, 70, 50], motes: [120, 96, 56] },
} as const;

type Grain = {
  x: number;
  y: number;
  z: number;
  brightness: number;
  lit: number;
  frequency: number;
  phase: number;
  phase2: number;
  orientation: number;
  round: boolean;
  twinkle: number;
};

type Mote = { x: number; y: number; z: number; lit: number };

type Lens = { x: number; y: number; z: number; mass: number; spin: number };

const random = (min: number, max: number) => min + Math.random() * (max - min);
const smoothstep = (from: number, to: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

const VERTEX_SHADER = `
attribute vec2 aPosition;
attribute vec4 aShape;
uniform vec2 uResolution;
uniform float uPixelRatio;
varying vec4 vShape;
void main() {
  vec2 clip = aPosition / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  gl_PointSize = (aShape.x * aShape.z + 1.0) * 2.0 * uPixelRatio;
  vShape = aShape;
}`;

// aShape: radius, alpha, stretch, angle. Draws an ellipse inside the point sprite: crisp for dust,
// or with uSoft a disc whose edge fades out, like an out-of-focus light.
const FRAGMENT_SHADER = `
precision mediump float;
varying vec4 vShape;
uniform vec3 uColor;
uniform float uSoft;
void main() {
  float radius = vShape.x, stretch = vShape.z, angle = vShape.w;
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * (radius * stretch + 1.0);
  vec2 q = vec2(cos(angle) * p.x + sin(angle) * p.y, -sin(angle) * p.x + cos(angle) * p.y);
  float d = length(vec2(q.x / (radius * stretch), q.y / radius));
  float crisp = clamp((1.0 - d) * max(radius, 0.5) + 0.5, 0.0, 1.0);
  float alpha = vShape.y * mix(crisp, smoothstep(1.0, 0.35, d), uSoft);
  gl_FragColor = vec4(uColor * alpha, alpha);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

type Pass = {
  data: Float32Array;
  count: number;
  rgb: readonly [number, number, number];
  soft?: boolean;
};

/** Draws batches of points (x, y, radius, alpha, stretch, angle) on one canvas. */
function createPointRenderer(gl: WebGLRenderingContext, canvas: HTMLCanvasElement) {
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const buffer = gl.createBuffer();
  const position = gl.getAttribLocation(program, "aPosition");
  const shape = gl.getAttribLocation(program, "aShape");
  const resolution = gl.getUniformLocation(program, "uResolution");
  const pixelRatio = gl.getUniformLocation(program, "uPixelRatio");
  const color = gl.getUniformLocation(program, "uColor");
  const soft = gl.getUniformLocation(program, "uSoft");

  let size: [number, number, number] = [1, 1, 1];
  return {
    resize(width: number, height: number, ratio: number) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      size = [width, height, ratio];
    },
    clear() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    draw(passes: Pass[]) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(position);
      gl.enableVertexAttribArray(shape);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(shape, 4, gl.FLOAT, false, 24, 8);
      gl.uniform2f(resolution, size[0], size[1]);
      gl.uniform1f(pixelRatio, size[2]);
      for (const pass of passes) {
        gl.uniform3f(color, pass.rgb[0] / 255, pass.rgb[1] / 255, pass.rgb[2] / 255);
        gl.uniform1f(soft, pass.soft ? 1 : 0);
        gl.bufferData(gl.ARRAY_BUFFER, pass.data.subarray(0, pass.count * 6), gl.STREAM_DRAW);
        gl.drawArrays(gl.POINTS, 0, pass.count);
      }
    },
  };
}

export type SpaceDust = {
  setPaused(paused: boolean): void;
  /**
   * The sections' carvings on the wall behind the dust. With `clearOf`, the wall stays dark
   * wherever that element is on screen and only shows below it.
   */
  setWall(panels: WallPanel[], clearOf?: Element | null): void;
};

/**
 * Starts the dust on `canvas`, behind the page. With `foreground`, a canvas over the page, a few
 * out-of-focus motes drift past in front as well.
 */
export function startSpaceDust(
  canvas: HTMLCanvasElement,
  paused: boolean,
  foreground?: HTMLCanvasElement,
): SpaceDust | undefined {
  const context = (target: HTMLCanvasElement) =>
    target.getContext("webgl", { antialias: false, alpha: true }) ?? undefined;
  const gl = context(canvas);
  const renderer = gl && createPointRenderer(gl, canvas);
  if (!gl || !renderer) return undefined;
  const frontGl = foreground && context(foreground);
  const front = frontGl && createPointRenderer(frontGl, foreground!);
  // The wall shares the dust's canvas and light, drawn first so the dust floats in front of it.
  // Both use one program each on the same context, so every draw sets its own program and inputs.
  const wall = createWall(gl);
  let wallPanels: WallPanel[] = [];
  let wallClearOf: Element | null | undefined;

  // Two draw passes, far (cool) and near (white), so color needs no per-grain attribute.
  const far = new Float32Array(MAX_GRAINS * 6);
  const near = new Float32Array(MAX_GRAINS * 6);
  const motesData = new Float32Array(MAX_MOTES * 6);

  let width = 0;
  let height = 0;
  let ratio = 1;
  let grainCount = MIN_GRAINS;
  let moteCount = MIN_MOTES;
  function resize() {
    ratio = Math.min(2, devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer!.resize(width, height, ratio);
    front?.resize(width, height, ratio);
    wall?.setPanels(wallPanels, width, height);
    const focal = Math.min(width, height) * 0.6;
    grainCount = Math.round(
      Math.min(MAX_GRAINS, Math.max(MIN_GRAINS, PROTOTYPE_GRAINS * (focal / PROTOTYPE_FOCAL) ** 2)),
    );
    moteCount = Math.round(Math.min(MAX_MOTES, Math.max(MIN_MOTES, (width * height) / MOTE_AREA)));
  }

  let headX = 0;
  let headY = 0;
  let headZ = 0;
  let sequence = 0;
  function grain(z?: number): Grain {
    const i = sequence++;
    return {
      x: random(-1.9, 1.9) + headX,
      y: random(-1.9, 1.9) + headY,
      z: z ?? random(0.04, 1),
      brightness: random(0.6, 1),
      lit: 0,
      frequency: (TAU / PERIOD_FLUTTER) * PHI ** (((i / PHI ** 2) % 1) - 0.5),
      phase: i * GOLDEN_ANGLE,
      phase2: i * GOLDEN_ANGLE * PHI,
      orientation: i * GOLDEN_ANGLE,
      round: (i * PHI) % 1 < 1 / PHI ** 2,
      twinkle: i * GOLDEN_ANGLE * 0.5,
    };
  }
  const grains: Grain[] = [];
  // A mote starts anywhere on screen at its depth, so it never pops in at an edge.
  function mote(z = random(MOTE_NEAR, MOTE_FAR)): Mote {
    const focal = Math.min(width, height) * 0.6;
    return {
      x: headX + random(-0.55, 0.55) * (width / focal) * z,
      y: headY + random(-0.55, 0.55) * (height / focal) * z,
      z,
      lit: 0,
    };
  }
  const motes: Mote[] = [];
  const fillGrains = () => {
    while (grains.length < grainCount) grains.push(grain());
    grains.length = grainCount;
    while (front && motes.length < moteCount) motes.push(mote());
    motes.length = front ? moteCount : 0;
  };
  resize();
  fillGrains();
  new ResizeObserver(() => {
    resize();
    fillGrains();
  }).observe(canvas);

  let lensSequence = 0;
  const lenses: Lens[] = [
    { x: 0.35, y: -0.15, z: 0.9, mass: 1, spin: 1 },
    { x: -0.5, y: 0.3, z: 1.5, mass: 1 / PHI, spin: -1 },
  ];
  function respawn(lens: Lens) {
    const i = ++lensSequence;
    lens.x = Math.cos(i * GOLDEN_ANGLE) * 0.6 + headX;
    lens.y = Math.sin(i * GOLDEN_ANGLE) * 0.45 + headY;
    lens.z = random(1.4, 1.9);
    lens.mass = i % 2 ? 1 : 1 / PHI;
    lens.spin = -lens.spin;
  }

  let pointerOn = 0;
  // The wall's own share of the light: it only comes up once the pointer is over the wall.
  let wallOn = 0;

  let time = 0;
  let last = performance.now();
  let frame = 0;

  function step(now: number) {
    // The motion is slow, so sixty frames a second is plenty: on faster screens every other frame is
    // skipped, which halves the work of moving thousands of grains.
    if (now - last < MIN_FRAME) {
      frame = requestAnimationFrame(step);
      return;
    }
    const realDelta = Math.min(0.05, (now - last) / 1000);
    last = now;
    const dt = paused ? 0 : realDelta / SLOWDOWN;
    time += dt;
    pointerOn += ((pointerLight.shining ? 1 : 0) - pointerOn) * 0.04;

    const focal = Math.min(width, height) * 0.6;
    const centerX = width / 2;
    const centerY = height / 2;
    const flight = FLIGHT_SPEED * dt;
    headZ += flight;

    const bendFrequency = TAU / PERIOD_BEND;
    const directionX =
      (Math.sin(time * bendFrequency) + Math.sin((time * bendFrequency) / PHI) / PHI) * BEND;
    const directionY = (Math.cos((time * bendFrequency) / PHI ** 2) * BEND) / PHI;
    headX += directionX * flight;
    headY += directionY * flight;
    const roll = -directionX * 0.3;
    const cosRoll = Math.cos(roll);
    const sinRoll = Math.sin(roll);
    const vanishX = directionX * 0.5;
    const vanishY = directionY * 0.5;
    const project = (x: number, y: number, z: number): [number, number] => {
      const a = ((x - headX) / z + vanishX) * focal;
      const b = ((y - headY) / z + vanishY) * focal;
      return [centerX + a * cosRoll - b * sinRoll, centerY + a * sinRoll + b * cosRoll];
    };

    const shortSide = Math.min(width, height);
    const lightSide = Math.min(shortSide, LIGHT_SCREEN);
    const lightRadius = lightSide * LIGHT_RADIUS;
    const projected = lenses.map((lens) => {
      lens.z -= flight * 0.9;
      if (lens.z < 0.18) respawn(lens);
      const [x, y] = project(lens.x, lens.y, lens.z);
      // Fades in far away and out before it would pass the camera, so nothing jumps.
      const fade = smoothstep(1.9, 1.3, lens.z) * smoothstep(0.18, 0.45, lens.z);
      const einstein =
        Math.min(shortSide * 0.3, (shortSide * LENS_STRENGTH * lens.mass) / lens.z) * fade;
      return { lens, x, y, r2: einstein * einstein, core2: (einstein * 0.6) ** 2, fade };
    });

    const currentWave = TAU / 2.2;
    const currentFrequency = TAU / PERIOD_CURRENTS;
    let farCount = 0;
    let nearCount = 0;

    for (let i = 0; i < grains.length; i++) {
      let g = grains[i];
      g.z -= flight;

      const depth = g.z + headZ;
      const u =
        Math.sin(g.y * currentWave + depth * currentWave * 0.8 + time * currentFrequency) +
        Math.sin(g.y * currentWave * PHI - (depth * currentWave) / PHI) / PHI;
      const v =
        Math.cos(g.x * currentWave + depth * currentWave * 0.7 - (time * currentFrequency) / PHI) +
        Math.cos(g.x * currentWave * PHI + (depth * currentWave) / PHI) / PHI;
      g.x += u * CURRENT_SPEED * dt;
      g.y += v * CURRENT_SPEED * dt;

      for (const p of projected) {
        const dx = g.x - p.lens.x;
        const dy = g.y - p.lens.y;
        const dz = Math.abs(g.z - p.lens.z);
        if (dz > 0.4) continue;
        const r = Math.hypot(dx, dy) + 0.03;
        const k =
          (VORTEX_SPEED *
            p.lens.mass *
            p.lens.spin *
            p.fade *
            smoothstep(0.4, 0, dz) *
            smoothstep(0.9, 0, r) *
            dt) /
          r;
        g.x -= dy * k;
        g.y += dx * k;
      }

      if (g.z < 0.04 || Math.abs(g.x - headX) > 2.6 || Math.abs(g.y - headY) > 2.6) {
        g = grains[i] = grain(g.z < 0.04 ? 1 : random(0.5, 1));
        continue;
      }

      const ex = Math.cos(g.frequency * time + g.phase) * FLUTTER_SIZE;
      const ey =
        (g.round
          ? Math.sin(g.frequency * time + g.phase)
          : Math.sin((g.frequency / PHI) * time + g.phase2) / PHI ** 2) * FLUTTER_SIZE;
      const co = Math.cos(g.orientation);
      const si = Math.sin(g.orientation);
      let [sx, sy] = project(g.x + ex * co - ey * si, g.y + ex * si + ey * co, g.z);
      if (sx < -100 || sx > width + 100 || sy < -100 || sy > height + 100) {
        g.lit *= 0.9;
        continue;
      }

      let angle = 0;
      let stretch = 1;
      for (const p of projected) {
        if (p.r2 < 1) continue;
        // Only dust behind the lens bends, easing in so a grain crossing the lens plane doesn't jump.
        const weight = smoothstep(0, 0.12, g.z - p.lens.z);
        if (weight <= 0) continue;
        const dx = sx - p.x;
        const dy = sy - p.y;
        const k = (weight * p.r2) / (dx * dx + dy * dy + p.core2);
        sx += dx * k;
        sy += dy * k;
        if (1 + k * 1.2 > stretch) {
          stretch = 1 + k * 1.2;
          angle = Math.atan2(dy, dx) + Math.PI / 2;
        }
      }

      const distance = Math.hypot(sx - pointerLight.x, sy - pointerLight.y);
      const target = pointerOn * Math.exp(-(distance * distance) / (lightRadius * lightRadius));
      g.lit += (target - g.lit) * (target > g.lit ? 0.1 : 0.02);

      const closeness = 1 - g.z;
      const twinkle = 0.8 + 0.2 * Math.sin((time * TAU) / (PERIOD_FLUTTER * PHI) + g.twinkle);
      const radius = (0.35 + closeness * 0.55) * g.brightness + g.lit * 0.35;
      let alpha = (0.06 + closeness * 0.7) * twinkle * g.brightness;
      alpha = alpha * (1 - g.lit) + g.lit * 0.95;
      alpha *= Math.min(1, (1 - g.z) * 4) * Math.min(1, (g.z - 0.04) * 14);

      const isFar = g.z > 0.7 && g.lit < 0.05;
      const out = isFar ? far : near;
      const o = (isFar ? farCount++ : nearCount++) * 6;
      out[o] = sx;
      out[o + 1] = sy;
      out[o + 2] = radius;
      out[o + 3] = Math.max(0, alpha);
      out[o + 4] = Math.min(4, stretch);
      out[o + 5] = angle;
    }

    renderer!.clear();
    // The element's lowest fifth is mostly faint edges, so the wall may start to show there.
    const light = document.documentElement.dataset.theme === "light";
    const palette = light ? PALETTES.light : PALETTES.dark;
    const box = wallClearOf?.getBoundingClientRect();
    const wallFrom = box ? box.bottom - box.height * 0.2 : -Infinity;
    // A pointer above the wall would still reach it with the edge of its light, and in the light
    // theme that edge shows as a grey band. So the wall stays dark until the pointer is over it,
    // and then comes up softly.
    wallOn += ((pointerLight.shining && pointerLight.y > wallFrom ? 1 : 0) - wallOn) * 0.06;
    wall?.draw(width, height, scrollY, {
      x: pointerLight.x,
      y: pointerLight.y,
      on: wallOn,
      radius: lightSide * 0.42,
      below: wallFrom,
      rubbing: light,
    });
    renderer!.draw([
      { data: far, count: farCount, rgb: palette.far },
      { data: near, count: nearCount, rgb: palette.near },
    ]);

    if (front) {
      const moteSize = shortSide * 0.0016;
      let count = 0;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.z -= flight;
        const [sx, sy] = project(m.x, m.y, m.z);
        const radius = moteSize / m.z;
        if (
          m.z < MOTE_NEAR ||
          sx < -radius ||
          sx > width + radius ||
          sy < -radius ||
          sy > height + radius
        ) {
          motes[i] = mote(MOTE_FAR);
          continue;
        }
        const distance = Math.hypot(sx - pointerLight.x, sy - pointerLight.y);
        const target = pointerOn * Math.exp(-(distance * distance) / (lightRadius * lightRadius));
        m.lit += (target - m.lit) * (target > m.lit ? 0.1 : 0.02);
        // Fades in out of the distance and out again just before it would pass the viewer.
        const fade =
          smoothstep(MOTE_FAR, MOTE_FAR - 0.05, m.z) * smoothstep(MOTE_NEAR, MOTE_NEAR + 0.04, m.z);
        const o = count++ * 6;
        motesData[o] = sx;
        motesData[o + 1] = sy;
        motesData[o + 2] = radius;
        motesData[o + 3] = (MOTE_ALPHA + m.lit * 0.12) * fade;
        motesData[o + 4] = 1;
        motesData[o + 5] = 0;
      }
      front.clear();
      front.draw([{ data: motesData, count, rgb: palette.motes, soft: true }]);
    }

    frame = requestAnimationFrame(step);
  }

  // A hidden tab doesn't draw; resuming resets the clock so the dust doesn't leap ahead.
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  });
  frame = requestAnimationFrame(step);

  return {
    setPaused(value) {
      paused = value;
    },
    setWall(panels, clearOf) {
      wallPanels = panels;
      wallClearOf = clearOf;
      wall?.setPanels(panels, width, height);
    },
  };
}
