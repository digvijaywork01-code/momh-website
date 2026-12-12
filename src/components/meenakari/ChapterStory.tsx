import React from "react";
import Words from "./Words";
import type { ChapterVM } from "./toViewModel";
import { draftFor } from "./storyDraft";
import InkWash from "./InkWash";
import { STORY, vars } from "./layout1440";

/*
 * The chapter's opening statement, as Cartier's stone pages open their story (the user's
 * Cartier screenshots, 26 Oct; wf-content/cartier-study): S1 (StoryOpening) right after the
 * drawing, on the drawing's own paper, the piece's name in spaced capitals over a large serif
 * statement. The drawing's last rows settle into this paper (OpenerReveal's shader), so the
 * join shows no edge.
 * (The making and colour parts that followed D's closing line were removed on 28 Oct, user:
 * "after these remove the images or content as it's not in the design"; a copy is in
 * ssj-meenakari-colours-plan/backups/2026-10-28-before-removing-story.)
 *
 * TEMPORARY (user, 26 Oct): the words are storyDraft.ts until the designers send the content;
 * the layout values are interim (layout1440 STORY), as no artboard draws this part yet. A
 * chapter with no draft shows none of it.
 *
 * From 1024 it is placed in design px (--mc-u); below 1024 the interim one-column stack.
 * Effects: ChapterScrub on laptops and desktops (data-mc-scrub), ChapterMotion's timed reveals
 * elsewhere (data-mc-reveal). At rest, and without JavaScript, everything shows.
 */

type Props = { chapter: ChapterVM };

// A statement: the name over the sentence, centred. The wrapper hangs back and leans with the
// pointer; the words of each come into focus with the scroll, and each line fades out before it
// reaches the header's logo (ChapterScrub "fade"); on a phone line by line as each comes up to the logo,
// gone as it touches it (data-mc-phone-fade, SCRUB.phoneEdge), once the ink has turned them white
// (InkWash, INK_WASH.phone).
const STATEMENT_BOX = "relative z-[1] w-full px-[var(--mc-p-side)] text-center lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:px-0";
const LABEL =
  "m-0 font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.4px_currentColor] uppercase leading-[1.2] tracking-[0.14em] text-[length:13px] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:text-[length:calc(var(--ls)*var(--mc-u))]";
const STATEMENT =
  "m-0 mx-auto font-[family-name:var(--font-serif)] font-normal uppercase text-balance text-[length:clamp(28px,7.4cqw,40px)] leading-[1.12] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:max-w-[calc(var(--sw)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:text-[length:calc(var(--ss)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:leading-[calc(var(--sl)*var(--mc-u))]";
const LABEL_GAP = "mt-[24px] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:mt-[calc(var(--lg)*var(--mc-u))]";

// S1: its own band on the paper, in charcoal.
// As it scrolls up, the chapter's red spreads through it like ink (InkWash, Cartier's ink wash,
// under the statement and under the bubbles) and each word the ink has reached turns to the
// chapter's ink (data-washed on the word). At rest, and wherever the scroll effects do not run,
// it is paper. Where the drawing's reveal runs on a laptop, desktop or wide tablet (<html
// data-header-links>, OpenerReveal; on a landscape screen the opener pins meanwhile, SketchToFire PIN)
// it reaches 1px up over the frame's bottom (the drawing's own paper there), so the two edges never
// share a fractional pixel that lets the red ground through (review, 30 Oct: a red hairline at
// 125% display scaling). Nowhere else: with no drawing coming in, the frame's bottom stays the photo,
// and where the frame fills the screen (a phone on its side) that 1px of paper showed as a line along
// the screen's bottom (test, 30 Nov).
// Where the ink was to run but cannot draw (no WebGL, a lost graphics context, a shader that fails to
// build), the band's last stretch still fades into the chapter's colour, as the ink's own tail does
// (INK_WASH.seam), instead of a straight cream-to-red edge over B's red margin (test, 30 Nov). Only
// while the band holds InkWash's canvas (rendered for exactly the visitors whose B grows out of the
// red: ChapterScrub `full`) and has no data-mc-ink-y, which InkWash sets on every draw. So the ink's
// look is untouched, and where nothing moves (Save-Data, "Pause motion", no JavaScript, a landscape
// window under 1024) the band still meets B's photo at rest with no red. Under the words always: on
// a phone the ink's tail (56px less 10); on a laptop 24 design px, as the statement hangs back to
// within 24 of the band's bottom (ChapterScrub drift, STORY.drift.opening: 120 of 144).
const NO_INK_SEAM =
  "[&:has(>canvas):not([data-mc-ink-y])]:after:pointer-events-none [&:has(>canvas):not([data-mc-ink-y])]:after:absolute [&:has(>canvas):not([data-mc-ink-y])]:after:inset-x-0 " +
  "[&:has(>canvas):not([data-mc-ink-y])]:after:bottom-0 [&:has(>canvas):not([data-mc-ink-y])]:after:h-[46px] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[&:has(>canvas):not([data-mc-ink-y])]:after:h-[calc(24*var(--mc-u))] " +
  "[&:has(>canvas):not([data-mc-ink-y])]:after:bg-[linear-gradient(to_bottom,var(--paper),var(--ground))]";
const OPENING =
  "relative w-full bg-[var(--paper)] py-[56px] text-[color:var(--paper-ink)] [html[data-header-links]_&]:-mt-px " +
  "[&_[data-mc-w]]:transition-colors [&_[data-mc-w]]:[transition-duration:400ms] [&_[data-mc-w][data-washed]]:text-[color:var(--ink)] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:pt-[calc(var(--pt)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:pb-[calc(var(--pb)*var(--mc-u))] " +
  NO_INK_SEAM;

// On a phone whose opener has its upright pair, the band rises over the opener's lower part (its
// plain paper once the drawing is in), so the name shows as the drawing opens (user, 29 Oct: "move
// Kabutri Laal up, so that when the drawing opens that text is shown too", then "as the page opens
// it should be seen with the image"). The drawing shows the name itself while it holds the screen
// (SketchToFire PHONE_NAME, under its lowest pearl, 84% down the picture), and this band's own is
// hidden meanwhile (<section data-mc-named>, OpenerReveal); at the end of the pin this one is at
// exactly that place (--mc-pull: half the screen, less 0.34 of the picture's height, plus the
// 24px above the name; the picture's height from the band's own width, a margin's percentage, so
// a classic scrollbar cannot shift it) and takes over. Its paper fades in over the drawing's own
// under the name, and its last 2px are the chapter's ground, as the section below it, so the ink's
// canvas edge never leaves a hairline of paper at the join (user, 29 Oct: "why is there a white
// horizontal line above the image"). It is never shorter than the pull (--mc-pull-v, the same from
// the screen's width, with room for a scrollbar), so the opener's frame never shows below it.
// At least this much, so the band always overlaps the frame past the clear top of its paper. On a wide
// upright window (under 768 wide and not much taller; user, 4 Nov, a screenshot) the sum came out below
// zero, a gap under the frame: the opener's hard edge, then a strip of the ground, then the paper.
const PULL_MIN = 72;
const PHONE_RISE =
  // (The pull for the upright picture, or on a window nearer square for the landscape one, with its name
  // 88% down a picture as tall as the screen: SketchToFire, motion.ts PHONE_ART_QUERY.)
  "[--mc-pull:var(--mc-pull-tall)] [--mc-pull-v:var(--mc-pull-tall-v)] " +
  "[@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[--mc-pull:var(--mc-pull-wide)] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[--mc-pull:var(--mc-pull-wide)] [@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[--mc-pull-v:var(--mc-pull-wide)] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[--mc-pull-v:var(--mc-pull-wide)] " +
  "[html[data-mc-phone-pin]_&]:-mt-[var(--mc-pull)] [html[data-mc-phone-pin]_&]:pt-6 [html[data-mc-phone-pin]_&]:bg-transparent " +
  "[html[data-mc-phone-pin]_&]:min-h-[calc(var(--mc-pull-v)+10px)] " +
  "[html[data-mc-phone-pin]_&]:bg-[linear-gradient(to_bottom,transparent_40px,var(--paper)_64px,var(--paper)_calc(100%-2px),var(--ground)_calc(100%-2px))] " +
  "[[data-mc-named]_&_[data-mc-range=names]]:invisible";

const statementVars = () =>
  vars({
    ls: STORY.label.size,
    lg: STORY.label.gap,
    ss: STORY.statement.size,
    sl: STORY.statement.leading,
    sw: STORY.statement.width,
  });

// `driftCap`: how far it may hang back (design px), short of what is below it.
function Statement({ label, text, driftCap }: { label?: string; text: string; driftCap: number }) {
  return (
    <div data-mc-scrub="drift pan" data-mc-drift-cap={driftCap} className={STATEMENT_BOX} style={statementVars()}>
      {/* The name: the chapter's hidden H2 already says it to screen readers. */}
      {label && (
        <p
          aria-hidden="true"
          data-mc-reveal="line"
          data-mc-scrub="words fade"
          data-mc-phone-fade
          data-mc-range="names"
          className={`relative ${LABEL}`}
        >
          <Words text={label} />
        </p>
      )}
      <p
        data-mc-reveal="line"
        data-mc-scrub="words fade"
        data-mc-range="statement"
        data-mc-phone-fade
        className={`relative ${STATEMENT} ${label ? LABEL_GAP : ""}`}
      >
        <Words text={text} />
      </p>
    </div>
  );
}

/** S1: right after the drawing (ColourChapter puts it between section A and B). */
export function StoryOpening({ chapter: c }: Props) {
  const draft = draftFor(c.anchor);
  if (!draft) return null;
  const phone = c.finishedPhone;
  return (
    <div
      data-mc-statement
      className={phone ? `${OPENING} ${PHONE_RISE}` : OPENING}
      style={{
        ...vars({
          paper: STORY.paper,
          "paper-ink": STORY.paperInk,
          pt: STORY.openingPad.top,
          pb: STORY.openingPad.bottom,
        }),
        ...(phone && {
          // (Half the pinned frame's height, the screen's with the browser's bars hidden, and the frame's part
          // behind a floating bar, --mc-under: SketchToFire.)
          "--mc-pull-tall": `calc(max(${PULL_MIN}px, 50lvh + 24px - 100% * ${((0.34 * phone.height) / phone.width).toFixed(4)}) + var(--mc-under, 0px))`,
          "--mc-pull-tall-v": `calc(max(${PULL_MIN}px, 50lvh + 24px - 100vw * ${((0.34 * phone.height) / phone.width).toFixed(4)}) + var(--mc-under, 0px))`,
          "--mc-pull-wide": `calc(max(${PULL_MIN}px, 12lvh + 24px) + var(--mc-under, 0px))`,
        }),
      }}
    >
      <InkWash sketch={c.sketch} />
      <Statement label={c.localName} text={draft.opening} driftCap={STORY.drift.opening} />
    </div>
  );
}
