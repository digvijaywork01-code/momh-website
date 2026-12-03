"use client";

import React from "react";
import { setPaused, useMotion } from "./motion";
import { COPY } from "./copy";

/*
 * "Pause motion" / "Play motion" (WCAG 2.2.2): the motes start by themselves and run for
 * more than 5 s, so the page needs a visible way to stop them. One shared choice for the
 * whole page (motion.ts), remembered in localStorage.
 *
 * Not drawn by the designer: it is the one control the effects add. Kept small and quiet,
 * thickened like the page's other labels, in the surface's ring colour (cream on the plaster, the chapter ink on a
 * ground) on a charcoal veil so it stays readable over a photo. Bottom left, away from the
 * site's back-to-top button (bottom right). Client only, and only where something moves by
 * itself: with Save-Data nothing does, so there is no button (with reduced motion it does, as on
 * Cartier, so the button is there for them too: motion.ts). Laptops and
 * desktops only (motion.desktop; user, 24 Oct: "remove the pause motion button on mobile and
 * iPad"): there the motes, the opener's bokeh and the hover bloom are off, so nothing on
 * the page moves by itself for more than 5 s.
 *
 * `className` places it (the hero: in the frame's empty corner; a chapter: sticky to the
 * bottom of the screen while the ground scrolls past).
 */

const BUTTON =
  "pointer-events-auto inline-flex h-9 items-center gap-2 rounded-full bg-[rgb(30_30_30/0.5)] px-3.5 " +
  "font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.4px_currentColor] text-[12px] uppercase leading-none tracking-[0.14em] text-[color:var(--ring)] " +
  "transition-colors duration-200 hover:bg-[rgb(30_30_30/0.72)] " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]";

export default function PauseMotion({ className = "" }: { className?: string }) {
  const motion = useMotion();
  if (!motion.ready || !motion.desktop || motion.saveData) return null;
  const paused = motion.paused;
  return (
    <div className={className}>
      <button type="button" className={BUTTON} onClick={() => setPaused(!paused)}>
        <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5 fill-current">
          {paused ? <path d="M2 1 L9 5 L2 9 Z" /> : <path d="M2 1 H4 V9 H2 Z M6 1 H8 V9 H6 Z" />}
        </svg>
        {paused ? COPY.playMotion : COPY.pauseMotion}
      </button>
    </div>
  );
}
