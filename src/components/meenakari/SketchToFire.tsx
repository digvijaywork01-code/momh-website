import React, { type CSSProperties } from "react";
import { getImageProps } from "next/image";
import SlotImage from "./SlotImage";
import type { ChapterVM } from "./toViewModel";
import { FULL_BLEED_SIZES, STORY } from "./layout1440";
import OpenerBokeh from "./OpenerBokeh";
import OpenerReveal from "./OpenerReveal";
import OpenerParallax from "./OpenerParallax";
import ScrollHint from "./ScrollHint";
import OpenerLight from "./OpenerLight";

/*
 * Section A, the opener: the finished piece on plaster, as a2 draws it (a2 rows 0 to 1080
 * are a4), and always seen whole on the first screen (user, 24 Oct: "the image should be
 * seen on the complete screen, without any cut at the bottom, at every resolution").
 *
 * - On a landscape screen (laptops, desktops, tablets on their side) the frame is exactly
 *   the screen: full width, 100svh tall (the height with a phone's browser bars showing),
 *   and the picture fills its height at its own shape, centred (user, 24 Oct: "the image
 *   should fit the complete screen"). On a screen narrower than the picture's shape the
 *   picture is then wider than the screen and loses a little of its plain stone at both
 *   sides, never the jewellery and never its bottom: at most (1 - 1/ratio)/2 of its width
 *   per side on a square screen, 22% for a 16:9 picture, whose jewellery starts 27% in.
 * - On a portrait screen (phones, upright tablets) filling the screen would cut the
 *   jewellery, so the frame is the picture's own shape at full width, never taller than
 *   the screen (until the phone designs, D7).
 * - On a phone where the drawing comes in (<html data-mc-phone-pin>, OpenerReveal) the frame is the
 *   whole screen and pins for half a screen of scroll (PIN), as Cartier's phone opener pins while
 *   its drawing floods in. With the chapter's upright phone pair (finishedPhone, sketchPhone; user, 29
 *   Oct: "show more jewellery", then the designers' portrait images) the phone picture is shown
 *   whole across the screen's width, centred top to bottom (LAYER_PHONE); its plain plaster
 *   carries on above and below it, mirrored and sharp, never blurred (PHONE_MIRROR; user: "don't
 *   make blur on top and bottom"), and a phone downloads only the phone picture (SlotImage
 *   `phone`). Without the pair the landscape picture fills the screen's height, centred
 *   (LAYER_COVER), its outer arms running off both sides as Cartier's do (user, 29 Oct: "fill the
 *   screen"; a deliberate exception to "images are never cropped").
 * - Where the picture is narrower than the screen (screens wider than its shape), the
 *   stone carries on to the screen's edges, sharp: each side shows the picture's own outer
 *   stone, mirrored, its edge against the picture's edge (BAND, MIRROR). Two softer tries
 *   came first: a blurred copy of the whole picture (red smudges of the necklace: user,
 *   24 Oct, "why is it blurred on both sides?"), then the outermost column stretched and
 *   softened ("why is it still blurred at 2560?"). That stretched column (EDGE) stays only
 *   as the far fill on extremely wide screens, past what the mirror may show. Until any of
 *   it loads, the frame shows the photo's own edge colour (OPENER_FILL, #c5b2a2).
 *
 * The designer's drawing of the piece (the sketch) is not a picture of its own on the page: it
 * lies under the photo and shows through a watery trail that follows the pointer, as on
 * Cartier's stone pages, and a click floods the whole photo with it (OpenerReveal; user, 24 and
 * 26 Oct). It is registered to the photo and the same pixel size, so it shows in place. Its
 * canvas covers the whole frame: beside the picture (wide screens) the drawing is mirrored as
 * the stone is, so the water carries on across the picture's edge. The trail follows a mouse on
 * laptops and desktops, and a finger on phones and iPads (owner, 1 Dec). On phones and iPads the page
 * holds still on the photo and only the arrow opens the drawing, which then stays (owner, 1 Dec:
 * "remove scroll ... dont remove hover revealing effect"; OpenerReveal, ScrollHint).
 *
 * Effects (23 Oct, effect 5): everything in the frame (the picture with its mirrored and
 * stretched stone, STAGE) is the opener's arrival target (data-mc-opener, ChapterMotion), so
 * the zoom after the colour transition (24 Oct) moves it as one and no seam opens at the
 * picture's edges. The finished picture is prefetched before a pick and awaited by the colour
 * transition (data-mc-prefetch, FocusOnHash). The drawing loads at once and comes in with the
 * scroll, the frame pinned for half a screen meanwhile (PIN).
 * With `bokeh`, two faint generated bokeh discs sit at the frame's right edge
 * (OpenerBokeh, client only). The frame clips, so the arrival's slight zoom and the
 * discs never widen the page.
 */

/** The photo's own edge colour, behind the stretched edges until they load. */
const OPENER_FILL = "#c5b2a2";
// Landscape screens: exactly the screen (user, 24 Oct: "the image should fit the complete
// screen"). Portrait screens: the picture's own shape at full width, never taller than the
// screen.
const FRAME =
  "[container-type:inline-size] relative w-full max-h-[100svh] landscape:h-[100svh] overflow-clip bg-[var(--mc-opener-fill)] " +
  "[html[data-header-links]_&]:landscape:sticky [html[data-header-links]_&]:landscape:top-0 " +
  "[html[data-mc-phone-pin]_&]:h-[calc(100lvh+var(--mc-under,0px))] [html[data-mc-phone-pin]_&]:max-h-none " +
  "[html[data-mc-phone-pin]_&]:sticky [html[data-mc-phone-pin]_&]:top-0";
// (A pinned phone frame is the screen's height with the browser's bars hidden, 100lvh, and not
// capped by the portrait max-h above: at 100svh, once the address bar slid away on the scroll the
// screen was taller than the frame, and the chapter's red ground showed in a strip under it; user,
// 1 Nov, on an Android phone. With the bar showing, the extra lies under it, unseen; ScrollHint
// allows for it.)
// (--mc-under: Safari on an iPhone, from iOS 26, floats its bar over the page and shows the page down to
// the screen's own bottom edge, about 50px past 100lvh, so the red ground showed in a strip there (user,
// 12 Dec, video from an iPhone). There the frame is this much taller (page.tsx sets it, iPhones only; 0
// elsewhere): the plaster carries on under the bar. Everything in the frame is still laid out in its first
// 100lvh (STAGE, ScrollHint), and the band rises over the extra too (ChapterStory's pull), so nothing
// else moves.)
// Cartier pins its opener for one screen of scroll while the drawing comes in (OpenerReveal):
// the frame sticks over this spacer, only where the reveal runs (<html data-header-links>, set
// before the first paint by headerLinks.ts and kept by OpenerReveal; laptops and desktops with
// motion and a drawing that can open). Elsewhere it is not there and the page is as before.
// Landscape windows only, where the frame is the whole screen (review, 28 Oct: on a window
// taller than wide the frame is shorter than the screen and sat over an empty screen of ground;
// there the drawing comes in as the frame scrolls away, OpenerReveal).
// Half a screen of scroll (user, 1 Nov: "reduce the scrolling effect time on the colour image to
// sketch image"; it was a whole screen, as Cartier's): the reveal runs over it (OpenerReveal measures
// the pin from this spacer), so the drawing comes in twice as fast.
const PIN = "hidden [html[data-header-links]_&]:landscape:block [html[data-mc-phone-pin]_&]:block h-[50svh]";
// The far fill, under everything: each half of the frame shows the picture's outermost
// column, stretched across it (the image drawn 200x as wide as the half, pinned to its own
// edge) and softened. Taller than the frame, so the softening never fades at the top or
// bottom, and wider than its half, so the parallax's sideways shift never opens an edge. Seen
// only past the mirrored stone (extremely wide screens).
// Up to a screen 2 by 1 the picture and its mirrored stone cover it (they reach 2.2 by 1), and Safari ran this
// blur again at every step of the scroll, unseen: 14 frames a second over the opener, 60 without it (user,
// 12 Dec, video from an iPhone 15: "there is problem in scrolling"; measured in WebKit at 393 x 659 and
// 1440 x 789). So there it is off on touch screens, and not softened under a mouse, where the parallax's
// sideways shift (OpenerParallax) still uncovers up to 27px of it.
const EDGE =
  "pointer-events-none absolute -inset-y-16 w-[calc(50%+2rem)] bg-no-repeat bg-[length:20000%_100%] blur-[28px] " +
  "[@media(max-aspect-ratio:2/1)]:[filter:none] " +
  "[@media(hover:none)_and_(max-aspect-ratio:2/1)]:hidden [@media(pointer:coarse)_and_(max-aspect-ratio:2/1)]:hidden";
/** A small copy of the picture is plenty for its stretched edges (and fewer rows, softened,
 *  leave no streaks even on an ultrawide screen). */
const EDGE_PX = 48;
// Everything that arrives together (the bokeh discs stay put, over it), and inside it the
// layer that leans with the pointer (OpenerParallax): the photo, its stone and the drawing.
const STAGE = "absolute inset-0 [html[data-mc-phone-pin]_&]:bottom-[var(--mc-under,0px)]";
// On a pinned phone frame: the picture's own shape at the screen's height, centred, wider than
// the screen (a chapter without its upright phone pair).
const LAYER_COVER =
  "absolute inset-0 [html[data-mc-phone-pin]_&]:left-1/2 [html[data-mc-phone-pin]_&]:right-auto " +
  "[html[data-mc-phone-pin]_&]:w-[calc(100lvh*var(--mc-ar))] [html[data-mc-phone-pin]_&]:-translate-x-1/2";
// With the pair: the phone picture's shape across the screen's width, centred top to bottom, but moved
// up when the screen is short for it, so the name under its lowest pearl (84% down) stays above where
// the band rises over it (ChapterStory's --mc-pull, at least PULL_MIN 72 px, the name 24 px into it:
// 48 px from the frame's bottom). On a window nearly as wide as tall the band cut its last pearl with
// the name on top (user, 14 Nov, at 952 x 951); the picture keeps the whole width, never a strip beside
// it (user: "the image should cover the complete screen"). The frame is a size container (FRAME), so
// the picture's height is the frame's width over the picture's shape.
const LAYER_PHONE =
  "absolute inset-0 [html[data-mc-phone-pin]_&]:bottom-auto [html[data-mc-phone-pin]_&]:aspect-[var(--mc-ar-phone)] " +
  "[html[data-mc-phone-pin]_&]:top-[min(calc((100%_-_100cqw/var(--mc-ar-phone))/2),calc(100%_-_48px_-_0.84*100cqw/var(--mc-ar-phone)))] " +
  // A window nearer square than 79 by 100 has the landscape picture (motion.ts PHONE_ART_QUERY): as
  // LAYER_COVER, its own shape at the screen's height, centred, the whole necklace with plaster round it.
  "[@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!top-0 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!top-0 [@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!bottom-0 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!bottom-0 " +
  "[@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!aspect-auto [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!aspect-auto [@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!left-1/2 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!left-1/2 " +
  "[@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!right-auto [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!right-auto [@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!-translate-x-1/2 [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!-translate-x-1/2 " +
  "[@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!w-[calc(100lvh*var(--mc-ar))] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!w-[calc(100lvh*var(--mc-ar))]";
// Above and below it, the phone picture again, flipped, its edge against the picture's edge: its
// plain plaster carries on sharp (the jewellery starts well inside: the room each way is about a
// tenth of the picture's height on a phone, its plain plaster about a sixth). The frame clips it.
const PHONE_MIRROR = "pointer-events-none absolute inset-x-0 hidden h-full [html[data-mc-phone-pin]_&]:block";
const PHONE_MIRROR_IMG = "block h-full w-full -scale-y-100";
// The chapter's name under the drawing's lowest pearl (84% down the picture), as Cartier's phone
// opener names its stone (user, 29 Oct: "move the Kabutri Laal content up, so that as the page
// opens it is seen with the image"). It comes into focus with the drawing (--mc-open,
// OpenerReveal) and stays with it while it holds the screen; at the end of the pin it is exactly
// where the statement band's own name sits (ChapterStory PHONE_RISE), so it carries on from there.
// As the band's name (ChapterStory LABEL), in the band's ink.
// (Under the landscape picture's lowest pearl, 83.6% down, on a window nearer square: 88%.)
const PHONE_NAME =
  "pointer-events-none absolute inset-x-0 top-[84%] [@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:!top-[88%] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:!top-[88%] z-[1] m-0 hidden text-center font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.4px_currentColor] uppercase leading-[1.2] " +
  "tracking-[0.14em] text-[length:13px] [html[data-mc-phone-pin]_&]:block opacity-[var(--mc-open,0)] " +
  "[filter:blur(calc((1-var(--mc-open,0))*5px))]";
const OPENER = "absolute inset-0 flex justify-center";
// The picture's own box (as wide as the picture at the frame's height).
const PICTURE_BOX = "relative h-full shrink-0";
// The picture: the frame's height at its own shape (its width and height attributes give
// it its shape), centred.
const PICTURE = "block h-full w-auto max-w-none shrink-0";
// The room beside the picture, each side: (frame width - picture width) / 2, plus a pixel
// tucked under the picture so no hairline shows. The picture's width is the frame's height
// times its shape (--mc-ar); the frame's height is never more than the screen's.
// (Never with the phone design, motion.ts PHONE_QUERY: there it is a pixel wide, and would only fetch
// the landscape picture. A phone on its side has the landscape picture, so it has this too.)
const BAND = "pointer-events-none absolute inset-y-0 overflow-hidden [@media(max-width:1023px)_and_(max-aspect-ratio:11/10)]:hidden [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(max-aspect-ratio:11/10)]:hidden";
const BAND_W = "calc((100% - min(100%, 100svh * var(--mc-ar))) / 2 + 1px)";
// In it, the picture again, mirrored, its edge against the picture's edge: the stone
// carries on outward sharp, with its own texture (user, 24 Oct: "why is it still blurred at
// 2560?"). Only the picture's outer part may show this way (MIRROR_SHOW of its width, which
// is plain stone; the jewellery starts further in), fading out over the next few percent
// into the stretched edges below, which take over on extremely wide screens.
const MIRROR = "absolute top-0 block h-full w-auto max-w-none -scale-x-100";
const PIC_W = "min(100vw, 100svh * var(--mc-ar))";
const MIRROR_SHOW = 0.12;
const MIRROR_FADE = 0.16;
const mirrorMask = (side: "left" | "right"): CSSProperties => {
  // The gradient runs from the picture's edge outward.
  const g = `linear-gradient(to ${side}, #000 calc(${PIC_W} * ${MIRROR_SHOW}), transparent calc(${PIC_W} * ${MIRROR_FADE}))`;
  return { width: BAND_W, maskImage: g, WebkitMaskImage: g };
};

export default function SketchToFire({ chapter: c, bokeh = false }: { chapter: ChapterVM; bokeh?: boolean }) {
  if (!c.finished) return null;
  const edge = c.finished
    ? `url("${
        getImageProps({
          src: c.finished.url,
          alt: "",
          width: EDGE_PX,
          height: Math.round((EDGE_PX * c.finished.height) / c.finished.width),
          quality: 75,
        }).props.src
      }")`
    : undefined;
  const phone = c.finishedPhone;
  return (
    <div className="w-full">
      {c.finished && (
        <div
          // An upright phone without the pin (no WebGL, the drawing failed) shows the phone picture at its own shape.
          className={phone ? `${FRAME} [@media(max-width:1023px)_and_(max-aspect-ratio:79/100)]:!aspect-[var(--mc-ar-phone)] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(max-aspect-ratio:79/100)]:!aspect-[var(--mc-ar-phone)]` : FRAME}
          style={
            {
              aspectRatio: `${c.finished.width} / ${c.finished.height}`,
              "--mc-ar": (c.finished.width / c.finished.height).toFixed(4),
              "--mc-opener-fill": OPENER_FILL,
              // The phone picture's shape.
              ...(phone && { "--mc-ar-phone": (phone.width / phone.height).toFixed(4) }),
            } as CSSProperties
          }
        >
          <div data-mc-opener className={STAGE}>
            <div data-mc-parallax className={phone ? LAYER_PHONE : LAYER_COVER}>
              <span aria-hidden="true" className={`${EDGE} -left-8 bg-left`} style={{ backgroundImage: edge }} />
              <span aria-hidden="true" className={`${EDGE} -right-8 bg-right`} style={{ backgroundImage: edge }} />
              {/* The same srcset and sizes as the picture, so the browser reuses its download. */}
              <span aria-hidden="true" className={`${BAND} left-0`} style={mirrorMask("left")}>
                <SlotImage image={c.finished} sizes={FULL_BLEED_SIZES} className={`${MIRROR} right-0`} decorative />
              </span>
              <span aria-hidden="true" className={`${BAND} right-0`} style={mirrorMask("right")}>
                <SlotImage image={c.finished} sizes={FULL_BLEED_SIZES} className={`${MIRROR} left-0`} decorative />
              </span>
              {phone && (
                <>
                  {/* A pixel under the picture's edge, so sub-pixel rounding leaves no hairline. */}
                  <span aria-hidden="true" className={`${PHONE_MIRROR} bottom-[calc(100%-1px)]`}>
                    <SlotImage image={c.finished} phone={phone} sizes={FULL_BLEED_SIZES} className={PHONE_MIRROR_IMG} decorative />
                  </span>
                  <span aria-hidden="true" className={`${PHONE_MIRROR} top-[calc(100%-1px)]`}>
                    <SlotImage image={c.finished} phone={phone} sizes={FULL_BLEED_SIZES} className={PHONE_MIRROR_IMG} decorative />
                  </span>
                </>
              )}
              <div className={OPENER}>
                <div className={PICTURE_BOX}>
                  <SlotImage image={c.finished} phone={phone} sizes={FULL_BLEED_SIZES} className={PICTURE} prefetchable />
                </div>
              </div>
              {/* Light playing on the plaster, as on Cartier's stone pages (laptops and desktops);
                  its plaster mask is measured on this chapter's photo, the others are not designed yet. */}
              {c.anchor === "koon-e-kabouter" && <OpenerLight />}
              {c.sketch && <OpenerReveal sketch={c.sketch} sketchPhone={c.sketchPhone} />}
              {phone && c.sketchPhone && (
                // The band's name says it to screen readers (and the chapter's hidden H2).
                <p aria-hidden="true" className={PHONE_NAME} style={{ color: STORY.paperInk }}>
                  {c.localName}
                </p>
              )}
            </div>
          </div>
          {bokeh && (
            <div className={`pointer-events-none ${STAGE}`}>
              <OpenerBokeh />
            </div>
          )}
          <OpenerParallax />
          <ScrollHint chapterId={c.anchor} />
        </div>
      )}
      {c.finished && c.sketch && <div aria-hidden="true" className={PIN} />}
    </div>
  );
}
