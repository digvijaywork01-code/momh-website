"use client";

import { useEffect } from "react";
import { mayMoveAmbient, useMotion } from "./motion";
import { SMOOTH } from "./effects";
import { idOf } from "./FocusOnHash";

/*
 * The page glides as Cartier's does (user, 27 Oct: "check Cartier's scroll effect, it looks
 * very clean, apply it"; measured on Cartier's Haryma chapter, research/cartier-scroll-
 * 2026-10-27: Lenis 1.3.23, lerp 0.1, every scroll effect locked to the glided scroll). A wheel
 * or trackpad moves a target; the page's scroll follows it by exponential damping, SMOOTH.lambda
 * a second (Lenis's lerp 0.1 at 60 Hz, frame-rate independent), and rests exactly on it. Every
 * scroll effect follows the glided scroll in the same frame (onScrollFrame), with no lag of its
 * own, as Cartier's ScrollTrigger scrub:true.
 *
 * Only the wheel is glided, and only where nothing else wants it: an event another listener has
 * taken, a pinch zoom, a sideways swipe, or one over a box that can still scroll that way is left
 * as it is. The keyboard, the scrollbar, find-in-page and every scroll a script makes stay native;
 * any such scroll stops the glide where the page is. smoothScrollTo glides to a point over a set time
 * (Cartier's clicks: 0.5 s + 0.3 s a screen, CSS ease), and a wheel takes over from it.
 *
 * Laptops and desktops only (motion.desktop), whatever the reduced-motion setting (as Cartier's Lenis), never with Save-Data or "Pause
 * motion", and only while a live chapter is shown; phones, touch and the hero scroll natively.
 */

type Props = { anchors: string[] };

const subs = new Set<() => void>();
/** Runs `cb` right after each glided scroll step, in the same frame. Returns an unsubscribe. */
export const onScrollFrame = (cb: () => void): (() => void) => {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
};

let glideTo: ((y: number, seconds?: number) => void) | null = null;
let goalNow: (() => number) | null = null;
/** Where the page is going: the glide's target while it glides, else where the page is. */
export const scrollGoal = (): number => (goalNow ? goalNow() : window.scrollY);
/** Glides to `y` (over `seconds`, else SMOOTH.click's time for the distance) if the page glides
 *  here, else returns false (the caller scrolls natively). */
export const smoothScrollTo = (y: number, seconds?: number): boolean => {
  if (!glideTo) return false;
  glideTo(y, seconds);
  return true;
};

// CSS `ease`, cubic-bezier(0.25, 0.1, 0.25, 1), solved for x by Newton's method.
const cssEase = (x: number) => {
  const bx = (t: number) => 3 * (1 - t) ** 2 * t * 0.25 + 3 * (1 - t) * t * t * 0.25 + t ** 3;
  const by = (t: number) => 3 * (1 - t) ** 2 * t * 0.1 + 3 * (1 - t) * t * t + t ** 3;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const dx = (bx(t + 1e-4) - bx(t - 1e-4)) / 2e-4;
    if (Math.abs(dx) < 1e-6) break;
    t = Math.min(1, Math.max(0, t - (bx(t) - x) / dx));
  }
  return by(t);
};

// Whether a box under the pointer (up to the page) can still scroll in this direction.
const nestedScroll = (target: EventTarget | null, dy: number) => {
  for (let el = target instanceof Element ? target : null; el && el !== document.documentElement; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy !== "auto" && oy !== "scroll") continue;
    if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
  }
  return false;
};

export default function SmoothScroll({ anchors }: Props) {
  const motion = useMotion();
  const on = motion.desktop && mayMoveAmbient(motion);

  useEffect(() => {
    if (!on) return;
    let target = window.scrollY;
    let current = window.scrollY;
    let written = Number.NaN;
    let last = 0;
    let raf = 0;
    let tween: { from: number; to: number; start: number; ms: number } | null = null;

    const active = () => anchors.includes(idOf(window.location.hash));
    const limit = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      tween = null;
      written = Number.NaN;
      target = current = window.scrollY;
    };
    const step = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(SMOOTH.dtCap, (now - last) / 1000) : 1 / 60;
      last = now;
      if (tween) {
        const t = Math.min(1, (now - tween.start) / tween.ms);
        current = tween.from + (tween.to - tween.from) * cssEase(t);
        if (t >= 1) {
          current = target = tween.to;
          tween = null;
        }
      } else {
        current += (target - current) * (1 - Math.exp(-SMOOTH.lambda * dt));
        if (Math.round(current) === Math.round(target)) current = target;
      }
      (own.scrollTo as (options: ScrollToOptions) => void).call(window, { top: current, behavior: "instant" });
      written = window.scrollY;
      subs.forEach((cb) => cb());
      if (tween || current !== target) raf = requestAnimationFrame(step);
      else {
        last = 0;
        written = Number.NaN;
      }
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };
    // A script's own scroll (the site's back-to-top button, a link into the page) stops the glide
    // first (review, 28 Oct: a smooth one moves 0 to 2 px in its first frames, which the scroll
    // check below cannot tell from the glide, and the glide's next step cancelled it). The glide's
    // own steps use the browser's scrollTo as it was.
    const own = { scrollTo: window.scrollTo, scroll: window.scroll, scrollBy: window.scrollBy, intoView: Element.prototype.scrollIntoView };
    const interrupting = <F extends (...args: never[]) => unknown>(fn: F): F =>
      function (this: unknown, ...args: Parameters<F>) {
        if (raf) stop();
        return fn.apply(this, args);
      } as F;
    window.scrollTo = interrupting(own.scrollTo);
    window.scroll = interrupting(own.scroll);
    window.scrollBy = interrupting(own.scrollBy);
    Element.prototype.scrollIntoView = interrupting(own.intoView);

    const onWheel = (e: WheelEvent) => {
      // The menu is open (its lock on the body, MobileNavDrawer): a script's scroll would still move
      // the page behind it, the browser's own wheel does not, and still scrolls the menu's list.
      if (e.defaultPrevented || e.ctrlKey || !active() || document.body.classList.contains("overflow-hidden")) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (nestedScroll(e.target, e.deltaY)) return;
      const k = e.deltaMode === 1 ? 100 / 6 : e.deltaMode === 2 ? window.innerHeight : 1;
      // From where the page is: idle, or part way through a glide to a point (a wheel takes over
      // from it, from the point it has reached).
      if (!raf) target = current = window.scrollY;
      else if (tween) target = current;
      tween = null;
      target = Math.min(limit(), Math.max(0, target + e.deltaY * k * SMOOTH.wheel));
      e.preventDefault();
      start();
    };
    // Any scroll this did not make (keys, scrollbar, a script) stops the glide where the page is.
    const onScroll = () => {
      if (raf && !Number.isNaN(written) && Math.abs(window.scrollY - written) > 1) stop();
    };
    goalNow = () => (raf ? target : window.scrollY);
    glideTo = (y: number, seconds?: number) => {
      const to = Math.min(limit(), Math.max(0, y));
      const from = raf ? current : window.scrollY;
      current = from;
      target = to;
      const screens = Math.abs(to - from) / Math.max(1, window.innerHeight);
      tween = { from, to, start: performance.now(), ms: (seconds ?? SMOOTH.click.base + SMOOTH.click.perScreen * screens) * 1000 };
      start();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", stop);
    window.addEventListener("mc:chapter-open", stop);
    return () => {
      stop();
      window.scrollTo = own.scrollTo;
      window.scroll = own.scroll;
      window.scrollBy = own.scrollBy;
      Element.prototype.scrollIntoView = own.intoView;
      glideTo = null;
      goalNow = null;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", stop);
      window.removeEventListener("mc:chapter-open", stop);
    };
  }, [on, anchors]);

  return null;
}
