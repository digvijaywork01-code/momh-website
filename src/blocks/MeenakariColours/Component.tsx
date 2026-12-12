"use client";

import React from "react";
import { usePathname } from "next/navigation";
import type { MeenakariColoursBlock as MeenakariColoursData } from "@/payload-types";
import { toViewModel } from "@/components/meenakari/toViewModel";
import { PAGE_SLUG } from "@/components/meenakari/copy";
import HeroChooser from "@/components/meenakari/HeroChooser";
import ChapterStage from "@/components/meenakari/ChapterStage";
import FloatingBar from "@/components/meenakari/FloatingBar";
import FocusOnHash from "@/components/meenakari/FocusOnHash";
import TabletHeader from "@/components/meenakari/TabletHeader";
import GemTransitionOverlay from "@/components/meenakari/GemTransitionOverlay";
import HeroParallax from "@/components/meenakari/HeroParallax";
import PlaquePress from "@/components/meenakari/PlaquePress";
import TopStrip from "@/components/meenakari/TopStrip";
import { vars } from "@/components/meenakari/layout1440";

/*
 * Meenakari Colours (block meenakariColours): the Colour's Story page at /colours-story.
 * Loaded by RenderBlocks through next/dynamic, so only a page holding this block
 * downloads this code. Server-rendered like every block (RenderBlocks is a client
 * component), so it is synchronous, fetches nothing and reads no window state in render.
 *
 * It renders only on its own page. The block config already refuses to save it anywhere
 * but the Page "colours-story", but a draft Post or Campaign can still hold it (Payload
 * skips validation on drafts), and draft preview or Live Preview would render it there.
 * The pathname check is the same in the server render and in the browser.
 *
 * The root is w-full: [slug]'s <main> is a centring flex column, and an [container-type:inline-size] child
 * without its own width would shrink to 0 px (plan 5.2, width note).
 *
 * Two views, chosen by the URL hash (user, 23 Oct):
 * - no hash or #colours: the hero alone (a1);
 * - #<chapter>: that colour's page alone, from its opener to its footer (a2). The rule
 *   below hides the hero whenever the chapter stage holds the :target, so the grey
 *   plaster palette never shows above or below a colour view. CSS only, so it works
 *   without JavaScript; behind @supports, so a browser without :has() keeps the hero
 *   and shows the chosen chapter under it.
 * The top padding is the part of [slug]'s pull-up that the header does not cover
 * (layout1440), so whichever view shows starts on the page's first row.
 *
 * Effects (23 Oct, the user brought the Cartier-style effects into this build; values in
 * meenakari/effects.ts, all waiting on the designer, D9): the plaques' hover is CSS
 * (PlaqueLink), and a finger's press on a touch screen shows the same look (PlaquePress; owner,
 * 1 Dec); the prefetch and the gemstone transition (GemTransitionOverlay,
 * colourTransition) ride on FocusOnHash's click handling; the
 * pointer parallax is HeroParallax; the chapters' motion is ChapterMotion; the motes are
 * client-only canvas islands behind the block's `motes` box. Everything is an extra on top
 * of the static page: without JavaScript the page is the design (reduced motion plays the effects,
 * as Cartier: meenakari/motion.ts).
 */

// The page's faces, MOMH's own (user, 30 Nov, after the preview: "use the mix and keep capitals";
// the designer's Caseopia had no licence): Cormorant for the title and the display lines, through
// font-serif, and Gill Sans for the small labels, through font-sans, the pair MOMH sets its own
// pages in (tokens.css: --font-body; the Cormorant chain is --font-script's). The block's font
// classes read --font-sans and --font-serif (font-[family-name:var(...)]: MOMH's own font-sans and
// font-serif are fixed faces), so every class in the block picks them up. Inline, for this subtree
// only. The root carries the sans class too, so text with no font class inherits it. Faked bold
// and italic stay off here and those that want them turn them on (the small labels, "Fire").
const FACE_VARS = {
  "font-sans": "var(--font-body)",
  "font-serif": "'Cormorant', 'Cormorant Garamond', Georgia, serif",
};
const FACE = "font-[family-name:var(--font-sans)] [font-synthesis:none]";

// No top padding: MOMH's header is fixed over the page (on sunitashekhawat.com the page sat under a
// sticky header and was padded by the difference, HEADER_OVERLAP_*), so the block starts at the top.
const ROOT =
  "w-full " +
  "supports-[selector(:has(*))]:[&:has(>[data-mc-stage]>section:target)>[data-mc-hero]]:hidden";

export default function MeenakariColoursBlock({ block }: { block: MeenakariColoursData }) {
  const pathname = usePathname();
  if (pathname !== `/${PAGE_SLUG}`) return null;
  const vm = toViewModel(block);
  return (
    <div
      className={`${ROOT} ${FACE}`}
      style={vars(FACE_VARS)}
    >
      <HeroChooser vm={vm} />
      <ChapterStage vm={vm} />
      <FloatingBar />
      <FocusOnHash anchors={vm.chapters.map((c) => c.anchor)} />
      <TabletHeader anchors={vm.chapters.filter((c) => c.finished).map((c) => c.anchor)} allAnchors={vm.chapters.map((c) => c.anchor)} />
      <GemTransitionOverlay />
      <HeroParallax />
      <PlaquePress />
      <TopStrip />
    </div>
  );
}

/** For RenderBlocks, which spreads a block's fields as props. The /colours-story route renders
 *  the block itself; anywhere else the block renders nothing (the pathname check above). */
export function MeenakariColoursFromFields(fields: MeenakariColoursData) {
  return <MeenakariColoursBlock block={fields} />;
}
