"use client";

import { useEffect } from "react";
import { TRANSITION_ATTR } from "./colourTransition";
import { getMotion } from "./motion";

/*
 * The plaques' look under a finger (owner, 1 Dec: "show the laptop look first"). On a laptop the look
 * comes with the pointer's hover (PlaqueLink's hover classes, PlaqueBloom's pool, PlaqueCycle's line).
 * A touch screen has no hover, and since the hover rules were put under (hover: hover) (T1, 1 Dec) a
 * tap showed nothing at all before the colour. Now a finger or a pen on a plaque gives it the same
 * look: the pool of its colour behind it, the lift, its name, and the other plaques dim. The name
 * shows under the plaque where the layout has names (the laptop layout: an iPad on its side), and in
 * the phone line above the title ("Discover {name}", PlaqueCycle) in the phone layout, which has no
 * room under a plaque. Phones and iPads only: a mouse or a trackpad (an iPad's too: pointerType mouse)
 * and the keyboard are exactly as before, as only pointerType touch and pen start a press; and on a
 * laptop or desktop with a touchscreen or a pen (its main pointer a mouse or a trackpad, motion.ts
 * finePointer) a finger is as before too (owner, 1 Dec: "laptops unchanged"): no look, the colour at
 * once. An iPad's main pointer stays the finger (hover: none) with a trackpad attached.
 *
 * How: while pressed, the plaque (<a data-plaque-hover>, the group) carries data-mc-press="on";
 * PlaqueLink mirrors each hover class with a group-data-[mc-press=on] one. When it ends, "off" for
 * PRESS_SETTLE_MS: the settle back, quicker than a mouse's 1.8 s (PlaqueLink's "off" classes), so a
 * tapped plaque is flat again about 1.5 s after the finger landed; then the attribute goes. PRESS_EVENT
 * (on the plaque, bubbling) tells PlaqueBloom (the pool) and PlaqueCycle (the phone line).
 *
 * - The look starts PRESS_DELAY_MS after the finger lands, if it is still down and has not moved: a
 *   finger that lands on a plaque to scroll usually moves (or is taken by the browser, pointercancel)
 *   within that time, so a scroll does not flash the look. A finger that rests longer than that
 *   before it scrolls does show it until it moves (at 100 ms, rests of 120 to 260 ms before a scroll
 *   flashed it, review 1 Dec). A tap quicker than PRESS_DELAY_MS shows the look at the lift.
 * - A plaque that is not live holds the look at least PRESS_HOLD_MS from the finger's landing, so a
 *   quick tap is seen, and for as long as the finger stays; then it settles back.
 * - The live plaque: FocusOnHash starts its colour FILM_AFTER_PRESS_MS after the finger landed and
 *   holds the look meanwhile (holdPress), until the colour has covered the screen (the hash changes)
 *   or it ends (endPress). A tap that leads to no colour (its chapter already showing) settles as above.
 * - Never left on: a pointercancel (the browser took the finger for a scroll or a zoom), a move of
 *   more than MOVE_PX, a second finger, the hash changing, the page hidden or left all end it, and
 *   nothing else can hold it. While the colour is on its way or showing, a new touch starts nothing.
 * - A finger that lands while the page still moves from a flick only stops the page (the browser
 *   sends no click then): no look within SCROLL_QUIET_MS of a scroll.
 * - A long press keeps the look while the finger stays and opens no menu: on touch screens the
 *   plaques have no callout, no text selection, no drag and no tap highlight (PlaqueLink), and the
 *   context menu is refused while a finger is down on a plaque.
 * Renders nothing; listens on the document from an effect, so the server HTML never depends on it.
 */

/** On the plaque: "on" while pressed, "off" while it settles back. */
export const PRESS_ATTR = "data-mc-press";
/** Sent on the plaque (bubbles) as its press look starts (on) and ends (off). */
export const PRESS_EVENT = "mc:plaque-press";
export type PressDetail = {
  on: boolean;
  /** Where the finger landed, in viewport px (PlaqueBloom leans its pool toward it). */
  x: number;
  y: number;
};

/** A finger still down this long without moving is a press, not the start of a scroll. Under a
 *  long press (400 to 500 ms), so a held finger still sees the look well before its menu would come. */
const PRESS_DELAY_MS = 250;
/** A plaque that is not live holds the look at least this long from the finger's landing. */
const PRESS_HOLD_MS = 650;
/** The settle back: PlaqueLink's group-data-[mc-press=off] durations (800ms) and PlaqueBloom's PRESS_SHRINK_S. */
const PRESS_SETTLE_MS = 800;
/** A finger that travels further than this is not tapping. */
const MOVE_PX = 10;
const SCROLL_QUIET_MS = 100;

type Press = {
  el: HTMLElement;
  pointer: number;
  x: number;
  y: number;
  /** performance.now() as the finger landed. */
  down: number;
  shown: boolean;
  up: boolean;
  /** Held for the colour (FocusOnHash): no timed end. */
  held: boolean;
  /** The delayed start, then the timed end. */
  timer: number;
};

let press: Press | null = null;
/** Plaques settling back ("off"), each with the timer that clears the attribute. */
const settling = new Map<HTMLElement, number>();

const tileOf = (t: EventTarget | null): HTMLElement | null =>
  t instanceof Element ? t.closest<HTMLElement>("[data-plaque-hover]") : null;

const tell = (p: Press, on: boolean) =>
  p.el.dispatchEvent(new CustomEvent<PressDetail>(PRESS_EVENT, { bubbles: true, detail: { on, x: p.x, y: p.y } }));

const stopSettling = (el: HTMLElement) => {
  const t = settling.get(el);
  if (t === undefined) return;
  window.clearTimeout(t);
  settling.delete(el);
  if (el.getAttribute(PRESS_ATTR) === "off") el.removeAttribute(PRESS_ATTR);
};

function show(p: Press): void {
  if (press !== p || p.shown) return;
  window.clearTimeout(p.timer);
  p.timer = 0;
  p.shown = true;
  // Plaques still settling from an earlier press lose their settle timing (their transitions run on
  // as started), so the row takes this press's timing and never two at once (PlaqueLink's row rules).
  Array.from(settling.keys()).forEach(stopSettling);
  p.el.setAttribute(PRESS_ATTR, "on");
  tell(p, true);
}

function release(p: Press): void {
  window.clearTimeout(p.timer);
  p.timer = 0;
  if (press === p) press = null;
  if (!p.shown) return;
  const el = p.el;
  el.setAttribute(PRESS_ATTR, "off");
  tell(p, false);
  settling.set(
    el,
    window.setTimeout(() => {
      settling.delete(el);
      if (el.getAttribute(PRESS_ATTR) === "off") el.removeAttribute(PRESS_ATTR);
    }, PRESS_SETTLE_MS + 100),
  );
}

/** A finger or a pen that presses (PlaquePress), not one on a laptop's or desktop's touchscreen, whose
 *  main pointer is a mouse or a trackpad (owner, 1 Dec: "Phones and iPads only; laptops unchanged"). */
export function isPressPointer(e: PointerEvent): boolean {
  return (e.pointerType === "touch" || e.pointerType === "pen") && !getMotion().finePointer;
}

/** When the finger (or pen) pressing this plaque landed (performance.now()), or null: no press on it. */
export function pressStartFor(el: Element): number | null {
  return press && press.el === el ? press.down : null;
}

/** The plaque's colour is on its way (FocusOnHash): keep its look on until endPress or the hash changes. */
export function holdPress(el: Element): void {
  const p = press;
  if (!p || p.el !== el) return;
  p.held = true;
  show(p);
  window.clearTimeout(p.timer);
  p.timer = 0;
}

/** The colour has ended, or will not run: the plaque settles back. */
export function endPress(el: Element): void {
  if (press && press.el === el) release(press);
}

export default function PlaquePress() {
  useEffect(() => {
    let lastScroll = -Infinity;
    const onDown = (e: PointerEvent) => {
      if (!isPressPointer(e)) return;
      if (!e.isPrimary) {
        // A second finger: a pinch or a two-finger gesture, never a tap.
        if (press && !press.held) release(press);
        return;
      }
      if (press?.held || document.documentElement.hasAttribute(TRANSITION_ATTR)) return;
      const el = tileOf(e.target);
      // e.button: a pen's barrel or eraser button is not a tap.
      if (!el || e.button > 0 || performance.now() - lastScroll < SCROLL_QUIET_MS) return;
      if (press) release(press);
      const p: Press = { el, pointer: e.pointerId, x: e.clientX, y: e.clientY, down: performance.now(), shown: false, up: false, held: false, timer: 0 };
      press = p;
      p.timer = window.setTimeout(() => show(p), PRESS_DELAY_MS);
    };
    const onMove = (e: PointerEvent) => {
      const p = press;
      if (!p || p.up || p.held || e.pointerId !== p.pointer) return;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_PX) release(p);
    };
    const onUp = (e: PointerEvent) => {
      const p = press;
      if (!p || p.up || e.pointerId !== p.pointer) return;
      p.up = true;
      if (p.held) return;
      // A tap quicker than PRESS_DELAY_MS: the look shows now, then holds its minimum.
      show(p);
      p.timer = window.setTimeout(() => release(p), Math.max(0, p.down + PRESS_HOLD_MS - performance.now()));
    };
    const onCancel = (e: PointerEvent) => {
      const p = press;
      if (p && !p.held && e.pointerId === p.pointer) release(p);
    };
    // Android's long-press menu (iOS's callout is CSS, PlaqueLink). A mouse's right click is untouched.
    const onContextMenu = (e: MouseEvent) => {
      if ((e as PointerEvent).pointerType === "mouse") return;
      const p = press;
      if (p && !p.up && e.target instanceof Node && p.el.contains(e.target)) e.preventDefault();
    };
    const onScroll = (e: Event) => {
      if (e.isTrusted) lastScroll = performance.now();
    };
    const end = () => {
      if (press) release(press);
    };
    const onVisibility = () => {
      if (document.hidden) end();
    };
    // Leaving the page: flat at once, nothing left for a return from the back-forward cache.
    const onPageHide = () => {
      end();
      Array.from(settling.keys()).forEach(stopSettling);
    };

    document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    document.addEventListener("pointermove", onMove, { capture: true, passive: true });
    document.addEventListener("pointerup", onUp, { capture: true, passive: true });
    document.addEventListener("pointercancel", onCancel, { capture: true, passive: true });
    document.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", end);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("pointermove", onMove, { capture: true });
      document.removeEventListener("pointerup", onUp, { capture: true });
      document.removeEventListener("pointercancel", onCancel, { capture: true });
      document.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", end);
      window.removeEventListener("pagehide", onPageHide);
      onPageHide();
    };
  }, []);

  return null;
}
