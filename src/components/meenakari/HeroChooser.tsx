import React from "react";
import Lockup from "./Lockup";
import PlaqueRow from "./PlaqueRow";
import SlotImage from "./SlotImage";
import type { MeenakariVM } from "./toViewModel";
import {
  FULL_BLEED_SIZES,
  HERO,
  HERO_LOCKUP_COLOUR,
  HERO_RING,
  PLASTER_AVERAGE,
  sectionVars,
  vars,
} from "./layout1440";
import { COPY, HERO_ID } from "./copy";
import { EnamelMotes } from "./islands";
import PauseMotion from "./PauseMotion";
import PlaqueCycle from "./PlaqueCycle";

/*
 * The hero, a1: four plaques on dark plaster above the lockup, painted at once from the
 * server HTML. No loader, no hint line, no names, no hover state (none is drawn).
 * It is the whole page on arrival (no hash, or #colours). Once a colour is chosen the
 * block root hides it completely (MeenakariColoursBlock), so the plaster never shows
 * inside a colour view.
 *
 * Layers (the section is `relative isolate`, so nothing here paints over the z-30 header):
 *   plaster picture z-0, decorative; the motes canvas z-[1] (only with the block's `motes`
 *   box on, client only); the frame with the H1 and the plaque links z-[2]; the "Pause
 *   motion" button z-[3], where the plaster is empty (PAUSE).
 *
 * Effects (23 Oct): the hover bloom, lift, gloss and names are the plaques' own CSS
 * (PlaqueLink). Pointer parallax: HeroParallax writes --mc-px / --mc-py (0 at rest) on the
 * stage, and the row moves up to 8 design px against the pointer, the plaster and the
 * lockup up to 4. At rest every translate is 0 and the plaster's scale 1, so the hero is
 * a1 exactly; the section clips, so a moving edge never widens the page.
 *
 * The hero is one screen tall at every width (user, 23 Oct; this answers D11). From 1024
 * the 1440 x 1080 frame is scaled to fit the window in both directions and centred, and
 * is placed inside by the a1 measurements in design px (--mc-u, here the fitted unit).
 * Above 2560 wide it stops growing. Below 1024 (interim, D7): below the 104 px see-through
 * header one row of plaques, then the lockup, centred in the screen. The plaster covers
 * the whole hero at every size (a texture, so covering it is not a crop of the artwork).
 *
 * DOM order is plaster, H1, nav, so screen readers meet the heading first; on phones the
 * row is drawn first (order-first), as the interim layout puts it.
 */

// The section starts on the page's first row: the block root pads away the part of
// [slug]'s pull-up that the header does not cover (layout1440 HEADER_OVERLAP_*).
const SECTION = "[container-type:inline-size] relative isolate w-full overflow-clip bg-[var(--mc-plaster)]";
// One screen tall at every width (user, 23 Oct: "the image should cover the complete window
// height instead of overflowing or being cut at the bottom, in all resolutions").
// From 1024 the stage is a size container. a1 draws the site header over its top 170 px and
// places the plaques and lockup in the 910 px band below it (170 to 1080). The real header
// does not shrink on a short window (#208 even grows it on a wide one: --mc-hdr below), so
// the design px is fitted to the band the header actually leaves: the largest unit for
// which the 1440 x 910 band fits under the header and the 1440 width fits the window,
// capped at 2560 / 1440. The frame's y = 170 then sits on the header's bottom edge, so the
// space between the menu links and the plaques keeps a1's proportion at every window shape
// (user, 23 Oct: "there is little space between the links and the palettes"). A window
// taller than the band needs is centred below the header.
// The numbers below are literal in the classes (Tailwind only builds classes it finds
// written out): 1440 design width, 170 the header band, 910 = 1080 - 170 the band below it.
// (--mc-hero-h: in Safari on an iPhone, from iOS 26, the page shows under the floating bar down to the
// screen's bottom edge, past 100svh, and the footer showed there; user, 12 Dec, video from an iPhone. There
// the plaster is taller, page.tsx; the plaques and the title keep to the first 100svh, FRAME.)
const STAGE =
  "relative w-full min-h-[var(--mc-hero-h,100svh)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[100svh] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[container-type:size] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[--mc-hdr:clamp(170px,calc(100vw*170/1440),302.22px)] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[--mc-u:min(calc(100cqw/1440),calc((100cqh-var(--mc-hdr))/910),calc(2560px/1440))]";
// Parallax (HeroParallax): N design px at the pointer's edge is var(--mc-px) * -2N * --mc-u.
const LEAN_WALL =
  "[translate:calc(var(--mc-px,0)*-8*var(--mc-u))_calc(var(--mc-py,0)*-8*var(--mc-u))]";
const LEAN_ROW =
  "[translate:calc(var(--mc-px,0)*-16*var(--mc-u))_calc(var(--mc-py,0)*-16*var(--mc-u))]";
// The plaster is a texture, not jewellery: it covers the whole screen (cover), so no band of
// plain colour shows beside or below the composition on any window shape. (--mc-ground-h: on an iPhone its
// height is the same whether or not the browser's bar floats, page.tsx; what is past the screen is clipped.)
const PLASTER =
  "pointer-events-none absolute inset-0 z-0 block h-[max(100%,var(--mc-ground-h,0px))] w-full object-cover " +
  `${LEAN_WALL} [scale:var(--mc-gs,1)]`;
// Phones (user, 23 Oct: "make it like Cartier's mobile view, the gems placed vertically"):
// the plaques in one vertical column centred in the space under the header, then the
// "Choose a colour" line and the title at the foot of the screen, as Cartier's phone page.
// --mc-pside is the plaque size that fits four plaques, the line and the title in one
// screen (about 114 px at 390 x 844), within 64 to 150 px and never wider than 36% of it.
// From 1024: the 1440 x 1080 frame at the fitted design px, its y = 170 on the header's
// bottom edge, the band below centred in what the header leaves.
const FRAME =
  "relative z-[2] flex min-h-[100svh] w-full flex-col items-center justify-start " +
  "[--mc-pside:clamp(64px,min(36cqw,calc((100svh-330px)/4.5)),150px)] " +
  "pt-[var(--mc-p-hero-top)] pb-[var(--mc-p-hero-bottom)] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-1/2 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:block lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:min-h-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:w-[calc(1440*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:-translate-x-1/2 " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--mc-hdr)-170*var(--mc-u)+max(0px,(100cqh-var(--mc-hdr)-910*var(--mc-u))/2))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:aspect-[var(--mc-hero-ar)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:p-0";
const NAV =
  "relative order-first w-full [@media(max-width:1023.98px)]:flex [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:flex [@media(max-width:1023.98px)]:flex-1 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:flex-1 [@media(max-width:1023.98px)]:items-center [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:items-center [@media(max-width:1023.98px)]:justify-center [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:justify-center [@media(max-width:1023.98px)]:py-6 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:py-6 " +
  `lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-0 ${LEAN_ROW}`;
// The phone line above the title (lg:hidden: from 1024 each plaque shows its name on hover, or under a finger's
// press on a touch screen; it stays on a touch screen held upright up to 1366, which has the phone design,
// layout1440). It names the hovered or pressed plaque (PlaqueCycle).
const LINE =
  "order-2 mb-3 font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.4px_currentColor] text-[12px] uppercase leading-none tracking-[0.2em] text-[color:var(--ring)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:hidden";
// "Pause motion" where nothing is drawn and it is on screen on arrival: on phones in the
// hero's bottom padding (bottom left); from 1024 at the top left, 16 px under the header
// (170 px up to 1440, #208's clamp above), left of the plaque row (x 201.25), above it (330.75).
const PAUSE =
  "absolute bottom-3 left-[var(--mc-p-side)] z-[3] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:bottom-auto lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-[calc(32*var(--mc-u))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(clamp(170px,calc(100vw*170/1440),302.22px)+16px)]";

export default function HeroChooser({ vm }: { vm: MeenakariVM }) {
  return (
    <section
      id={HERO_ID}
      data-mc-hero
      className={SECTION}
      style={{
        ...sectionVars(),
        ...vars({
          "mc-plaster": PLASTER_AVERAGE,
          "mc-hero-ar": `${HERO.frame.w} / ${HERO.frame.h}`,
          ring: HERO_RING,
        }),
      }}
    >
      <div data-mc-hero-stage className={STAGE}>
        {vm.ground && (
          <SlotImage image={vm.ground} sizes={FULL_BLEED_SIZES} eager highPriority decorative className={PLASTER} />
        )}
        {vm.motes && <EnamelMotes />}
        <div className={FRAME}>
          <Lockup
            heading={vm.heading}
            x={HERO.lockup.x}
            y={HERO.lockup.y}
            colour={HERO_LOCKUP_COLOUR}
            variant="h1"
            className={`[@media(max-width:1023.98px)]:order-3 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:order-3 ${LEAN_WALL}`}
          />
          {vm.plaques.length > 0 && (
            <nav aria-label={COPY.heroNav} className={NAV}>
              <PlaqueRow plaques={vm.plaques} top={HERO.rowTop} size={HERO.plaqueSize} linked column />
            </nav>
          )}
          {vm.plaques.length > 0 && <PlaqueCycle className={LINE} />}
        </div>
        {vm.motes && <PauseMotion className={PAUSE} />}
      </div>
    </section>
  );
}
