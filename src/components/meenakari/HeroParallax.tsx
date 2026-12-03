"use client";

import { useEffect } from "react";
import { mayFollowPointer, useMotion } from "./motion";
import { PARALLAX } from "./effects";
import { clamp, ease } from "./motesCore";

/*
 * The hero's pointer parallax (effect 3), our version of Cartier's camera lean: with a
 * mouse over the hero, the plaques move up to 8 design px against the pointer and the
 * plaster and the lockup (the wall) up to 4, so the plaques read as standing off the wall.
 * The motes lean by their own depth (EnamelMotes).
 *
 * Renders nothing. It writes --mc-px / --mc-py (-0.5 to 0.5, eased) on the hero stage
 * ([data-mc-hero-stage]); HeroChooser turns them into `translate` on the row, the lockup
 * and the plaster. While it moves, --mc-gs scales the plaster just enough (under 1%) that
 * its 4 px shift never opens an edge; at rest everything is back at exactly 0 and 1.
 * Fine pointers only, never on touch; off with Save-Data or "Pause motion" (reduced motion too
 * plays it: motion.ts).
 */

export default function HeroParallax() {
  const motion = useMotion();
  const on = mayFollowPointer(motion);

  useEffect(() => {
    const host = document.querySelector<HTMLElement>("[data-mc-hero-stage]");
    if (!on || !host) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    let last = 0;
    const write = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      // The plaster's shift in px at this width, and the scale that covers it on both axes.
      const shift = (PARALLAX.ground * Math.min(w, 2560)) / 1440;
      const amount = Math.max(Math.abs(x), Math.abs(y)) * 2;
      const gs = 1 + amount * Math.max((2 * shift) / w, (2 * shift) / h) * 1.05;
      host.style.setProperty("--mc-px", x.toFixed(4));
      host.style.setProperty("--mc-py", y.toFixed(4));
      host.style.setProperty("--mc-gs", gs.toFixed(5));
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      x = ease(x, tx, dt, PARALLAX.tau);
      y = ease(y, ty, dt, PARALLAX.tau);
      if (Math.abs(x - tx) < 1e-4 && Math.abs(y - ty) < 1e-4) {
        x = tx;
        y = ty;
      }
      write();
      if (x !== tx || y !== ty) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = host.getBoundingClientRect();
      tx = clamp((e.clientX - b.left) / b.width - 0.5, -0.5, 0.5);
      ty = clamp((e.clientY - b.top) / b.height - 0.5, -0.5, 0.5);
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.style.removeProperty("--mc-px");
      host.style.removeProperty("--mc-py");
      host.style.removeProperty("--mc-gs");
    };
  }, [on]);

  return null;
}
