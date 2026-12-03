"use client";

import React, { useEffect, useRef } from "react";
import { useWindowLoaded } from "./useWindowLoaded";
import { mayMoveAmbient, useMotion } from "./motion";
import { MOTE_CREAM, MOTE_GOLD } from "./effects";
import { canvasDpr, clamp, ease, rng, smoothstep, sprite } from "./motesCore";
import { onScrollFrame } from "./SmoothScroll";

/*
 * Faint gold motes floating over a chapter's ground (effect 7): our version of the
 * bokeh particles Cartier floats over its paper section. They belong to the page: each
 * mote has a place on the ground (C to E frame) and scrolls with it.
 * variant "paper" (27 Oct, user: "add the bubble effect like in Cartier"): Cartier's own paper
 * bokeh over the opener (the colour photo and the drawing: user, "also add in colour image")
 * and the statement band under it (ColourChapter's opening): soft white discs of mixed sizes,
 * mostly at the sides, with Cartier's measured motion (see FIELDS), fainter than Cartier's
 * (user: "reduce the opacity of the bubbles").
 *
 * - They do not rise: each hovers in place on a slow figure-of-eight (a 1:2 Lissajous,
 *   30 to 60 s), breathes in size and twinkles, each with its own phase.
 * - Near a fine pointer (about 420 px) they brighten a little and drift a little toward
 *   it, with about 1 s of lag.
 * - Mostly near the left and right edges, so the photos and lines stay clear; and they
 *   are behind the photos and the lettering anyway (the wrapper paints first, z-auto).
 *
 * One canvas the size of the screen, sticky inside a wrapper as tall as the frame, so the
 * backing store never grows with the page: about 1440 x 900 at most 2x, held under the
 * 4.2 million pixel budget. Only the motes on screen are drawn.
 * Starts after window load and fades in; pauses off-screen, in a hidden tab and on
 * "Pause motion". Save-Data: still motes, redrawn only on scroll.
 */

type Mote = {
  disc: 0 | 1;
  u: number;
  v: number;
  r: number;
  a: number;
  ax: number;
  ay: number;
  w: number;
  p: number;
  br: number;
  bp: number;
  tw: number;
  tp: number;
  c: 0 | 1;
};

type Variant = "ground" | "paper";
type Props = { seed?: number; variant?: Variant };
type Tier = { share: number; disc: 0 | 1; r: readonly [number, number]; a: readonly [number, number] };
type Field = {
  /** Radius px at 1440; a = peak alpha. */
  tiers: readonly Tier[];
  /** Sizes within a tier: rand^skew (1 = even; more = more small ones). */
  skew: number;
  /** Motes per 1440 x 900. */
  perScreen: number;
  /** The share placed in the outer quarter on each side (the rest in the middle half). */
  edge: number;
  /** Sprite colours: the second with the chance `c2`. */
  colours: readonly [string, string];
  c2: number;
  /** Wander: px across, px up and down (half used: a 1:2 Lissajous), period s. */
  ax: readonly [number, number];
  ay: readonly [number, number];
  period: readonly [number, number];
  /** Size breathes base + amp x (0..1), period s. */
  breathe: { base: number; amp: number; period: readonly [number, number] };
  /** Brightness: base + amp x (0..1) for discs and for specks, period s. */
  twinkle: { disc: readonly [number, number]; speck: readonly [number, number]; period: readonly [number, number] };
  pull: { radius: number; share: number; brighten: number; lag: number };
};

/*
 * Phones and iPads draw less (owner, 2 Dec: "cartier smooth scroll works on each device, then why not
 * our"; Cartier's phone page runs 22 scroll effects to its laptop page's 31). Touch screens only; a mouse
 * or trackpad as before. Measured at 390 x 844 @3, CPU x4, a finger drag over the ground: the ground's
 * bubbles cost 1.4 ms of the main thread and a third of the GPU process's time each frame
 * (lighter-2026-12-02). So on touch:
 * - a canvas pixel per screen pixel (TOUCH_DPR; was 1.5): soft discs, 2.25 times fewer pixels to draw;
 * - while the page moves the bubbles hold still on the ground (their drift and twinkle wait) and are
 *   drawn once a frame, in the scroll step itself (onScrollFrame), not by a loop of their own beside it;
 *   they drift again TOUCH_REST_MS after the page stops;
 * - at rest they drift at 30 frames a second (TOUCH_REST_FRAME_MS), a slow drift that needs no more.
 */
const TOUCH_DPR = 1;
const TOUCH_REST_MS = 160;
const TOUCH_REST_FRAME_MS = 1000 / 30 - 4;
const FIELDS: Record<Variant, Field> = {
  // The chapter ground: specks, small discs, a few large faint discs, gold and cream.
  ground: {
    tiers: [
      { share: 0.62, disc: 0, r: [1.6, 3.6], a: [0.35, 0.75] },
      { share: 0.3, disc: 1, r: [7, 14], a: [0.08, 0.16] },
      { share: 0.08, disc: 1, r: [18, 30], a: [0.035, 0.07] },
    ],
    skew: 1,
    perScreen: 46,
    edge: 0.75,
    colours: [MOTE_GOLD, MOTE_CREAM],
    c2: 0.3,
    ax: [10, 24],
    ay: [14, 34],
    period: [30, 60],
    breathe: { base: 0.7, amp: 0.3, period: [10, 15] },
    twinkle: { disc: [0.75, 0.25], speck: [0.35, 0.65], period: [1.7, 2.8] },
    pull: { radius: 420, share: 0.08, brighten: 0.22, lag: 1 },
  },
  // Cartier's paper field (research/u2-cartier-bubble-mechanics.md, measured 13 and 26 Oct):
  // about 55 discs a screen, 20 to 95 px across, mostly at the sides; a figure-of-eight of
  // +/-23 x +/-38 px over 31 to 63 s; size 60 to 100% over 12.6 s; brightness 0.3 to 1 over
  // 1.8 s; within 450 px of the pointer +20% and 10% toward it. White, added onto the paper (on
  // Cartier's #d9d9d9 the discs peak near #ececec, half the way to white); at the user's ask
  // (27 Oct) about half that strength (a was 0.3 to 0.55).
  paper: {
    tiers: [{ share: 1, disc: 1, r: [10, 48], a: [0.14, 0.27] }],
    skew: 1.8,
    perScreen: 55,
    // Cartier keeps its field off the piece: mostly at the sides.
    edge: 0.9,
    // Neutral white, as Cartier's (a warm second white read peach on the paper).
    colours: ["#FFFFFF", "#FFFFFF"],
    c2: 0.35,
    ax: [15, 23],
    ay: [50, 76],
    period: [31, 63],
    breathe: { base: 0.6, amp: 0.4, period: [11.6, 13.6] },
    twinkle: { disc: [0.3, 0.7], speck: [0.3, 0.7], period: [1.6, 2.0] },
    pull: { radius: 450, share: 0.1, brighten: 0.2, lag: 1 },
  },
};

// The paper field: over the opener (photo and drawing alike) and the statement band. Half as
// strong while the colour photo shows (user, 27 Oct: "reduce the opacity of the bubbles on the
// coloured image as well": white discs show more on the photo's darker stone than on paper);
// three quarters once the drawing is in (OpenerReveal's dark header tone, from 60% of the flood;
// user, 27 Oct, over the red band: "reduce the opacity of the bubbles a little bit"; was full).
// Its last 160 px fade out, so no disc is cut by its bottom edge (the end of the band, where the
// red section begins).
const PAPER_WRAP =
  "pointer-events-none absolute inset-0 z-0 opacity-50 transition-opacity [transition-duration:1200ms] " +
  "[html[data-header-tone=dark]_&]:opacity-75 " +
  "[mask-image:linear-gradient(to_bottom,#000_calc(100%-160px),transparent)]";

export default function GroundMotes({ seed = 11, variant = "ground" }: Props) {
  const F = FIELDS[variant];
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
  // The pull toward the pointer (reduced motion too: motion.ts).
  const follow = fine;
  // Phones and iPads (owner, 1 Dec: the bubbles there too): sized near their laptop size in px, not
  // in proportion to the narrow screen, where they came out under 1 px across and invisible (test, 1
  // Dec: 215 painted px at 390 wide against 6,697 at 1440). Laptops and desktops as before.
  const roomy = !motion.desktop;
  // A touch screen: draws less (TOUCH_DPR, above).
  const touch = !fine;

  useEffect(() => {
    const canvas = ref.current;
    const wrap = canvas?.parentElement;
    const frameEl = wrap?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!loaded || !ready || !canvas || !wrap || !frameEl || !ctx) return;

    const sprites = F.colours.map((h) => [sprite(h, 0), sprite(h, 1)] as const);
    const rand = rng(seed);
    const pick = (r: readonly number[]) => r[0] + (r[1] - r[0]) * rand();
    const pickSkew = (r: readonly number[]) => (F.skew === 1 ? pick(r) : r[0] + (r[1] - r[0]) * rand() ** F.skew);
    // The pointer, in viewport px; its smoothed position on the ground, and its pull.
    const ptr = { cx: 0, cy: 0, x: 0, y: 0, on: 0, onTo: 0 };
    let W = 0; // ground width (= canvas width)
    let G = 0; // ground height
    let Hc = 0; // canvas height
    let dpr = 0;
    let k = 1;
    let time = 0;
    let last = 0;
    let raf = 0;
    let inView = false;
    let still = !movingRef.current;
    // Touch: the scroll the bubbles were last drawn for (by a scroll step), and the wait for the rest.
    let drawnY = Number.NaN;
    let restTimer = 0;
    let motes: Mote[] = [];
    let rMax = 30;

    const seedMotes = () => {
      const n = clamp(Math.round((F.perScreen * W * G) / (1440 * 900)), 8, 420);
      motes = F.tiers.flatMap((t) =>
        Array.from({ length: Math.max(1, Math.round(n * t.share)) }, () => {
          // Edges first, as Cartier's field: most in the outer quarter on each side.
          const edge = rand() < F.edge;
          const u = edge ? (rand() < 0.5 ? pick([0.015, 0.24]) : pick([0.76, 0.985])) : pick([0.24, 0.76]);
          return {
            disc: t.disc,
            u,
            v: rand(),
            r: pickSkew(t.r),
            a: pick(t.a),
            ax: pick(F.ax),
            ay: pick(F.ay),
            w: (2 * Math.PI) / pick(F.period),
            p: rand() * 6.28,
            br: (2 * Math.PI) / pick(F.breathe.period),
            bp: rand() * 6.28,
            tw: (2 * Math.PI) / pick(F.twinkle.period),
            tp: rand() * 6.28,
            c: (rand() < F.c2 ? 1 : 0) as 0 | 1,
          };
        }),
      );
      rMax = Math.max(...F.tiers.map((t) => t.r[1])) * k + Math.max(40, F.ay[1] * 0.5 * k + 10);
    };

    const draw = () => {
      const wr = wrap.getBoundingClientRect();
      const cr = canvas.getBoundingClientRect();
      const off = cr.top - wr.top; // where the canvas sits on the ground
      // The pointer on the ground (it moves with the scroll even when the mouse does not).
      const gx = ptr.cx - wr.left;
      const gy = ptr.cy - wr.top;
      ctx.clearRect(0, 0, W, Hc);
      ctx.globalCompositeOperation = "lighter";
      const R = F.pull.radius * k;
      for (const m of motes) {
        let y = m.v * G + Math.sin(2 * (time * m.w + m.p)) * m.ay * 0.5 * k;
        if (y < off - rMax || y > off + Hc + rMax) continue;
        let x = m.u * W + Math.sin(time * m.w + m.p) * m.ax * k;
        let lift = 0;
        if (ptr.on > 0.001) {
          const near = smoothstep(R, 0, Math.hypot(x - ptr.x, y - ptr.y)) * ptr.on;
          x += (ptr.x - x) * near * F.pull.share;
          y += (ptr.y - y) * near * F.pull.share;
          lift = near * F.pull.brighten;
        }
        const r = m.r * k * (F.breathe.base + F.breathe.amp * (0.5 + 0.5 * Math.sin(time * m.br + m.bp)));
        const tw = 0.5 + 0.5 * Math.cos(time * m.tw + m.tp);
        const [tb, ta] = m.disc ? F.twinkle.disc : F.twinkle.speck;
        ctx.globalAlpha = Math.min(1, m.a * (tb + ta * tw) * (1 + lift));
        ctx.drawImage(sprites[m.c][m.disc], x - r, y - off - r, 2 * r, 2 * r);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // Keep the smoothed pointer target up to date with the scroll.
      ptr.onTo = ptr.onTo && gx >= 0 && gx <= W && gy >= 0 && gy <= G ? 1 : 0;
      return { gx, gy };
    };

    const resize = () => {
      const w = wrap.clientWidth;
      const g = wrap.clientHeight;
      const hc = canvas.clientHeight;
      const d = touch ? Math.min(TOUCH_DPR, window.devicePixelRatio || 1) : canvasDpr(w, hc, fine);
      if (w !== W || hc !== Hc || d !== dpr) {
        W = w;
        Hc = hc;
        dpr = d;
        k = clamp(W / 1440, roomy ? 0.85 : 0.45, 1.4);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(Hc * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (g !== G) {
        G = g;
        if (W && G) seedMotes();
      }
      if (W && G && Hc && (still || !raf)) draw();
    };

    const frame = (now: number) => {
      raf = 0;
      // Touch at rest: every other frame of a 60 Hz screen (30 a second).
      if (touch && last && now - last < TOUCH_REST_FRAME_MS) return run();
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      time += dt;
      ptr.on = ease(ptr.on, ptr.onTo, dt, 0.6);
      const { gx, gy } = draw();
      drawnY = Number.NaN;
      ptr.x = ease(ptr.x, gx, dt, F.pull.lag);
      ptr.y = ease(ptr.y, gy, dt, F.pull.lag);
      run();
    };
    const run = () => {
      if (!raf && !restTimer && !still && inView && !document.hidden && W && G) raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };

    // Touch: the page moving (a scroll step of SmoothScroll's, or the browser's own scroll). The loop
    // waits and the bubbles, held where they are on the ground, are drawn for this scroll in this frame;
    // the loop runs again once the page has rested TOUCH_REST_MS. (The scroll event after a step of
    // SmoothScroll's finds the page where it was drawn: nothing to draw again.)
    const onTouchScroll = () => {
      if (!inView || !W || !G) return;
      if (!still) {
        stop();
        window.clearTimeout(restTimer);
        restTimer = window.setTimeout(() => {
          restTimer = 0;
          run();
        }, TOUCH_REST_MS);
      }
      if (window.scrollY === drawnY) return;
      drawnY = window.scrollY;
      draw();
    };
    const unfollow = touch ? onScrollFrame(onTouchScroll) : () => {};

    // Still mode: the motes are painted on the ground, so a scroll repaints them in place.
    let scrollRaf = 0;
    const onScroll = () => {
      if (touch) return onTouchScroll();
      if (!still || scrollRaf || !inView) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (W && G) draw();
      });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!ptr.onTo) {
        // Start the pull from where the pointer is, not from the corner.
        const wr = wrap.getBoundingClientRect();
        ptr.x = e.clientX - wr.left;
        ptr.y = e.clientY - wr.top;
      }
      ptr.cx = e.clientX;
      ptr.cy = e.clientY;
      ptr.onTo = 1;
    };
    const onLeave = () => {
      ptr.onTo = 0;
    };
    const apply = () => {
      still = !movingRef.current;
      if (still) {
        stop();
        ptr.on = ptr.onTo = 0;
        if (W && G) draw();
      } else run();
    };
    const onVis = () => (document.hidden ? stop() : run());

    const ro = new ResizeObserver(resize);
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (inView) {
          resize();
          run();
        } else stop();
      },
      { rootMargin: "100px" },
    );
    applyRef.current = apply;
    ro.observe(wrap);
    ro.observe(canvas);
    io.observe(wrap);
    resize();
    canvas.style.opacity = "1";
    window.addEventListener("scroll", onScroll, { passive: true });
    if (follow) {
      frameEl.addEventListener("pointermove", onMove, { passive: true });
      frameEl.addEventListener("pointerleave", onLeave);
    }
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      unfollow();
      window.clearTimeout(restTimer);
      cancelAnimationFrame(scrollRaf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      frameEl.removeEventListener("pointermove", onMove);
      frameEl.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      applyRef.current = () => {};
    };
  }, [loaded, ready, fine, follow, seed, F, roomy, touch]);

  return (
    // As tall as the ground; the canvas inside is one screen tall and sticks while the
    // ground scrolls past. Ground: z-auto and first in the frame, so photos and lines paint
    // over it. Paper: last over the opener and the statement band, at z-0, so it lies over the
    // photo, the drawing and the paper but under the statement (z-[1]) and the scroll hint (z-[4]).
    <div aria-hidden="true" className={variant === "paper" ? PAPER_WRAP : "pointer-events-none absolute inset-0"}>
      <canvas
        ref={ref}
        data-mc-motes={variant}
        className={
          "sticky top-0 block h-screen w-full opacity-0 transition-opacity [transition-duration:1200ms]" +
          // The paper field's wrapper is see-through (opacity, mask), so it is its own group: the screen
          // blend inside it meets nothing and changes no pixel. On touch it is dropped (2 Dec, a full-screen
          // blend pass less each frame); laptops keep the class as it was.
          (variant === "paper" && ready && !fine ? "" : " mix-blend-screen")
        }
      />
    </div>
  );
}
