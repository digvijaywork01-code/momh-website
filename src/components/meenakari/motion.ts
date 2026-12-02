"use client";

import { useSyncExternalStore } from "react";

/*
 * One shared answer to "may this page move?", for every effect of the Colour's Story page.
 *
 * - reduced: the visitor's prefers-reduced-motion. Read, but it stops nothing on this page:
 *   every effect plays, the mouse-follow ones too (user, 30 Oct: a Windows reviewer with
 *   "Animation effects" off saw a still page while Cartier's moved, "make it like Cartier"; then
 *   the background's slow move with the cursor was missing there too, so it plays as well, a
 *   step past Cartier, whose mouse lean alone stops). "Pause motion" is there for them.
 * - saveData: Data Saver or a 2G-class connection. The page stays static (still motes, no
 *   parallax, no reveals); the hover, the colour transition and the opener's arrival cost
 *   no bytes and stay.
 * - paused: the visitor pressed "Pause motion" (WCAG 2.2.2). Everything that moves by
 *   itself or with the scroll stops (motes freeze in place, no parallax, no reveals);
 *   what the visitor starts with a click or hover (the colour transition, the opener's
 *   arrival, the hover bloom) stays.
 *   Remembered in localStorage, inside try/catch (private windows can throw).
 *
 * - desktop: a laptop or desktop (a mouse or trackpad that can hover, on a screen 1024 px
 *   or wider). "Pause motion" runs only here; the motes and the opener's bokeh ran only here too (user,
 *   24 Oct: "there is no need for the effect on mobile and iPad, only on laptop and desktop") until the
 *   owner put the bubbles on phones and iPads, without a Pause button (1 Dec; islands, OpenerBokeh); the
 *   light under the plaques and the hover bloom use the same query in CSS (PlaqueLink). A finger's
 *   press on a plaque shows its look on phones and iPads too, the bloom included (owner, 1 Dec;
 *   PlaquePress); a mouse, a trackpad and the keyboard light the bloom only here.
 * - phone: an upright phone (PHONE_QUERY, under 768 px wide). Cartier's phone page keeps its scroll
 *   effects, so ours do too (user, 29 Oct: "check Cartier's mobile website and add the same
 *   effect for mobile"): the opener's pin and drawing, the word reveals, the photos opening and
 *   moving inside their frames, B growing and the colour flooding the statement band. Cartier
 *   turns off the hang back, the fades, the speeds and anything that follows the pointer there,
 *   and so do we; "Pause motion" stays laptop and desktop only (the motes and the bokeh show here
 *   since 1 Dec, above). Upright
 *   tablets now count as phones too (user, 14 Nov: "why does it have a different design, make it
 *   similar"): anything upright under 1024 px, and a touch screen held upright up to 1366 px wide (the
 *   biggest iPads, 12.9 and 13 inch, 1024 x 1366 and 1032 x 1376; owner, 1 Dec, as the 14 Nov rule;
 *   their upright photo is stretched about 2.2 times, accepted until a larger upright pair comes). A
 *   window with a mouse keeps the laptop design from 1024 at any shape. A phone on its side is as
 *   before: the opener's pin and the name under the drawing are laid out for the upright phone
 *   pictures (review, 29 Oct: on its side the picture is three screens tall, and the name and the band
 *   fell below the screen).
 * - wide: a touch screen 1024 px or wider (an iPad on its side), not a laptop and not held upright up
 *   to 1366 px (phone). It gets the laptop design (user, 14 Nov, as above): the opener's pin and
 *   drawing, the scroll effects and the colour flooding the band; nothing that follows a pointer, and
 *   as on phones no "Pause motion" (the motes and the bokeh show since 1 Dec, above).
 *
 * The server and the first client render see `ready: false`, so the server HTML never
 * depends on any of this (no hydration mismatch); effects start after the first commit.
 */

export type Motion = {
  ready: boolean;
  reduced: boolean;
  saveData: boolean;
  paused: boolean;
  /** A mouse-like pointer that can hover: pointer parallax and the motes' cursor pull. */
  finePointer: boolean;
  /** A laptop or desktop: DESKTOP_QUERY. */
  desktop: boolean;
  /** An upright phone or tablet: PHONE_QUERY. */
  phone: boolean;
  /** A touch screen 1024 px or wider, not a laptop nor a phone: WIDE_QUERY and not DESKTOP_QUERY nor PHONE_QUERY. */
  wide: boolean;
  /** The upright phone pictures: PHONE_ART_QUERY. */
  phoneArt: boolean;
};

/** A laptop or desktop: a mouse or trackpad that can hover, on a screen 1024 px or wider. */
export const DESKTOP_QUERY = "(hover: hover) and (pointer: fine) and (min-width: 1024px)";
/** The phone design: the page's one-column layout (under 1024 px wide), upright or at most a tenth
 *  wider than tall (user, 14 Nov, at 952 x 951; on a wider window the tall phone picture would be cut
 *  at the top and bottom, so those keep the plain layout, as does a phone on its side); and a touch
 *  screen (no hover) held upright up to 1366 px wide, the biggest iPads (owner, 1 Dec). The page's
 *  classes spell the second part out: every laptop class carries, after its lg, an arbitrary media
 *  variant "not all and (max-width: 1366.98px) and (orientation: portrait) and (hover: none)", and
 *  each phone class under 1024 has a twin for 1024 to 1366.98 upright on touch (a comma list inside
 *  an arbitrary media variant builds nothing in Tailwind 3.4). */
export const PHONE_QUERY =
  "(max-width: 1023px) and (max-aspect-ratio: 11/10), (max-width: 1366.98px) and (orientation: portrait) and (hover: none)";
/** Within the phone design, the upright phone pictures: up to 79 wide by 100 tall. A window nearer
 *  square has the landscape picture instead, which fills it and still holds the whole necklace (its
 *  necklace is the middle 44% of its width; user, 14 Nov: "why did you crop, can't you use the desktop
 *  image?", then "the image should cover the complete screen"). Up to there the tall picture fills the
 *  width and keeps its necklace whole, moved up a little at most (SketchToFire LAYER_PHONE). */
export const PHONE_ART_QUERY =
  "(max-width: 1023px) and (max-aspect-ratio: 79/100), (max-width: 1366.98px) and (max-aspect-ratio: 79/100) and (hover: none)";
/** As wide as a laptop's layout (with DESKTOP_QUERY not matching: a touch screen; and PHONE_QUERY not
 *  matching: not held upright up to 1366). */
export const WIDE_QUERY = "(min-width: 1024px)";

const KEY = "mc-motion-paused";
const SERVER: Motion = { ready: false, reduced: false, saveData: false, paused: false, finePointer: false, desktop: false, phone: false, wide: false, phoneArt: false };

let state: Motion = SERVER;
let started = false;
const subscribers = new Set<() => void>();

const readPaused = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

const readSaveData = (): boolean => {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!conn && (conn.saveData === true || conn.effectiveType === "slow-2g" || conn.effectiveType === "2g");
};

const set = (next: Motion) => {
  const same = (Object.keys(next) as (keyof Motion)[]).every((k) => next[k] === state[k]);
  if (same) return;
  state = next;
  subscribers.forEach((f) => f());
};

const start = () => {
  if (started || typeof window === "undefined") return;
  started = true;
  const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fp = window.matchMedia("(hover: hover) and (pointer: fine)");
  const dt = window.matchMedia(DESKTOP_QUERY);
  const ph = window.matchMedia(PHONE_QUERY);
  const wd = window.matchMedia(WIDE_QUERY);
  const pa = window.matchMedia(PHONE_ART_QUERY);
  const update = () =>
    set({
      ready: true,
      reduced: rm.matches,
      saveData: readSaveData(),
      paused: readPaused(),
      finePointer: fp.matches,
      desktop: dt.matches,
      phone: ph.matches,
      wide: wd.matches && !dt.matches && !ph.matches,
      phoneArt: pa.matches,
    });
  update();
  rm.addEventListener("change", update);
  fp.addEventListener("change", update);
  dt.addEventListener("change", update);
  ph.addEventListener("change", update);
  wd.addEventListener("change", update);
  pa.addEventListener("change", update);
  // Another tab of this page pressed Pause or Play.
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) update();
  });
};

const subscribe = (f: () => void) => {
  subscribers.add(f);
  start();
  return () => {
    subscribers.delete(f);
  };
};

export function useMotion(): Motion {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}

/** For event handlers that must not re-render (the colour transition decides at click time). */
export function getMotion(): Motion {
  start();
  return state;
}

export function setPaused(paused: boolean): void {
  try {
    window.localStorage.setItem(KEY, paused ? "1" : "0");
  } catch {
    // Not remembered, still applied for this visit.
  }
  set({ ...state, paused });
}

/** Short transitions the visitor starts (the colour transition, the opener's arrival). */
export const mayAnimate = (m: Motion): boolean => m.ready;
/** Motion that runs by itself or with the scroll (motes, parallax, reveals). */
export const mayMoveAmbient = (m: Motion): boolean => m.ready && !m.saveData && !m.paused;
/** What follows a mouse (parallax, leans, the motes' pull): a mouse or trackpad that can hover. */
export const mayFollowPointer = (m: Motion): boolean => mayMoveAmbient(m) && m.finePointer;
