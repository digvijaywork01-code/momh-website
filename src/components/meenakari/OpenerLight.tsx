"use client";

import React, { useEffect, useRef, useState } from "react";
import { mayMoveAmbient, useMotion } from "./motion";

/*
 * Light playing on the opener's plaster, the way Cartier's stone pages move the light on their
 * background (research/cartier-transition-2026-10-30.md: a seamless picture of light, two copies
 * drifting past each other, screen-blended), with our own picture (nothing of theirs is used).
 * First built on the red-velvet preview copy as thin threads (30 Oct), then here on the cream
 * photo (user, 31 Oct: "in the creamish colour jewellery add those lines effect as well"), then as
 * gem reflections (same day, with Cartier's Tesselia page beside it: "the lines are very thin, in
 * Cartier they are not thin lines, they have proper gem reflections"):
 * - the light: a small seamless picture made here once (lightPattern): soft, glowing facets, as
 *   light thrown through a cut stone falls on a surface out of focus: some facets lit, their rims
 *   brighter, a wide glow round them, in broad patches here and there;
 * - two copies of it drift past each other, slowly (about 5% of the width, one cycle in about
 *   31 s, the other in about 25 s, out of step, the second a fifth lower and a little smaller),
 *   screen-blended at half strength, so the patches slowly merge, part and change shape; each
 *   copy splits faintly into the spectrum at its edges (DISPERSION), as a stone's light does;
 * - more light in some parts of the opener than others, shifting over minutes;
 * - a broad, soft sheen across the lower right, and a light that follows the mouse, slowly;
 * - across the whole opener, the photo's mirrored sides too;
 * - only on the plaster, by a map made once from the photo (plasterMask): its narrow band of warm
 *   grey (measured on the photo, 31 Oct: chroma 0.14-0.18, luminance 0.61-0.80, barely red), less
 *   the whole necklace and its shadow (a pearl's shaded side is the plaster's own colour, so a
 *   test of colour alone lit the pearls: review, 31 Oct), its edge softened;
 * - warm white light (STRENGTH), the brightest facets near white, softer behind the site's logo,
 *   fading in once the picture is made.
 * The look was chosen from side-by-side renders of several settings over a still of the opener
 * (sparse, brighter facets: the closest to Cartier's soft gem light).
 * The canvas lies over the photo, under the drawing, and is screen-blended (it only lightens). It
 * reaches 2rem past the frame each side, as the drawing's canvas does, so the opener's sideways
 * parallax never uncovers an unlit strip. Its pictures are made in idle time once the opener shows
 * (its chapter may stay hidden). A lost WebGL context hides it, and a restored one starts it again.
 * Laptops and desktops; still (one frame) with "Pause motion"; none with Save-Data.
 */

/** The light picture's size (seamless, a power of two so it can repeat). */
const TEX = 256;
let pattern: Uint8Array | null = null;

/** The light picture, made once per page (about 60 ms on a laptop, in idle time): one byte of
 *  brightness a pixel. */
function lightPattern(): Uint8Array {
  if (pattern) return pattern;
  const N = TEX;
  const hash = (x: number, y: number, s: number) => {
    let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const wrap = (i: number, p: number) => ((i % p) + p) % p;
  // Seamless value noise: `p` cells across the picture.
  const noise = (x: number, y: number, p: number, s: number) => {
    const gx = x * p;
    const gy = y * p;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash(wrap(ix, p), wrap(iy, p), s);
    const b = hash(wrap(ix + 1, p), wrap(iy, p), s);
    const c = hash(wrap(ix, p), wrap(iy + 1, p), s);
    const d = hash(wrap(ix + 1, p), wrap(iy + 1, p), s);
    return a + (b - a) * u + (c - a + (d - c - b + a) * u) * v;
  };
  // Seamless facets: `g` cells across; the distance to the nearest edge, the nearest cell's light.
  const facets = (x: number, y: number, g: number, s: number) => {
    const gx = x * g;
    const gy = y * g;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    let f1 = 9;
    let f2 = 9;
    let lit = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx;
        const cy = iy + dy;
        const wx = wrap(cx, g);
        const wy = wrap(cy, g);
        const px = cx + 0.12 + 0.76 * hash(wx, wy, s);
        const py = cy + 0.12 + 0.76 * hash(wx, wy, s + 1);
        const ex = gx - px;
        const ey = gy - py;
        const dist = Math.sqrt(ex * ex + ey * ey);
        if (dist < f1) {
          f2 = f1;
          f1 = dist;
          lit = hash(wx, wy, s + 2);
        } else if (dist < f2) f2 = dist;
      }
    return { edge: f2 - f1, lit };
  };
  const raw = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let x = i / N;
      let y = j / N;
      // Curved, not straight-edged: the facets drawn through a gentle warp.
      x += (noise(x, y, 3, 7) - 0.5) * 0.09;
      y += (noise(x, y, 3, 8) - 0.5) * 0.09;
      const big = facets(x, y, 5, 11);
      const small = facets(x, y, 11, 23);
      // Some facets lit (soft inside, fading at the edge), the rims brighter.
      const inside = Math.min(1, big.edge / 0.18);
      const facet = Math.max(0, (big.lit - 0.62) / 0.38) * inside;
      const rims = Math.exp(-big.edge * 8) + 0.35 * Math.exp(-small.edge * 12);
      // In patches here and there, the rest of the plaster left as it is.
      const patch = noise(i / N, j / N, 2, 31) * 0.65 + noise(i / N, j / N, 4, 37) * 0.35;
      const where = Math.min(1, Math.max(0, (patch - 0.5) / 0.24));
      raw[j * N + i] = where * where * (3 - 2 * where) * (0.9 * facet + 0.6 * rims);
    }
  // Out of focus: a soft blur, and a wide one for the glow (box blurs, seamless).
  const blur = (src: Float32Array, r: number, passes: number) => {
    let a = src;
    for (let k = 0; k < passes; k++) {
      const h = new Float32Array(N * N);
      for (let j = 0; j < N; j++) {
        let sum = 0;
        for (let d = -r; d <= r; d++) sum += a[j * N + wrap(d, N)];
        for (let i = 0; i < N; i++) {
          h[j * N + i] = sum / (2 * r + 1);
          sum += a[j * N + wrap(i + r + 1, N)] - a[j * N + wrap(i - r, N)];
        }
      }
      const v = new Float32Array(N * N);
      for (let i = 0; i < N; i++) {
        let sum = 0;
        for (let d = -r; d <= r; d++) sum += h[wrap(d, N) * N + i];
        for (let j = 0; j < N; j++) {
          v[j * N + i] = sum / (2 * r + 1);
          sum += h[wrap(j + r + 1, N) * N + i] - h[wrap(j - r, N) * N + i];
        }
      }
      a = v;
    }
    return a;
  };
  const soft = blur(raw, 3, 2);
  const glow = blur(raw, 8, 2);
  // The blurs' running sums can leave tiny negatives where there is no light: none below 0.
  const mixed = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) mixed[k] = Math.max(0, soft[k] + 0.5 * glow[k]);
  // Brightest at the top 0.5%, and the mid tones held down, so the lit facets stand out.
  const top = Float32Array.from(mixed).sort()[Math.floor(0.995 * (N * N - 1))] || 1;
  const out = new Uint8Array(N * N);
  for (let k = 0; k < N * N; k++) out[k] = Math.round(255 * Math.min(1, mixed[k] / top) ** 1.5);
  pattern = out;
  return out;
}

/** The plaster map's width (its height follows the photo). */
const MASK_W = 384;

/** Where the light may fall on the photo, one byte a pixel: its plaster, not the necklace or its
 *  shadow, the edge softened. Null when the photo cannot be read. */
function plasterMask(img: HTMLImageElement): { data: Uint8Array; w: number; h: number } | null {
  const w = MASK_W;
  const h = Math.max(2, Math.round((MASK_W * img.naturalHeight) / Math.max(1, img.naturalWidth)));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return null;
  let px: Uint8ClampedArray;
  try {
    x.drawImage(img, 0, 0, w, h);
    px = x.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }
  const n = w * h;
  const sm = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // The plaster's colour: its band of warm grey (not saturated red or gold, white or dark).
  const gate = new Float32Array(n);
  const not = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = px[i * 4] / 255;
    const g = px[i * 4 + 1] / 255;
    const b = px[i * 4 + 2] / 255;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const red = r - Math.max(g, b);
    gate[i] = sm(0.08, 0.12, chroma) * (1 - sm(0.21, 0.27, chroma)) * sm(0.5, 0.6, lum) * (1 - sm(0.84, 0.9, lum)) * (1 - sm(0.12, 0.17, red));
    not[i] = gate[i] < 0.5 ? 1 : 0;
  }
  // Grown a little, so a pearl's plaster-coloured sides join its highlight, rim and cap.
  const R = 3;
  const grow = (src: Uint8Array) => {
    const a = new Uint8Array(n);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let v = 0;
        for (let d = -R; d <= R && !v; d++) {
          const k = i + d;
          if (k >= 0 && k < w) v = src[j * w + k];
        }
        a[j * w + i] = v;
      }
    const b = new Uint8Array(n);
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        let v = 0;
        for (let d = -R; d <= R && !v; d++) {
          const k = j + d;
          if (k >= 0 && k < h) v = a[k * w + i];
        }
        b[j * w + i] = v;
      }
    return b;
  };
  const grown = grow(not);
  // Only the large pieces (the necklace and its shadow), not the plaster's own pits.
  const keep = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  for (let s0 = 0; s0 < n; s0++) {
    if (!grown[s0] || seen[s0]) continue;
    let top = 0;
    const piece: number[] = [];
    stack[top++] = s0;
    seen[s0] = 1;
    while (top) {
      const k = stack[--top];
      piece.push(k);
      const i = k % w;
      const j = (k - i) / w;
      for (const m of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j > 0 ? k - w : -1, j < h - 1 ? k + w : -1])
        if (m >= 0 && grown[m] && !seen[m]) {
          seen[m] = 1;
          stack[top++] = m;
        }
    }
    if (piece.length >= n * 0.01) for (const k of piece) keep[k] = 1;
  }
  // The plaster seen between the strands is in the necklace's shade: filled.
  const out = new Uint8Array(n);
  let top = 0;
  for (let i = 0; i < w; i++)
    for (const k of [i, (h - 1) * w + i])
      if (!keep[k] && !out[k]) {
        out[k] = 1;
        stack[top++] = k;
      }
  for (let j = 0; j < h; j++)
    for (const k of [j * w, j * w + w - 1])
      if (!keep[k] && !out[k]) {
        out[k] = 1;
        stack[top++] = k;
      }
  while (top) {
    const k = stack[--top];
    const i = k % w;
    const j = (k - i) / w;
    for (const m of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j > 0 ? k - w : -1, j < h - 1 ? k + w : -1])
      if (m >= 0 && !keep[m] && !out[m]) {
        out[m] = 1;
        stack[top++] = m;
      }
  }
  // The light: the plaster's colour where it is open plaster, none on the necklace; softened.
  let v = new Float32Array(n);
  for (let k = 0; k < n; k++) v[k] = out[k] ? gate[k] : 0;
  const B = 4;
  for (let pass = 0; pass < 2; pass++) {
    const a = new Float32Array(n);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let sum = 0;
        for (let d = -B; d <= B; d++) sum += v[j * w + Math.min(w - 1, Math.max(0, i + d))];
        a[j * w + i] = sum / (2 * B + 1);
      }
    const b = new Float32Array(n);
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        let sum = 0;
        for (let d = -B; d <= B; d++) sum += a[Math.min(h - 1, Math.max(0, j + d)) * w + i];
        b[j * w + i] = sum / (2 * B + 1);
      }
    v = b;
  }
  const data = new Uint8Array(n);
  for (let k = 0; k < n; k++) data[k] = Math.round(255 * Math.min(1, Math.max(0, v[k])));
  return { data, w, h };
}

type Slice = { timeRemaining: () => number };
const idle = (cb: (d: Slice) => void): void => {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb, { timeout: 400 });
  else window.setTimeout(() => cb({ timeRemaining: () => 8 }), 16);
};

const VS = "attribute vec2 a;varying vec2 vUv;void main(){vUv=vec2(a.x*0.5+0.5,0.5-a.y*0.5);gl_Position=vec4(a,0.0,1.0);}";
/** How strong the light is on the plaster: over 1, so the brightest facets come near white. */
const STRENGTH = "1.3";
/** How large the light picture lies: copies across the opener's height. */
const SCALE = "0.8";
/** How far a copy's red and blue part at its edges (picture widths). */
const DISPERSION = "0.008";
// Comments inside a shader string reach the browser, so they stay technical: no names, no quotes.
// The drift below (its 5% and its 31 s and 25 s cycles) and the light gathering on one side follow
// Cartier's stone pages.
const FS = `
precision highp float;
#define STRENGTH ${STRENGTH}
#define SCALE ${SCALE}
#define DISPERSION ${DISPERSION}
varying vec2 vUv;
uniform sampler2D uMask;
uniform sampler2D uLight;
uniform vec4 uPic;
uniform vec2 uSize;
uniform float uT;
uniform float uFade;
uniform vec3 uPointer;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
// A copy of the light picture, its red and blue drawn a little apart.
vec3 copyAt(vec2 q){
  vec2 d = vec2(DISPERSION, DISPERSION*0.6);
  return vec3(texture2D(uLight, q + d).r, texture2D(uLight, q).r, texture2D(uLight, q - d).r);
}
void main(){
  vec2 uv = vUv;
  float aspect = uSize.x/uSize.y;
  vec2 q = vec2(uv.x*aspect, uv.y)*SCALE;
  // Two copies drifting past each other, slowly (about 5% of the width, cycles of about 31 s and
  // 25 s, out of step, the second a fifth lower); screen-blended at half.
  float a = sin(uT*0.2)*0.05*aspect*SCALE;
  float b = sin(-uT*0.25 + 0.3)*0.05*aspect*SCALE;
  vec3 c1 = copyAt(q + vec2(a, 0.0));
  // The second at another size, so the two never meet the same way twice across a wide screen
  // (the picture repeats: one copy alone showed its patches twice at 1915 wide).
  vec3 c2 = copyAt(q*0.77 + vec2(b, -0.2*SCALE) + vec2(0.37, 0.11));
  vec3 light = 1.0 - (1.0 - 0.5*c1)*(1.0 - 0.5*c2);
  // More light in some parts of the opener than others, changing very slowly (so it gathers on one
  // side), which also hides the repeat.
  float region = vn(vec2(uv.x*aspect, uv.y)*1.2 + vec2(4.1, 1.3) + vec2(uT*0.012, uT*0.007));
  light *= mix(0.6, 1.25, smoothstep(0.25, 0.75, region));
  // Plaster only (plasterMask: not the necklace or its shadow); the mirrored sides are plaster.
  vec2 pu = (uv - uPic.xy)/uPic.zw;
  float ground = 1.0;
  if (pu.x >= 0.0 && pu.x <= 1.0 && pu.y >= 0.0 && pu.y <= 1.0) ground = texture2D(uMask, pu).r;
  // Softer behind the site's white logo, top centre, so it stays legible.
  vec2 lg = (uv - vec2(0.5, 0.075))/vec2(0.13, 0.1);
  float logo = 1.0 - 0.8*exp(-dot(lg, lg)*1.6);
  vec3 tint = vec3(1.0, 0.95, 0.86);
  vec3 col = tint*light*STRENGTH*ground*logo*uFade;
  // A broad, soft satin sheen across the lower right, and a light that follows the mouse.
  vec2 asp = vec2(1.0, uSize.y/uSize.x);
  float d = dot(uv - vec2(0.82, 0.9), normalize(vec2(1.0, -0.75)));
  float sheen = exp(-d*d*22.0)*smoothstep(1.4, 0.2, length((uv - vec2(0.8, 0.85))*asp*1.6))*0.09;
  float mouse = pow(clamp(1.0 - length((uv - uPointer.xy)*asp*2.8), 0.0, 1.0), 2.0)*0.12*uPointer.z;
  col += tint*(sheen + mouse*logo)*ground*uFade;
  gl_FragColor = vec4(col, 1.0);
}`;

/** The light fades in over this once its pictures are made. */
const FADE_MS = 1400;

export default function OpenerLight() {
  const ref = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  const on = motion.ready && motion.desktop && !motion.saveData;
  const moving = mayMoveAmbient(motion);
  const follow = moving && motion.finePointer;
  // A fresh canvas after a lost WebGL context is restored (or found already lost).
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    const canvas = ref.current;
    // The canvas covers the opener's whole layer (the photo and its mirrored sides) and 2rem more
    // each side; the frame clips it.
    const box = canvas?.parentElement;
    const img = box?.querySelector<HTMLImageElement>("img[data-mc-prefetch]");
    if (!on || !canvas || !box || !img) return;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
    if (!gl) return;
    // Lost already (this canvas's last run let it go): start again on a new canvas.
    if (gl.isContextLost()) {
      setEpoch((e) => e + 1);
      return;
    }
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    const prog = vs && fs ? gl.createProgram() : null;
    if (!prog || !vs || !fs) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uSize = gl.getUniformLocation(prog, "uSize");
    const uT = gl.getUniformLocation(prog, "uT");
    const uFade = gl.getUniformLocation(prog, "uFade");
    const uPointer = gl.getUniformLocation(prog, "uPointer");
    const uPic = gl.getUniformLocation(prog, "uPic");
    // The light picture on unit 1 (repeating), the plaster map on unit 2.
    gl.uniform1i(gl.getUniformLocation(prog, "uLight"), 1);
    gl.uniform1i(gl.getUniformLocation(prog, "uMask"), 2);
    const lightTex = gl.createTexture();
    const maskTex = gl.createTexture();
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const upload = (unit: number, tex: WebGLTexture | null, w: number, h: number, data: Uint8Array, wrap: number) => {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, w, h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    };

    let raf = 0;
    let disposed = false;
    let lost = false;
    let visible = true;
    let ready = false;
    let building = false;
    let lightMade = false;
    let maskFor = "";
    let shownAt = 0;
    const t0 = performance.now();
    // The pointer on the canvas (0..1), eased; and how much it is over the opener.
    const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, z: 0, tz: 0 };

    const draw = (now: number) => {
      if (!ready || lost) return;
      if (!shownAt) shownAt = now;
      // Still (paused): at full strength at once, and always at the same moment of the drift.
      const fade = moving ? Math.min(1, (now - shownAt) / FADE_MS) : 1;
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      ptr.z += (ptr.tz - ptr.z) * 0.05;
      gl.uniform1f(uT, moving ? (now - t0) / 1000 : 0);
      gl.uniform1f(uFade, fade * fade * (3 - 2 * fade));
      gl.uniform3f(uPointer, ptr.x, ptr.y, ptr.z);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const size = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const w = Math.max(2, Math.round(Math.min(1600, r.width * 0.75)));
      const h = Math.max(2, Math.round((w * r.height) / r.width));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uSize, r.width, r.height);
      const p = img.getBoundingClientRect();
      gl.uniform4f(uPic, (p.left - r.left) / r.width, (p.top - r.top) / r.height, p.width / r.width, p.height / r.height);
      // A new size clears the canvas: drawn again at once, so it never blinks.
      draw(performance.now());
    };
    const loop = (now: number) => {
      raf = 0;
      if (disposed || lost) return;
      draw(now);
      if (moving && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf && !disposed && !lost) raf = requestAnimationFrame(loop);
    };
    // The light picture and the plaster map, in idle time, once the opener shows and its photo
    // has loaded; the map again when the photo changes (a larger size of it on a resize).
    const build = () => {
      if (disposed || lost || building) return;
      const r = box.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || !img.complete || !img.naturalWidth) return;
      if (ready && maskFor === img.currentSrc) return;
      building = true;
      idle(() => {
        building = false;
        if (disposed || lost) return;
        const mask = plasterMask(img);
        // An unreadable photo: no light rather than light on the necklace.
        if (!mask) return;
        if (!lightMade) {
          upload(gl.TEXTURE1, lightTex, TEX, TEX, lightPattern(), gl.REPEAT);
          lightMade = true;
        }
        upload(gl.TEXTURE2, maskTex, mask.w, mask.h, mask.data, gl.CLAMP_TO_EDGE);
        maskFor = img.currentSrc;
        ready = true;
        size();
        // Shown from its first frame (it starts hidden): an opaque canvas that has drawn nothing is
        // black, and screen-blended over a photo not yet loaded inside an isolated layer (the arrival's
        // zoom and haze, the pointer's parallax) it showed as a black screen until the photo came (test,
        // 30 Nov, slow images). Drawn, it is as before.
        canvas.style.visibility = "visible";
        kick();
      });
    };
    build();
    img.addEventListener("load", build);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = canvas.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      // The chapter is hidden (the hero shows): nothing to follow yet.
      if (b.width < 2 || b.height < 2) return;
      ptr.tx = (e.clientX - r.left) / r.width;
      ptr.ty = (e.clientY - r.top) / r.height;
      ptr.tz = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom ? 1 : 0;
      kick();
    };
    // The pointer left the window: its light goes out.
    const onLeave = () => {
      ptr.tz = 0;
      kick();
    };
    if (follow) {
      document.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        build();
        kick();
      }
    });
    io.observe(box);
    const ro = new ResizeObserver(() => {
      size();
      build();
      kick();
    });
    ro.observe(box);
    const onVis = () => {
      if (!document.hidden) kick();
    };
    document.addEventListener("visibilitychange", onVis);
    // A lost context (the GPU was reset): hidden, not left as a blank layer over the opener; a
    // restored one starts again on a new canvas.
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
      canvas.style.visibility = "hidden";
    };
    const onRestored = () => setEpoch((n) => n + 1);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      img.removeEventListener("load", build);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      io.disconnect();
      ro.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [on, moving, follow, epoch]);

  if (!on) return null;
  return (
    <canvas
      key={`${moving ? "moving" : "still"}-${epoch}`}
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none invisible absolute inset-y-0 -left-8 block h-full w-[calc(100%+4rem)] max-w-none mix-blend-screen"
    />
  );
}
