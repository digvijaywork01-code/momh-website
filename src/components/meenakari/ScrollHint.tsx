"use client";

import { useEffect, useRef, useState } from "react";
import { COPY } from "./copy";
import { STORY, vars } from "./layout1440";
import { scrollGoal, smoothScrollTo } from "./SmoothScroll";

/*
 * The opener's "Scroll to discover", as on Cartier's stone pages (user, 27 Oct, a Cartier
 * screenshot: "SCROLL TO DISCOVER" and a round arrow near the bottom of the picture). It stays
 * over the colour photo and over the drawing while the page is at the top, fades out as soon as
 * the page scrolls (Cartier: 0.5 s, sine in-out) and back when it returns to the top (0.2 s).
 *
 * The arrow glides through the drawing's reveal, as Cartier's does (OpenerReveal claims
 * "mc:discover" while the opener is pinned); where there is no reveal (a tablet, no WebGL), it
 * glides the page to the story, the end of the opener under the header.
 * On a phone or an iPad (a touch screen: no mouse or trackpad that can hover) the opener holds the
 * page still and only this arrow opens the drawing (owner, 1 Dec: "On mobile and ipad when this page
 * open then remove scroll, as sketch page will open only one when user click on below Click to
 * discover"; OpenerReveal), so there it reads "Click to discover" (laptops keep "Scroll to discover").
 * Once the drawing is open there (the sketch page: the frame's data-mc-kept, OpenerReveal) the line and
 * the arrow are gone, back at the top too (owner, 2 Dec: "Remove click to discover on sketch page"); the
 * first scroll down glides on to the next section instead (OpenerReveal's snap).
 * Both lines are in the server HTML and CSS picks one, so neither flashes: the touch one on a touch
 * screen where the drawing can open, which is where the reveal's own attribute is on <html> (a phone's
 * pin, data-mc-phone-pin; an iPad on its side, data-header-links; both set before the first paint on a
 * full load, headerLinks.ts). Without WebGL that attribute goes, and so does the touch line. The
 * arrow's accessible name is the line on show (one hidden copy of each inside it, switched the same way).
 *
 * White on the colour photo (user, 27 Oct: "keep the text white"; no name: "remove Kabutri
 * Laal"), the brand charcoal once the drawing is shown (html[data-header-tone=dark], as the
 * header and Cartier's theme flip: white on the drawing's paper would be about 1.3:1).
 * Below the necklace (user: "move it down so it does not overlap the jewellery"; its lowest
 * pearl ends at about 88% of the picture's height): sized and placed in --hu, a design px that
 * follows the screen's height as the picture does (min of the width unit and 100svh / 900), so it
 * stays in the strip under the pearl on short, wide windows too.
 * Laptops, desktops and landscape tablets (from 1024), where the opener is the first screen; and
 * a phone whose opener is pinned (<html data-mc-phone-pin>; user, 29 Oct: Cartier's phone opener
 * has it): in screen px there (12px words, 34px arrow), white, 56px up (user, 29 Oct: "move the
 * Scroll to Discover button and text a little upward and change the text colour to white").
 * Those 56px are up from the visible screen's bottom, not the frame's: the pinned frame is 100lvh
 * tall (SketchToFire FRAME), so with the browser's bars showing 100lvh-100svh of it lies under them
 * (review, 2 Nov: the arrow was behind iPhone Safari's toolbar), and the frame's part behind a floating
 * bar under that (--mc-under, SketchToFire). Where there is less room the gap
 * shrinks, to 8px at least, rather than reach the jewellery: 68px is the hint's own 56px and 12px
 * clear of the pearl, which ends 50lvh + 52vw down. The 52vw is Kabutri Laal's upright picture (941
 * x 1672, as wide as the screen and centred top to bottom, its lowest pearl about 79.5% down:
 * (0.795 - 0.5) x 1672 / 941 = 0.52 of the screen's width); look again if another phone pair comes.
 */

type Props = { chapterId: string };

const HINT =
  "pointer-events-none absolute inset-x-0 bottom-[calc(18*var(--hu))] z-[4] hidden flex-col items-center lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:flex " +
  "[--hu:min(var(--mc-u),calc(100svh/900))] [--hint-fg:#fff] [--hint-bg:var(--hint-ink)] text-[color:var(--hint-fg)] " +
  "[html[data-header-tone=dark]_&]:[--hint-fg:var(--hint-ink)] [html[data-header-tone=dark]_&]:[--hint-bg:var(--hint-paper)] " +
  "[html[data-mc-phone-pin]_&]:flex [html[data-mc-phone-pin]_&]:bottom-[calc(var(--mc-under,0px)+100lvh-100svh+max(8px,min(56px,100svh-50lvh-52vw-68px)))] [html[data-mc-phone-pin]_&]:[--hu:1px] " +
  "[transition:opacity_200ms_cubic-bezier(.445,.05,.55,.95),visibility_200ms,color_400ms] " +
  "data-[away=true]:invisible data-[away=true]:opacity-0 [[data-mc-kept]_&]:invisible [[data-mc-kept]_&]:opacity-0 " +
  "data-[away=true]:[transition:opacity_500ms_cubic-bezier(.445,.05,.55,.95),visibility_500ms,color_400ms] ";
// Bold (user, 27 Oct: "bold the scroll text with icon"; 2 Nov: "why is it not bold?"): semibold, and
// the 0.4 px stroke makes it show at this size (PlaqueLink NAME_LOCAL; set when the face was Caseopia,
// one weight, and kept with Gill Sans as previewed on 30 Nov).
const LINE =
  "m-0 font-[family-name:var(--font-sans)] font-semibold [font-synthesis:weight] [-webkit-text-stroke:0.4px_currentColor] uppercase leading-none tracking-[0.16em] text-[length:max(10px,calc(12*var(--hu)))]";
const ARROW =
  "pointer-events-auto mt-[calc(10*var(--hu))] grid size-[max(28px,calc(34*var(--hu)))] cursor-pointer place-items-center " +
  "rounded-full border-[1.5px] border-current bg-transparent text-current transition-colors duration-300 " +
  "[@media(hover:hover)]:hover:bg-[var(--hint-fg)] [@media(hover:hover)]:hover:text-[var(--hint-bg)] " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current";
// Which line shows (above): "Scroll to discover" except on a touch screen (not a mouse or trackpad that
// can hover, motion.ts finePointer) whose drawing can open; there "Click to discover".
const SCROLL_WORDS =
  "[@media_not_all_and_(hover:hover)_and_(pointer:fine)]:[html[data-mc-phone-pin]_&]:hidden " +
  "[@media_not_all_and_(hover:hover)_and_(pointer:fine)]:[html[data-header-links]_&]:hidden";
const CLICK_WORDS =
  "hidden [@media_not_all_and_(hover:hover)_and_(pointer:fine)]:[html[data-mc-phone-pin]_&]:inline " +
  "[@media_not_all_and_(hover:hover)_and_(pointer:fine)]:[html[data-header-links]_&]:inline";

export default function ScrollHint({ chapterId }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);

  useEffect(() => {
    // Where the page is going, not where it is: back at the top, the glide eases in its last
    // pixels slowly, and the hint used to wait for them (user, 27 Oct: "when I scroll back to the
    // colour image there is a delay to show the white circle again").
    const onScroll = () => setAway(scrollGoal() > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const discover = () => {
    // Claimed: the reveal glides instead (OpenerReveal).
    if (!window.dispatchEvent(new CustomEvent("mc:discover", { detail: chapterId, cancelable: true }))) return;
    const frame = ref.current?.parentElement;
    if (!frame) return;
    const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
    const top = frame.getBoundingClientRect().bottom + window.scrollY - header;
    // The page's own glide where it glides (SmoothScroll: Cartier's click timing), else the browser's.
    if (!smoothScrollTo(top)) window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <div
      ref={ref}
      data-mc-hint
      data-away={away}
      className={HINT}
      style={vars({ "hint-ink": STORY.paperInk, "hint-paper": STORY.paper })}
    >
      {/* The button says the line: the copy inside it that is not display:none, as the line above. */}
      <p aria-hidden="true" className={LINE}>
        <span className={SCROLL_WORDS}>{COPY.scrollToDiscover}</span>
        <span className={CLICK_WORDS}>{COPY.clickToDiscover}</span>
      </p>
      <button type="button" className={ARROW} onClick={discover}>
        <span className={`sr-only ${SCROLL_WORDS}`}>{COPY.scrollToDiscover}</span>
        <span className={`sr-only ${CLICK_WORDS}`}>{COPY.clickToDiscover}</span>
        <svg aria-hidden="true" viewBox="0 0 12 16" className="h-[40%] w-auto" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 1v13M1.5 9.5 6 14l4.5-4.5" />
        </svg>
      </button>
    </div>
  );
}
