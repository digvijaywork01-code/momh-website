"use client";

import React, { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { OVERLAY_ID } from "./colourTransition";

/*
 * The overlay of the gemstone transition (colourTransition.ts), from the user's
 * gemstone-marble-transition-code.zip (24 Oct): overlay-and-plaque-snippet.html and
 * gemstone-transition.css, with their values unchanged. Kept in this block's own file
 * (block styles never go in globals.css): the fixed, simple parts as Tailwind, the
 * gradients and the filter as inline styles; the two looping keyframes (marble-flow,
 * highlight-flow) are played by colourTransition.ts with the same values while it runs.
 * Added on top (user, same day): a smoke layer, and the smoky mask that replaces the zip's
 * clip-path circle (both set by colourTransition.ts).
 *
 * Mounted once per page, client only, in a portal on <body>: fixed to the viewport, above
 * the header, and outside the block's own containers (a container or a transform on an
 * ancestor would pin a fixed element to that box instead of the screen). Hidden at rest:
 * visibility hidden and clipped to a circle of 0. aria-hidden; it never takes focus.
 */

// .gem-transition__colour
const COLOUR_BG = [
  "radial-gradient(ellipse at 72% 24%, var(--stone-colour, #d2c3b1) 0%, transparent 53%)",
  "radial-gradient(ellipse at 28% 70%, var(--gem-colour, #8e001a) 0%, transparent 55%)",
  "linear-gradient(125deg, var(--gem-colour, #8e001a) 5%, var(--blend-colour, #b96d69) 55%, var(--stone-colour, #d2c3b1) 100%)",
].join(", ");
// .gem-transition__marble
const MARBLE_BG = [
  "radial-gradient(ellipse at 30% 25%, rgba(255, 222, 204, .32), transparent 34%)",
  "radial-gradient(ellipse at 65% 62%, rgba(255, 238, 219, .28), transparent 30%)",
  "radial-gradient(ellipse at 45% 80%, rgba(52, 0, 12, .26), transparent 38%)",
].join(", ");
// .gem-transition__highlight
const HIGHLIGHT_BG = "linear-gradient(125deg, transparent 25%, rgba(255, 232, 206, .13) 43%, transparent 55%)";

// The three layers share .gem-transition__colour/__marble/__highlight's box: inset -5%, 110%.
const LAYER = "absolute -inset-[5%] h-[110%] w-[110%]";

const OVERLAY_STYLE: CSSProperties = {
  clipPath: "circle(0 at var(--origin-x, 50%) var(--origin-y, 50%))",
  opacity: 1,
  visibility: "hidden",
};

export default function GemTransitionOverlay() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  if (!host) return null;
  return createPortal(
    <>
      {/* .transition-defs: the marble's warp. */}
      <svg aria-hidden="true" focusable="false" className="absolute h-0 w-0 overflow-hidden">
        <filter id="marble-warp">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.025" numOctaves={2} seed={8} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={18} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      {/* .gem-transition (on an iPhone colourTransition.ts places it in the page while it plays, onPage) */}
      <div
        id={OVERLAY_ID}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[99999] overflow-hidden"
        style={OVERLAY_STYLE}
      >
        <div data-gem-layer="colour" className={LAYER} style={{ background: COLOUR_BG }} />
        {/* Added (user: "you didn't add the smoky effect"): drifting smoke, its image made
            and set by colourTransition.ts, softly blended over the gradient. */}
        <div
          data-gem-layer="smoke"
          className={LAYER}
          style={{ backgroundSize: "cover", backgroundPosition: "center", mixBlendMode: "soft-light", opacity: 0.9 }}
        />
        <div
          data-gem-layer="marble"
          className={LAYER}
          style={{ background: MARBLE_BG, filter: "url(#marble-warp)", opacity: 0.75, mixBlendMode: "soft-light" }}
        />
        <div data-gem-layer="highlight" className={LAYER} style={{ background: HIGHLIGHT_BG, opacity: 0.65 }} />
      </div>
    </>,
    host,
  );
}
