import React, { type CSSProperties } from "react";
import SlotImage from "./SlotImage";
import type { PlaqueVM } from "./toViewModel";
import { GLOW_ON, NAMES_ON, PHONE_PLAQUE_SIZES, sizesFor } from "./layout1440";
import PlaqueBloom from "./PlaqueBloom";
import { COPY } from "./copy";

/*
 * One plaque. The link box IS the plaque box (its <li> sets the measured size), so the
 * measured gaps never change. At rest it is exactly what a1 and a2 draw: the cut-out with
 * its drop shadow, the spoken name, and a focus ring (2 px at a 4 px offset, in --ring:
 * cream on the plaster, the chapter ink in a footer).
 *
 * Hover and keyboard focus (effect 1, the same in a chapter footer, effect 9). Only where a device
 * can hover, so a tap never leaves a plaque stuck: Tailwind v3 (this site) does not guard group-hover:
 * as v4 does, so each one is written under [@media(hover:hover)], the query v4 uses:
 * - GLOW_ON: a strong pool of the colour's glowHex spreads on the ground around the plaque
 *   (PlaqueBloom, a canvas modelled on Cartier's hover: three noisy circles growing over
 *   about 0.8 s, a brighter forming edge, a slow ripple, a lean toward the pointer). It is
 *   painted before every plaque's art (the art is z-[1]), so it never lies over enamel.
 * - The plaque lifts 12 design px and scales to 1.06, its shadow grows deep and wide, and
 *   its enamel brightens a little. The other plaques in the row dim and soften (focus).
 * - A gloss sweeps once across the enamel as the hover starts (and snaps back unseen).
 * - NAMES_ON: the colour's names fade in under the plaque, as Cartier's "Discover {stone}".
 *   Absolute, inside the measured gap to the lockup (178 on the hero, 160.25 in a footer),
 *   so nothing moves; aria-hidden (the link already says the name).
 * Reduced motion: as for everyone (motion.ts).
 * Without JavaScript: the lift, shadow, brightening, dimming and names still work (CSS);
 * only the pool (canvas) is missing.
 * The focus ring sits on the lifting wrapper, so it moves with the plaque and is never
 * hidden behind it.
 *
 * A finger or a pen on a phone or an iPad (owner, 1 Dec: "show the laptop look first"; not on a
 * laptop's touchscreen, PlaquePress): PlaquePress sets data-mc-press="on" on the plaque while it is
 * pressed, and each hover class below has a group-data-[mc-press=on] twin written next to it, so the
 * touch look is the hover look: the pool (PlaqueBloom; there its box shows only while a press's pool
 * is drawn, BLOOM), lift, shadow, brightening, gloss, the names where the layout has them, the others
 * dimmed. The hover classes themselves are untouched, so a mouse or a trackpad sees exactly what it
 * did. "off" is the settle back after a press: 800 ms, quicker than the mouse's 1.8 s, so a tapped
 * plaque is flat again about 1.5 s after the finger landed (the mouse's slow return would leave a
 * quick tap looking stuck).
 * In the phone layout the names stay hidden (no room under a plaque) and the phone line names the
 * colour instead (PlaqueCycle).
 *
 * A plaque whose chapter is not live (no anchor) is drawn the same and shows the same
 * hover effects, but is not a link: an <a role="link" aria-disabled="true"> without href,
 * so it is not in the tab order, does nothing on click, and a screen reader names it as
 * unavailable. Under the pointer, or a finger's press on a phone or an iPad, "Coming soon" shows
 * across its face, at every size and in every row (SOON; owner, 10 Dec: "on other plaque write coming
 * soon as they were not designed yet", then "show coming soon on hover"), and the pointer shows the
 * hand over it as over the live plaque (owner, 10 Dec). Unlike the live plaque it does not lift or
 * grow on a hover or a press (LIFT_STILL; owner, 10 Dec).
 */

type Props = {
  plaque: PlaqueVM;
  /** Design width of this plaque's rim box, for `sizes`. */
  width: number;
  /** false: a plain image (D13 says no footer links). */
  linked: boolean;
  /** The chapter this footer belongs to (aria-current). */
  current?: boolean;
  /** `sizes` below 1024 (the hero's phone column draws larger plaques than the footer row). */
  phoneSizes?: string;
  /** A `sizes` entry (media condition and length) put first: the footer row's bigger plaques on a tablet held upright. */
  tabletSizes?: string;
};

// Hover in at 600 ms with a quick ease-out; back out slowly at 1800 ms with an even ease-in-out
// (user, 23 Oct). Each transition's base duration and easing apply when the pointer leaves,
// its group-hover ones when it arrives.
const HOVER_EASE =
  "[transition-timing-function:cubic-bezier(.45,0,.25,1)] [@media(hover:hover)]:group-hover:[transition-timing-function:cubic-bezier(.33,1,.68,1)] group-focus-visible:[transition-timing-function:cubic-bezier(.33,1,.68,1)] " +
  "group-data-[mc-press=on]:[transition-timing-function:cubic-bezier(.33,1,.68,1)]";
// A press (PlaquePress) comes in at the hover's speed and settles back in 800 ms (PRESS_SETTLE_MS),
// on the pressed plaque's own layers. Written out in each constant below, as Tailwind needs.

// The image wrapper, tight to the gold rim. `block`, so there is no line box under the image.
// (A glazed-glass treatment was tried on 23 Oct and removed at the user's request.)
const BOX = "relative block size-full";
// The enamel brightens a little under the pointer (Cartier lifts the gem up to x1.4).
const ART_IMG =
  `block size-full object-contain transition-[filter] [transition-duration:1800ms] [@media(hover:hover)]:group-hover:[transition-duration:600ms] group-focus-visible:[transition-duration:600ms] ${HOVER_EASE} ` +
  "[@media(hover:hover)]:group-hover:brightness-[1.12] [@media(hover:hover)]:group-hover:saturate-[1.1] group-focus-visible:brightness-[1.12] " +
  "group-data-[mc-press=on]:[transition-duration:600ms] group-data-[mc-press=off]:[transition-duration:800ms] group-data-[mc-press=on]:brightness-[1.12] group-data-[mc-press=on]:saturate-[1.1]";
// The plaque's shadow on the ground, its own element (z-0) so the colour light cast under
// the plaque (SPILL) can lie over it, as in the reference. At rest the drop shadow estimate
// (D4); hovered (user, 23 Oct: "increase the shadow"), deep and wide plus a contact shadow.
const SHADOW =
  `pointer-events-none absolute inset-[3%] z-0 transition-[box-shadow] [transition-duration:1800ms] [@media(hover:hover)]:group-hover:[transition-duration:600ms] group-focus-visible:[transition-duration:600ms] ${HOVER_EASE} ` +
  "[box-shadow:calc(var(--mc-sx)*var(--mc-r))_calc(var(--mc-sy)*var(--mc-r))_calc(var(--mc-sb)*var(--mc-r))_var(--mc-sc)] " +
  "[@media(hover:hover)]:group-hover:[box-shadow:0_calc(34*var(--mc-r))_calc(30*var(--mc-r))_rgb(0_0_0/0.62),0_calc(12*var(--mc-r))_calc(10*var(--mc-r))_rgb(0_0_0/0.45)] " +
  "group-focus-visible:[box-shadow:0_calc(34*var(--mc-r))_calc(30*var(--mc-r))_rgb(0_0_0/0.62),0_calc(12*var(--mc-r))_calc(10*var(--mc-r))_rgb(0_0_0/0.45)] " +
  "group-data-[mc-press=on]:[transition-duration:600ms] group-data-[mc-press=off]:[transition-duration:800ms] " +
  "group-data-[mc-press=on]:[box-shadow:0_calc(34*var(--mc-r))_calc(30*var(--mc-r))_rgb(0_0_0/0.62),0_calc(12*var(--mc-r))_calc(10*var(--mc-r))_rgb(0_0_0/0.45)]";

// Above every bloom (z-[1]); lifts on hover and focus; carries the focus ring.
// While one plaque in a row is hovered, the others dim and soften slightly, so the eye
// goes to the hovered one (our version of Cartier's focus blur). The media query is written out, as
// on every hover rule here: a tap leaves :hover set on a touch screen, and must not leave the others
// dimmed.
// A press dims the others the same way (PlaquePress). The whole row then takes the press's timing:
// in at the hover's 600 ms and its quick easing (a press lasts about half a second, and the mouse's
// 1.8 s for the others would barely start), and back in 800 ms while a plaque settles ("off").
const DIM =
  "[@media(hover:hover)]:[ul:has([data-plaque-hover]:hover)_[data-plaque-hover]:not(:hover)_&]:brightness-[0.82] " +
  "[@media(hover:hover)]:[ul:has([data-plaque-hover]:hover)_[data-plaque-hover]:not(:hover)_&]:blur-[0.6px] " +
  "[ul:has([data-mc-press=on])_[data-plaque-hover]:not([data-mc-press=on])_&]:brightness-[0.82] " +
  "[ul:has([data-mc-press=on])_[data-plaque-hover]:not([data-mc-press=on])_&]:blur-[0.6px] " +
  "[ul:has([data-mc-press=on])_&]:[transition-duration:600ms] [ul:has([data-mc-press=on])_&]:[transition-timing-function:cubic-bezier(.33,1,.68,1)] " +
  "[ul:has([data-mc-press=off])_&]:[transition-duration:800ms]";
const LIFT = "relative z-[1] block size-full";
const LIFT_LIVE =
  `${LIFT} ${DIM} transition-[transform,filter] [transition-duration:1800ms] [@media(hover:hover)]:group-hover:[transition-duration:600ms] group-focus-visible:[transition-duration:600ms] ${HOVER_EASE} ` +
  "[@media(hover:hover)]:group-hover:-translate-y-[calc(12*var(--mc-r))] [@media(hover:hover)]:group-hover:scale-[1.06] " +
  "group-focus-visible:-translate-y-[calc(12*var(--mc-r))] group-focus-visible:scale-[1.06] " +
  "group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-[var(--ring)] " +
  "group-data-[mc-press=on]:[transition-duration:600ms] group-data-[mc-press=off]:[transition-duration:800ms] " +
  "group-data-[mc-press=on]:-translate-y-[calc(12*var(--mc-r))] group-data-[mc-press=on]:scale-[1.06]";
// A plaque whose chapter is not live yet does not move on a hover or a press (owner, 10 Dec: "The border
// is still moving on hover above and bottom"): no lift and no growth, so its rim stays put; the colour pool,
// the shadow, the brightening, the gloss, its names and the dimming of the others are as on the live one.
const LIFT_STILL =
  `${LIFT} ${DIM} transition-[filter] [transition-duration:1800ms] [@media(hover:hover)]:group-hover:[transition-duration:600ms] ${HOVER_EASE} ` +
  "group-data-[mc-press=on]:[transition-duration:600ms] group-data-[mc-press=off]:[transition-duration:800ms]";
// The bloom: a canvas pool of the colour behind the plaque (PlaqueBloom), under every art.
// For the pointer's hover, laptops and desktops only (DESKTOP_QUERY; user, 23 and 24 Oct: no hover
// effect on phones and iPads). Elsewhere (phones, iPads: owner, 1 Dec) the box is shown only while a
// finger's press draws its pool: PlaqueBloom sets data-mc-pool on it from the press until the pool has
// gone. At rest it stays display:none, as before: a blank pool box laid out at rest changed how an
// iPad with a trackpad drew the plaques after a hover (review 1 Dec, F1). The section clips it.
const BLOOM =
  "pointer-events-none absolute inset-0 z-0 hidden [@media(hover:hover)_and_(pointer:fine)_and_(min-width:1024px)]:block " +
  "data-[mc-pool]:block";

// A gloss band, off the plaque at rest; it crosses once as the hover starts.
// A press sweeps it in 550 ms instead of 1400, so it has crossed before a quick tap lets go (650 ms):
// let go mid-sweep, the band would snap off the enamel.
const GLOSS =
  "pointer-events-none absolute inset-0 mix-blend-screen bg-no-repeat " +
  "[background-image:linear-gradient(112deg,transparent_38%,rgb(255_250_240/0.36)_50%,transparent_62%)] " +
  "[background-size:300%_100%] [background-position:100%_0] [transition:background-position_0s] " +
  "[@media(hover:hover)]:group-hover:[background-position:0%_0] " +
  "[@media(hover:hover)]:group-hover:[transition:background-position_1400ms_cubic-bezier(.45,.05,.25,1)] " +
  "group-focus-visible:[background-position:0%_0] " +
  "group-focus-visible:[transition:background-position_1400ms_cubic-bezier(.45,.05,.25,1)] " +
  "group-data-[mc-press=on]:[background-position:0%_0] " +
  "group-data-[mc-press=on]:[transition:background-position_550ms_cubic-bezier(.45,.05,.25,1)]";

// The plaque's own colour, cast as light on the ground just below it (the reference image:
// each plaque throws a soft pool of its colour under it). At rest, behind every plaque's art,
// in the chapter's glowHex; screen-blended, so it only lightens the ground. Laptops and
// desktops only (user, 24 Oct): the media query is motion.ts DESKTOP_QUERY.
const SPILL =
  "pointer-events-none absolute inset-x-[-16%] top-[88%] z-0 h-[78%] mix-blend-screen blur-[calc(4*var(--mc-r))] " +
  "hidden [@media(hover:hover)_and_(pointer:fine)_and_(min-width:1024px)]:block";
const SPILL_BG = [
  "radial-gradient(34% 16% at 50% 3%, var(--spill) 0%, color-mix(in srgb, var(--spill) 60%, transparent) 55%, transparent 100%)",
  "radial-gradient(46% 40% at 50% 4%, var(--spill) 0%, color-mix(in srgb, var(--spill) 55%, transparent) 30%, color-mix(in srgb, var(--spill) 18%, transparent) 62%, transparent 100%)",
].join(", ");

// The names, under the plaque. Sizes are stand-ins (D12); the gap below the row holds them.
// Hidden below 1024, and on a touch screen held upright up to 1366 (the phone design there too,
// layout1440): there is no room under a plaque in that column, and the hero's phone line
// (PlaqueCycle) names the colour instead, as Cartier's phone page does, for a press too. A touch
// screen in the laptop layout (an iPad on its side) shows them under the plaque on a press.
const NAME =
  "pointer-events-none absolute left-1/2 top-full z-[1] [@media(max-width:1023.98px)]:hidden [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:hidden mt-[max(4px,calc(16*var(--mc-r)))] " +
  "-translate-x-1/2 translate-y-[calc(6*var(--mc-r))] whitespace-nowrap text-center text-[color:var(--ring)] " +
  `opacity-0 transition-[opacity,transform] [transition-duration:1000ms] [@media(hover:hover)]:group-hover:[transition-duration:800ms] group-focus-visible:[transition-duration:800ms] ${HOVER_EASE} ` +
  "[@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 " +
  "group-data-[mc-press=on]:[transition-duration:800ms] group-data-[mc-press=off]:[transition-duration:800ms] group-data-[mc-press=on]:translate-y-0 group-data-[mc-press=on]:opacity-100";
// Larger (user, 1 Nov: "increase the plaque name text in the main page and in the colour page"):
// 20 and 26 design px of the row (were 14 and 18), at least 13 and 15 px, so the hero's smaller row
// reads too (it was at its 10 px floor).
// Thickened and slanted (user, 3 Nov, when the face was Caseopia, one upright weight: "thicken all
// small labels and slant Pigeon's red"). The browser's own thickening grows with the size, so at label
// sizes it barely shows (user, 3 Nov, again: "why is it not bold"): the 0.4 px stroke does the work.
const NAME_LOCAL =
  "block font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.4px_currentColor] text-[length:max(13px,calc(20*var(--mc-r)))] uppercase leading-[1.2] tracking-[0.22em]";
const NAME_ENGLISH =
  "mt-[max(3px,calc(7*var(--mc-r)))] block font-[family-name:var(--font-serif)] font-semibold [font-synthesis:weight_style] [-webkit-text-stroke:0.4px_currentColor] text-[length:max(15px,calc(26*var(--mc-r)))] italic uppercase leading-[1.2]";

// On touch screens a long press opens nothing on a plaque (owner, 1 Dec): no callout or link preview
// (iOS), no text selection, no drag of the link or its picture; and no tap highlight over the press
// look. Android's long-press menu is refused in PlaquePress. Touch screens only (hover: none).
const TOUCH =
  "[@media(hover:none)]:[-webkit-touch-callout:none] [@media(hover:none)]:select-none [@media(hover:none)]:[-webkit-tap-highlight-color:transparent] " +
  "[@media(hover:none)]:[-webkit-user-drag:none] [@media(hover:none)]:[&_img]:[-webkit-user-drag:none]";
const LINK = `group relative block size-full rounded-none outline-none ${TOUCH}`;
// Not live: no ring (it cannot take focus); the hover and press looks only. The pointer shows the
// hand over it, as over the live plaque (owner, 10 Dec: "on plaque hover make the pointer as cursor").
const INERT = `relative block size-full cursor-pointer ${TOUCH}`;

// "Coming soon" on a plaque whose chapter is not live yet: the words alone, centred on the enamel,
// in the names' face and spacing, no band behind them (owner, 10 Dec: "remove bg and just show text").
// It stays still while the plaque lifts and grows under it (soonEl). Sized in the row's
// design px like the names: 16 at 1440, never under 9 px; on the phone row's small plaques it wraps to
// two lines (balanced). aria-hidden: the plaque's own name already says it.
// Shown on hover only (owner, 10 Dec: "show coming soon on hover"), fading in and out with the names'
// timing; on a phone or an iPad, while a finger presses the plaque (the press is the hover look there).
// Above the plaque (z-[1]) and its names, centred on it; the plaque does not move (LIFT_STILL), so
// neither do the words.
const SOON =
  "pointer-events-none absolute inset-x-[7%] top-1/2 z-[2] flex -translate-y-1/2 items-center justify-center " +
  `opacity-0 transition-opacity [transition-duration:1000ms] [@media(hover:hover)]:group-hover:[transition-duration:600ms] ${HOVER_EASE} ` +
  "[@media(hover:hover)]:group-hover:opacity-100 " +
  "group-data-[mc-press=on]:[transition-duration:600ms] group-data-[mc-press=off]:[transition-duration:800ms] group-data-[mc-press=on]:opacity-100";
const SOON_TEXT =
  "block pl-[0.22em] text-center font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.3px_currentColor] " +
  // One colour on every enamel (owner, 10 Dec: "keep one text colour either white or black", then
  // "Black is not looking on green choose white text", then "Add black border and white text"): the
  // palette's cream, each letter outlined in its charcoal, 0.5 px all round (eight hard shadows, which
  // every browser draws outside the letter; a text stroke would eat into it). Halved from 1 px (owner,
  // 10 Dec: "Reduce the weight of black border"). Without the outline the words do not show on the
  // ivory (checked 10 Dec, 1440 at 2x).
  "text-[length:max(9px,calc(16*var(--mc-r)))] uppercase leading-[1.25] tracking-[0.22em] text-[#F7F4EF] [text-wrap:balance] " +
  "[text-shadow:-0.5px_-0.5px_0_#1E1E1E,0_-0.5px_0_#1E1E1E,0.5px_-0.5px_0_#1E1E1E,0.5px_0_0_#1E1E1E,0.5px_0.5px_0_#1E1E1E,0_0.5px_0_#1E1E1E,-0.5px_0.5px_0_#1E1E1E,-0.5px_0_0_#1E1E1E]";

export default function PlaqueLink({ plaque: c, width, linked, current = false, phoneSizes = PHONE_PLAQUE_SIZES, tabletSizes }: Props) {
  const live = linked && c.anchor !== null;
  // Hover effects show on every plaque in a linked row, live or not, so the row reads as
  // one set (user, 23 Oct); only a live plaque is a link, can take focus and opens a page.
  const hoverable = linked && (live || c.glow !== "");
  const glow = GLOW_ON && hoverable && c.glow !== "";
  // Its chapter is not live yet: "Coming soon" on it, linked row or not.
  const soon = c.anchor === null;
  const art = (
    <span data-plaque-box className={BOX}>
      {c.plaque && (
        <SlotImage
          image={c.plaque}
          sizes={tabletSizes ? `${tabletSizes}, ${sizesFor(width, phoneSizes)}` : sizesFor(width, phoneSizes)}
          eager
          decorative
          className={hoverable ? ART_IMG : "block size-full object-contain"}
        />
      )}
      {hoverable && <span aria-hidden="true" className={GLOSS} />}
    </span>
  );
  // Outside the plaque's wrapper, so the words never take its filters (owner, 10 Dec: "Dont add any
  // effect on the border as the border is moving with the bg colour effect"): they only fade in and out.
  const soonEl = soon ? (
    <span aria-hidden="true" data-plaque-soon className={SOON}>
      <span className={SOON_TEXT}>{COPY.comingSoon}</span>
    </span>
  ) : null;
  const shadow = <span aria-hidden="true" className={SHADOW} />;
  // The colour light cast on the ground below the plaque (needs the colour's glowHex).
  const spill = c.glow ? (
    <span
      aria-hidden="true"
      className={SPILL}
      style={{ "--spill": c.glow.slice(0, 7), backgroundImage: SPILL_BG } as CSSProperties}
    />
  ) : null;
  const name = (
    <>
      <span lang="hi-Latn">{c.localName}</span>
      {c.englishName ? `, ${c.englishName}` : ""}
    </>
  );
  const effects = (
    <>
      {shadow}
      {spill}
      {glow && (
        <span aria-hidden="true" className={BLOOM}>
          <PlaqueBloom colour={c.glow} seed={c.slot + 1} />
        </span>
      )}
      <span className={live ? LIFT_LIVE : LIFT_STILL}>{art}</span>
      {NAMES_ON && (
        <span aria-hidden="true" className={NAME}>
          <span lang="hi-Latn" className={NAME_LOCAL}>
            {c.localName}
          </span>
          {c.englishName && <span className={NAME_ENGLISH}>{c.englishName}</span>}
        </span>
      )}
    </>
  );

  if (!linked) {
    return (
      <span className="relative block size-full">
        {shadow}
        {spill}
        <span className={LIFT}>{art}</span>
      </span>
    );
  }
  if (!live) {
    // Not live yet: drawn and hoverable, but not a link (no href, not in the tab order).
    return (
      <a
        role="link"
        aria-disabled="true"
        data-plaque-inert
        data-plaque-hover={hoverable ? "" : undefined}
        data-name={c.localName}
        data-motes-target={hoverable ? "" : undefined}
        data-glow={c.glow ? c.glow.slice(0, 7) : undefined}
        className={`${INERT} group`}
      >
        <span className="sr-only">
          {name}, {COPY.comingSoon.toLowerCase()}
        </span>
        {hoverable ? (
          effects
        ) : (
          <>
            {shadow}
            {spill}
            <span className={LIFT}>{art}</span>
          </>
        )}
        {soonEl}
      </a>
    );
  }
  return (
    <a
      href={`#${c.anchor}`}
      data-plaque-link={c.anchor}
      data-plaque-hover=""
      data-name={c.localName}
      data-motes-target
      data-glow={c.glow ? c.glow.slice(0, 7) : undefined}
      data-gem={c.gem || undefined}
      aria-current={current ? "true" : undefined}
      className={LINK}
    >
      <span className="sr-only">{name}</span>
      {effects}
    </a>
  );
}
