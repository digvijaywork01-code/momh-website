"use client";

import dynamic from "next/dynamic";
import { useMotion } from "./motion";

/*
 * The canvas islands, client only (ssr: false): they draw nothing a server could render,
 * and nothing of theirs is in the HTML, so without JavaScript the page is exactly the
 * static design. Imported only from inside the block, so they stay in the block's own
 * chunk (RenderBlocks loads the block itself through next/dynamic), and each is fetched
 * only when its switch (the block's `motes` box) is on.
 * Where the page's motion runs: laptops and desktops (motion.desktop), phones and upright iPads
 * (motion.phone) and iPads on their side (motion.wide). Until 1 Dec laptops and desktops only (user,
 * 24 Oct); the owner then asked for the bubbles on phones and iPads too, without a Pause button there
 * (1 Dec: "Yes, no Pause button"). Elsewhere (a mid-size mouse window) they are not mounted, so their
 * code is not even fetched. On a touch screen they do not lean to a pointer (finePointer) and draw at
 * the touch pixel-density cap (motesCore DPR_CAP.touch).
 */

const EnamelMotesCanvas = dynamic(() => import("./EnamelMotes"), { ssr: false });
const GroundMotesCanvas = dynamic(() => import("./GroundMotes"), { ssr: false });

const bubbles = (m: ReturnType<typeof useMotion>) => m.desktop || m.phone || m.wide;

export function EnamelMotes() {
  return bubbles(useMotion()) ? <EnamelMotesCanvas /> : null;
}

export function GroundMotes() {
  return bubbles(useMotion()) ? <GroundMotesCanvas /> : null;
}

/** Cartier's bokeh over the opener (photo and drawing) and the statement band (GroundMotes variant "paper"). */
export function PaperMotes() {
  return bubbles(useMotion()) ? <GroundMotesCanvas variant="paper" seed={23} /> : null;
}
