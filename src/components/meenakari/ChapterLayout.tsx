import React from "react";
import DisplayLine from "./DisplayLine";
import SlotImage from "./SlotImage";
import PauseMotion from "./PauseMotion";
import { GroundMotes } from "./islands";
import type { ChapterVM, ImageVM } from "./toViewModel";
import {
  BLEED_LINE_BOTTOM,
  CHAPTER_END,
  CLOSING_LINE,
  FOOTER,
  FULL_BLEED_SIZES,
  GROUND_START,
  PAIR_LINE,
  PHONE_COLUMN_SIZES,
  SLOTS,
  sizesFor,
  vars,
} from "./layout1440";

/*
 * Sections B to D of the chapter, exactly as a2 draws them at 1440 (spec 4.2 to 4.6):
 *
 * B  the worn photo, full width, fading into the ground (the fade is code, an estimate
 *    until D3), with line 1 centred over the fade, its baseline 96.75 above the end of B.
 * C  the portrait (2:3) left, the two-line headline right, the square (1:1) lower right.
 * D  the large portrait (0.8906) left of centre, line 3 centred under it.
 * E  is the footer, passed in as `children`.
 *
 * From 1024 the C and D frame is a box running from the end of B to the top of the footer's
 * plaque row, and the footer a box from there to the end of the artboard, both centred and
 * stopping at 2560 like the rest of the page; every element is placed in them by its
 * measured x and top, in design px (--mc-u). Images take their own width and height from
 * Media and are never cropped (their shapes are held on save).
 * Below 1024 (interim, D7): one column in a2 order, every image at its own shape.
 *
 * Effects (23 Oct), all client only, the page at rest unchanged:
 * - B: the photo is the parallax target (data-mc-bleed-img) inside its clipped frame
 *   (data-mc-bleed); the fade stays put over it. Line 1 is a reveal and glows after it.
 * - C, D: each photo slot opens with the ink mask, each line rises in (data-mc-reveal).
 *   Slots are `relative` on phones too, so they paint over the ground motes there as
 *   they do from 1024 (where they are absolute).
 * - Scroll (26 Oct, Cartier, ChapterScrub, laptops and desktops): B's photo grows to full
 *   width as it comes up, every line's words come into focus, the square
 *   floats a little faster than the page, and line 3 hangs back and fades under the header.
 * - With `motes`: the ground motes are the ground's first child (z-auto, so every photo
 *   and line paints over them), and "Pause motion" sticks to the bottom left of the
 *   screen while the ground scrolls past (z-[3], above the footer plaques).
 */

type Props = { chapter: ChapterVM; motes?: boolean; children?: React.ReactNode };

// Section B. The fade sits on a wrapper around the photo only, so it never covers line 1.
// The wrapper clips: the photo may move down inside it (parallax), never out of it.
const FADE =
  "relative overflow-clip after:pointer-events-none after:absolute after:inset-0 after:content-[''] " +
  "after:bg-[image:var(--mc-fade)]";
// (Its top edge is no longer softened into the band above, and its sides are not softened while it
// grows: user, 1 Nov, "just remove the blur effect from top and side, don't affect the bottom". Its
// bottom fade, --mc-fade above, is as it was.)
// From 1024 the line keeps to the closing line's centred box (CLOSING_LINE.width), scaled down to fit
// it when it runs wider (LineFit): in Cormorant (30 Nov) "Koon-e-Kabouter, set alight." ran to 62 px
// from the screen's sides at 1440.
const BLEED_LINE =
  "px-[var(--mc-p-side)] pt-[var(--mc-p-gap)] text-center " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-[calc(var(--cx)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:px-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:pt-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:bottom-[calc(var(--lb)*var(--mc-u))]";
// The ground below B: the C and D frame, then the footer. It carries the motes
// and the Pause row, so they run the whole way down.
const GROUND = "relative mx-auto w-full lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:max-w-[var(--mc-stop)]";
// The C and D frame.
const FRAME =
  "relative flex w-full flex-col items-center gap-[var(--mc-p-gap)] " +
  "px-[var(--mc-p-side)] pt-[var(--mc-p-gap)] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:block lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--fh)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:p-0";
// The footer's box (E): on phones the frame's side padding and gap, as when it was in it.
const FOOT =
  "relative w-full px-[var(--mc-p-side)] pt-[var(--mc-p-gap)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--fh)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:p-0";
// A placed image slot: full column width on phones, measured box from 1024.
// overflow-clip: the frame for the picture's slow slide and zoom (ChapterScrub "depth").
const SLOT =
  "relative w-full overflow-clip lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-[calc(var(--x)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--y)*var(--mc-u))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:w-[calc(var(--w)*var(--mc-u))]";
// Left aligned at x 767 from 1024. No nowrap: if the line runs wider than the
// 673 px to the frame's edge, the line wraps inside the frame instead of overflowing it.
const PAIR =
  "text-center lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-[calc(var(--x)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--y)*var(--mc-u))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:text-left";
// In the drawn box, centred: --cx in from each side (design px).
const CLOSING =
  "text-center lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-[calc(var(--cx)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--y)*var(--mc-u))]";
const IMG = "block h-auto w-full";
// "Pause motion" on a chapter ground: a layer as tall as the ground, holding a row that
// sticks 52 px above the bottom of the screen (so the 36 px button sits 16 px up).
const PAUSE_LAYER = "pointer-events-none absolute inset-0 z-[3]";
const PAUSE_ROW =
  "sticky top-[calc(100vh-52px)] pl-[var(--mc-p-side)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:pl-[calc(32*var(--mc-u))]";

// The square close-up floats a little faster than the page (Cartier's data-scroll-speed 0.1).
// In every frame the picture slides and zooms slowly as it passes (ChapterScrub "depth").
const FLOAT: Partial<Record<keyof typeof SLOTS, string>> = { square: "0.1" };

function Slot({ image, slot }: { image: ImageVM | null; slot: keyof typeof SLOTS }) {
  const s = SLOTS[slot];
  if (!image) return null;
  const speed = FLOAT[slot];
  return (
    <div
      data-mc-reveal="ink"
      data-mc-scrub={speed ? "float depth" : "depth"}
      data-mc-speed={speed}
      className={SLOT}
      style={vars({ x: s.x, y: s.y - GROUND_START, w: s.w })}
    >
      <SlotImage image={image} sizes={sizesFor(s.w, PHONE_COLUMN_SIZES)} className={IMG} />
    </div>
  );
}

export default function ChapterLayout({ chapter: c, motes = false, children }: Props) {
  return (
    <>
      {/* B. Full width, the designer's crop, fading into the ground. */}
      <div className="relative w-full">
        {c.bleed && (
          <div data-mc-bleed data-mc-scrub="bleed" className={FADE}>
            {/* Its top 2px are clipped where the inked band ends above it, so the chapter's ground shows
                there and the photo never shows in the fractional pixel row at its top edge (review,
                30 Oct: a pink hairline at 125% display scaling). */}
            <div data-mc-bleed-img className="[section:has([data-mc-ink-y])_&]:[clip-path:inset(2px_0_0_0)]">
              <SlotImage image={c.bleed} sizes={FULL_BLEED_SIZES} className={IMG} />
            </div>
          </div>
        )}
        <DisplayLine
          lines={[c.bleedLine]}
          className={BLEED_LINE}
          style={vars({ lb: BLEED_LINE_BOTTOM, cx: (1440 - CLOSING_LINE.width) / 2 })}
          glowAfterComma
          scrub="drift fade"
          fit
        />
      </div>

      {/* C to E, on the flat ground. */}
      <div className={GROUND}>
        {motes && <GroundMotes />}
        {motes && (
          <div className={PAUSE_LAYER}>
            <PauseMotion className={PAUSE_ROW} />
          </div>
        )}
        <div className={FRAME} style={vars({ fh: FOOTER.rowTop - GROUND_START })}>
          <Slot image={c.portrait} slot="portrait" />
          <DisplayLine
            lines={c.pairLines}
            className={PAIR}
            style={vars({ x: PAIR_LINE.x, y: PAIR_LINE.capTop - GROUND_START })}
            scrub="drift fade"
          />
          <Slot image={c.square} slot="square" />
          <Slot image={c.large} slot="large" />
          <DisplayLine
            lines={[c.closingLine]}
            className={CLOSING}
            style={vars({ y: CLOSING_LINE.capTop - GROUND_START, cx: (1440 - CLOSING_LINE.width) / 2 })}
            scrub="drift fade"
            fit
          />
        </div>
        <div className={FOOT} style={vars({ fh: CHAPTER_END - FOOTER.rowTop })}>
          {children}
        </div>
      </div>
    </>
  );
}
