"use client";

import dynamic from "next/dynamic";
import { useMotion } from "./motion";

/*
 * The canvas islands, client only (ssr: false): they draw nothing a server could render,
 * and nothing of theirs is in the HTML, so without JavaScript the page is exactly the
 * static design. Imported only from inside the block, so they stay in the block's own
 * chunk (RenderBlocks loads the block itself through next/dynamic), and each is fetched
 * only when its switch (the block's `motes` box) is on.
 * The motes are for laptops and desktops only (user, 24 Oct): on phones and iPads they are
 * not mounted, so their code is not even fetched there (motion.desktop).
 */

const EnamelMotesCanvas = dynamic(() => import("./EnamelMotes"), { ssr: false });
const GroundMotesCanvas = dynamic(() => import("./GroundMotes"), { ssr: false });

export function EnamelMotes() {
  return useMotion().desktop ? <EnamelMotesCanvas /> : null;
}

export function GroundMotes() {
  return useMotion().desktop ? <GroundMotesCanvas /> : null;
}

/** Cartier's bokeh over the opener (photo and drawing) and the statement band (GroundMotes variant "paper"). */
export function PaperMotes() {
  return useMotion().desktop ? <GroundMotesCanvas variant="paper" seed={23} /> : null;
}
