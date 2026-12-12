"use client";
import { headerLogo } from "./momhHeader";

import { useEffect } from "react";
import { mayAnimate, mayMoveAmbient, useMotion } from "./motion";
import { ease, rng } from "./motesCore";
import { BLEED_GROW, SCRUB, UNDER_BAR, WORDS_LAG } from "./effects";
import { onScrollFrame } from "./SmoothScroll";
import { glowLine } from "./ChapterMotion";

/*
 * Cartier's scroll reveals for one chapter (user, 26 Oct: "on scroll add effects just like
 * Cartier"; measured on Cartier's Haryma and Olorra pages, wf-content/cartier-study). Renders
 * nothing. Every effect follows the scroll position exactly, so it runs back on a scroll up, as
 * Cartier's scrub:true: the softness is the page's own glide (SmoothScroll), and each glided step
 * updates the effects in the same frame (onScrollFrame). Only the pointer lean eases. On a touch
 * screen the words and the full-width picture's growing run on the way down only (ONE_WAY), the words
 * a little behind the scroll (WORDS_LAG).
 *
 * Targets carry data-mc-scrub, a list of:
 * - words: the words (data-mc-w spans, Words.tsx) come into focus out of a blur, shuffled
 *   within each line (the same order on every visit) and all arriving together, while the
 *   lines fan up into place; from the block's top at 75% of the screen to its centre at the
 *   centre (data-mc-range="names": from its top at 90% to its top at 70%; "display", the
 *   chapter's display lines: SCRUB.display.reveal, so they are whole sooner).
 * - drift: the block hangs back at Cartier's rate (0.3 of the screen over 1.5 screens from its
 *   top at 75%: 0.2 px a px), up to its cap (data-mc-drift-cap design px, else SCRUB.drift.cap)
 *   so it never reaches what is below it; its own fade and a fade inside it count it (its
 *   on-screen top), so it stays readable longer, as Cartier's do (user, 27 Oct: "apply Cartier
 *   like effects").
 * - fade: the block fades out once its top has gone under the header; while the header is
 *   see-through (the Colour's Story hides its links, <html data-header-links>), before its top
 *   reaches the logo's bottom edge instead (user, 27 Oct: "fade the Kabutri Laal text before it
 *   reaches the Sunita Shekhawat title, as it's overlapping"); a display line closer to it
 *   (SCRUB.display.fade). On a phone only where it also carries data-mc-phone-fade (the opening
 *   statement, white on the ink by then: user, 29 Oct, "turn white and start fading as it moves
 *   upward") and the opener is pinned (the ink reaches the words in time only then): not as a
 *   whole but line by line, each line as it comes up to the MOMH logo, gone as it touches the logo's
 *   bottom edge, so none is seen going behind it (SCRUB.phoneEdge; owner, 2 Dec, after several tries:
 *   "all I want as the text reaches logo it start fading instead of hiding behind it"). The display
 *   lines too, on a phone ("same with the other text section"), in place of their fade before the logo.
 * - float: the block moves at its own speed across its whole pass (data-mc-speed: + faster,
 *   - slower, a share of the screen's height, capped), at its drawn place when centred.
 * - depth: a photo's picture slides slowly inside its frame across the frame's whole pass and
 *   zooms in a little (Cartier's MediaElement, SCRUB.depth); the frame clips it and stays put,
 *   unless it also floats (Cartier's smaller pictures do both).
 * - pan: the block leans with the pointer, SCRUB.pan of the screen either way.
 * - bleed: B, the full-width picture, grows from BLEED_GROW.from of its size to whole as it comes
 *   up the screen (user's pick, 27 Oct).
 * A line holding [data-mc-glow] glows once (ChapterMotion's glowLine) as its words arrive.
 * drift, float and depth only on a landscape screen, as Cartier's.
 *
 * Laptops and desktops (motion.desktop), and phones (motion.phone; user, 29 Oct: Cartier's phone
 * page keeps these, so ours does): there only what Cartier keeps on a phone (words, depth,
 * bleed), with the words' blur in screen px as Cartier's 5px is; Cartier turns the hang
 * back, the fade, the speeds and the pointer lean off on a phone (PHONE_OFF; ours keeps the opening
 * statement's fade, data-mc-phone-fade). With reduced motion too (motion.ts). Never with Save-Data or "Pause motion": then nothing is touched,
 * ChapterMotion's timed reveals run instead, and the page is its static self. Ranges are measured as layout offsets (never on-screen rects, which
 * the effects themselves move) on start, on a resize and once the fonts are in. An inline style
 * is removed whenever its effect is back at rest, and all of them when this stops.
 */

type Props = { anchor: string };

type Word = { el: HTMLElement; line: number; rank: number };
type Target = {
  el: HTMLElement;
  kinds: Set<string>;
  range: string;
  speed: number;
  top: number;
  h: number;
  words: Word[];
  lines: number;
  lineH: number;
  /** Each line's top in the block, px, in order (measured with its words). */
  lineTops: number[];
  /** A photo's picture (for "depth"). */
  img: HTMLElement | null;
  /** The drift cap (design px), and the drifting block this one sits in (its fade counts it). */
  driftCap: number;
  driftParent: Target | null;
  /** The [data-mc-glow] span of a line that glows once, and whether it has. */
  glow: HTMLElement | null;
  glowed: boolean;
  goal: Record<string, number>;
  shown: Record<string, number>;
  /** On a touch screen, the furthest each one-way effect has come (ONE_WAY). */
  best: Record<string, number>;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Progress from 0 to 1 as an element's top runs from `start` to `end` on the screen. */
const along = (top: number, start: number, end: number) => clamp01((start - top) / Math.max(1e-6, start - end));
/** The element's top on the page, from layout offsets only (transforms do not count). */
const pageTop = (el: HTMLElement) => {
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
  return y;
};
const seedOf = (s: string) => Array.from(s).reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
/** What Cartier's phone page does not run (its PinnedElement drift and fade, data-scroll-speed and
 *  PannedElement are laptop and desktop only: research/cartier-mobile-2026-10-28). */
const PHONE_OFF = ["drift", "float", "pan", "fade"];
/** On a touch screen these play on the way down only (user, 12 Dec, on an iPhone: "when scroll back they
 *  again show the effect i want that effect one side ie on scroll down"): words stay in focus and the full-
 *  width picture stays grown on a scroll up, until they are below the screen again, unseen. (The words'
 *  fade at the logo goes by where they are, both ways, or they would lie under it.) */
const ONE_WAY = ["reveal", "grow"];

export default function ChapterScrub({ anchor }: Props) {
  const motion = useMotion();
  // With "Pause motion" or Save-Data the page is still, but the header is still see-through over
  // it (OpenerReveal runs whenever motion is allowed): the fades alone run then, so no line slides
  // under the logo (review, 28 Oct).
  const phone = motion.phone;
  // A touch screen (phones and iPads, either way up): the opening statement arrives sooner there.
  const touch = !motion.finePointer;
  // (A touch screen as wide as a laptop's layout as a laptop: user, 14 Nov.)
  const full = (motion.desktop || phone || motion.wide) && mayMoveAmbient(motion);
  const fadesOnly = !full && (motion.desktop || motion.wide) && mayAnimate(motion);
  const on = full || fadesOnly;

  useEffect(() => {
    const section = document.getElementById(anchor);
    if (!on || !section) return;

    const targets: Target[] = Array.from(section.querySelectorAll<HTMLElement>("[data-mc-scrub]")).map((el) => {
      const kinds = new Set((el.dataset.mcScrub ?? "").split(/\s+/).filter(Boolean));
      if (fadesOnly) for (const k of Array.from(kinds)) if (k !== "fade") kinds.delete(k);
      if (phone) for (const k of PHONE_OFF) if (k !== "fade" || !el.hasAttribute("data-mc-phone-fade")) kinds.delete(k);
      return {
        el,
        kinds,
        range: el.dataset.mcRange ?? "",
        speed: Number(el.dataset.mcSpeed ?? 0) || 0,
        top: 0,
        h: 0,
        words: kinds.has("words")
          ? Array.from(el.querySelectorAll<HTMLElement>("[data-mc-w]")).map((w) => ({ el: w, line: 0, rank: 0 }))
          : [],
        lines: 1,
        lineH: 0,
        lineTops: [],
        glow: el.querySelector<HTMLElement>("[data-mc-glow]"),
        img: kinds.has("depth") ? el.querySelector<HTMLElement>("img") : null,
        driftCap: Number(el.dataset.mcDriftCap ?? SCRUB.drift.cap) || SCRUB.drift.cap,
        driftParent: null,
        glowed: false,
        goal: {},
        shown: {},
        best: {},
      };
    });
    if (targets.length === 0) return;
    // Each target's drifting block (the nearest other one with "drift" holding it).
    for (const t of targets) {
      let best: Target | null = null;
      for (const o of targets) if (o !== t && o.kinds.has("drift") && o.el.contains(t.el) && (!best || best.el.contains(o.el))) best = o;
      t.driftParent = best;
    }
    // A drifting block's move now, px: Cartier's 0.2 px a px, up to its cap.
    const driftPx = (t: Target, vh: number) => Math.min((t.goal.drift ?? 0) * SCRUB.drift.vh * vh, t.driftCap * u);
    // Where a block's words start and finish coming into focus: its top on the screen, px.
    const revealSpan = (t: Target, vh: number, h: number): [number, number] => {
      // (On a phone a little lower, so the name is whole as the opener's drawing opens: ChapterStory
      // PHONE_RISE.)
      if (t.range === "names") return phone ? [vh, 0.85 * vh] : [0.9 * vh, 0.7 * vh];
      // The opening statement on a touch screen: from its top coming onto the screen to its top at 70%
      // (owner, 2 Dec, on the cream band under the drawing: "when user try to reach then there is slight
      // delay so reduce that for this section only"; measured at 390 x 844: its words began only with
      // its top at 73% and were whole at 40%, so the band showed empty for about 300 px of scroll).
      if (t.range === "statement" && touch) return [vh, 0.7 * vh];
      if (t.range === "display") return [SCRUB.display.reveal[0] * vh, SCRUB.display.reveal[1] * vh];
      return [0.75 * vh, Math.min(0.75 * vh - 1, vh / 2 - h / 2)];
    };

    let header = 0;
    // The logo's bottom edge while the header is see-through, else null (read once a frame).
    let logoEdge: number | null = null;
    // On a phone, the logo's bottom edge and height on the screen (the line fade), read once a frame; the
    // bar's bottom edge without one.
    let phoneLogo = { bottom: 0, h: 0 };
    const readPhoneLogo = () => {
      const r = phone ? headerLogo()?.getBoundingClientRect() : undefined;
      phoneLogo = r ? { bottom: r.bottom, h: r.height } : { bottom: header, h: 0 };
    };
    const readLogoEdge = () => {
      const logo = document.documentElement.dataset.headerLinks ? headerLogo() : null;
      logoEdge = logo ? logo.getBoundingClientRect().bottom : null;
    };
    let u = 1;
    let landscape = true;
    // The pointer, -1 to 1 across the screen either way: where it is, and where the lean is.
    const pan = { x: 0, y: 0, tx: 0, ty: 0 };
    const panners = targets.filter((t) => t.kinds.has("pan"));

    // Every range and line, from layout. A hidden chapter (display: none) has no offsetParent.
    const measure = () => {
      header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      u = Math.min(section.clientWidth || window.innerWidth, 2560) / 1440;
      landscape = window.innerWidth > window.innerHeight;
      targets.forEach((t, index) => {
        if (!t.el.offsetParent) return;
        t.top = pageTop(t.el);
        t.h = t.el.offsetHeight;
        if (t.words.length === 0) return;
        // Lines by the words' tops, with no fan offset applied.
        for (const w of t.words) {
          w.el.style.removeProperty("top");
          w.el.style.removeProperty("position");
        }
        const tops: number[] = [];
        for (const w of t.words) {
          const y = w.el.offsetTop;
          let i = tops.findIndex((v) => Math.abs(v - y) < 3);
          if (i < 0) i = tops.push(y) - 1;
          w.line = i;
        }
        const order = tops.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0]);
        const lineOf = new Map(order.map(([, i], k) => [i, k]));
        for (const w of t.words) w.line = lineOf.get(w.line) ?? 0;
        t.lines = tops.length;
        t.lineTops = order.map(([y]) => y);
        t.lineH =
          t.lines > 1
            ? (order[t.lines - 1][0] - order[0][0]) / (t.lines - 1)
            : parseFloat(getComputedStyle(t.el).lineHeight) || t.h;
        // Reveal order: the lines in turn, the words shuffled within each (seeded).
        const rand = rng(seedOf(`${anchor}:${index}`));
        let rank = 0;
        for (let l = 0; l < t.lines; l++) {
          const ws = t.words.filter((w) => w.line === l);
          for (let i = ws.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [ws[i], ws[j]] = [ws[j], ws[i]];
          }
          for (const w of ws) w.rank = rank++;
        }
      });
    };

    // Where every effect of a target should be, for the page scrolled to `sy`.
    const goals = (t: Target, sy: number) => {
      const vh = window.innerHeight;
      const top = t.top - sy;
      const h = t.h;
      const g = t.goal;
      if (t.kinds.has("words")) g.reveal = along(top, ...revealSpan(t, vh, h));
      if (t.kinds.has("drift")) g.drift = landscape ? along(top, 0.75 * vh, -0.75 * vh) : 0;
      // Cartier: from the top 7.5% of the screen above its top edge, over a third of the screen;
      // ours from under the header, which covers the top of the page once it scrolls.
      // Its top on the screen, as it hangs back: its own drift (set just above) and the block's it
      // drifts in (that block's goal is set first: the targets run in document order).
      const seen = top + (t.kinds.has("drift") ? driftPx(t, vh) : 0) + (t.driftParent ? driftPx(t.driftParent, vh) : 0);
      // On a phone, the opening statement and the display lines fade line by line from the logo up
      // (SCRUB.phoneEdge, write): where the logo's bottom edge is, px down from the block's top (a phone
      // has no drift). The statement not without the pin (OpenerReveal): far above it then, no fade.
      if (phone && t.words.length && (t.el.hasAttribute("data-mc-phone-fade") || t.range === "display")) {
        const pinned = document.documentElement.hasAttribute("data-mc-phone-pin");
        g.cut = pinned || !t.el.hasAttribute("data-mc-phone-fade") ? phoneLogo.bottom - top : -1e9;
      }
      if (t.kinds.has("fade") && !phone) {
        if (logoEdge === null) g.fade = along(seen, header - 0.075 * vh, header - 0.405 * vh);
        else {
          const [from, to] = t.range === "display" ? SCRUB.display.fade : [0.2, 0.02];
          const end = logoEdge + to * vh;
          let start = logoEdge + from * vh;
          // Never before its words have all arrived (review, 28 Oct: on a short window a headline
          // began to fade before its last words were in, and was never fully shown).
          if (t.kinds.has("words")) start = Math.min(start, revealSpan(t, vh, h)[1]);
          g.fade = along(seen, Math.max(start, end + 1), end);
        }
      }
      if (t.kinds.has("float")) g.float = landscape ? along(top, vh, -h) : 0.5;
      // Cartier's: from its top at the screen's bottom to its bottom at the top. On a phone too
      // (Cartier's MediaElement runs upright; only its speeds are landscape-only).
      if (t.kinds.has("depth")) {
        if (landscape || phone) g.depth = along(top, vh, -h);
        else delete g.depth;
      }
      if (t.kinds.has("bleed")) g.grow = along(top, vh, vh - Math.min(h, 0.75 * vh));
    };

    // Those goals held at the furthest they have come, once every goal is set (ONE_WAY).
    const latch = (t: Target, sy: number) => {
      if (!touch) return;
      const below = t.top - sy >= window.innerHeight + UNDER_BAR;
      for (const key of ONE_WAY) {
        if (t.goal[key] === undefined) continue;
        t.best[key] = below ? 0 : Math.max(t.best[key] ?? 0, t.goal[key]);
        t.goal[key] = t.best[key];
      }
    };

    const setStyle = (el: HTMLElement, prop: string, value: string) => {
      if (value) el.style.setProperty(prop, value);
      else el.style.removeProperty(prop);
    };

    // A phone's line fade at the logo (SCRUB.phoneEdge): 1 while a line's top (px in its block) is `span`
    // logo heights or more under the logo's bottom edge, 0 once it reaches that edge.
    const lineFade = (t: Target, lineTop: number) => {
      const cut = t.shown.cut;
      if (cut === undefined) return 1;
      // How far its top is under the logo's bottom edge (cut: that edge, px down from the block's top).
      const under = lineTop - cut;
      return clamp01(under / Math.max(1, SCRUB.phoneEdge.span * (phoneLogo.h || 60)));
    };
    const write = (t: Target) => {
      const s = t.shown;
      if (t.words.length && s.reveal !== undefined) {
        const p = s.reveal;
        const n = t.words.length;
        const total = 1 + SCRUB.stagger * (n - 1);
        const rest = (1 - p) * (1 - p);
        for (const w of t.words) {
          // Word k starts at k x stagger and every word arrives together (Cartier's blurIn: duration
          // total - k x stagger).
          const at = SCRUB.stagger * w.rank;
          const k = clamp01((p * total - at) / Math.max(1e-6, total - at));
          const fan = t.lines > 1 ? SCRUB.fan * (t.lines - 1) * (w.line / (t.lines - 1)) ** 3 * t.lineH * rest : 0;
          const o = k * lineFade(t, t.lineTops[w.line] ?? 0);
          setStyle(w.el, "opacity", o < 1 ? o.toFixed(3) : "");
          // (Design px on a laptop or desktop; screen px on a phone, as Cartier's phone blur is.)
          setStyle(w.el, "filter", k > 0 && k < 1 ? `blur(${((1 - k) * SCRUB.blur * (phone ? 1 : u)).toFixed(2)}px)` : "");
          setStyle(w.el, "position", fan > 0.05 ? "relative" : "");
          setStyle(w.el, "top", fan > 0.05 ? `${fan.toFixed(2)}px` : "");
        }
        if (t.glow && !t.glowed && p >= 0.999) {
          t.glowed = true;
          glowLine(t.el);
        }
      }
      const vh = window.innerHeight;
      let y = 0;
      if (s.drift !== undefined) y += driftPx(t, vh);
      if (s.float !== undefined && t.speed) {
        const a = Math.sign(t.speed) * Math.min(Math.abs(t.speed) * vh, SCRUB.float.cap * u);
        y += a * (1 - 2 * s.float);
      }
      let x = 0;
      if (t.kinds.has("pan")) {
        x = pan.x * SCRUB.pan.share * window.innerWidth;
        y += pan.y * SCRUB.pan.share * vh;
      }
      setStyle(t.el, "translate", Math.abs(x) > 0.05 || Math.abs(y) > 0.05 ? `${x.toFixed(2)}px ${y.toFixed(2)}px` : "");
      // (A floating frame likewise keeps its raster while it moves; B's is set by "bleed" below.)
      if (t.kinds.has("float") && !t.kinds.has("bleed")) setStyle(t.el, "will-change", Math.abs(y) > 0.05 ? "translate" : "");
      let scale = 1;
      let opacity = 1;
      // bleed: the whole picture grows; its bottom already fades into the ground (ChapterLayout's
      // FADE). While it grows it keeps one raster (will-change), not a new one at every scale.
      if (t.kinds.has("bleed") && s.grow !== undefined) {
        scale *= BLEED_GROW.from + (1 - BLEED_GROW.from) * s.grow;
        setStyle(t.el, "will-change", s.grow < 0.999 ? "scale" : "");
      }
      // The picture inside the frame: with depth it slides from -shift to +shift of the frame's
      // height and zooms on Cartier's exponential curve.
      if (t.img) {
        let shift = "";
        let zoom = "";
        if (s.depth !== undefined) {
          const [z0, z1] = SCRUB.depth.zoom;
          shift = `0px ${((2 * s.depth - 1) * SCRUB.depth.shift * t.h).toFixed(2)}px`;
          zoom = (z0 * (z1 / z0) ** s.depth).toFixed(4);
        }
        setStyle(t.img, "translate", shift);
        setStyle(t.img, "scale", zoom);
        // While it slides and zooms the picture keeps one raster, moved and scaled by the
        // compositor, not painted again at every step of the scroll (review, 30 Oct: on Windows at
        // 125% a picture's lower part showed in streaks while scrolling, a repaint caught half way).
        setStyle(t.img, "will-change", shift || zoom ? "translate, scale" : "");
      }
      if (s.fade !== undefined) opacity *= 1 - s.fade;
      // (A block without words fades as one line, by its top.)
      if (!t.words.length) opacity *= lineFade(t, 0);
      setStyle(t.el, "scale", scale < 0.9995 ? scale.toFixed(4) : "");
      setStyle(t.el, "opacity", opacity < 0.999 ? opacity.toFixed(3) : "");
    };

    const clearAll = () => {
      for (const t of targets) {
        for (const w of t.words) for (const p of ["opacity", "filter", "position", "top"]) w.el.style.removeProperty(p);
        for (const p of ["translate", "scale", "opacity", "will-change"]) t.el.style.removeProperty(p);
        t.img?.style.removeProperty("scale");
        t.img?.style.removeProperty("translate");
        t.img?.style.removeProperty("will-change");
        t.goal = {};
        t.shown = {};
        t.best = {};
      }
    };

    // Shown values jump to where the scroll is (nothing animates in from elsewhere on start).
    const arm = () => {
      const sy = window.scrollY;
      readLogoEdge();
      readPhoneLogo();
      for (const t of targets) {
        if (!t.el.offsetParent) continue;
        goals(t, sy);
        latch(t, sy);
        t.shown = { ...t.goal };
        write(t);
      }
    };

    let raf = 0;
    let last = 0;
    // On a touch screen the words come into focus a little behind the scroll (WORDS_LAG): whether any still
    // are, and when they last moved on.
    let lagging = false;
    let laggedAt = 0;
    // Every effect where the page's scroll puts it, at once.
    const follow = (panned: boolean) => {
      const sy = window.scrollY;
      const now = performance.now();
      const lagDt = lagging ? Math.min(0.05, (now - laggedAt) / 1000) : 1 / 60;
      laggedAt = now;
      lagging = false;
      readLogoEdge();
      readPhoneLogo();
      for (const t of targets) {
        if (!t.el.offsetParent) continue;
        goals(t, sy);
        latch(t, sy);
        let changed = panned && t.kinds.has("pan");
        for (const key of Object.keys(t.goal)) {
          if (t.goal[key] !== t.shown[key]) {
            const was = t.shown[key] ?? t.goal[key];
            if (touch && key === "reveal" && t.goal[key] - was > 0.004) {
              t.shown[key] = ease(was, t.goal[key], lagDt, WORDS_LAG);
              lagging = true;
            } else t.shown[key] = t.goal[key];
            changed = true;
          }
        }
        if (changed) write(t);
      }
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const px = Math.abs(pan.tx - pan.x) < 0.001 ? pan.tx : ease(pan.x, pan.tx, dt, SCRUB.pan.tau);
      const py = Math.abs(pan.ty - pan.y) < 0.001 ? pan.ty : ease(pan.y, pan.ty, dt, SCRUB.pan.tau);
      const panned = px !== pan.x || py !== pan.y;
      pan.x = px;
      pan.y = py;
      follow(panned);
      if (px !== pan.tx || py !== pan.ty || lagging) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || panners.length === 0) return;
      pan.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pan.ty = (e.clientY / window.innerHeight) * 2 - 1;
      kick();
    };
    const onLeave = () => {
      pan.tx = 0;
      pan.ty = 0;
      kick();
    };
    // A new layout (resize, fonts, the chapter shown): measure again and follow from there.
    const relayout = () => {
      measure();
      arm();
    };

    relayout();
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) relayout();
    });
    const ro = new ResizeObserver(relayout);
    ro.observe(section);
    window.addEventListener("scroll", kick, { passive: true });
    // Each glided step, in its own frame.
    const unfollow = onScrollFrame(() => {
      follow(false);
      if (lagging) kick();
    });
    document.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", relayout);
    window.addEventListener("mc:chapter-open", relayout);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", kick);
      unfollow();
      document.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", relayout);
      window.removeEventListener("mc:chapter-open", relayout);
      clearAll();
    };
  }, [anchor, on, fadesOnly, phone, touch]);

  return null;
}
