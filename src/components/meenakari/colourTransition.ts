/*
 * The gemstone transition. A gem with its own video (the red plaque) plays the video, as
 * Cartier's stone pages do (user, 30 Oct: "replace the transition effect with video"; see "the
 * video" below). The other gems, and a click the video cannot answer at once, play the smoke
 * described here.
 *
 * The smoke. From the user's gemstone-marble-transition-code.zip (24 Oct:
 * "go through that and apply that"): its overlay, gem themes and flow (cover, navigate,
 * reveal). Then, the same day, to match the user's full storyboard ("the fading part isn't
 * smooth, it should fade from right to left, and the smoke didn't match the images"):
 *
 *   0.0 s  the plaque is clicked; the first wisps rise from it and fade in, slowly
 *          (user: "the start should be smooth and a little slow, it pops on the screen");
 *   then   the colour flows from the plaque, a soft, organic plume to the right, building
 *          smoothly; ruby blends with warm champagne and beige in billowing, fluid smoke;
 *   1.1 s  the colour and its smoke cover the whole page (the page is switched under it);
 *   then   the smoke clears from right to left, smoothly and slowly (2.6 s at an even pace;
 *          user: "the fade should be smooth and slow"), with a soft, smoky front,
 *          turning creamy as it thins, so the page appears from the right and the left
 *          clears last.
 *
 * How (the zip's README: "for a richer result, add a texture as another overlay layer"):
 * - The smoke is a WebGL fragment shader drawn by a worker (public/meenakari-smoke-worker.js)
 *   on a canvas inside the zip's overlay, handed over with transferControlToOffscreen, so
 *   it keeps flowing while the main thread is busy: the page switch under it blocked the
 *   main thread for 50-70 ms at 2x pixels, which froze a main-thread smoke for 3-4 frames
 *   (user: "it's not looking smooth, make it smooth"). Drawn at a reduced resolution
 *   (about 420k pixels) and scaled up. Billows: domain-warped fractal noise flowing to the
 *   right, in the zip's theme (gem, blend, stone) plus a cream, ruby on the left and
 *   champagne to the right as in the storyboard, with light on the billows' edges. The
 *   spread: the distance from the plaque (further to the right), displaced by the smoke,
 *   with a soft edge; a slow start, then a steady build; the smoke fades in over its first
 *   APPEAR_MS. The clearing: a front from right to left, displaced by the smoke. The zip's
 *   own CSS layers are hidden meanwhile.
 * - Where a worker cannot draw WebGL (no OffscreenCanvas, no WebGL or no highp floats), the
 *   zip's CSS layers play instead: revealed by a smoky mask image grown from the plaque,
 *   with a smoke image drifting over the gradient (both made here once), then an opacity
 *   fade.
 *
 * Fitted to this page:
 * - Called from FocusOnHash's existing click handler (no second listener); the plaque says
 *   which gem it is with data-gem (GEM_BY_SLOT, from its fixed slot in the design).
 * - `onCovered` runs the page's existing navigation and may return a promise that the page
 *   is ready (its first photos decoded); the clearing waits for it, at most READY_MAX_MS.
 * - The worker (or, without it, the two images), and the videos, are made in idle time once
 *   the page has settled and when a plaque is hovered, focused or touched (prepareGemTransition).
 * - One at a time; the returned function cancels it at once (unmount). Timers stand in for
 *   frames in a hidden tab, so the overlay always resets.
 * - <html data-mc-transition> is set while it runs, so the opener's usual arrival
 *   (ChapterMotion) is skipped; CLEAR_EVENT, as the colour starts to clear, starts the
 *   Cartier-style arrival instead (the picture settles from a zoom as it is uncovered).
 * - Reduced motion: plays as for everyone (motion.ts "reduced", as Cartier).
 */

export const TRANSITION_ATTR = "data-mc-transition";
export const OVERLAY_ID = "gemTransition";
/** Sent on window as the colour starts to clear off the new page (ChapterMotion times the
 *  opener's arrival to it). */
export const CLEAR_EVENT = "mc:colour-clear";

/** gemstone-transition.js gemstoneThemes, unchanged. */
const GEM_THEMES = {
  ivory: { gem: "#c6a975", blend: "#e0cdb1", stone: "#d2c5b5" },
  ruby: { gem: "#8e001a", blend: "#b96d69", stone: "#d2c3b1" },
  emerald: { gem: "#006b4e", blend: "#779b87", stone: "#d2c3b1" },
  iceBlue: { gem: "#78b8c4", blend: "#a7c5c7", stone: "#d2c3b1" },
} as const;
export type Gem = keyof typeof GEM_THEMES;

/** The gem of each plaque slot, in the design's order (ivory, red, emerald, powder blue). */
export const GEM_BY_SLOT: readonly Gem[] = ["ivory", "ruby", "emerald", "iceBlue"];

export const isGem = (value: string | undefined): value is Gem =>
  !!value && Object.prototype.hasOwnProperty.call(GEM_THEMES, value);

/** The spread: it starts slowly and builds smoothly (user, 24 Oct: "the start should be
 *  smooth and a little slow; now it pops on the screen"), covering the page at 1.1 s. */
const SPREAD_MS = 1100;
/** The page switches once the worker's smoke has surely covered it (its clock starts on its
 *  first frame after the start message). */
const COVER_AT_MS = 1160;
/** The smoke fades in over its first moments, so the first wisps never pop. */
const APPEAR_MS = 400;
/** The clearing, from right to left: smooth and slow (user, 24 Oct). */
const CLEAR_MS = 2600;
/** Without WebGL: the zip's opacity fade, lengthened. */
const FADE_MS = 800;
const FADE_EASE = "cubic-bezier(.4, 0, .2, 1)";
/** The longest the overlay waits for the page's first photos once it has navigated. */
const READY_MAX_MS = 600;
/** The smoke's flow in the fallback image: up and to the right. */
const FLOW_ANGLE = -0.6;

/** Slow start, then a steady build (the worker paces its smoke the same way). */
const spreadPace = (t: number) => 0.35 * t + 0.65 * t * t;

const hexRgb = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

type Slice = { timeRemaining: () => number };
const idle = (cb: (d: Slice) => void): void => {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb);
  else globalThis.setTimeout(() => cb({ timeRemaining: () => 8 }), 16);
};

// ---------------------------------------------------------------- the smoke worker
const WORKER_URL = "/meenakari-smoke-worker.js";
/** The longest a click waits for the worker to say it is ready (the page has just loaded). */
const WORKER_WAIT_MS = 250;

type Smoke = { worker: Worker; canvas: HTMLCanvasElement; state: "pending" | "ready" | "failed"; ready: Promise<boolean> };
let smoke: Smoke | null = null;

/** The kept smoke worker and its canvas, made on first use; null where it cannot run. */
function smokeWorker(): Smoke | null {
  if (smoke) return smoke.state === "failed" ? null : smoke;
  const canvas = document.createElement("canvas");
  if (typeof Worker === "undefined" || typeof canvas.transferControlToOffscreen !== "function") return null;
  try {
    Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", maxWidth: "none" });
    const offscreen = canvas.transferControlToOffscreen();
    const worker = new Worker(WORKER_URL);
    let settle: (ok: boolean) => void = () => undefined;
    const s: Smoke = { worker, canvas, state: "pending", ready: new Promise<boolean>((resolve) => (settle = resolve)) };
    const fail = () => {
      s.state = "failed";
      settle(false);
    };
    worker.onmessage = (e: MessageEvent<{ type?: string }>) => {
      if (e.data?.type === "ready") {
        s.state = "ready";
        settle(true);
      } else if (e.data?.type === "fail") fail();
    };
    worker.onerror = fail;
    worker.postMessage({ type: "init", canvas: offscreen }, [offscreen]);
    smoke = s;
    return s;
  } catch {
    smoke = null;
    return null;
  }
}

// ---------------------------------------------------------------- the fallback's two images
/** Smooth value noise on an integer lattice, 0..1. */
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  let tx = x - x0;
  let ty = y - y0;
  tx = tx * tx * (3 - 2 * tx);
  ty = ty * ty * (3 - 2 * ty);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * tx + (c - a + (d - c - b + a) * tx) * ty;
}
function fbm(x: number, y: number, seed: number): number {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < 4; i++) {
    v += a * noise(x, y, seed + i * 17);
    const nx = 1.6 * x + 1.2 * y;
    y = -1.2 * x + 1.6 * y;
    x = nx;
    a *= 0.5;
  }
  return v / 0.9375;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Img = { w: number; h: number; draw: (data: Uint8ClampedArray, from: number, to: number) => void };

/** The fallback's mask: a soft, wispy, uneven cloud around a solid core of MASK_CORE. */
const MASK_SIZE = 384;
const MASK_CORE = 0.3;
const maskImg: Img = {
  w: MASK_SIZE,
  h: MASK_SIZE,
  draw(data, from, to) {
    const c = MASK_SIZE / 2;
    for (let y = from; y < to; y++) {
      for (let x = 0; x < MASK_SIZE; x++) {
        const dx = (x - c) / c;
        const dy = (y - c) / c;
        const r = Math.hypot(dx, dy);
        const n1 = fbm(dx * 2.2 + 7, dy * 2.2 + 3, 11);
        const n2 = fbm(dx * 5 + 1, dy * 5 + 9, 23);
        const edge = 0.72 + (n1 - 0.5) * 0.36 + (n2 - 0.5) * 0.1;
        let a = 1 - smooth(edge - 0.3, edge + 0.04, r);
        a += smooth(0.58, 0.82, n2) * (1 - smooth(edge, 1, r)) * 0.45;
        const i = (y * MASK_SIZE + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = Math.min(1, a) * 255;
      }
    }
  },
};

/** The fallback's smoke: grey, domain-warped noise along the flow, to blend over the colour. */
const SMOKE_W = 400;
const SMOKE_H = 250;
const smokeImg: Img = {
  w: SMOKE_W,
  h: SMOKE_H,
  draw(data, from, to) {
    const cos = Math.cos(FLOW_ANGLE);
    const sin = Math.sin(FLOW_ANGLE);
    for (let y = from; y < to; y++) {
      for (let x = 0; x < SMOKE_W; x++) {
        const u = (x / SMOKE_W) * 1.6;
        const v = y / SMOKE_H;
        const sx = (u * cos - v * sin) * 2.2;
        const sy = (u * sin + v * cos) * 6;
        const qx = fbm(sx, sy, 5);
        const qy = fbm(sx + 5.2, sy + 1.3, 6);
        const g = smooth(0.2, 0.8, fbm(sx + 2.4 * qx, sy + 2.4 * qy, 7)) * 255;
        const i = (y * SMOKE_W + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = g;
        data[i + 3] = 255;
      }
    }
  },
};

type Made = { url: string | null; rows: number; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData };
const made = new Map<Img, Made>();

function startImg(img: Img): Made | null {
  let m = made.get(img);
  if (m) return m;
  const canvas = document.createElement("canvas");
  canvas.width = img.w;
  canvas.height = img.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  m = { url: null, rows: 0, canvas, ctx, image: ctx.createImageData(img.w, img.h) };
  made.set(img, m);
  return m;
}
function finishImg(img: Img, m: Made): string {
  if (m.rows < img.h) {
    img.draw(m.image.data, m.rows, img.h);
    m.rows = img.h;
  }
  if (!m.url) {
    m.ctx.putImageData(m.image, 0, 0);
    m.url = m.canvas.toDataURL("image/png");
  }
  return m.url;
}
const urlOf = (img: Img): string | null => {
  const m = startImg(img);
  return m ? finishImg(img, m) : null;
};

/** Make the fallback's two images in idle-time slices. */
function prepareImages(): void {
  for (const img of [maskImg, smokeImg]) {
    const m = startImg(img);
    if (!m || m.url) continue;
    const work = (d: Slice) => {
      while (m.rows < img.h && d.timeRemaining() > 2) {
        const to = Math.min(img.h, m.rows + 6);
        img.draw(m.image.data, m.rows, to);
        m.rows = to;
      }
      if (m.rows < img.h) idle(work);
      else finishImg(img, m);
    };
    idle(work);
  }
}

/** Make what the transition needs ahead of a click, in idle time: the smoke worker, or,
 *  where it cannot run, the fallback's images; and the videos, unless `video` is false
 *  (Save-Data). */
export function prepareGemTransition({ video }: { video: boolean }): void {
  idle(() => {
    if (video) prepareVideos();
    const s = smokeWorker();
    if (!s) prepareImages();
    else
      void s.ready.then((ok) => {
        if (!ok) prepareImages();
      });
  });
}

// ---------------------------------------------------------------- the transition
let busy = false;

/** Whether the transition can run now: its overlay is mounted and none is running. */
export function canGemTransition(): boolean {
  return !busy && !!document.getElementById(OVERLAY_ID);
}

type Options = {
  /** The origin (the plaque's centre), in viewport px. */
  x: number;
  y: number;
  gem: Gem;
  /** Whether the gem's video may play (false with Save-Data: the smoke then). */
  video: boolean;
  /** The page's existing navigation; may return a promise that the page is ready to show. */
  onCovered: () => Promise<unknown> | void;
  onDone: () => void;
};

const setMask = (el: HTMLElement, value: string | null, size = "", position = "") => {
  for (const p of ["mask", "-webkit-mask"]) {
    if (value === null) {
      el.style.removeProperty(`${p}-image`);
      el.style.removeProperty(`${p}-size`);
      el.style.removeProperty(`${p}-position`);
      el.style.removeProperty(`${p}-repeat`);
    } else {
      el.style.setProperty(`${p}-image`, value);
      el.style.setProperty(`${p}-size`, size);
      el.style.setProperty(`${p}-position`, position);
      el.style.setProperty(`${p}-repeat`, "no-repeat");
    }
  }
};

/**
 * On an iPhone (--mc-under, page.tsx) the overlay lies in the page while it plays, not fixed to the screen:
 * from iOS 26 Safari draws nothing fixed under its floating bar, so the film stopped short of the screen's
 * bottom with the plaster under it, and it takes the colour of a fixed layer taller than the window for the
 * strip behind the clock, and keeps it (both in the user's second video, 12 Dec). It starts at the top of
 * what is on screen, moves with the scroll (the page switches under it), and reaches under the bar. Returns
 * what puts it back.
 */
function onPage(overlay: HTMLElement): () => void {
  const under = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--mc-under")) || 0;
  if (under <= 0) return () => undefined;
  const follow = () => {
    overlay.style.top = `${window.scrollY}px`;
  };
  Object.assign(overlay.style, { position: "absolute", bottom: "auto", height: `calc(100lvh + ${under}px)` });
  follow();
  window.addEventListener("scroll", follow, { passive: true });
  return () => {
    window.removeEventListener("scroll", follow);
    Object.assign(overlay.style, { position: "", top: "", bottom: "", height: "" });
  };
}

/** The gem's video if it has one and can play it now, else the smoke. Returns a function that
 *  cancels it at once. */
export function playGemTransition(options: Options): () => void {
  const clip = options.video ? clipFor(options.gem) : null;
  const overlay = document.getElementById(OVERLAY_ID);
  if (clip && !busy && overlay) return playVideoTransition(clip, overlay, options);
  return playSmokeTransition(options);
}

/** The smoke (the gems without a video, and the fallback). */
function playSmokeTransition({ x, y, gem, onCovered, onDone }: Options): () => void {
  const overlay = document.getElementById(OVERLAY_ID);
  if (busy || !overlay) {
    // Not available (callers check canGemTransition first): a plain jump, reported after
    // the caller has the returned function.
    queueMicrotask(() => {
      onCovered();
      onDone();
    });
    return () => undefined;
  }
  busy = true;
  const theme = GEM_THEMES[gem];
  const html = document.documentElement;
  const timers: number[] = [];
  const later = (ms: number) => new Promise<void>((resolve) => timers.push(window.setTimeout(resolve, ms)));
  const twoFrames = () =>
    Promise.race([new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))), later(100)]);
  const layers = Array.from(overlay.querySelectorAll<HTMLElement>("[data-gem-layer]"));
  const layer = (name: string) => layers.find((el) => el.dataset.gemLayer === name) ?? null;
  const loops: Animation[] = [];
  let raf = 0;
  let done = false;
  let worker: Smoke | null = null;
  const offPage = onPage(overlay);

  overlay.style.setProperty("--origin-x", `${x}px`);
  overlay.style.setProperty("--origin-y", `${y}px`);
  overlay.style.setProperty("--gem-colour", theme.gem);
  overlay.style.setProperty("--blend-colour", theme.blend);
  overlay.style.setProperty("--stone-colour", theme.stone);
  overlay.style.transition = "none";
  overlay.style.clipPath = "none";
  overlay.style.opacity = "1";
  html.setAttribute(TRANSITION_ATTR, "");

  /** The smoke worker draws everything; the zip's CSS layers are hidden. */
  const startSmoke = (s: Smoke) => {
    worker = s;
    const vw = window.innerWidth;
    // (The overlay's own height: taller than the window under Safari's floating bar, onPage.)
    const vh = Math.max(window.innerHeight, overlay.offsetHeight);
    const scale = Math.min(0.75, Math.sqrt(420_000 / (vw * vh)));
    layers.forEach((el) => (el.style.visibility = "hidden"));
    overlay.append(s.canvas);
    overlay.style.visibility = "visible";
    s.worker.postMessage({
      type: "start",
      width: Math.max(2, Math.round(vw * scale)),
      height: Math.max(2, Math.round(vh * scale)),
      x: x * scale,
      y: y * scale,
      reach: Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * scale,
      seed: Math.random() * 40,
      gem: hexRgb(theme.gem),
      blend: hexRgb(theme.blend),
      stone: hexRgb(theme.stone),
      spreadMs: SPREAD_MS,
      appearMs: APPEAR_MS,
      clearMs: CLEAR_MS,
    });
  };

  /** The fallback: the zip's CSS layers, revealed by the smoky mask image. */
  const startCss = (): boolean => {
    const mask = urlOf(maskImg);
    if (!mask) return false;
    const far = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const halfFrom = 60;
    const halfTo = far / MASK_CORE + 8;
    const sizeMask = (half: number) =>
      setMask(overlay, `url("${mask}")`, `${(2 * half).toFixed(1)}px ${(2 * half).toFixed(1)}px`, `${(x - half).toFixed(1)}px ${(y - half).toFixed(1)}px`);
    sizeMask(halfFrom);
    overlay.style.visibility = "visible";
    const smokeUrl = urlOf(smokeImg);
    const smokeEl = layer("smoke");
    if (smokeEl && smokeUrl) {
      smokeEl.style.backgroundImage = `url("${smokeUrl}")`;
      const dx = Math.cos(FLOW_ANGLE) * 4;
      const dy = Math.sin(FLOW_ANGLE) * 4;
      loops.push(
        smokeEl.animate(
          [
            { transform: `translate3d(${-dx}%, ${-dy}%, 0) scale(1.02)` },
            { transform: `translate3d(${dx}%, ${dy}%, 0) scale(1.1)` },
          ],
          { duration: COVER_AT_MS + FADE_MS + 900, easing: "cubic-bezier(.3, 0, .3, 1)", fill: "both" },
        ),
      );
    }
    const marble = layer("marble");
    if (marble) {
      loops.push(
        marble.animate(
          [{ transform: "translate3d(-1.5%, 1%, 0) scale(1)" }, { transform: "translate3d(1.5%, -1%, 0) scale(1.04)" }],
          { duration: 3000, easing: "ease-in-out", iterations: Infinity, direction: "alternate" },
        ),
      );
    }
    const highlight = layer("highlight");
    if (highlight) {
      loops.push(
        highlight.animate(
          [
            { transform: "translateX(-2%) scale(1)", opacity: 0.35 },
            { transform: "translateX(2%) scale(1.03)", opacity: 0.7 },
          ],
          { duration: 2800, easing: "ease-in-out", iterations: Infinity, direction: "alternate" },
        ),
      );
    }
    let t0 = 0;
    const grow = (now: number) => {
      if (done) return;
      if (!t0) t0 = now;
      const t = Math.min(1, (now - t0) / SPREAD_MS);
      sizeMask(halfFrom + (halfTo - halfFrom) * spreadPace(t));
      if (t < 1) raf = requestAnimationFrame(grow);
    };
    raf = requestAnimationFrame(grow);
    return true;
  };

  const reset = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    timers.forEach((t) => window.clearTimeout(t));
    loops.forEach((a) => a.cancel());
    overlay.getAnimations().forEach((a) => a.cancel());
    if (worker) {
      worker.worker.postMessage({ type: "stop" });
      worker.canvas.remove();
    }
    layers.forEach((el) => {
      el.style.visibility = "";
      if (el.dataset.gemLayer === "smoke") el.style.backgroundImage = "";
    });
    setMask(overlay, null);
    offPage();
    overlay.style.transition = "";
    overlay.style.visibility = "hidden";
    overlay.style.opacity = "";
    overlay.style.clipPath = "";
    html.removeAttribute(TRANSITION_ATTR);
    busy = false;
    onDone();
  };

  const run = async () => {
    try {
      // The smoke worker if it can run (just after load it may still be starting: wait a
      // moment for it), else the CSS fallback, else a plain jump.
      const s = smokeWorker();
      const ok = s ? s.state === "ready" || (await Promise.race([s.ready, later(WORKER_WAIT_MS).then(() => false)])) : false;
      if (done) return;
      if (s && ok) startSmoke(s);
      else if (!startCss()) {
        onCovered();
        return;
      }
      await later(COVER_AT_MS);
      if (done) return;
      if (!worker) {
        // Covered: nothing may show through now.
        cancelAnimationFrame(raf);
        setMask(overlay, null);
      }
      // The page's existing navigation, then its readiness (capped).
      let ready: Promise<unknown> | void;
      try {
        ready = onCovered();
      } catch {
        ready = undefined;
      }
      await Promise.race([Promise.resolve(ready).catch(() => undefined), later(READY_MAX_MS)]);
      if (done) return;
      // Two paint frames for the page under the overlay.
      await twoFrames();
      if (done) return;
      window.dispatchEvent(new Event(CLEAR_EVENT));
      if (worker) {
        // The smoke clears from right to left (drawn by the worker).
        worker.worker.postMessage({ type: "clear" });
        await later(CLEAR_MS + 80);
      } else {
        const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: FADE_EASE, fill: "forwards" });
        await Promise.race([fade.finished.catch(() => undefined), later(FADE_MS + 500)]);
      }
    } finally {
      reset();
    }
  };
  void run();

  return reset;
}

// ---------------------------------------------------------------- the video
/*
 * Cartier's way (user, 30 Oct: "in 3015 replace the transition effect with video", after "use
 * this video for the transition from plaque to jewellery just like Cartier"; Cartier's stone
 * transition is recorded in the plan's research/cartier-transition-2026-10-30.md): a video of the
 * gem's light plays over the page while the chapter is switched in under it. Everything that
 * moves is in the video; the code does only the fades, the timing and the switch.
 * - The red plaque's video is the user's own (public/meenakari-transition-ruby.mp4: 2.5 s,
 *   1280x720, a flight through red gem light ending on deep red). Gems without one keep the smoke.
 * - Cartier's timings: the layer fades in over VIDEO_IN_MS after VIDEO_DELAY_MS as the video
 *   plays (muted, as a video that starts by itself must be); the page switches under it at
 *   VIDEO_SWITCH_MS (Cartier's address changes at 1.25 s); then the layer fades out over
 *   VIDEO_OUT_MS, linear, after VIDEO_DELAY_MS, while the video plays on. Behind it, a panel of
 *   the video's last colour (Cartier's panel in the stone's colour).
 * - It fills the screen, cut to fit (object-fit: cover, as Cartier's), so an upright phone shows
 *   its middle: it is light, not a picture of a piece.
 * - Ready ahead of the click: its bytes are fetched into memory once the page has settled (with
 *   the smoke worker, prepareGemTransition) and played from there, as an iPhone loads no video
 *   ahead by itself. Kept for the page's life (about a megabyte), so every click finds it. Not
 *   with Save-Data: the smoke then, which downloads nothing.
 * - At the click it must be playing within VIDEO_WAIT_MS (it may still be loading, or the phone
 *   may refuse videos, as in Low Power Mode); if not, the smoke plays instead, so a click always
 *   gets its transition.
 * - The smoke's contract: one at a time, the returned function cancels it at once,
 *   data-mc-transition while it shows, CLEAR_EVENT as it starts to clear.
 */
const VIDEOS: Partial<Record<Gem, { url: string; back: string; top: string }>> = {
  // `back`: the video's last frame, measured (30 Oct). `top`: along its top edge, on average, as a browser shows it (TopStrip).
  ruby: { url: "/meenakari-transition-ruby.mp4", back: "rgb(140, 16, 10)", top: "rgb(205, 44, 16)" },
};
export const VIDEO_DELAY_MS = 100;
const VIDEO_IN_MS = 150;
const VIDEO_SWITCH_MS = 1200;
export const VIDEO_OUT_MS = 1500;
const VIDEO_WAIT_MS = 400;
/** On a touch screen the video has longer (owner, 1 Dec, on a phone through the share link: "most
 *  of the time shows previous gradient effect not video transition effect"): a phone may still be
 *  fetching it, or start it slowly. The finger's press look (PlaquePress) covers the wait, and if
 *  its bytes are not in yet the click waits for them within this time too. */
const VIDEO_WAIT_TOUCH_MS = 900;
/** A touch screen: no mouse or trackpad that hovers (motion.ts finePointer). */
const touchScreen = () => !window.matchMedia("(hover: hover) and (pointer: fine)").matches;

type Clip = { video: HTMLVideoElement; back: string; top: string; inUse: boolean };
const clips = new Map<Gem, Clip>();

/** The gem's video, made on first use (its bytes fetched into memory, or else streamed); null
 *  for a gem without one. */
function clipFor(gem: Gem): Clip | null {
  const known = clips.get(gem);
  if (known) return known;
  const source = VIDEOS[gem];
  if (!source) return null;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.preload = "auto";
  video.style.cssText = "position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover;";
  const clip: Clip = { video, back: source.back, top: source.top, inUse: false };
  // A touch screen warms the video once its bytes are in: an iPhone decodes nothing until a video
  // plays, so the first tap's play() could miss VIDEO_WAIT_TOUCH_MS. It plays muted for a moment,
  // off the page, and goes back to its start (unless a tap's transition has taken it meanwhile).
  const warm = () => {
    if (!touchScreen()) return;
    video.play().then(
      () => {
        if (clip.inUse) return;
        video.pause();
        video.currentTime = 0;
      },
      () => {},
    );
  };
  fetch(source.url)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${r.status}`))))
    .then((blob) => {
      video.src = URL.createObjectURL(blob);
      warm();
    })
    .catch(() => {
      if (!video.getAttribute("src")) {
        video.src = source.url;
        warm();
      }
    });
  clips.set(gem, clip);
  return clip;
}

function prepareVideos(): void {
  for (const gem of Object.keys(VIDEOS) as Gem[]) clipFor(gem);
}

/** The video, once it is playing (within VIDEO_WAIT_MS); else the click goes to the smoke. */
function playVideoTransition(clip: Clip, overlay: HTMLElement, options: Options): () => void {
  const { onCovered, onDone } = options;
  const { video } = clip;
  busy = true;
  clip.inUse = true;
  const html = document.documentElement;
  const timers: number[] = [];
  const later = (ms: number) => new Promise<void>((resolve) => timers.push(window.setTimeout(resolve, ms)));
  const twoFrames = () =>
    Promise.race([new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))), later(100)]);
  const layers = Array.from(overlay.querySelectorAll<HTMLElement>("[data-gem-layer]"));
  const back = document.createElement("div");
  back.style.cssText = `position:absolute;inset:0;background:${clip.back};`;
  let done = false;
  let shown = false;
  let smoke: (() => void) | null = null;
  let offPage: () => void = () => undefined;

  const reset = () => {
    if (done) return;
    done = true;
    clip.inUse = false;
    timers.forEach((t) => window.clearTimeout(t));
    video.pause();
    if (shown) {
      overlay.getAnimations().forEach((a) => a.cancel());
      back.remove();
      video.remove();
      layers.forEach((el) => (el.style.visibility = ""));
      offPage();
      delete overlay.dataset.top;
      overlay.style.transition = "";
      overlay.style.visibility = "hidden";
      overlay.style.opacity = "";
      overlay.style.clipPath = "";
      html.removeAttribute(TRANSITION_ATTR);
    }
    busy = false;
    onDone();
  };

  // play() settles once the video plays, or fails (no source yet, or refused). On a touch screen
  // it has VIDEO_WAIT_TOUCH_MS, the wait for its bytes included.
  const playing = async (): Promise<boolean> => {
    const touch = touchScreen();
    const until = performance.now() + (touch ? VIDEO_WAIT_TOUCH_MS : VIDEO_WAIT_MS);
    while (!video.getAttribute("src")) {
      if (!touch || done || performance.now() >= until) return false;
      await later(50);
    }
    video.currentTime = 0;
    const left = touch ? Math.max(50, until - performance.now()) : VIDEO_WAIT_MS;
    return Promise.race([video.play().then(() => true, () => false), later(left).then(() => false)]);
  };

  const run = async () => {
    try {
      const ok = await playing();
      if (done) return;
      if (!ok) {
        // The smoke instead, for this click.
        video.pause();
        timers.forEach((t) => window.clearTimeout(t));
        done = true;
        clip.inUse = false;
        busy = false;
        smoke = playSmokeTransition(options);
        return;
      }
      shown = true;
      layers.forEach((el) => (el.style.visibility = "hidden"));
      overlay.append(back, video);
      offPage = onPage(overlay);
      overlay.dataset.top = clip.top;
      overlay.style.transition = "none";
      overlay.style.clipPath = "none";
      overlay.style.opacity = "0";
      overlay.style.visibility = "visible";
      html.setAttribute(TRANSITION_ATTR, "");
      // In: Cartier's fade-video-enter.
      overlay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: VIDEO_IN_MS, delay: VIDEO_DELAY_MS, easing: "linear", fill: "forwards" });
      // The page switched under the video while it covers everything.
      await later(VIDEO_DELAY_MS + VIDEO_SWITCH_MS);
      if (done) return;
      let ready: Promise<unknown> | void;
      try {
        ready = onCovered();
      } catch {
        ready = undefined;
      }
      await Promise.race([Promise.resolve(ready).catch(() => undefined), later(READY_MAX_MS)]);
      if (done) return;
      await twoFrames();
      if (done) return;
      window.dispatchEvent(new Event(CLEAR_EVENT));
      // Out: Cartier's fade-video-leave, the video playing on.
      const out = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: VIDEO_OUT_MS,
        delay: VIDEO_DELAY_MS,
        easing: "linear",
        fill: "forwards",
      });
      await Promise.race([out.finished.catch(() => undefined), later(VIDEO_DELAY_MS + VIDEO_OUT_MS + 500)]);
    } finally {
      if (!smoke) reset();
    }
  };
  void run();

  return () => (smoke ? smoke() : reset());
}
