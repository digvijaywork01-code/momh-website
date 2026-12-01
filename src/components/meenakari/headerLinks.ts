import type { MeenakariColoursBlock } from "@/payload-types";
import { toViewModel } from "./toViewModel";

/*
 * Over a chapter's photo the site header shows only its logo, smaller, even under the pointer
 * (<html data-header-links="off">; user, 27 Oct: "don't show the navbar on the colour jewellery
 * image"); over its drawing and below, its links come in under the pointer ("hidden"; user, 26
 * and 27 Oct). The same attribute pins the opener for its scroll reveal (SketchToFire PIN).
 * OpenerReveal sets that (<html data-header-links>), but only once it
 * runs; on a full load of a chapter link the links would show first and then fade out. This
 * script, placed in the <head> by the page route (PrePaintScript), sets the same hide before the first
 * paint. The same conditions as OpenerReveal: a live chapter with a finished picture and a
 * drawing, a laptop or desktop (motion.ts DESKTOP_QUERY), whatever the reduced-motion setting (as
 * Cartier; motion.ts "reduced"). The reveal then
 * takes it over on mount, or removes it where its drawing cannot open.
 * On a touch screen wide enough for the desktop header (an iPad on its side) only the header's
 * links are hidden (<html data-header-menu>, TabletHeader), not the reveal's pin.
 * On a phone (motion.ts PHONE_QUERY, which also takes a touch screen held upright up to 1366 wide, so
 * it is asked before the wide one) the header is left alone and only the opener's pin is set
 * (<html data-mc-phone-pin>; user, 29 Oct: Cartier's phone page pins its opener too), for the
 * same reason: the frame is a whole screen from the first paint.
 * And the chapter itself, for that first paint: Chrome sets :target only as the document finishes
 * parsing, so a full load showed the main screen first, for up to 200 ms on a tablet, and a reload
 * mid-chapter painted the chapter's top before it could return to the reader's place (test, 3 Nov).
 * A small style shows the chapter and hides the main screen until :target has taken over.
 * The browser's scroll restoration is left alone (review, 28 Oct: set to "manual" here it was
 * copied to every history entry the router made afterwards, so Back stopped restoring the scroll
 * on every page reached by links; the reveal follows the scroll, so a restored position is fine).
 */

/** As motion.ts DESKTOP_QUERY, WIDE_QUERY and PHONE_QUERY (that module is client-only, so it is not
 *  imported here). */
const DESKTOP_QUERY = "(hover: hover) and (pointer: fine) and (min-width: 1024px)";
/** A touch screen wide enough for the desktop header (TabletHeader): links off, menu button, and
 *  the opener pinned for the drawing's reveal as on a laptop (user, 14 Nov: the same design). Asked
 *  after PHONE_QUERY, which takes a touch screen held upright up to 1366 wide (owner, 1 Dec). */
const WIDE_QUERY = "(min-width: 1024px)";
/** The phone design (motion.ts PHONE_QUERY). */
const PHONE_QUERY =
  "(max-width: 1023px) and (max-aspect-ratio: 11/10), (max-width: 1366.98px) and (orientation: portrait) and (hover: none)";

export function headerLinksScript(block: MeenakariColoursBlock): string | null {
  const anchors = toViewModel(block)
    .chapters.filter((c) => c.finished && c.sketch)
    .map((c) => c.anchor);
  if (anchors.length === 0) return null;
  const list = JSON.stringify(anchors).replace(/</g, "\\u003c");
  return (
    `(function(){try{var a=${list},h=location.hash.slice(1);try{h=decodeURIComponent(h)}catch(e){}` +
    `var m=window.matchMedia;if(a.indexOf(h)<0||!m)return;` +
    `var s=document.createElement("style");s.textContent="[data-mc-hero]{display:none!important}#"+CSS.escape(h)+"{display:block!important}";document.head.appendChild(s);` +
    `var r=function(){if(document.querySelector(":target")||document.readyState==="complete")s.remove();else requestAnimationFrame(r)};document.addEventListener("DOMContentLoaded",r);addEventListener("load",r);addEventListener("hashchange",function(){s.remove()});` +
    `var d=document.documentElement;if(m(${JSON.stringify(DESKTOP_QUERY)}).matches)d.setAttribute("data-header-links","off");` +
    `else if(m(${JSON.stringify(PHONE_QUERY)}).matches)d.setAttribute("data-mc-phone-pin","");` +
    `else if(m(${JSON.stringify(WIDE_QUERY)}).matches){d.setAttribute("data-header-links","off");d.setAttribute("data-header-menu","")}}catch(e){}})();`
  );
}
