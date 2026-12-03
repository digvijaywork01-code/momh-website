"use client";

import React, { useEffect, useRef } from "react";
import { mayFollowPointer, useMotion } from "./motion";
import { OPENER_PARALLAX } from "./effects";
import { clamp, ease } from "./motesCore";

/*
 * The chapter opener's pointer parallax, as on Cartier's stone pages (user, 26 Oct: "add the
 * movement as in the Cartier website"). Measured on Cartier's Haryma (cartier-motion.mjs): the
 * packshot moves against the pointer, eased, and not at all by itself.
 *
 * Renders an empty marker. The picture layer ([data-mc-parallax]: the photo, its mirrored
 * stone and the drawing's canvas, so the drawing stays in place on the photo) moves up to
 * OPENER_PARALLAX.x px either way and y px up or down at 1440, scaled with the screen's width
 * as the hero's parallax is. While it moves it grows just enough (under 1%) that its vertical
 * shift never opens an edge (the side fills reach past the frame for the horizontal shift); at
 * rest it is back at exactly 0 and 1. The pointer is followed on the document, as the header
 * lies over the photo's top. Fine pointers only (reduced motion too plays it: motion.ts); off
 * with Save-Data or "Pause
 * motion" (HeroParallax's rules); and on a phone-width screen (a narrow window with a mouse), whose
 * pinned frame centres its picture with the same translate (SketchToFire LAYER_PHONE).
 */
export default function OpenerParallax() {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useMotion();
  const on = mayFollowPointer(motion) && !motion.phone;

  useEffect(() => {
    const frame = ref.current?.parentElement;
    const layer = frame?.querySelector<HTMLElement>("[data-mc-parallax]");
    if (!on || !frame || !layer) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    let last = 0;
    const write = () => {
      const w = frame.clientWidth || 1;
      const h = frame.clientHeight || 1;
      const k = Math.min(w, 2560) / 1440;
      // Against the pointer, and the growth that covers the vertical shift.
      const ox = -x * 2 * OPENER_PARALLAX.x * k;
      const oy = -y * 2 * OPENER_PARALLAX.y * k;
      const s = 1 + ((2 * Math.abs(oy)) / h) * 1.05;
      layer.style.translate = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
      layer.style.scale = s.toFixed(5);
    };
    const loop = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      x = ease(x, tx, dt, OPENER_PARALLAX.tau);
      y = ease(y, ty, dt, OPENER_PARALLAX.tau);
      if (Math.abs(x - tx) < 1e-4 && Math.abs(y - ty) < 1e-4) {
        x = tx;
        y = ty;
      }
      write();
      if (x !== tx || y !== ty) raf = requestAnimationFrame(loop);
      else last = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = frame.getBoundingClientRect();
      if (b.width === 0 || e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) {
        if (tx || ty) onLeave();
        return;
      }
      tx = clamp((e.clientX - b.left) / b.width - 0.5, -0.5, 0.5);
      ty = clamp((e.clientY - b.top) / b.height - 0.5, -0.5, 0.5);
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      layer.style.removeProperty("translate");
      layer.style.removeProperty("scale");
    };
  }, [on]);

  return <span ref={ref} hidden />;
}
