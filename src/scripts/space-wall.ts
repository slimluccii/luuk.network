/**
 * An engraved stone wall far behind the page, lit by the same light as the dust. It does not
 * scroll: each section of the page has its own carving, and as you scroll from one section to the
 * next the carving crumbles away into the next one. A carving is drawn once into a height map,
 * weathered and turned into normals on the GPU (the "bake"); every frame only lights the result.
 */

import { WALL_STYLES, type WallStyle } from "./wall-ornaments";

/** A section's carving, from where the section starts on the page (its heading, in page pixels). */
export type WallPanel = { top: number; style: WallStyle };

/**
 * The light on the wall; the wall only shows below `below` (a screen y), fading in under it.
 * With `rubbing`, for the light theme, the pointer does not light the stone but rubs it onto the
 * paper, like graphite over a carving.
 */
export type WallLight = {
  x: number;
  y: number;
  on: number;
  radius: number;
  below: number;
  rubbing: boolean;
};

// The light hangs this far in front of the wall, in CSS pixels.
const LIGHT_HEIGHT = 150;
// A change of carving takes this share of the viewport's height to scroll through, centred on
// the moment the new section's heading crosses the middle of the screen.
const CROSSING = 0.6;

const QUAD_VERTEX = `
attribute vec2 aCorner;
uniform vec4 uRect;
uniform vec2 uResolution;
varying vec2 vUv;
varying vec2 vPos;
void main() {
  vUv = aCorner;
  vPos = uRect.xy + aCorner * uRect.zw;
  vec2 clip = vPos / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * 0.5 + noise(p * 2.03 + 5.1) * 0.27 + noise(p * 4.01 + 1.7) * 0.15 + noise(p * 8.1 + 9.3) * 0.08;
}`;

// Bake: carving depth from the ornament (blurred for sloped groove walls), worn away in patches,
// with broken chunks, cracks and pits. Writes the normal (rg), gold inlay (b) and cavity (a).
const BAKE_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSharp;
uniform sampler2D uSoft;
uniform vec2 uSize;
uniform vec2 uSeed;
${NOISE}
float keep(vec2 p) { return smoothstep(0.31, 0.45, fbm(p * 0.0045) + (noise(p * 0.11) - 0.5) * 0.22); }
float spall(vec2 p) { return smoothstep(0.65, 0.665, fbm(p * 0.0032 + 17.0) + (noise(p * 0.025) - 0.5) * 0.06); }
float crack(vec2 p) {
  float r = 1.0 - abs(fbm(p * 0.006 + 3.0) * 2.0 - 1.0);
  return smoothstep(0.972, 0.992, r) * smoothstep(0.5, 0.62, noise(p * 0.003 + 40.0));
}
float height(vec2 uv) {
  vec2 p = uv * uSize + uSeed;
  float stone = fbm(p * 0.06) * 0.1;
  float pits = smoothstep(0.86, 0.96, noise(p * 0.3)) * 0.3;
  float groove = texture2D(uSoft, uv).r * keep(p);
  return stone - groove - spall(p) * (0.9 + fbm(p * 0.05) * 0.6) - crack(p) * 0.6 - pits;
}
void main() {
  vec2 e = 1.0 / uSize;
  float hx = height(vUv + vec2(e.x, 0.0)) - height(vUv - vec2(e.x, 0.0));
  float hy = height(vUv + vec2(0.0, e.y)) - height(vUv - vec2(0.0, e.y));
  vec3 n = normalize(vec3(-hx * 6.0, -hy * 6.0, 1.0));
  vec2 p = vUv * uSize + uSeed;
  float inlay = texture2D(uSharp, vUv).r * keep(p) * smoothstep(0.42, 0.58, fbm(p * 0.02 + 3.0)) * (1.0 - spall(p));
  float cavity = 1.0 - texture2D(uSoft, vUv).r * keep(p) * 0.55 - spall(p) * 0.25;
  gl_FragColor = vec4(n.xy * 0.5 + 0.5, inlay, cavity);
}`;

// Light: diffuse on the relief, a glint on the gold, and a faint glow of light in the air around
// the lamp, so the wall sits in the same atmosphere as the dust.
const LIGHT_FRAGMENT = `
precision mediump float;
varying vec2 vUv;
varying vec2 vPos;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform float uMix;
uniform vec3 uLight;
uniform float uRadius;
uniform float uOn;
uniform float uBelow;
uniform float uRubbing;
${NOISE}
void main() {
  // Crumbling: the old carving breaks up in irregular chunks, the new one shows where it fell away,
  // with a dark seam along the break.
  float show = step(0.5, uMix);
  float seam = 0.0;
  if (uMix > 0.0 && uMix < 1.0) {
    float n = clamp((fbm(vPos * 0.012) - 0.25) / 0.5, 0.0, 1.0) * 0.85 + noise(vPos * 0.18) * 0.15;
    show = 1.0 - smoothstep(uMix - 0.03, uMix + 0.03, n);
    seam = 1.0 - smoothstep(0.0, 0.05, abs(n - uMix));
  }
  vec4 t = mix(texture2D(uFrom, vUv), texture2D(uTo, vUv), show);
  vec2 nxy = t.rg * 2.0 - 1.0;
  vec3 n = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
  vec3 toLight = vec3(uLight.xy - vPos, uLight.z);
  float d = length(toLight);
  vec3 l = toLight / d;
  float fall = 1.0 / (1.0 + (d * d) / (uRadius * uRadius));
  fall *= fall * uOn * smoothstep(uBelow, uBelow + 160.0, vPos.y);
  if (uRubbing > 0.5) {
    // Daylight has no lamp. The carving comes up as a rubbing where the pointer passes: the sides
    // of a groove that face away and its depth take the graphite, the face of the wall stays paper,
    // and a break shows as a dark line. What is left of the gold rubs off as ochre, and close to
    // the pointer it shows as gold leaf: the one thing on the paper that gives light back.
    float side = clamp(-dot(nxy, normalize(l.xy + 0.0001)) * 2.2, 0.0, 1.0);
    // Only the grooves count as depth: a broken patch is shallower and shows by its rim alone,
    // or whole areas would turn grey under the text.
    float depth = clamp((1.0 - t.a - 0.25) / 0.3, 0.0, 1.0);
    float mark = clamp(side * 0.55 + depth * 0.6 + seam * 0.5, 0.0, 1.0) * fall * 0.6;
    vec3 graphite = mix(vec3(0.17, 0.16, 0.19), vec3(0.50, 0.33, 0.05), t.b);
    // Paper cannot get brighter than itself, so the shine is saturated gold rather than light.
    float sheen = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 24.0);
    // The inlay is thin in the texture, so it is read as there or not, and the gold carries a
    // little further than the graphite does.
    float leaf = clamp(smoothstep(0.04, 0.3, t.b) * sqrt(fall) * (0.45 + 1.2 * sheen), 0.0, 0.9);
    vec3 leafColor = mix(vec3(0.72, 0.50, 0.06), vec3(1.0, 0.80, 0.32), sheen);
    gl_FragColor = vec4(mix(graphite * mark, leafColor, leaf), mix(mark, 1.0, leaf));
    return;
  }
  float diffuse = max(dot(n, l), 0.0);
  float glint = pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.0), 48.0);
  vec3 stone = vec3(0.070, 0.078, 0.095);
  vec3 gold = vec3(1.0, 0.82, 0.40);
  vec3 albedo = mix(stone, gold * 0.3, t.b);
  vec3 color = albedo * diffuse * fall * 1.1 * t.a;
  color += glint * fall * mix(vec3(0.2, 0.21, 0.24), gold * 0.8, t.b) * (0.2 + t.b);
  color *= 1.0 - seam * 0.85;
  float air = exp(-(d * d) / (uRadius * uRadius * 0.6)) * uOn * 0.018;
  color += vec3(0.75, 0.8, 0.95) * air;
  gl_FragColor = vec4(color, max(color.r, max(color.g, color.b)));
}`;

function compile(gl: WebGLRenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : undefined;
}

function texture(gl: WebGLRenderingContext) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

type Baked = { key: string; texture: WebGLTexture };

export function createWall(gl: WebGLRenderingContext) {
  const bakeProgram = compile(gl, QUAD_VERTEX, BAKE_FRAGMENT);
  const lightProgram = compile(gl, QUAD_VERTEX, LIGHT_FRAGMENT);
  if (!bakeProgram || !lightProgram) return undefined;
  const bake: WebGLProgram = bakeProgram;
  const light: WebGLProgram = lightProgram;
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const uniform = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name);

  let panels: WallPanel[] = [];
  // Baked on demand: a carving costs a canvas drawing and a GPU pass, and most are never lit
  // (no pointer on touch screens until a finger comes down, and sections you never scroll to).
  const baked = new Map<number, Baked>();
  let size = { width: 0, height: 0 };
  // Before the first section (the hero) there is no carving: a blank that lights to nothing.
  const blank = texture(gl);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([128, 128, 0, 0]),
  );

  const useQuad = (program: WebGLProgram) => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    const corner = gl.getAttribLocation(program, "aCorner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  };

  const keyOf = (panel: WallPanel, index: number) =>
    `${panel.style}:${size.width}x${size.height}:${index}`;

  function bakePanel(index: number): WebGLTexture {
    const panel = panels[index];
    const { width, height } = size;
    const key = keyOf(panel, index);
    const existing = baked.get(index);
    if (existing) return existing.texture;
    // One texel per CSS pixel is enough: the light is soft, and it keeps tall pages within memory.
    const scale = Math.min(1, maxSize / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    const sharp = document.createElement("canvas");
    sharp.width = w;
    sharp.height = h;
    const s = sharp.getContext("2d")!;
    s.fillStyle = "#000";
    s.fillRect(0, 0, w, h);
    s.strokeStyle = "#fff";
    s.fillStyle = "#fff";
    s.lineCap = "round";
    s.lineJoin = "round";
    s.scale(scale, scale);
    WALL_STYLES[panel.style](s, width, height);
    const soft = document.createElement("canvas");
    soft.width = w;
    soft.height = h;
    const b = soft.getContext("2d")!;
    b.filter = `blur(${2.8 * scale}px)`;
    b.drawImage(sharp, 0, 0);

    const sharpTexture = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharp);
    const softTexture = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, soft);
    const target = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const viewport = gl.getParameter(gl.VIEWPORT) as Int32Array;
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    useQuad(bake);
    // Drawn bottom-up, so row 0 of the result is the top of the panel, as in the source canvases.
    gl.uniform4f(uniform(bake, "uRect"), 0, h, w, -h);
    gl.uniform2f(uniform(bake, "uResolution"), w, h);
    gl.uniform2f(uniform(bake, "uSize"), w, h);
    // Each panel weathers differently.
    gl.uniform2f(uniform(bake, "uSeed"), index * 977.3, index * 613.1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sharpTexture);
    gl.uniform1i(uniform(bake, "uSharp"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, softTexture);
    gl.uniform1i(uniform(bake, "uSoft"), 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(framebuffer);
    gl.deleteTexture(sharpTexture);
    gl.deleteTexture(softTexture);
    gl.enable(gl.BLEND);
    gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);
    baked.set(index, { key, texture: target });
    return target;
  }

  return {
    /** Sets the sections' carvings, each the size of the viewport. Carvings that changed are dropped. */
    setPanels(next: WallPanel[], width: number, height: number) {
      panels = next;
      size = { width, height };
      for (const [index, entry] of baked) {
        if (index < next.length && entry.key === keyOf(next[index], index)) continue;
        gl.deleteTexture(entry.texture);
        baked.delete(index);
      }
    },

    /** Lights the carving of the section in view. Expects the canvas viewport and blending to be set. */
    draw(width: number, height: number, scrollY: number, lamp: WallLight) {
      if (lamp.on < 0.01 || panels.length === 0) return;
      // The section boundary nearest the middle of the screen, and how far through its crossing we are.
      const middle = scrollY + height / 2;
      let next = panels.findIndex((panel) => panel.top > middle);
      if (next === -1) next = panels.length;
      const near =
        next < panels.length &&
        (next === 0 || panels[next].top - middle < middle - panels[next - 1].top)
          ? next
          : next - 1;
      const span = height * CROSSING;
      const mix = Math.min(1, Math.max(0, (middle - (panels[near].top - span / 2)) / span));
      const from = near > 0 ? bakePanel(near - 1) : blank;
      const to = bakePanel(near);

      useQuad(light);
      gl.uniform2f(uniform(light, "uResolution"), width, height);
      gl.uniform3f(uniform(light, "uLight"), lamp.x, lamp.y, LIGHT_HEIGHT);
      gl.uniform1f(uniform(light, "uRadius"), lamp.radius);
      gl.uniform1f(uniform(light, "uOn"), lamp.on);
      gl.uniform1f(uniform(light, "uMix"), mix);
      gl.uniform1f(uniform(light, "uBelow"), Math.max(-1e4, lamp.below));
      gl.uniform1f(uniform(light, "uRubbing"), lamp.rubbing ? 1 : 0);
      gl.uniform4f(uniform(light, "uRect"), 0, 0, width, height);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, to);
      gl.uniform1i(uniform(light, "uTo"), 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform1i(uniform(light, "uFrom"), 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
