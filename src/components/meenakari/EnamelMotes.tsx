"use client";

import React, { useEffect, useRef } from "react";
import { useWindowLoaded } from "./useWindowLoaded";
import { mayMoveAmbient, useMotion } from "./motion";
import { MOTE_CREAM, MOTE_GOLD } from "./effects";
import { canvasDpr, clamp, ease, rng, safeHex, smoothstep, sprite } from "./motesCore";

/*
 * Gold sparks over the hero plaster (effect 2): our version of Cartier's bokeh particles,
 * on the hero, where the plan (6.3, 6.4) puts them. Canvas 2D, transparent, screen-blended
 * onto the plaster (the hero is `isolate`, so the blend stays inside it).
 *
 * - Three depths: specks, small soft discs, a few large faint discs. They drift up slowly
 *   with a gentle sway (embers, our choice) and twinkle; with a fine pointer they lean
 *   against it by depth, like the plaques (HeroParallax).
 * - Motes within about 1.9 plaque widths of the hovered or focused plaque ease toward its
 *   glow colour (data-glow, the first 7 characters of glowHex) over about 0.45 s.
 * - The canvas sits under the plaques and the lockup (z-[1] under the frame's z-[2]), so it
 *   can never veil the enamel; motes also fade out as they near a plaque.
 * - Starts after window load and fades in over 1.2 s, so it never competes with the plaster
 *   (the LCP image). Pauses off-screen, in a hidden tab, and on "Pause motion" (freezes in
 *   place). Save-Data: one still frame, the hover tint at once.
 * - Resolution capped at 2 (1.5 on touch) and at about 4.2 million pixels. No allocation
 *   per frame: sprites are made once.
 * Placement: a direct child of the hero stage; the stage is its host.
 */

type Props = { seed?: number; density?: number };

type Mote = {
  disc: 0 | 1;
  u: number;
  v: number;
  r: number;
  a: number;
  vy: number;
  sa: number;
  sw: number;
  sp: number;
  tw: number;
  tp: number;
  c: 0 | 1;
  d: number;
  /** Tint progress toward the plaque `ti`. */
  t: number;
  ti: number;
};
type Box = { x: number; y: number; w: number; h: number; cx: number; cy: number };

// Radius px at a 1600-wide hero; vy = rise px/s; d = parallax depth.
const TIERS = [
  { n: 22, disc: 0, r: [3, 6], a: [0.45, 0.85], vy: [7, 13], d: 0.35 },
  { n: 12, disc: 1, r: [7, 13], a: [0.12, 0.22], vy: [5, 9], d: 0.65 },
  { n: 6, disc: 1, r: [22, 40], a: [0.06, 0.1], vy: [3, 5.5], d: 1 },
] as const;
/** How far the motes lean against the pointer, px at a 1600-wide hero, scaled by depth. */
const LEAN = { x: 26, y: 16 };

export default function EnamelMotes({ seed = 7, density = 1 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  const loaded = useWindowLoaded();
  const moving = mayMoveAmbient(motion);
  const movingRef = useRef(moving);
  const applyRef = useRef<() => void>(() => {});
  movingRef.current = moving;
  useEffect(() => applyRef.current(), [moving]);

  const ready = motion.ready;
  const fine = motion.finePointer;
  // The lean toward the pointer (reduced motion too: motion.ts).
  const follow = fine;
  // Phones and iPads (owner, 1 Dec: the bubbles there too): sized near their laptop size in px, not
  // in proportion to the narrow screen, where they came out under 1 px across and invisible (test, 1
  // Dec: 215 painted px at 390 wide against 6,697 at 1440). Laptops and desktops as before.
  const roomy = !motion.desktop;

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!loaded || !ready || !canvas || !host || !ctx) return;

    const els = Array.from(host.querySelectorAll<HTMLElement>("[data-motes-target]"));
    const base = [MOTE_GOLD, MOTE_CREAM].map((h) => [sprite(h, 0), sprite(h, 1)] as const);
    const tint = els.map((el) => {
      const hex = safeHex(el.dataset.glow, MOTE_GOLD);
      return [sprite(hex, 0), sprite(hex, 1)] as const;
    });
    const rand = rng(seed);
    const pick = (r: readonly number[]) => r[0] + (r[1] - r[0]) * rand();
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    let W = 0;
    let H = 0;
    let dpr = 0;
    let k = 1;
    let time = 0;
    let last = 0;
    let raf = 0;
    let hover = -1;
    let inView = true;
    let still = !movingRef.current;
    let boxes: Box[] = [];
    let motes: Mote[] = [];

    // dt < 0: a still frame; the hover tint jumps to its end state.
    const draw = (dt: number) => {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (const m of motes) {
        const r = m.r * k;
        const x = m.u * W + (Math.sin(time * m.sw + m.sp) * m.sa - ptr.x * LEAN.x * m.d) * k;
        const y = m.v * H - ptr.y * LEAN.y * m.d * k;
        let fade = 1;
        for (const b of boxes) {
          const dist = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
          fade = Math.min(fade, smoothstep(0, r + 24 * k, dist));
        }
        if (m.ti !== hover && m.t < 0.02) m.ti = hover;
        const hb = boxes[m.ti];
        const to = hb && m.ti === hover ? 1 - smoothstep(hb.w * 0.95, hb.w * 1.9, Math.hypot(x - hb.cx, y - hb.cy)) : 0;
        m.t = dt < 0 ? to : ease(m.t, to, dt, 0.45);
        if (fade < 0.002) continue;
        const s = Math.sin(time * m.tw + m.tp);
        const a = m.a * fade * (m.disc ? 0.85 + 0.15 * s : 0.45 + 0.55 * ((s + 1) / 2) ** 2);
        ctx.globalAlpha = a * (1 - m.t);
        ctx.drawImage(base[m.c][m.disc], x - r, y - r, 2 * r, 2 * r);
        const tm = tint[m.ti];
        if (m.t > 0.01 && tm) {
          ctx.globalAlpha = Math.min(1, a * m.t * 1.7);
          ctx.drawImage(tm[m.disc], x - r, y - r, 2 * r, 2 * r);
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    };

    const measure = () => {
      const hb = host.getBoundingClientRect();
      boxes = els.map((el) => {
        const b = el.getBoundingClientRect();
        const x = b.left - hb.left;
        const y = b.top - hb.top;
        return { x, y, w: b.width, h: b.height, cx: x + b.width / 2, cy: y + b.height / 2 };
      });
    };

    // ResizeObserver on the hero, not the window: iOS URL-bar resizes cost nothing.
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      const d = canvasDpr(w, h, fine);
      if (w !== W || h !== H || d !== dpr) {
        W = w;
        H = h;
        dpr = d;
        k = clamp(W / 1600, roomy ? 0.85 : 0.4, 1.4);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      measure();
      if (!motes.length && W && H) {
        // Count scales with the hero's area: 40 on a 1600 x 1200 hero, about 9 on a phone.
        const n = clamp((W * H) / 1_920_000, roomy ? 0.4 : 0.22, 1.3) * density;
        motes = TIERS.flatMap((t) =>
          Array.from({ length: Math.max(1, Math.round(t.n * n)) }, () => ({
            disc: t.disc,
            u: pick([0.02, 0.98]),
            v: rand(),
            r: pick(t.r) * (!roomy && n < 0.5 ? Math.max(0.4, n * 2) : 1),
            a: pick(t.a),
            vy: pick(t.vy),
            sa: pick([3, 15]),
            sw: pick([0.12, 0.34]),
            sp: rand() * 6.28,
            tw: pick([0.35, 1.1]),
            tp: rand() * 6.28,
            c: (rand() < 0.4 ? 1 : 0) as 0 | 1,
            d: t.d,
            t: 0,
            ti: -1,
          })),
        );
      }
      if (W && H) draw(still ? -1 : 0);
    };

    const frame = (now: number) => {
      raf = 0;
      // A frame queued as the hero is hidden (a chapter opens) can run after the ResizeObserver
      // has set H to 0 and before the IntersectionObserver stops the loop. Moving the motes then
      // would divide by 0 and send them all below the screen; they stay put instead.
      if (!H) return;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      time += dt;
      ptr.x = ease(ptr.x, ptr.tx, dt, 0.35);
      ptr.y = ease(ptr.y, ptr.ty, dt, 0.35);
      for (const m of motes) {
        m.v -= (m.vy * k * dt) / H;
        if (m.v < -0.08) {
          m.v = 1.08;
          m.u = pick([0.02, 0.98]);
        }
      }
      draw(dt);
      run();
    };
    const run = () => {
      if (!raf && !still && inView && !document.hidden && H) raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };

    const onHover = (e: Event) => {
      // Keyboard focus only: FocusOnHash also moves focus to the plaque on the way back here.
      if (e.type === "focusin" && !(e.target instanceof Element && e.target.matches(":focus-visible"))) return;
      const leaving = e.type === "pointerleave" || e.type === "focusout";
      const t = leaving ? null : e.target instanceof Element ? e.target.closest("[data-motes-target]") : null;
      hover = t instanceof HTMLElement ? els.indexOf(t) : -1;
      if (e.type === "pointerleave") ptr.tx = ptr.ty = 0;
      if (still && W && H) draw(-1);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || still) return;
      const b = host.getBoundingClientRect();
      ptr.tx = clamp((e.clientX - b.left) / b.width - 0.5, -0.5, 0.5);
      ptr.ty = clamp((e.clientY - b.top) / b.height - 0.5, -0.5, 0.5);
    };
    const apply = () => {
      still = !movingRef.current;
      if (still) {
        stop();
        ptr.x = ptr.y = ptr.tx = ptr.ty = 0;
        if (W && H) draw(-1);
      } else run();
    };
    const onVis = () => (document.hidden ? stop() : run());

    const ro = new ResizeObserver(resize);
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (inView) {
          measure();
          run();
        } else stop();
      },
      { rootMargin: "100px" },
    );
    const evs = ["pointerover", "pointerleave", "focusin", "focusout"] as const;
    applyRef.current = apply;
    ro.observe(host);
    io.observe(host);
    resize();
    run();
    canvas.style.opacity = "1";
    evs.forEach((t) => host.addEventListener(t, onHover));
    if (follow) host.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      evs.forEach((t) => host.removeEventListener(t, onHover));
      host.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      applyRef.current = () => {};
    };
  }, [loaded, ready, fine, follow, seed, density, roomy]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-mc-motes="hero"
      className="pointer-events-none absolute inset-0 z-[1] block size-full opacity-0 mix-blend-screen transition-opacity [transition-duration:1200ms]"
    />
  );
}
