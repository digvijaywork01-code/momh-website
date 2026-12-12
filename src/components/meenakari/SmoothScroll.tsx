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
 * The wheel is glided (and, on a touch screen, a finger: below), only where nothing else wants it: an
 * event another listener has taken, a pinch zoom, a sideways swipe, or one over a box that can still
 * scroll that way is left as it is. The keyboard, the scrollbar, find-in-page and every scroll a script makes stay native;
 * any such scroll stops the glide where the page is (on a touch screen only a script's: onScroll). smoothScrollTo glides to a point over a set time
 * (Cartier's clicks: 0.5 s + 0.3 s a screen, CSS ease), and a wheel takes over from it.
 *
 * Laptops and desktops (motion.desktop), and since 1 Dec phones and iPads too (motion.phone, motion.wide;
 * owner: "make the scroll effect smooth in mobile and ipad as in laptop"), whatever the reduced-motion
 * setting (as Cartier's Lenis), never with Save-Data or "Pause motion", and only while a live chapter is
 * shown; the hero scrolls natively. On a touch screen it is also what glides the "Click to discover"
 * arrow there, as on a laptop, and a wheel or trackpad on an iPad.
 *
 * A finger on a touch screen (a phone or an iPad: not motion.finePointer, so a laptop's mouse,
 * trackpad and touchscreen are as before) moves the page through here too, as Lenis's syncTouch does on
 * Cartier's phone pages (owner, 1 Dec: "The scroll effect is still not smooth"). Scrolled by the
 * browser, a finger's scroll is drawn by the compositor a frame or more ahead of the page's script, so
 * every scroll effect showed where the page had been (measured, 1 Dec, 390 x 844 at 4x CPU: 51 of 52
 * frames of a drag off by 15 px on average, up to 47; a flick up to 122 px, 3 frames). Here a one-finger
 * vertical drag (past FINGER.slop, so a tap's wobble moves nothing) moves the page by Cartier's own rule
 * (FINGER; owner, 2 Dec, on his iPhone 15 Pro and iPad Pro 11: "still not smooth", while Cartier's "works
 * on each device"): the page closes most of the way to the finger each frame rather than jumping 1:1 with
 * it, which evens out touches that come unevenly at 120 Hz against the page's 60 frames a second, and on
 * lifting it glides on by its own speed at the lift (to the power FINGER.inertia), within the page; a new
 * touch stops it (and is no click, as a touch on a flick is natively). Every frame of it is written with
 * every effect (onScrollFrame). Left to the browser: a sideways swipe, two fingers (a
 * pinch), a zoomed view, a pull past the top or the bottom (the refresh and the bounce), a touch that
 * starts on a dialog or anything fixed over the page but the site's bar (the cookie notice), on a box
 * that can still scroll that way, or while the header's menu holds the page (data-nav-lock). A move
 * another listener has cancelled (OpenerReveal's hold before "Click to discover", and through the
 * arrow's glide) moves nothing here either. The finger's own touch events go on as before (nothing is
 * stopped), so the opener's trail still follows it. The listener that may cancel a move is only there
 * while a chapter is shown, so the hero's scroll is as it was.
 */

type Props = { anchors: string[] };

/**
 * A finger's scroll (touch screens). Owner, 2 Dec, on his iPhone 15 Pro and iPad Pro 11 (both 120 Hz): "still
 * not smooth", while Cartier's page "works on each device". So the drag, the lift and the glide are Cartier's
 * own: Lenis 1.3.23 with syncTouch as their phone page runs it (measured 28 Oct, research/cartier-mobile-
 * 2026-10-28/engine/m390-engine-summary.json: lerp 1, syncTouch, syncTouchLerp 0.075, touchInertiaExponent
 * 1.7, touchMultiplier 1, overscroll false, touchmove cancelled).
 */
const FINGER = {
  /** px a finger moves before its direction is read (under the browser's own slop, about 8 to 10 px,
   *  so the browser has not begun a scroll of its own by then). */
  decide: 4,
  /** px a finger moves before the page follows it (iOS's): a tap's wobble moves nothing and stays a tap. */
  slop: 10,
  /** /s: under the finger, the page closes 1 - e^(-drag x dt) of the way to it each frame (Lenis's lerp 1
   *  x 60; measured: 63.2% of the gap a 60 Hz frame, so at a steady speed it trails the finger by 0.582 x the
   *  finger's px a frame; "lerp 1 is NOT instant"). Not 1:1 on purpose: on a 120 Hz screen the finger's moves
   *  come up to twice a frame and unevenly (Safari draws the page 60 times a second), and a page that jumps
   *  1:1 with them shows that unevenness as judder; this evens it out, as on Cartier's page. */
  drag: 60,
  /** On lifting, the page goes on sign(v) x |v|^inertia px past the finger (Lenis's touchInertiaExponent;
   *  measured 4.8 -> 14.6, 10.3 -> 52.8, 20.3 -> 167.4, 29.9 -> 322.6, 41.4 -> 561.9), v being the page's own
   *  speed at the lift, in px a 60 Hz frame (Lenis's velocity, here the same at 60 or 120 frames a second);
   *  none if the finger rested before lifting (the page has caught up with it by then: v 0). */
  inertia: 1.7,
  /** /s: and glides there, closing 1 - e^(-glide x dt) of the way each frame (syncTouchLerp 0.075 x 60;
   *  measured 4.50: half way in 166 ms, 90% in 516 ms, 95% in 666 ms). */
  glide: 4.5,
  /** A wheel or trackpad on a touch screen (an iPad's, or a browser's phone view): the page goes this share of
   *  its delta and closes on it as under a finger (`drag`), Cartier's own there (wheelMultiplier 0.5 and, on a
   *  touch screen, lerp 1: no glide). It had the laptop's glide and shorter way (SMOOTH), so a swipe in phone
   *  view went a third as far as asked and trailed behind it (user, 12 Dec: "not smooth at all like cartier"). */
  wheel: 0.5,
  /** ms after the lift of a drag (or of a touch that stopped a glide) whose click is not one. */
  click: 450,
} as const;

/** One finger on the page (SmoothScroll's finger scrolling). */
type FingerTouch = {
  id: number;
  /** Where it landed (or where another listener last let it go), in screen px. */
  x: number;
  y: number;
  /** The page's to move (a vertical drag it may take), read once it has moved FINGER.decide; null: not yet. */
  taken: boolean | null;
  /** Past FINGER.slop: the page follows it. */
  moving: boolean;
  /** The finger's y the page's target last followed (re-read after any other scroll: anchored false). */
  anchored: boolean;
  fy: number;
  /** It stopped a glide on landing: its tap is no click. */
  caught: boolean;
};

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
  const on = (motion.desktop || motion.phone || motion.wide) && mayMoveAmbient(motion);
  // A finger moves the page here (above): a touch screen's main pointer.
  const fingers = on && !motion.finePointer;

  useEffect(() => {
    if (!on) return;
    let target = window.scrollY;
    let current = window.scrollY;
    let written = Number.NaN;
    let last = 0;
    let raf = 0;
    let tween: { from: number; to: number; start: number; ms: number } | null = null;
    // How fast the page closes on its target, a second: the wheel's glide (SMOOTH.lambda), under a finger
    // (FINGER.drag) or after its lift (FINGER.glide).
    let lambda: number = SMOOTH.lambda;
    // The page's own speed, px a 60 Hz frame (Lenis's velocity: what a lift throws on); 0 at rest.
    let vel = 0;
    // A finger's drag the page follows now.
    let dragging = false;
    let touch: FingerTouch | null = null;
    // Until when a click is no click (the lift of a drag, or of a touch that stopped a flick).
    let noClickUntil = 0;

    const active = () => anchors.includes(idOf(window.location.hash));
    const limit = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampY = (y: number) => Math.min(limit(), Math.max(0, y));
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      tween = null;
      lambda = SMOOTH.lambda;
      vel = 0;
      written = Number.NaN;
      target = current = window.scrollY;
      // A drag goes on from wherever the page now is, at the finger's next move.
      if (dragging && touch) touch.anchored = false;
      dragging = false;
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
        // The wheel's glide, a finger's drag or the glide after its lift (lambda): the same exponential
        // damping (time-based, so the same on a 60 or a 120 Hz screen and through a dropped frame), resting
        // exactly on the target, as Lenis's.
        const prev = current;
        current += (target - current) * (1 - Math.exp(-lambda * dt));
        // (On a touch screen also when nearer than shows: towards a target ending in .5 the steps stop short of
        // that rounding at 90 and 120 Hz, and while it moves the next tap only catches the page; review, 12 Dec.)
        if (Math.round(current) === Math.round(target) || (fingers && Math.abs(target - current) < 0.1)) current = target;
        vel = (current - prev) / (dt * 60);
      }
      (own.scrollTo as (options: ScrollToOptions) => void).call(window, { top: current, behavior: "instant" });
      written = window.scrollY;
      subs.forEach((cb) => cb());
      if (tween || current !== target) raf = requestAnimationFrame(step);
      else {
        last = 0;
        // At rest (Lenis's reset: a finger that rested before lifting throws nothing).
        vel = 0;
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
        if (raf || dragging) stop();
        return fn.apply(this, args);
      } as F;
    window.scrollTo = interrupting(own.scrollTo);
    window.scroll = interrupting(own.scroll);
    window.scrollBy = interrupting(own.scrollBy);
    Element.prototype.scrollIntoView = interrupting(own.intoView);

    // How far a wheel moves the page and how fast it follows: a laptop's (SMOOTH), or a touch screen's (FINGER).
    const wheel = fingers ? { share: FINGER.wheel, lambda: FINGER.drag } : { share: SMOOTH.wheel, lambda: SMOOTH.lambda };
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
      else if (tween || lambda !== wheel.lambda) target = current;
      tween = null;
      lambda = wheel.lambda;
      target = Math.min(limit(), Math.max(0, target + e.deltaY * k * wheel.share));
      e.preventDefault();
      start();
    };
    // Any scroll this did not make (keys, scrollbar, a script) stops the glide where the page is (and a
    // finger's drag goes on from there). Not on a touch screen, where this moves the page until it is at rest
    // whatever a scroll event says, as Lenis does on Cartier's page (it passes over them while it moves):
    // Safari on an iPhone reports the page's place some frames late, and taken for another's scroll that
    // stopped every flick dead at the lift, and the arrow's glide as it began (user, 12 Dec, video from an
    // iPhone 15: 12 of 12 flicks). A finger, a script's own scroll and the menu still stop it, as above.
    const onScroll = () => {
      if (fingers) return;
      if ((raf || dragging) && !Number.isNaN(written) && Math.abs(window.scrollY - written) > 1) stop();
    };
    goalNow = () => (raf ? target : window.scrollY);
    glideTo = (y: number, seconds?: number) => {
      const to = Math.min(limit(), Math.max(0, y));
      const from = raf ? current : window.scrollY;
      current = from;
      target = to;
      lambda = SMOOTH.lambda;
      const screens = Math.abs(to - from) / Math.max(1, window.innerHeight);
      tween = { from, to, start: performance.now(), ms: (seconds ?? SMOOTH.click.base + SMOOTH.click.perScreen * screens) * 1000 };
      start();
    };

    // A finger (above). Whether one that lands on `target` may move the page here.
    const fingerHere = (target: EventTarget | null) => {
      if (!active()) return false;
      if (document.documentElement.hasAttribute("data-nav-lock") || document.body.classList.contains("overflow-hidden")) return false;
      if ((window.visualViewport?.scale ?? 1) > 1.01) return false;
      if (!(target instanceof Element)) return true;
      if (target.closest("[role=dialog]")) return false;
      // The site's bar is fixed too, and a swipe on it scrolls the page (natively as well); anything else
      // fixed over the page (the cookie notice) keeps its own scrolling.
      if (target.closest("header")) return true;
      for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).position === "fixed") return false;
      }
      return true;
    };
    const onTouchStart = (e: TouchEvent) => {
      arm();
      // A new touch: the last lift's click, if the browser sent one, came before it, so a quick tap after a
      // drag is a click again (final test, 2 Dec: a tap 150 ms after a drag's lift was lost).
      noClickUntil = 0;
      // A second finger: a pinch, the browser's; a drag ends where it is.
      if (e.touches.length !== 1 || !fingerHere(e.target)) {
        if (dragging) stop();
        touch = null;
        return;
      }
      // A lift's glide still carrying the page (or a wheel's): the finger stops it there, as Lenis's tap
      // does on Cartier's page, and its tap is no click, as natively. (A glide to a point, the arrow's,
      // goes on until the finger moves.)
      const caught = !!raf && !tween;
      if (caught) stop();
      const t = e.touches[0];
      touch = { id: t.identifier, x: t.clientX, y: t.clientY, taken: null, moving: false, anchored: false, fy: 0, caught };
    };
    const onTouchMove = (e: TouchEvent) => {
      const f = touch;
      if (!f) return;
      const t = e.touches[0];
      // Two fingers now (a pinch) or a zoomed view: the browser's.
      if (e.touches.length !== 1 || t.identifier !== f.id || (window.visualViewport?.scale ?? 1) > 1.01) {
        if (dragging) stop();
        touch = null;
        return;
      }
      // A move that cannot be cancelled: a wobble before the finger's way is read is waited out (a
      // browser may send those so); past it the browser scrolls with it, its own from then on.
      if (!e.cancelable) {
        if (f.taken === null && Math.max(Math.abs(t.clientX - f.x), Math.abs(t.clientY - f.y)) < FINGER.decide) return;
        if (dragging) stop();
        touch = null;
        return;
      }
      // Cancelled by another listener (OpenerReveal's hold): nothing moves here. Should it let go, the
      // finger starts afresh from where it is then.
      if (e.defaultPrevented) {
        if (dragging) stop();
        f.x = t.clientX;
        f.y = t.clientY;
        f.taken = null;
        f.moving = false;
        f.anchored = false;
        return;
      }
      const dx = t.clientX - f.x;
      const dy = t.clientY - f.y;
      if (f.taken === null) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < FINGER.decide) return;
        // Up or down, over nothing that can still scroll that way, and not a pull past either end.
        const y = window.scrollY;
        f.taken = Math.abs(dy) >= Math.abs(dx) && !nestedScroll(e.target, -dy) && !(dy > 0 && y <= 0) && !(dy < 0 && y >= limit() - 1);
        if (!f.taken) {
          touch = null;
          return;
        }
      }
      e.preventDefault();
      let first = false;
      if (!f.moving) {
        if (Math.abs(dy) < FINGER.slop) return;
        f.moving = true;
        first = true;
      }
      if (!f.anchored) {
        // The finger takes over from any glide, and the page follows it from here. On its first move
        // past the slop, from the slop's edge (so all but FINGER.slop of the drag moves the page, however
        // far the browser let the finger go before its first move: test, 2 Dec, Chrome sent none in its
        // first 15 to 20 px); after a pause (the hold, another scroll), from where the finger is.
        if (raf || tween) stop();
        f.anchored = true;
        f.fy = first ? f.y + Math.sign(dy) * FINGER.slop : t.clientY;
        target = current = window.scrollY;
        lambda = FINGER.drag;
        vel = 0;
      }
      dragging = true;
      // The target moves 1:1 with the finger (Lenis's touchMultiplier 1), within the page (so a finger
      // pulled past an end turns the page back at once); the page closes on it each frame (step).
      target = clampY(target + (f.fy - t.clientY));
      f.fy = t.clientY;
      start();
    };
    const onTouchEnd = (e: TouchEvent) => {
      const f = touch;
      if (!f || !Array.from(e.changedTouches).some((t) => t.identifier === f.id)) return;
      touch = null;
      if (f.caught || f.moving) noClickUntil = performance.now() + FINGER.click;
      if (!dragging) return;
      dragging = false;
      // From where the page is shown now, it glides on past the finger's last place by its own speed at the
      // lift to the power FINGER.inertia (Lenis's throw; nothing on a cancelled touch, and nothing after a
      // rest: vel 0), and on there at FINGER.glide, within the page.
      lambda = FINGER.glide;
      if (e.type !== "touchcancel") target = clampY(target + Math.sign(vel) * Math.abs(vel) ** FINGER.inertia);
      if (target !== current) start();
    };
    // The click a drag's lift (or a touch that stopped a glide) would still send: none, as natively.
    const onClick = (e: MouseEvent) => {
      // (Whatever the click calls itself: only a finger sets noClickUntil, and Safari on an iPhone calls a
      // finger's click a mouse's; 12 Dec.)
      if (performance.now() > noClickUntil) return;
      noClickUntil = 0;
      e.preventDefault();
      e.stopPropagation();
    };
    // The listener that may cancel a finger's move is there only while a chapter is shown (a listener
    // that may cancel makes the browser wait on the page before it scrolls), set before the touch lands.
    let armed = false;
    const arm = () => {
      const want = fingers && active();
      if (want === armed) return;
      armed = want;
      if (want) window.addEventListener("touchmove", onTouchMove, { passive: false });
      else {
        window.removeEventListener("touchmove", onTouchMove);
        if (dragging) stop();
        touch = null;
      }
    };
    const onLeave = () => {
      stop();
      arm();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onLeave);
    window.addEventListener("popstate", arm);
    window.addEventListener("mc:chapter-open", onLeave);
    if (fingers) {
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchend", onTouchEnd, { passive: true });
      window.addEventListener("touchcancel", onTouchEnd, { passive: true });
      window.addEventListener("click", onClick, true);
      arm();
    }
    return () => {
      stop();
      if (armed) window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", arm);
      window.scrollTo = own.scrollTo;
      window.scroll = own.scroll;
      window.scrollBy = own.scrollBy;
      Element.prototype.scrollIntoView = own.intoView;
      glideTo = null;
      goalNow = null;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onLeave);
      window.removeEventListener("mc:chapter-open", onLeave);
    };
  }, [on, fingers, anchors]);

  return null;
}
