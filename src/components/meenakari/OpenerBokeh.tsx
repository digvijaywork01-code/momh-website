"use client";

import React, { useEffect, useRef, useState } from "react";
import { mayMoveAmbient, useMotion } from "./motion";

/*
 * Two soft bokeh discs at the right edge of the opener (effect 5), our version of the
 * pair Cartier lays over its packshot. Generated here as CSS gradients (no image), very
 * faint, screen-blended onto the photo. They breathe slowly (about 5.7 s, out of phase)
 * and drift a few px over about 20 s, with the Web Animations API (no @keyframes).
 *
 * Client only: nothing renders on the server or without JavaScript, so the opener is
 * exactly a4 there. Laptops and desktops, and since 1 Dec phones and iPads too (owner, 1 Dec:
 * bubbles there, "Yes, no Pause button"; until then laptops only, user, 24 Oct). Phones and iPads
 * still have no "Pause motion" button. Save-Data and "Pause motion": the discs hold still
 * (reduced motion: as for everyone, motion.ts, as Cartier).
 * Off-screen or in a hidden tab the browser does not paint them; the animations are also
 * paused while the opener is off-screen.
 */

// A defocused disc: flat body, a brighter rim, a soft edge. Warm white, as light on plaster.
const DISC =
  "radial-gradient(closest-side, rgb(255 247 232 / 0.5) 0%, rgb(255 247 232 / 0.46) 60%, " +
  "rgb(255 250 240 / 0.8) 81%, rgb(255 247 232 / 0.22) 92%, transparent 100%)";

const DISCS = [
  // left %, top %, width % of the opener's width; breathing opacity `from` -> `to` (the second
  // disc runs the other way, so they are out of phase); drift px; drift period in seconds.
  // Half the 23 Oct strength (user, 27 Oct: "reduce the opacity of the bubbles on the coloured
  // image"; was 0.1 to 0.24 and 0.2 to 0.08).
  { left: 79, top: 4, size: 36, from: 0.05, to: 0.12, dx: -14, dy: 18, drift: 19 },
  { left: 87, top: 50, size: 21, from: 0.1, to: 0.04, dx: 12, dy: -10, drift: 23 },
] as const;
const BREATH = 5.7;

export default function OpenerBokeh() {
  const motion = useMotion();
  const moving = mayMoveAmbient(motion);
  const [shown, setShown] = useState(false);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (motion.ready) setShown(true);
  }, [motion.ready]);

  const on = shown && (motion.desktop || motion.phone || motion.wide);

  useEffect(() => {
    const els = refs.current.filter((e): e is HTMLSpanElement => !!e);
    if (!on || els.length === 0) return;
    const anims: Animation[] = [];
    els.forEach((el, i) => {
      const d = DISCS[i];
      const mid = (d.from + d.to) / 2;
      // Arrive gently, then breathe (after the arrival, so it does not override it) and drift.
      anims.push(
        el.animate([{ opacity: 0 }, { opacity: moving ? d.from : mid }], {
          duration: 2000,
          fill: "forwards",
        }),
      );
      if (!moving) return;
      anims.push(
        el.animate([{ opacity: d.from }, { opacity: d.to }], {
          duration: (BREATH / 2) * 1000,
          delay: 2000,
          direction: "alternate",
          iterations: Infinity,
          easing: "ease-in-out",
        }),
        el.animate([{ translate: "0 0" }, { translate: `${d.dx}px ${d.dy}px` }], {
          duration: d.drift * 1000,
          direction: "alternate",
          iterations: Infinity,
          easing: "ease-in-out",
        }),
      );
    });
    const host = els[0].parentElement;
    const io = host
      ? new IntersectionObserver(([e]) => anims.forEach((a) => (e.isIntersecting ? a.play() : a.pause())))
      : null;
    if (host) io?.observe(host);
    return () => {
      io?.disconnect();
      anims.forEach((a) => a.cancel());
    };
  }, [on, moving]);

  if (!on) return null;
  return (
    <>
      {DISCS.map((d, i) => (
        <span
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          aria-hidden="true"
          className="pointer-events-none absolute aspect-square opacity-0 mix-blend-screen"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: `${d.size}%`, backgroundImage: DISC }}
        />
      ))}
    </>
  );
}
