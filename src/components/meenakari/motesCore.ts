import { DPR_CAP, MAX_CANVAS_PX } from "./effects";

/*
 * Small helpers shared by the two mote canvases (EnamelMotes on the hero plaster,
 * GroundMotes on a chapter ground). Our own code: the sprites are generated here, no
 * image or shader of Cartier's is used.
 */

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Frame-rate independent easing toward `to` with time constant `tau` seconds. */
export const ease = (cur: number, to: number, dt: number, tau: number): number =>
  cur + (to - cur) * (1 - Math.exp(-dt / tau));

/** Seeded generator (mulberry32), so every load draws the same field. */
export const rng = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** "#RRGGBB" only: the sprites read six hex digits (glowHex's alpha pair is dropped by callers). */
const HEX6 = /^#[0-9A-Fa-f]{6}$/;
export const safeHex = (hex: string | undefined, fallback: string): string => (hex && HEX6.test(hex) ? hex : fallback);

/**
 * One soft sprite, made once; frames only call drawImage.
 * kind 0: a speck catching light (bright core, short glow).
 * kind 1: a defocused disc (flat body, faintly brighter rim, soft edge), our bokeh.
 */
export function sprite(hex: string, kind: 0 | 1): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (!g) return c;
  const n = parseInt(hex.slice(1), 16);
  const rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  const stops: [number, number][] =
    kind === 1
      ? [[0, 0.62], [0.58, 0.7], [0.82, 1], [0.92, 0.4], [1, 0]]
      : [[0, 1], [0.16, 0.85], [0.42, 0.22], [1, 0]];
  for (const [o, a] of stops) gr.addColorStop(o, `rgba(${rgb},${a})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return c;
}

/** Device pixel ratio for a canvas of w x h CSS px: capped, and held under the pixel budget. */
export const canvasDpr = (w: number, h: number, fine: boolean): number =>
  Math.min(
    window.devicePixelRatio || 1,
    fine ? DPR_CAP.fine : DPR_CAP.touch,
    Math.max(1, Math.sqrt(MAX_CANVAS_PX / Math.max(1, w * h))),
  );
