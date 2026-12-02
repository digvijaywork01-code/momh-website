"use client";

import React, { useEffect, useRef } from "react";
import { DESKTOP_QUERY } from "./motion";
import { PRESS_EVENT, type PressDetail } from "./PlaquePress";

/*
 * The hover bloom behind one plaque: a pool of the colour that spreads on the ground
 * around the plaque, our own version of Cartier's landing hover (user, 23 Oct: "on hover
 * the shadow effect of colour is strong"). How Cartier does it (research cartier-01):
 * a painted plate per stone, revealed by three noisy circles that grow with a smoothstep
 * threshold as a hover progress rises over about 0.83 s (easeOutCubic); the forming edge
 * is brighter, and the pool leans toward the cursor and recedes when the pointer leaves.
 *
 * Ours, drawn in a small canvas (160 x 160, scaled up, so the edge stays soft):
 * - a distance field from three jittered circles plus two fractal noise fields, made once;
 * - each frame of a transition, the pool is the part of the field under a growing
 *   threshold, with a brighter band at its edge and a faint halo outside it;
 * - while hovered, the two noise fields cross-fade slowly, so the edge ripples;
 * - the canvas leans a few per cent toward the pointer.
 * Colour and strength come from the chapter's glowHex (#RRGGBB or #RRGGBBAA).
 * Reduced motion: as for everyone (motion.ts).
 * Only the visible pool costs anything: nothing is drawn while the plaque is at rest.
 * Who starts it: a mouse or a trackpad hovering, and keyboard focus, on a laptop or desktop only
 * (DESKTOP_QUERY, as before); and a finger's press on a touch screen, phone layout included
 * (PlaquePress's PRESS_EVENT; owner, 1 Dec). The canvas is 3.2 x its plaque in every layout, so the
 * pool keeps its size to the plaque in the phone column too. Off laptops the pool's box is shown only
 * while a press's pool is drawn (POOL_ATTR, PlaqueLink BLOOM). A press grows it in PRESS_GROW_S: the
 * live plaque's colour starts 500 ms after the finger lands, and a finger held there shows the look
 * at 250 ms (PlaquePress PRESS_DELAY_MS), so the pool has 0.25 s at the least; at the hover's 0.9 s
 * it would still lie hidden under the plaque then (smoke test, 1 Dec), and at 0.4 s it was under
 * half grown (review, 1 Dec). It recedes in
 * PRESS_SHRINK_S, with the plaque's own 800 ms settle, instead of the hover's 2 s.
 * Painted under every plaque's art (the art is z-[1]), so it never lies over enamel.
 */

type Props = {
  /** Validated glowHex: #RRGGBB or #RRGGBBAA. */
  colour: string;
  /** Per-plaque seed, so each pool has its own shape. */
  seed: number;
};

const N = 160;
// Grows in about 0.9 s and recedes slowly, about 1.6 s (user, 23 Oct: "on hover it should
// increase, and when the cursor is removed it should shrink slowly instead of instantly"):
// about 0.9 s in, 2 s out.
const GROW_S = 0.9;
const SHRINK_S = 2.0;
/** A finger's press: grown before the live plaque's colour starts (FocusOnHash FILM_AFTER_PRESS_MS
 *  less PlaquePress PRESS_DELAY_MS). */
const PRESS_GROW_S = 0.25;
/** After a finger's press: PlaquePress's PRESS_SETTLE_MS, so a tapped plaque is flat about 1.5 s after the tap. */
const PRESS_SHRINK_S = 0.8;
const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;
/** On the pool's box (the canvas's parent, PlaqueLink BLOOM) from a press until its pool has gone: it
 *  shows the box where it is otherwise display:none (phones, iPads). */
const POOL_ATTR = "data-mc-pool";
// The pool's overall strength on top of glowHex's own alpha. Lowered on 23 Oct (the user:
// "reduce the opacity of the red shadow in the background"), then raised a little the same
// day ("increase the intensity of the background colours on hover a little, not much"),
// then 20% more (0.5 to 0.6).
const POOL_OPACITY = 0.6;

const rng = (seed: number) => {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Fractal value noise in 0..1 over the N x N grid. */
function noiseField(rand: () => number): Float32Array {
  const out = new Float32Array(N * N);
  let amp = 1;
  let total = 0;
  for (const cells of [4, 8, 16]) {
    const g = Array.from({ length: (cells + 1) * (cells + 1) }, rand);
    for (let y = 0; y < N; y++) {
      const fy = (y / N) * cells;
      const y0 = Math.floor(fy);
      const ty = smooth(0, 1, fy - y0);
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * cells;
        const x0 = Math.floor(fx);
        const tx = smooth(0, 1, fx - x0);
        const i = y0 * (cells + 1) + x0;
        const top = g[i] + (g[i + 1] - g[i]) * tx;
        const bot = g[i + cells + 1] + (g[i + cells + 2] - g[i + cells + 1]) * tx;
        out[y * N + x] += (top + (bot - top) * ty) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** Normalised distance to the nearest of three jittered circles (1 = on the pool's full edge). */
function circleField(rand: () => number): Float32Array {
  // One main circle on the plaque's centre and two smaller ones near it, so the pool
  // stays centred on the plaque while its outline is uneven.
  const circles = [0, 1, 2].map((k) => ({
    x: 0.5 + (rand() - 0.5) * (k === 0 ? 0.03 : 0.16),
    y: 0.5 + (rand() - 0.5) * (k === 0 ? 0.03 : 0.16),
    r: k === 0 ? 0.3 : 0.21 + rand() * 0.05,
  }));
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N;
      const v = (y + 0.5) / N;
      let d = Infinity;
      for (const c of circles) d = Math.min(d, Math.hypot(u - c.x, v - c.y) / c.r);
      out[y * N + x] = d;
    }
  }
  return out;
}

/** 1 in the middle, falling to 0 before the canvas edge, so the pool is never cut straight. */
function edgeFade(): Float32Array {
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      out[y * N + x] = smooth(0.5, 0.4, Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5));
    }
  }
  return out;
}

export default function PlaqueBloom({ colour, seed }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.closest<HTMLElement>("[data-plaque-hover]");
    const box = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    const m = HEX.exec(colour);
    if (!canvas || !host || !box || !ctx || !m) return;

    const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
    const strength = (m[2] ? parseInt(m[2], 16) / 255 : 0.9) * POOL_OPACITY;
    canvas.width = canvas.height = N;
    const rand = rng(seed);
    const dist = circleField(rand);
    const n1 = noiseField(rand);
    const n2 = noiseField(rand);
    const fade = edgeFade();
    const img = ctx.createImageData(N, N);
    const px = img.data;

    let p = 0; // linear progress 0..1
    let target = 0;
    let hovered = false;
    let growS = GROW_S;
    let shrinkS = SHRINK_S;
    // The box is also shown on touch screens now (for a press, POOL_ATTR): a mouse, a trackpad and the
    // keyboard start the pool only where they did before, on a laptop or desktop.
    const desktop = window.matchMedia(DESKTOP_QUERY);
    let raf = 0;
    let last = 0;
    let time = 0;
    const lean = { x: 0, y: 0, tx: 0, ty: 0 };

    const draw = () => {
      // One ease-in-out curve both ways, so a hover that ends half way reverses smoothly from
      // where it is (no jump), and the pool starts and settles gently in each direction.
      const e = p * p * (3 - 2 * p);
      if (e <= 0.001) {
        ctx.clearRect(0, 0, N, N);
        return;
      }
      const T = 0.15 + e * 0.85; // threshold on the field: the pool's current reach
      const mix = 0.5 + 0.5 * Math.sin(time * 0.9);
      for (let i = 0, j = 0; i < dist.length; i++, j += 4) {
        const noise = n1[i] * mix + n2[i] * (1 - mix);
        const f = dist[i] + (noise - 0.5) * 0.5;
        const core = smooth(T, T - 0.3, f); // 1 well inside, 0 outside
        const edge = smooth(T - 0.2, T - 0.05, f) * (1 - smooth(T - 0.05, T + 0.02, f));
        const halo = (1 - smooth(T, T + 0.38, f)) * 0.22;
        // The pool shrinks first and fades last (sqrt), so it stays visible while it recedes.
        const a = Math.min(1, (core * (0.82 + 0.18 * edge) + halo) * strength * Math.sqrt(e) * fade[i]);
        const lift = edge * 0.28;
        px[j] = r + (255 - r) * lift;
        px[j + 1] = g + (255 - g) * lift;
        px[j + 2] = b + (255 - b) * lift;
        px[j + 3] = a * 255;
      }
      ctx.putImageData(img, 0, 0);
      canvas.style.translate = `${lean.x.toFixed(2)}% ${lean.y.toFixed(2)}%`;
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      time += dt;
      const rate = target === 1 ? 1 / growS : 1 / shrinkS;
      p = target === 1 ? Math.min(1, p + dt * rate) : Math.max(0, p - dt * rate);
      const k = 1 - Math.exp(-dt / 0.35);
      lean.x += (lean.tx - lean.x) * k;
      lean.y += (lean.ty - lean.y) * k;
      draw();
      // Keep going while it grows, recedes or ripples; stop once it is gone.
      if (p !== target || (hovered && !document.hidden)) raf = requestAnimationFrame(frame);
      else {
        last = 0;
        // Gone (and cleared by draw): a press's box is hidden again.
        if (p === 0) box.removeAttribute(POOL_ATTR);
      }
    };
    const run = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const enter = (): boolean => {
      // Not shown (its section is hidden, or the box is display:none: a laptop window under
      // 1024 px), so there is nothing to draw.
      if (canvas.getClientRects().length === 0) return false;
      hovered = true;
      target = 1;
      growS = GROW_S;
      shrinkS = SHRINK_S;
      run();
      return true;
    };
    const leave = () => {
      hovered = false;
      target = 0;
      lean.tx = lean.ty = 0;
      run();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = host.getBoundingClientRect();
      lean.tx = ((e.clientX - box.left) / box.width - 0.5) * 7;
      lean.ty = ((e.clientY - box.top) / box.height - 0.5) * 7;
    };
    const onPointerEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && desktop.matches) enter();
    };
    const onPointerLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") leave();
    };
    // Keyboard focus only: FocusOnHash also moves focus to the plaque when a visitor returns to
    // the main screen, and that must not start the pool with the pointer elsewhere.
    const onFocusIn = () => {
      if (desktop.matches && host.matches(":focus-visible")) enter();
    };
    // A finger's press (PlaquePress): the pool leans toward where the finger landed, as toward the mouse.
    const onPress = (e: Event) => {
      const d = (e as CustomEvent<PressDetail>).detail;
      if (e.target !== host || !d) return;
      if (d.on) {
        // The box shows from here (set before enter() measures it) until the pool has gone (frame).
        box.setAttribute(POOL_ATTR, "");
        if (!enter()) {
          // Its section is hidden: nothing to draw, and nothing running will hide the box again.
          if (!raf) box.removeAttribute(POOL_ATTR);
          return;
        }
        growS = PRESS_GROW_S;
        const rect = host.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          lean.tx = ((d.x - rect.left) / rect.width - 0.5) * 7;
          lean.ty = ((d.y - rect.top) / rect.height - 0.5) * 7;
        }
      } else {
        shrinkS = PRESS_SHRINK_S;
        leave();
      }
    };

    host.addEventListener("pointerenter", onPointerEnter);
    host.addEventListener("pointerleave", onPointerLeave);
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("focusin", onFocusIn);
    host.addEventListener("focusout", leave);
    host.addEventListener(PRESS_EVENT, onPress);
    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("pointerenter", onPointerEnter);
      host.removeEventListener("pointerleave", onPointerLeave);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("focusin", onFocusIn);
      host.removeEventListener("focusout", leave);
      host.removeEventListener(PRESS_EVENT, onPress);
      box.removeAttribute(POOL_ATTR);
    };
  }, [colour, seed]);

  // 3.2 x the plaque, centred on it; the pool's full reach stays inside this box. Widened from
  // 2.6 x on 23 Oct (the user: "increase the hover effect a little, not its opacity"), so the
  // pool spreads further at the same strength.
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute -inset-[110%] h-[320%] w-[320%] [image-rendering:auto]"
    />
  );
}
