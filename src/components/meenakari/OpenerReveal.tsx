"use client";

import React, { useEffect, useRef } from "react";
import { getImageProps } from "next/image";
import type { ImageVM } from "./toViewModel";
import { clearBox, emptyBox, growBox, inkToBytes, spreadInk } from "./inkField";
import { mayAnimate, mayMoveAmbient, useMotion } from "./motion";
import { TRANSITION_ATTR } from "./colourTransition";
import { idOf } from "./FocusOnHash";
import { STORY } from "./layout1440";
import { PAPER_CARRY } from "./paperCarry";
import { onScrollFrame, scrollGoal, smoothScrollTo } from "./SmoothScroll";

/*
 * The drawing under the jewellery photo (user, 24 Oct: "check how the jewellery image has an
 * effect on the Cartier website, on hover the drawing is shown; add it, with the drawing from
 * local"). As on Cartier's stone pages: a soft, watery trail follows the pointer over the
 * photo, and inside it the designer's drawing of the same piece shows on its pale paper, in
 * place; a click floods the whole photo with the drawing (user, 26 Oct: "the water circle
 * shouldn't be so big; when the user clicks, the drawing image opens, as on Cartier").
 *
 * The trail, measured on Cartier's Haryma at 1440 x 900 (26 Oct, hover-study.mjs) and fitted
 * with trail-sim4.mjs: it opens small where the pointer enters (about 115 px across at 1440)
 * and spreads over the next half second to about 210 x 200 px (Cartier: about 170, then
 * 270 x 210; ours was 280, then 420); a stroke leaves a ribbon about 220 px tall, lasting for
 * a slow stroke and thin for a fast sweep, closing about 1.7 s after the pointer leaves; a
 * resting pointer keeps a small pool. Then (user, 26 Oct: "there is still delay; when we move
 * the pointer swiftly the animation does not even trigger"): ink is laid right at the pointer,
 * along its move, in proportion to the move's length (INK_PER_CELL), enough that a single pass
 * shows at once, so a swift swipe draws as surely as a slow stroke; a little while it rests
 * (REST_INK); and it spreads (SPREAD) and fades (TRAIL_FADE_S).
 *
 * Smooth, like water, not tight or stretchy (user, 26 Oct): ink adds up without a ceiling and
 * shows through 1 - exp(-ink), so a stroke fades from its tail like a drop instead of an even
 * band; the field is fine (MASK_W, about 6 px cells at 1440); and the edge is a wide soft blend
 * with only a faint milky fringe, its wobble slow and small. (A brush trailing the pointer,
 * first 0.09 s then 0.03 s, was taken out: it read as delay.)
 *
 * The reveal follows the scroll, as on Cartier (user, 27 Oct: "apply Cartier like effects", choosing
 * "Cartier's scroll reveal" over the photo holding the page; Cartier pins its opener for one screen
 * and its WebGL reveal follows the scroll: research/cartier-scroll-2026-10-27): the opener stays
 * pinned for half a screen of scroll (SketchToFire PIN), and over it the drawing floods out from the
 * pointer (or the middle), its front made watery by noise, with a few far patches opening early,
 * like drops; it runs back on a scroll up. A click, or the "Scroll to discover" arrow, glides
 * through the reveal as Cartier's click does (0.5 + 2 x (1 - progress) s). The white header turns
 * dark over the light paper as Cartier's logo does (user, 26 Oct): <html data-header-tone="dark">
 * from TONE_AT of the way through (components/header/header.tsx).
 * Over the photo and over the drawing the header shows only its logo, smaller (user, 26 Oct: "on
 * the jewellery page show only the title"): over the photo never its links, even under the
 * pointer (<html data-header-links="off">; 27 Oct: "don't show the navbar on the colour jewellery
 * image"); from the drawing on, its links when the pointer is over it ("hidden"; 27 Oct: "on the
 * drawing remove the navbar links and show them only when the user hovers"). Only while this
 * chapter is shown and its drawing can open (so on a laptop, an upright phone or tablet, or a touch
 * screen as wide as a laptop's layout; not when WebGL or the drawing fails).
 *
 * The canvas covers the whole frame, not just the picture: on a screen wider than the picture,
 * the stone beside it is the photo's own stone, mirrored (SketchToFire), so the drawing is
 * mirrored there in the same way and the water and the flood carry on across the picture's edge
 * (user, 26 Oct: "what are these vertical lines?": the water used to stop dead at that edge).
 * The trail's field spans the picture plus MARGIN of its width on each side. The canvas also
 * reaches 2rem past each side of the frame, as SketchToFire's EDGE does, so the opener's parallax
 * (OpenerParallax, up to about 27 px sideways) never uncovers the photo at the frame's sides while
 * the drawing is open (user, 26 Oct: "why is the previous image showing from the edges?").
 *
 * - A WebGL canvas over the opener's frame, drawn only while something moves, is fed or
 *   can still be seen; tuned per 60 Hz frame and scaled to the real frame length. The trail is
 *   a small field (MASK_W columns) on the CPU; the shader warps it with noise and thresholds
 *   it, so its edge is organic, with a light haze just outside it.
 * - The drawing (sketchImage, registered to the photo and the same pixel size) loads at once (a
 *   failed load is tried again, up to three times). A lost graphics context shows the photo and
 *   sets up again if the browser restores it.
 * - Laptops and desktops (motion.desktop: a mouse that hovers), and phones (motion.phone; user,
 *   29 Oct: Cartier's phone page pins its opener for a screen and floods its drawing in the
 *   same way). On a phone the opener pins through <html data-mc-phone-pin> (PHONE_PIN), not the
 *   header's attribute: the site's phone bar stays as it is (user, 29 Oct: "keep the solid white
 *   bar"), so there is no tone and no links' hide; there is no mouse, so the flood starts in the
 *   middle. With reduced motion too (motion.ts, as Cartier). Without WebGL there is no trail and no flood; the photo
 *   stays as it is.
 * - The trail follows a finger too, on phones and iPads, wherever the reveal runs (owner, 1 Dec: "Where
 *   the finger touches the photo the drawing shows through, and as it moves (also while scrolling) it
 *   leaves the same watery trail as the mouse, fading the same way. The spread from the middle on
 *   scroll stays. Laptops unchanged."; until then a mouse only, user, 14 Nov): onTouch.
 * - On a touch screen the drawing opens from the arrow only (owner, 1 Dec: "On mobile and ipad when this
 *   page open then remove scroll, as sketch page will open only one when user click on below Click to
 *   discover and dont remove hover revealing effect just remove scroll effect"). Wherever the reveal runs
 *   without a mouse or trackpad that can hover (motion.finePointer: phones and iPads either way up; an
 *   iPad with a trackpad and every laptop are as before): a chapter that opens at its top on the photo
 *   holds the page still (hold: a one-finger drag does not scroll it, nor does one on the site's header
 *   bar, a wheel or a scrolling key; pinch zoom still works, and the phone menu, the cookie notice and
 *   any dialog keep their own touches; Tab or a screen reader moving focus off the screen opens it), the
 *   finger's trail draws as before, and no scroll floods the drawing in. A tap on the photo no longer
 *   glides; the arrow ("Click to discover" there, ScrollHint) glides through the reveal as before and
 *   then lets the page go. From then on the drawing stays for the rest of that visit (owner: keep the
 *   drawing), back at the top too, with no flood back, no hold and no trail (kept). That is the sketch
 *   page: it has no arrow nor "Click to discover" (frame[data-mc-kept], ScrollHint), and while the drawing
 *   is still pinned at the top, the first scroll down glides on to the next section (snap; owner, 2 Dec:
 *   "Remove click to discover on sketch page and show the next section when user scroll first time").
 *   Opening the
 *   chapter again from the main screen or the menu starts at the photo and the hold once more.
 *   Arriving anywhere but the top (Back to a place in the chapter, a reload there, a turn there)
 *   counts as opened. Without WebGL, or once the drawing has failed, there is no hold.
 * - The hint, on those touch screens only (owner, 2 Dec, on the phone's held photo with "Click to
 *   discover": "In mobile and ipad resolution add small white hover revealing so that user get that
 *   there is revealing effect"): while the photo is held and the reader has not yet touched it in this
 *   visit, a pointer of the page's own (the ghost) feeds the same trail as a laptop's mouse resting or
 *   moving slowly over the photo, mouse-sized (not a finger's width), so a small soft white pool with the
 *   drawing in it drifts slowly in a figure of eight over the necklace's top middle (GHOST_*), from
 *   GHOST_DELAY_MS after the photo shows (once the drawing has loaded and the colour transition has
 *   cleared). The first touch on the photo hands over to the finger: the ghost stops at once, its pool
 *   fades as a mouse's does and the finger's trail draws; it does not come back in that visit. It stops
 *   too when the arrow opens the drawing, on leaving the chapter and while the page is hidden; a new visit
 *   shows it again. It drifts about 30 s (GHOST_MOVE_S), then rests still in the middle and stops drawing
 *   (owner, 2 Dec, for the battery). With reduced motion, Save-Data or "Pause motion" the pool stays still
 *   in the middle from the start.
 *   It is never a finger (no hold, no scroll) nor a mouse (the flood's start, the header).
 * Decorative and aria-hidden; it never takes the pointer (the document's pointer moves and touches,
 * passive, are checked against the frame; a click on the frame glides through the reveal, a tap on
 * a touch screen does not). Only the hold's own listener, while it holds, cancels a finger's move.
 */

type Props = {
  sketch: ImageVM;
  /** The chapter's upright phone drawing (sketchPhone), registered to its phone picture: used on a phone. */
  sketchPhone?: ImageVM | null;
};

/** The field: PIC_COLS columns per picture width (about 6 px cells at 1440), over the picture
 *  and MARGIN of its width beyond each side. */
const PIC_COLS = 256;
const MARGIN = 0.3;
const MASK_W = Math.round(PIC_COLS * (1 + 2 * MARGIN));
/** A blob's radius, as a share of the picture's width (about 57 px at 1440). */
const BLOB = 0.0355;
/** Ink laid along the pointer's move per cell of its length (one pass shows at once: about
 *  0.87 at the line's middle, against a threshold of about 0.31: a ribbon about 165 px wide at
 *  1440), and per 60 Hz frame while it rests. */
const INK_PER_CELL = 0.038;
const REST_INK = 0.02;
/** The most ink one spot can hold from moving strokes, and from resting (lower, so a pool the
 *  pointer rested on also clears in about 1.5 s after it moves on). */
const INK_CAP = 0.9;
const REST_CAP = 0.6;
/** How fast the trail closes once nothing feeds it: an e-fold time in seconds, plus a steady
 *  drain per second (INK_DRAIN) so the last thin ink (the faint misty edge) clears too: the
 *  drawing is gone about 1.5 s after the pointer moves on (user, 26 Oct). */
const TRAIL_FADE_S = 2.2;
const INK_DRAIN = 0.25;
/** How much each cell shares with each neighbour per frame. */
const SPREAD = 0.109;
/** A finger's stroke is wider than the mouse's (owner, 1 Dec, after trying it on a phone and an
 *  iPad: "Increase the revealing white stroke on ipad and mobile and it should be smooth"): its
 *  blobs are FINGER_WIDTH times the radius and its ink per cell is divided by the same, so the
 *  ribbon is that much wider at the same strength. */
const FINGER_WIDTH = 1.6;
/** A finger's trail glides to the finger (an e-fold time in seconds) instead of jumping to it: while
 *  the page scrolls under a finger, Chrome reports where it is only about every 200 ms (test, 1 Dec:
 *  217 ms apart), and the trail stepped from one report to the next (owner: "not smooth"). */
const FINGER_EASE_S = 0.045;
/** The flood's front's range (see the shader), from none to the whole picture. */
const FLOOD_FROM = -0.05;
const FLOOD_TO = 1.45;
/** How much of the drawing may show mirrored beside the picture: its plain paper only, as far
 *  as the photo's own stone is mirrored there (SketchToFire MIRROR_FADE, 0.16). */
const MIRROR_MAX = 0.16;
/** After a scroll step the flood's watery edge keeps moving this long, then rests. */
const RIPPLE_MS = 1000;
/** Back near the top the reveal counts as the photo again, so the pointer's trail returns at once
 *  (user, 27 Oct: "when I scroll back to the colour image there is a delay before the white circle
 *  that moves with the cursor shows again": the glide eases in its last pixels slowly, and the
 *  trail waited for the very top). Below PHOTO_AT of the way the flood shows nothing anyway; below
 *  PHOTO_HEADING once the page is gliding to the top (the flood's last patch, at the pointer, is
 *  then handed to the trail's pool, laid there at once). */
const PHOTO_AT = 0.03;
/** Without a pin (a window taller than wide), the reveal runs over this share of the frame's
 *  height as it scrolls away. */
const PORTRAIT_SPAN = 0.6;
const PHOTO_HEADING = 0.15;
/** How far through the reveal the header changes tone (Cartier: half way down its pin). */
const TONE_AT = 0.5;
/** Ink below this shows nothing at all, not even the haze (see the shader's thresholds). */
const VISIBLE_INK = 0.03;
/** On a touch screen the arrow's glide through the reveal (onDiscover) counts as done once the page
 *  has not moved for this long, even short of the pin's end (a glide the browser cut short): the
 *  drawing is then kept and the page let go. */
const GLIDE_IDLE_MS = 600;
/** On a touch screen, this far through the reveal counts as through it (the drawing is whole by then:
 *  a glide can come to rest a fraction of a pixel short of the pin's end). */
const OPENED_AT = 0.99;
/** Room around the arrow and its words, px, within which a finger's tap is theirs: the arrow is 34 px
 *  wide, and a tap 17 px beside its middle missed it (user, 12 Dec). */
const ARROW_ROOM = 20;
/** The sketch page on a touch screen (the drawing kept and still pinned at the top, the page at or above
 *  the pin's end): the first scroll down glides on to the next section, its top under the site's header
 *  (owner, 2 Dec: "Remove click to discover on sketch page and show the next section when user scroll
 *  first time"), over SNAP_S + SNAP_PER_SCREEN_S a screen of the way. So does one while the arrow's glide
 *  is still running (owner, 2 Dec: "it takes 3-4 scroll which is frustrating": the glide held the page
 *  through its slow last second); the drawing then floods on to whole as the page passes the pin's end.
 *  A finger's way is read once it has moved SNAP_DECIDE_PX; up or sideways it is the page's own finger
 *  scrolling as before. Down the page it glides on only once the finger has gone SNAP_SWIPE_PX, a real
 *  swipe (owner, 2 Dec: "add slight delay. As it moves too fast even I just placed thumb"); until then
 *  nothing moves, and a thumb that only rests or wobbles leaves the page where it is. */
const SNAP_S = 0.8;
const SNAP_PER_SCREEN_S = 0.4;
const SNAP_DECIDE_PX = 6;
const SNAP_SWIPE_PX = 30;
/** Where it lands: the next section's top this share of the screen under the site's bar, the drawing's
 *  last pearls fading into the colour above it and its words whole, clear of their fade at the bar
 *  (SCRUB.phoneEdge; owner, 2 Dec: landing right under the bar, the words were half faded). */
const SNAP_BELOW_BAR = 0.12;
/** The scrolling keys that glide on from the sketch page (Shift+Space goes up). */
const SNAP_KEYS = new Set([" ", "PageDown", "ArrowDown"]);
/** Touches that start here are never held (hold): any dialog. Anything fixed over the page (the menu
 *  panel, the cookie notice) is let go too, but not the site's header bar: a swipe started on it
 *  scrolled the page and opened the drawing (owner, 1 Dec: "I told you only when user click -> click
 *  to discover only then sketch page open, then why on scroll its opening"). Its menu, once open,
 *  holds the page itself (data-nav-lock), and then nothing is held here. */
const NOT_HELD = "[role=dialog]";
/** Keys that scroll the page, held with it (an iPad with a keyboard). */
const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"]);
/** The hint's ghost pointer on a touch screen (owner, 2 Dec: "add small white hover revealing so that
 *  user get that there is revealing effect"; above). It starts this long after the photo shows (the
 *  drawing loaded, the colour transition cleared). */
const GHOST_DELAY_MS = 800;
/** Its path: a figure of eight lying on its side about GHOST_AT (on the picture, 0..1 across and down),
 *  GHOST_AMP of the picture's width to each side and of its height up and down, once round in
 *  GHOST_LOOP_S. GHOST_AT is the middle of the necklace's top edge in Koon-e-Kabouter's upright phone
 *  picture (its top pendant, under the open neck): there the pool crosses the bare paper, where it shows
 *  white, and the pendant, where the drawing shows (test, 2 Dec: on the dense centre medallion, at 0.5,
 *  it showed only grey pencil). Look again when another chapter's picture comes. Slow enough that it
 *  lays ink as a resting mouse does (REST_INK, REST_CAP: "the white circle", user, 27 Oct), and far
 *  inside the picture's edges. Its drift grows from still over GHOST_EASE_S, so the pool first forms in
 *  place, then moves off. */
const GHOST_AT = { u: 0.5, v: 0.38 };
const GHOST_AMP = { u: 0.09, v: 0.035 };
const GHOST_LOOP_S = 7;
const GHOST_EASE_S = 1.5;
/** A still ghost (reduced motion, Save-Data, "Pause motion") stops stepping once its pool has formed:
 *  drawn as it is, with no more frames until something else moves. */
const GHOST_SETTLE_S = 2;
/** The moving ghost drifts four times round (about 30 s with its start), its drift easing out over the
 *  last GHOST_EASE_S into the middle; there it rests as the still ghost does, and stops stepping once
 *  the rest of its trail has faded (2 x TRAIL_FADE_S), so a phone left on the held photo stops drawing
 *  (owner, 2 Dec: "Stop after 30 seconds", for the battery). */
const GHOST_MOVE_S = 4 * GHOST_LOOP_S;
/** A finger lifted on the photo leaves its white circle where it stopped, as a laptop's mouse resting there
 *  does (owner, 2 Dec: "when I hover and stop then that white circle disappear ... it should not
 *  disappear"), until the next touch moves the trail on or the drawing opens. Once the rest of its trail
 *  has faded (this long after the lift) the circle stays as drawn with no more frames, for the battery. */
const PARK_REST_S = 2 * TRAIL_FADE_S;
/** The hint's pool: twice the mouse's (its blobs GHOST_SIZE times the radius) and brighter (GHOST_BRIGHT
 *  times the ink, held up to the moving stroke's cap, not the resting pool's): owner, 2 Dec, "make it
 *  twice as big and brighter". */
const GHOST_SIZE = 2;
const GHOST_BRIGHT = 1.8;
/** Touches on these are not touches on the photo, for the hint: the header's links and menu button,
 *  the arrow, any form control. */
const CONTROLS = "a, button, input, select, textarea, label, [role=button]";
const MAX_PIXELS = 2_200_000;

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

// Comments inside a shader string reach the browser, so they stay technical: no names, no quotes.
// The carried paper below (user, 1 Nov): "add that texture in place of the creamish one".
const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSketch;
uniform sampler2D uMask;
uniform float uTime;
uniform float uAspect;
uniform vec2 uSpan;
uniform vec2 uVSpan;
uniform vec2 uOrigin;
uniform float uFloodT;
uniform float uFloodMode;
uniform float uCarry;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }

const float MARGIN = ${MARGIN.toFixed(3)};
const float MIRROR_MAX = ${MIRROR_MAX.toFixed(3)};
const vec3 BAND_PAPER = vec3(${[1, 3, 5].map((i) => (parseInt(STORY.paper.slice(i, i + 2), 16) / 255).toFixed(4)).join(", ")});
${PAPER_CARRY}

void main() {
  // Where this pixel falls on the picture: uSpan is the canvas's left and right edges in
  // picture widths, so u runs beyond 0..1 over the mirrored stone beside the picture (and within
  // it on a pinned phone frame, where the canvas is only the screen's part of the picture);
  // uVSpan its top and bottom in picture heights: 0 and 1, but beyond them on a pinned phone
  // frame whose upright picture is shorter than the screen (the canvas is the screen there).
  vec2 pu = vec2(mix(uSpan.x, uSpan.y, vUv.x), mix(uVSpan.x, uVSpan.y, vUv.y));
  vec2 p = vec2(pu.x * uAspect, pu.y) * 5.0;
  // The trail, warped a little by slowly moving noise so its edge is organic.
  vec2 warp = vec2(fbm(p + uTime * 0.08), fbm(p + 7.3 - uTime * 0.06)) - 0.5;
  vec2 mu = vec2((pu.x + MARGIN) / (1.0 + 2.0 * MARGIN), pu.y);
  float m = texture2D(uMask, mu + warp * vec2(0.02 / (1.0 + 2.0 * MARGIN), 0.02)).r * 1.6;
  // The field ends MARGIN beyond each side (only very wide screens reach it): fade, no edge.
  m *= smoothstep(-MARGIN, 0.05 - MARGIN, pu.x) * (1.0 - smoothstep(0.95 + MARGIN, 1.0 + MARGIN, pu.x));
  // The click's flood (mode 1: the drawing floods in; mode 2: the photo floods back): a front
  // at the distance uFloodT from the click (1 = the farthest corner), made watery by noise,
  // with a few far patches opening early, like drops landing ahead of it.
  if (uFloodMode > 0.5) {
    vec2 q = vec2(pu.x * uAspect, pu.y);
    vec2 o = vec2(uOrigin.x * uAspect, uOrigin.y);
    float l = uSpan.x * uAspect;
    float r = uSpan.y * uAspect;
    float t = uVSpan.x;
    float b = uVSpan.y;
    float far = max(max(length(o - vec2(l, t)), length(o - vec2(r, t))), max(length(o - vec2(l, b)), length(o - vec2(r, b))));
    float d = length(q - o) / far + (fbm(q * 2.4 + 4.7) - 0.5) * 0.45;
    d = min(d, 0.3 + 1.25 * fbm(q * 1.1 + 17.3));
    float f = 1.0 - smoothstep(uFloodT - 0.18, uFloodT, d);
    m = max(m, uFloodMode < 1.5 ? f : 1.0 - f);
  }
  // A wide, soft edge, with a faint milky fringe just outside it.
  float n = fbm(p * 1.7 - uTime * 0.05) - 0.5;
  float inside = smoothstep(0.26, 0.6, m + n * 0.12);
  float haze = smoothstep(0.1, 0.42, m + n * 0.12) * (1.0 - inside);
  // The drawing, mirrored beyond the picture's sides as the photo's stone is, and only as far
  // (SketchToFire's MIRROR_FADE): the outer MIRROR_MAX of the drawing is plain paper, so on a
  // very wide screen no mirrored necklace shows; beyond it that paper's edge carries on,
  // softened up and down.
  float beyond = max(-pu.x, pu.x - 1.0);
  float sd = min(max(beyond, 0.0), MIRROR_MAX);
  float su = pu.x < 0.0 ? sd : (pu.x > 1.0 ? 1.0 - sd : pu.x);
  // Above and below the picture (a pinned phone frame) the drawing is mirrored as the photo is
  // (SketchToFire PHONE_MIRROR): its plain paper carries on, sharp.
  float pv = pu.y < 0.0 ? -pu.y : (pu.y > 1.0 ? 2.0 - pu.y : pu.y);
  vec3 drawing = texture2D(uSketch, vec2(su, pv)).rgb;
  if (beyond > MIRROR_MAX - 0.04) {
    vec3 farPaper = vec3(0.0);
    for (int k = -2; k <= 2; k++) farPaper += texture2D(uSketch, vec2(su, pv + float(k) * 0.015)).rgb;
    drawing = mix(drawing, farPaper / 5.0, smoothstep(MIRROR_MAX - 0.04, MIRROR_MAX, beyond));
  }
  // The image's own paper is flat cream from 0.9 of its height down. Where the band under it carries
  // the paper on (InkWash, data-mc-paper-carry: uCarry), the drawing carries its paper on to its
  // bottom too (paperCarry: its texture in place of the flat cream), starting
  // lower under the lowest pendant, so its tip is untouched. Elsewhere its last rows settle into the
  // flat paper of the statement band under it (ChapterStory's S1, STORY.paper, the drawing's own
  // average paper), so the join shows no edge.
  if (uCarry > 0.5) {
    float tip = 1.0 - smoothstep(PC_CLEAR, PC_CLEAR + 0.03, abs(su - PC_CLEAR_C));
    float start = mix(PC_END, 0.89, tip);
    drawing = mix(drawing, carriedPaper(su, pu.y, beyond), smoothstep(start - 0.01, start, pu.y));
  } else {
    drawing = mix(drawing, BAND_PAPER, smoothstep(0.93, 1.0, pu.y));
  }
  vec3 paper = vec3(0.97, 0.96, 0.95);
  float a = max(inside, haze * 0.3);
  vec3 c = mix(paper, drawing, inside / max(a, 0.001));
  gl_FragColor = vec4(c * a, a);
}`;

/** The statement band: the element right after the opener's wrapper (ChapterStory's StoryOpening). */
const bandAfter = (wrap: Element | null | undefined): HTMLElement | null =>
  (wrap?.nextElementSibling as HTMLElement | null | undefined) ?? null;

/** The chapter whose reveal set <html data-header-links> (one chapter shows at a time), and the
 *  reveal that set <html data-header-tone> (each chapter's reveal stays mounted, hidden, so a
 *  chapter left behind must not clear the tone of the one now open). */
let linksOwner: string | null = null;
let toneOwner: object | null = null;
/** A phone's pin (SketchToFire), set before the first paint by headerLinks.ts; and the chapter
 *  whose reveal holds it. */
const PHONE_PIN = "data-mc-phone-pin";
let phonePinOwner: string | null = null;
// When the window's width last changed: for this long after, a pin that comes or goes is the turn of
// the screen or a mode flip (with its whole layout), not a late drawing under a reader who is scrolled.
const TURN_MS = 1000;
let turnedAt = -1e9;
// After a turn back the reader returns to their place, once the layout has settled (the page and its
// pin change over a few frames), unless they scrolled on by more than this share of a screen meanwhile.
const TURN_SETTLE_MS = 180;
const TURN_MOVED = 0.5;
// A turn one way keeps the reader's place too (test, 30 Nov: a phone turned on its side near the end of the
// chapter kept its pixel offset and showed a necklace from mid-story; Chrome on a phone holds what lies at the
// top of the screen as it turns, and there that is the site's fixed bar, which never moves). The point in the
// middle of the screen is noted after each scroll, its element and how far down it (never the pinned opener
// nor the bar), and put back in the middle once the new layout has settled. One note for the page, however
// many chapters' reveals are mounted. Touch screens only: a laptop's window resized is left as it was.
let mid: { el: Element; within: number } | null = null;
let midFrame = 0;
/** How long after the last scroll the middle point is noted again, on settled content. */
const MID_SETTLE_MS = 1000;
const noteMid = () => {
  midFrame = 0;
  const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
  const r = el?.getBoundingClientRect();
  mid =
    el && r && r.height > 0 && !el.closest("[data-mc-opener], header")
      ? { el, within: (window.innerHeight / 2 - r.top) / r.height }
      : null;
};
/** On a phone, while the opener lies under the site's bar (header.tsx keeps it see-through); and
 *  the chapter whose reveal set it. */
const OVER_OPENER = "data-mc-over-opener";
/** How far ahead of the rising ink (a share of the screen) the bar turns solid. */
const INK_LEAD = 0.06;
let overOwner: string | null = null;
/** On a phone, while the chapter's name shows in the drawing (SketchToFire PHONE_NAME), on the
 *  chapter's section: the statement band's own name is hidden meanwhile (ChapterStory PHONE_RISE).
 *  The name comes into focus (--mc-open on the frame) over this part of the pin, as the flood
 *  reaches it; at the end of the pin the band's name, at the same place, takes over. */
const NAMED = "data-mc-named";
const NAME_IN: [number, number] = [0.45, 0.75];

/** Whether this browser can draw the reveal at all (WebGL with highp floats): asked once, on a
 *  throwaway canvas, so the links are never hidden where the drawing could never open. */
let webglOk: boolean | null = null;
const webglWorks = () => {
  if (webglOk !== null) return webglOk;
  try {
    const g = document.createElement("canvas").getContext("webgl");
    const hp = g?.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT);
    webglOk = !!g && !!hp && hp.precision > 0;
    g?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglOk = false;
  }
  return webglOk;
};

/** Slow at first, fast through the middle, gentle at the end. */
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export default function OpenerReveal({ sketch, sketchPhone = null }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  const phone = motion.phone;
  // (A touch screen as wide as a laptop's layout gets the laptop's reveal; its trail follows a finger
  // there, as on a phone: owner, 1 Dec, onTouch. Until then it followed a mouse only; user, 14 Nov.)
  const on = (motion.desktop || phone || motion.wide) && mayAnimate(motion);
  // The drawing: on a phone the chapter's upright one, where it has its phone pair.
  // (The upright drawing only where the upright photo shows: motion.ts PHONE_ART_QUERY.)
  const art = phone && motion.phoneArt && sketchPhone ? sketchPhone : sketch;
  const phoneArt = art !== sketch;
  const motionReady = motion.ready;
  // A touch screen: no mouse or trackpad that can hover. There the arrow opens the drawing and the page
  // holds still at the photo until it does (owner, 1 Dec; the hold, below).
  const touchOpen = !motion.finePointer;
  // Opened in this visit to the chapter (the arrow, or arriving past the top): the drawing is kept. Here,
  // not in the effect, so a turn of the screen (the effect starts again) keeps it.
  const opened = useRef(false);
  // The reader has touched the photo in this visit: the hint's ghost has handed over to the finger and
  // does not come back (a turn of the screen keeps this too).
  const touched = useRef(false);
  // The hint's ghost stays still in the middle: with reduced motion (owner's brief, 2 Dec: "a still small
  // pool at the middle instead of moving"), and where nothing moves by itself (Save-Data, "Pause motion":
  // motion.ts mayMoveAmbient). Read by the running reveal, so a change does not set up its canvas again.
  const stillHint = motion.reduced || !mayMoveAmbient(motion);
  const ghostStill = useRef(stillHint);
  useEffect(() => {
    ghostStill.current = stillHint;
  }, [stillHint]);
  // Any chapter opening, or the page leaving this one, is a new visit: the next opens at the photo again,
  // also when this chapter's reveal is not running meanwhile (a phone on its side).
  useEffect(() => {
    const forget = () => {
      opened.current = false;
      touched.current = false;
    };
    window.addEventListener("hashchange", forget);
    window.addEventListener("mc:chapter-open", forget);
    return () => {
      window.removeEventListener("hashchange", forget);
      window.removeEventListener("mc:chapter-open", forget);
    };
  }, []);

  // The screen turning, on every device and across the modes (so not in the effect below, which starts
  // again with each flip): a turn and back returns the reader to their place. Each layout has its own
  // height, and the browser keeps whatever is on the screen at the time, so a phone turned on its side
  // and back moved on by half a screen or more (test, 3 Nov: y 200 to 773). On a touch screen a turn one
  // way keeps the point that was mid-screen in the middle too (noteMid, above).
  useEffect(() => {
    const page = () => window.location.pathname + window.location.hash;
    let width = window.innerWidth;
    let y = window.scrollY;
    let left: { width: number; y: number; landed: number; page: string } | null = null;
    let timer = 0;
    // A mouse or trackpad that can hover (motion.ts finePointer): a laptop, where nothing is noted.
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    // Noted again once the scrolling has stopped a while: on the frame after a scroll the chapter's
    // reveals can still be moving, and a point noted then ended up to a quarter of a screen off the
    // middle after a turn (test, 1 Dec; noted on settled content it lands in the middle).
    let settle = 0;
    const onScroll = () => {
      y = window.scrollY;
      if (fine.matches) return;
      if (!midFrame) midFrame = window.requestAnimationFrame(noteMid);
      window.clearTimeout(settle);
      settle = window.setTimeout(noteMid, MID_SETTLE_MS);
    };
    // (A resize comes before the scroll event and the media queries' change in a frame, so y is still
    // the place before the turn.)
    const onResize = () => {
      if (window.innerWidth === width) return;
      const from = width;
      width = window.innerWidth;
      turnedAt = performance.now();
      window.clearTimeout(timer);
      const back = left;
      if (back && back.width === width && back.page === page() && Math.abs(y - back.landed) < TURN_MOVED * window.innerHeight) {
        left = null;
        const to = back.y + y - back.landed;
        timer = window.setTimeout(() => window.scrollTo({ top: to, behavior: "instant" }), TURN_SETTLE_MS);
        return;
      }
      const at = y;
      const on = page();
      // (Not pinch-zoomed: there the width that changed can be the zoom's, not the screen's.)
      const keep = !fine.matches && (window.visualViewport?.scale ?? 1) < 1.01 ? mid : null;
      left = null;
      timer = window.setTimeout(() => {
        const mine = (left = { width: from, y: at, landed: window.scrollY, page: on });
        // Up to three passes, two frames apart: the chapter's pictures slide and zoom with the scroll
        // (ChapterScrub "depth") and are redrawn a frame after the jump, which left the point up to 65px
        // off the middle (test, 1 Dec: 820 x 1180 turned at 80%, 0.421; 844 x 390 turned, 0.459).
        const put = (pass: number) => {
          if (left !== mine) return;
          const r = keep?.el.isConnected ? keep.el.getBoundingClientRect() : null;
          if (!keep || !r || r.height <= 0) return;
          const shift = r.top + r.height * keep.within - window.innerHeight / 2;
          if (Math.abs(shift) <= 1) return;
          const to = Math.max(0, window.scrollY + shift);
          window.scrollTo({ top: to, behavior: "instant" });
          mine.landed = window.scrollY;
          if (pass < 3)
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                if (Math.abs(window.scrollY - to) < 1) put(pass + 1);
              }),
            );
        };
        put(1);
      }, TURN_SETTLE_MS);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(settle);
      window.cancelAnimationFrame(midFrame);
      midFrame = 0;
      mid = null;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    if (!on) {
      // No drawing here (a tablet): drop a hide or a pin the page set before it
      // loaded (headerLinks.ts), unless a reveal has taken it over.
      if (motionReady && linksOwner === null) delete document.documentElement.dataset.headerLinks;
      if (motionReady && phonePinOwner === null) document.documentElement.removeAttribute(PHONE_PIN);
      return;
    }
    const canvas = ref.current;
    const frame = canvas?.closest<HTMLElement>("[data-mc-opener]")?.parentElement;
    if (!canvas || !frame) return;

    const MASK_H = Math.max(2, Math.round((PIC_COLS * art.height) / art.width));
    const mask = new Float32Array(MASK_W * MASK_H);
    const tmp = new Float32Array(MASK_W * MASK_H);
    const bytes = new Uint8Array(MASK_W * MASK_H);
    // Where the field holds ink (inkField.ts): only those cells are worked on.
    const inkBox = emptyBox();
    const aspect = art.width / art.height;
    // The picture itself (the canvas covers the whole frame around it).
    const picture = frame.querySelector<HTMLElement>("img[data-mc-prefetch]");
    if (!picture) return;
    const section = frame.closest<HTMLElement>("section[id]");
    const chapterId = section?.id;
    // This reveal, as the owner of the header's dark tone.
    const self = {};
    let gl: WebGLRenderingContext | null = null;
    const u: Record<string, WebGLUniformLocation | null> = {};
    let maskTex: WebGLTexture | null = null;
    // Set once cleanup has run: a late image load or callback must then do nothing.
    let disposed = false;
    // The drawing: loading, loaded (kept, to set up again after a lost context), failed loads.
    let loadingImg: HTMLImageElement | null = null;
    let drawingImg: HTMLImageElement | null = null;
    let fails = 0;
    let retryAt = 0;
    let broken = !webglWorks();
    let lost = false;
    let ready = false;
    let raf = 0;
    let last = 0;
    let time = 0;
    let inside = false;
    // The pointer's last place on the screen, wherever it was (the page can scroll the photo back
    // under a pointer that has not moved since).
    let lastPointer: { x: number; y: number } | null = null;
    // The opener's box and the pin under it (SketchToFire), and how far through the reveal the
    // page was when last looked at.
    const wrap = frame.parentElement;
    let lastP = 0;
    // The pointer in screen pixels; mapped onto the field every frame, so a scroll or the
    // opener's arrival zoom under a resting pointer is followed.
    let client: { x: number; y: number } | null = null;
    // Whether that is a finger (onTouch), not the mouse: a finger feeds the trail while the drawing
    // floods in too (step), and the flood still starts in the middle (fromPointer).
    let finger = false;
    // A finger lifted on the photo whose circle stays there (PARK_REST_S): `client` holds its last place and
    // it lays ink as a resting pointer; parkT, how long it has rested so.
    let parked = false;
    let parkT = 0;
    // Where the pointer was on the field last frame.
    let prev: { x: number; y: number } | null = null;
    // Where a finger's trail is, in screen pixels, gliding to `client` (FINGER_EASE_S); null for the
    // mouse, whose trail is right at the pointer.
    let head: { x: number; y: number } | null = null;
    // The reveal, from the scroll: the photo, the drawing flooding in (from `origin`), or open.
    let state: "photo" | "opening" | "open" = "photo";
    let origin = { x: 0.5, y: 0.5 };
    // The flood front for the scroll, and when the scroll last moved it.
    let floodT = FLOOD_TO;
    let scrolledAt = 0;
    // The flood front last drawn (a resize redraws it).
    let shownT = FLOOD_TO;
    // A touch screen (touchOpen): whether the page is held still now (hold), whether the arrow's glide
    // is running (gliding, until the pin's end or GLIDE_IDLE_MS without a move), and whether the reader
    // has yet to touch or tap anything since the chapter opened (landing: the page found past the top
    // meanwhile was put there by Back, a reload or a turn, so the chapter counts as opened).
    let holding = false;
    let gliding = false;
    let glideTimer = 0;
    // The sketch page's glide on to the next section (snap, SNAP_*): whether its listeners are on (armed),
    // whether it runs (snapping, held as the arrow's glide is, until it lands on snapY or GLIDE_IDLE_MS
    // without a move), and the finger whose way is being read.
    let snapArmed = false;
    let snapping = false;
    // A snap that took over from the arrow's glide part way through the reveal: the drawing goes on
    // flooding in with the scroll until the pin's end, rather than jumping to whole (kept).
    let snapThrough = false;
    let snapY = 0;
    let snapTimer = 0;
    let snapTouch: { id: number; x: number; y: number } | null = null;
    let landing = true;
    // When a finger last touched (a click just after it is that finger's tap, onClick).
    let touchedAt = -1e9;
    // The hint's ghost pointer (owner, 2 Dec; GHOST_*): whether it feeds the trail now, how long it has
    // moved in this visit (its place on the path, so a hidden page picks up where it left off), where it
    // was on the field last frame, and the wait before it starts.
    let ghostOn = false;
    let ghostT = 0;
    let ghostPrev: { x: number; y: number } | null = null;
    let ghostTimer = 0;

    const setup = (img: HTMLImageElement) => {
      if (disposed) return;
      gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      // Lost for now: not broken, onRestored sets up again (test, 3 Nov: read as broken for good, so
      // the pin and the hidden links never came back after a restore further down the page).
      if (gl?.isContextLost()) return;
      const hp = gl?.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (!gl || !hp || hp.precision === 0) {
        broken = true;
        header();
        return;
      }
      const compile = (type: number, src: string) => {
        const s = gl!.createShader(type);
        if (!s) return null;
        gl!.shaderSource(s, src);
        gl!.compileShader(s);
        return gl!.getShaderParameter(s, gl!.COMPILE_STATUS) ? s : null;
      };
      const vs = compile(gl.VERTEX_SHADER, VERTEX);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      const prog = vs && fs ? gl.createProgram() : null;
      if (!prog || !vs || !fs) {
        broken = !gl.isContextLost();
        header();
        return;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        broken = !gl.isContextLost();
        header();
        return;
      }
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const name of ["uSketch", "uMask", "uTime", "uAspect", "uSpan", "uVSpan", "uOrigin", "uFloodT", "uFloodMode", "uCarry"]) {
        u[name] = gl.getUniformLocation(prog, name);
      }
      const texture = (unit: number) => {
        const t = gl!.createTexture();
        gl!.activeTexture(gl!.TEXTURE0 + unit);
        gl!.bindTexture(gl!.TEXTURE_2D, t);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
        return t;
      };
      texture(0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      maskTex = texture(1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, MASK_W, MASK_H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
      gl.uniform1i(u.uSketch, 0);
      gl.uniform1i(u.uMask, 1);
      gl.uniform1f(u.uAspect, aspect);
      ready = true;
      lost = false;
      // (Shown again after a lost context: onLost hid it.)
      canvas.style.removeProperty("visibility");
      size();
      // Start from an empty field (nothing is laid while the drawing loads).
      mask.fill(0);
      bytes.fill(0);
      clearBox(inkBox);
      prev = null;
      head = null;
      last = 0;
      // One draw now, unseen (cleared at once), so the driver's first-use work on the program and
      // the drawing's texture lands here, not on the first frame of the scroll reveal.
      draw(FLOOD_TO);
      gl.finish();
      clear();
      // From the photo, so a drawing that loads with the page already past the reveal still shows
      // (review, 28 Oct: it stayed the photo until the reader scrolled back into the reveal).
      state = "photo";
      scrub();
      if (inside) run();
    };

    // The canvas's own layout size (not its on-screen rect, which the opener's arrival scales).
    // True when that resized (and so cleared) the canvas.
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      let w = Math.max(2, Math.round(canvas.clientWidth * dpr));
      let h = Math.max(2, Math.round(canvas.clientHeight * dpr));
      const k = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)));
      w = Math.round(w * k);
      h = Math.round(h * k);
      if (canvas.width === w && canvas.height === h) return false;
      canvas.width = w;
      canvas.height = h;
      return true;
    };

    // The drawing loads at once (the first scroll shows it); a failed load is tried again on a
    // later move, click or scroll, at least 2 s later, up to three times. True while it loads.
    const load = () => {
      if (ready || broken || lost) return false;
      if (loadingImg) return true;
      if (fails >= 3 || performance.now() < retryAt) return false;
      const { props } = getImageProps({ src: art.url, alt: "", width: art.width, height: art.height, quality: 75 });
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        img.onload = img.onerror = null;
        loadingImg = null;
        drawingImg = img;
        setup(img);
      };
      img.onerror = () => {
        img.onload = img.onerror = null;
        loadingImg = null;
        fails += 1;
        retryAt = performance.now() + 2000;
        header();
      };
      loadingImg = img;
      img.src = props.src;
      return true;
    };

    // A soft blob of ink into the field, at mask coordinates. Ink adds up (to INK_CAP); it is
    // shown through 1 - exp(-ink).
    const stamp = (mx: number, my: number, amount: number, cap = INK_CAP, radius = BLOB) => {
      const r = radius * PIC_COLS;
      const r2 = 2 * r * r;
      const x0 = Math.max(0, Math.floor(mx - r * 2.4));
      const x1 = Math.min(MASK_W - 1, Math.ceil(mx + r * 2.4));
      const y0 = Math.max(0, Math.floor(my - r * 2.4));
      const y1 = Math.min(MASK_H - 1, Math.ceil(my + r * 2.4));
      growBox(inkBox, x0, y0, x1, y1);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d2 = (x - mx) ** 2 + (y - my) ** 2;
          const i = y * MASK_W + x;
          if (mask[i] < cap) mask[i] = Math.min(cap, mask[i] + amount * Math.exp(-d2 / r2));
        }
      }
    };

    // A point on screen on the picture (u, v: 0..1 across the picture, u beyond it on the stone
    // beside it), and in mask coordinates. On-screen rects, so the opener's arrival zoom and the
    // page's scroll are taken into account.
    const toPicture = (cx: number, cy: number) => {
      const r = picture.getBoundingClientRect();
      return { u: (cx - r.left) / r.width, v: (cy - r.top) / r.height };
    };
    const toMask = (cx: number, cy: number) => {
      const { u, v } = toPicture(cx, cy);
      return { x: ((u + MARGIN) / (1 + 2 * MARGIN)) * MASK_W, y: v * MASK_H };
    };
    // The canvas's left and right edges (2rem past the frame's), in picture widths; and its top and
    // bottom in picture heights (0 and 1, but beyond them on a pinned phone frame with an upright
    // picture shorter than the screen).
    const span = () => {
      const c = canvas.getBoundingClientRect();
      const r = picture.getBoundingClientRect();
      return [
        (c.left - r.left) / r.width,
        (c.right - r.left) / r.width,
        (c.top - r.top) / r.height,
        (c.bottom - r.top) / r.height,
      ];
    };

    // Ink along a pointer's move since the last frame (mask coordinates), in proportion to the move's
    // length, or REST_INK while it rests; `wide` widens a finger's ribbon (FINGER_WIDTH).
    // (boost and restCap: the hint's brighter pool, GHOST_BRIGHT; the mouse and a finger lay as before.)
    const lay = (
      to: { x: number; y: number },
      from: { x: number; y: number } | null,
      wide: number,
      f: number,
      boost = 1,
      restCap = REST_CAP,
    ) => {
      const a = from ?? to;
      const dist = Math.hypot(to.x - a.x, to.y - a.y);
      const moved = (INK_PER_CELL / wide) * dist;
      const resting = moved < f * REST_INK;
      const amount = (resting ? f * REST_INK : moved) * boost;
      const n = Math.max(1, Math.ceil(dist / 1.5));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        stamp(a.x + (to.x - a.x) * t, a.y + (to.y - a.y) * t, amount / n, resting ? restCap : INK_CAP, BLOB * wide);
      }
    };
    // The hint's ghost on the field, ghostT into its path (GHOST_*): a figure of eight lying on its side,
    // its drift growing from still over GHOST_EASE_S and back to still by GHOST_MOVE_S (the path's own
    // middle then); still in the middle where nothing may move by itself.
    const ghostPoint = () => {
      const g = ghostStill.current || ghostT >= GHOST_MOVE_S ? 0 : Math.min(1, ghostT / GHOST_EASE_S, (GHOST_MOVE_S - ghostT) / GHOST_EASE_S);
      const grow = g * g * (3 - 2 * g);
      const a = (2 * Math.PI * ghostT) / GHOST_LOOP_S;
      const u = GHOST_AT.u + GHOST_AMP.u * grow * Math.sin(a);
      const v = GHOST_AT.v + GHOST_AMP.v * grow * Math.sin(2 * a);
      return { x: ((u + MARGIN) / (1 + 2 * MARGIN)) * MASK_W, y: v * MASK_H };
    };

    const step = (dt: number) => {
      // The model is tuned per 60 Hz frame; f scales it to the frame's real length, so the
      // screen's refresh rate does not change the trail.
      const f = dt * 60;
      // A finger's trail glides to the finger (FINGER_EASE_S); the mouse's is right at the pointer.
      let at = inside ? client : null;
      if (finger && at) {
        const k = 1 - Math.exp(-dt / FINGER_EASE_S);
        head = head ? { x: head.x + (at.x - head.x) * k, y: head.y + (at.y - head.y) * k } : { ...at };
        at = head;
      } else head = null;
      const pointer = at ? toMask(at.x, at.y) : null;
      // Feed, only on the photo: ink right at the pointer, along its move since the
      // last frame, in proportion to the move's length (so a swift swipe shows at once, as a
      // slow stroke does), or REST_INK while it rests. Anywhere over the field (the picture
      // and the stone beside it). A finger also while the drawing floods in (owner, 1 Dec: "as it moves
      // (also while scrolling)"): on a phone a few pixels of scroll start the flood (PHOTO_AT), so on the
      // photo alone a stroke that scrolls the page would leave almost nothing.
      const over = !!pointer && pointer.x >= 0 && pointer.x <= MASK_W && pointer.y >= 0 && pointer.y <= MASK_H;
      const feeding = over && (state === "photo" || (finger && !parked && state === "opening"));
      if (feeding && pointer) {
        // (A finger's ribbon is wider: FINGER_WIDTH.)
        lay(pointer, prev, finger ? FINGER_WIDTH : 1, f);
        prev = { ...pointer };
        if (parked) parkT += dt;
      } else prev = null;
      // The hint's ghost, on the photo only: as the mouse, mouse-sized (owner, 2 Dec: "small").
      const ghosting = ghostOn && state === "photo";
      if (ghosting) {
        ghostT += dt;
        const g = ghostPoint();
        lay(g, ghostPrev, GHOST_SIZE, f, GHOST_BRIGHT, INK_CAP);
        ghostPrev = g;
      } else ghostPrev = null;
      // Spread a little and fade, in steps of at most one 60 Hz frame's spread (stable).
      const subs = Math.max(1, Math.ceil(f));
      const s = (SPREAD * f) / subs;
      const self = 1 - 4 * s;
      const keep = Math.exp(-dt / subs / TRAIL_FADE_S);
      const drain = (INK_DRAIN * dt) / subs;
      for (let sub = 0; sub < subs; sub++) spreadInk(mask, tmp, MASK_W, MASK_H, inkBox, self, s, keep, drain);
      const max = inkToBytes(mask, bytes, MASK_W, inkBox);
      return { max, feeding, ghosting };
    };

    // The header: dark over the drawing (once it has loaded and half way through the reveal,
    // TONE_AT), white over the photo; over both only its logo, its links on hover from half way
    // ("hidden") and not at all before ("off"), while this chapter is shown and the drawing can
    // open: WebGL works and the drawing has loaded or may still (fewer than three failed loads;
    // review, 28 Oct: a merely slow load no longer drops it, which moved the page by a screen).
    // The tone is cleared only by the reveal that set it; the links' hide is taken over from the
    // page's early script (headerLinks.ts) on this chapter, or dropped where it cannot open. The
    // same attribute pins the opener (SketchToFire): when it comes or goes with the page scrolled,
    // the page is moved by the pin's height so the reader stays where they were, and the reveal
    // is looked at again.
    // Where the reader is, for that: the opener's bottom; on a phone the statement band's bottom. The
    // pin pulls the band up over the opener and trims its top padding (ChapterStory PHONE_RISE), so
    // from the band's bottom its words and all below stay where they were when a pin goes
    // mid-statement (a lost graphics context; test, 30 Nov: the band dropped 338 -> 547 px, 10 of
    // its 11 words to opacity 0). On a laptop the same as before.
    const readerAt = () =>
      (phone ? bandAfter(wrap)?.getBoundingClientRect().bottom : undefined) ?? (wrap ? wrap.getBoundingClientRect().bottom : 0);
    const isShown = () => !!chapterId && idOf(window.location.hash) === chapterId;
    const canOpenNow = () => !disposed && !broken && !lost && (ready || fails < 3);
    // A touch screen whose drawing can open, on this chapter while it is shown: where the hold applies.
    const holdHere = () => touchOpen && isShown() && canOpenNow();
    // The drawing kept (a touch screen, opened in this visit, the arrow's glide over): shown whole wherever
    // the page is, the header and the name as at the end of the reveal.
    const kept = () => touchOpen && opened.current && !gliding && !(snapping && snapThrough);
    // The hint (owner, 2 Dec; above): a touch screen whose drawing has loaded and can open, this chapter
    // shown and held at its photo (not opened, no glide), its photo not yet touched in this visit, the
    // page on view and the colour transition cleared off it.
    const ghostWanted = () =>
      touchOpen &&
      !touched.current &&
      ready &&
      state === "photo" &&
      !opened.current &&
      !gliding &&
      isShown() &&
      canOpenNow() &&
      document.visibilityState === "visible" &&
      !document.documentElement.hasAttribute(TRANSITION_ATTR);
    // Starts or stops the ghost as that changes: GHOST_DELAY_MS after it holds (at once once it has moved
    // in this visit, back on a hidden page); stopped, its pool is left to fade as a mouse's does.
    const ghostCheck = () => {
      if (!ghostWanted()) {
        window.clearTimeout(ghostTimer);
        ghostTimer = 0;
        if (ghostOn) {
          ghostOn = false;
          ghostPrev = null;
          run();
        }
        return;
      }
      if (ghostOn || ghostTimer) return;
      const start = () => {
        ghostTimer = 0;
        if (!ghostWanted()) return;
        ghostOn = true;
        ghostPrev = null;
        run();
      };
      if (ghostT > 0) start();
      else ghostTimer = window.setTimeout(start, GHOST_DELAY_MS);
    };
    let lastOpen = -1;
    const header = (p = lastP) => {
      // (Written only when they change: the scroll calls this every frame.)
      const html = document.documentElement;
      const pinAttr = phone ? PHONE_PIN : "data-header-links";
      const pinnedBefore = html.hasAttribute(pinAttr);
      const edge = readerAt();
      const shown = !!chapterId && idOf(window.location.hash) === chapterId;
      const canOpen = canOpenNow();
      // How far through the reveal the header and the name are: all the way with the drawing kept.
      const keep = kept();
      const q = keep ? 1 : p;
      // The header's tone: dark over the drawing from half way through its reveal (Cartier: half way
      // down its pin), on a phone too (user, 1 Nov: on a phone "on a little scroll, without even
      // changing the image, the Sunita Shekhawat title colour changes": the bar's own scroll rule
      // turned it dark over the photo; header.tsx now keeps to the picture while the bar is over it).
      if (!disposed && ready && q >= TONE_AT) {
        if (html.dataset.headerTone !== "dark") html.dataset.headerTone = "dark";
        toneOwner = self;
      } else if (toneOwner === self) {
        if (html.dataset.headerTone === "dark") delete html.dataset.headerTone;
        toneOwner = null;
      }
      if (phone) {
        // A phone: only the pin; the site's phone bar is left as it is.
        if (canOpen && shown) {
          if (!html.hasAttribute(PHONE_PIN)) html.setAttribute(PHONE_PIN, "");
          phonePinOwner = chapterId;
        } else if (phonePinOwner === chapterId || (phonePinOwner === null && shown)) {
          html.removeAttribute(PHONE_PIN);
          phonePinOwner = null;
        }
        // ...and the bar is see-through while the opener is what lies under it (header.tsx; user,
        // 29 Oct: "don't add the white strip in the header on the drawing image"): until the
        // opener's bottom, the statement band rising over it (ChapterStory), or the ink rising
        // above the band (InkWash's data-mc-ink-top), reaches the bar.
        const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
        const band = bandAfter(wrap);
        const next = band?.getBoundingClientRect().top ?? Infinity;
        // (The ink a little ahead, INK_LEAD of the screen: the bar's white eases in over 150 ms
        // and the flood rises faster than the scroll, so on a swipe it is solid before the red is
        // under the logo; review, 30 Oct.)
        const ink = Number(band?.dataset.mcInkTop ?? Infinity) - INK_LEAD * window.innerHeight;
        const over = canOpen && shown && Math.min(frame.getBoundingClientRect().bottom, next, ink) > bar + 1;
        if (shown || overOwner === chapterId) {
          if (over !== html.hasAttribute(OVER_OPENER)) {
            if (over) html.setAttribute(OVER_OPENER, "");
            else html.removeAttribute(OVER_OPENER);
          }
          overOwner = over ? chapterId : null;
        }
        // ...and the chapter's name in the drawing, until the band's own takes over.
        // (In full with the drawing kept, wherever the pin is.)
        const named = canOpen && shown && ready && p < 1 && html.hasAttribute(PHONE_PIN);
        const open = named ? Math.min(1, Math.max(0, (q - NAME_IN[0]) / (NAME_IN[1] - NAME_IN[0]))) : 0;
        if (open !== lastOpen) {
          frame.style.setProperty("--mc-open", open.toFixed(3));
          lastOpen = open;
        }
        if (section && named !== section.hasAttribute(NAMED)) section.toggleAttribute(NAMED, named);
      } else {
        if (canOpen && shown) {
          const links = q >= TONE_AT ? "hidden" : "off";
          if (html.dataset.headerLinks !== links) html.dataset.headerLinks = links;
          linksOwner = chapterId;
        } else if (linksOwner === chapterId || (linksOwner === null && shown)) {
          if (html.dataset.headerLinks) delete html.dataset.headerLinks;
          linksOwner = null;
        }
      }
      if (!disposed && wrap && html.hasAttribute(pinAttr) !== pinnedBefore && window.scrollY > 0) {
        // (Not as the screen turns: each turn there and back pushed the reader on by half a screen;
        // test, 3 Nov. The turn's own handling keeps the place then: the turn effect above, and on a touch
        // screen the point mid-screen, noteMid.)
        const shift = performance.now() - turnedAt < TURN_MS ? 0 : readerAt() - edge;
        if (Math.abs(shift) > 1) window.scrollTo({ top: Math.max(0, window.scrollY + shift), behavior: "instant" });
        requestAnimationFrame(scrub);
      }
      // The drawing can no longer open (it failed, the context was lost) or the chapter has gone: the
      // page is let go. (Only scrub holds it, where it knows the place.)
      if (holding && !holdHere()) hold(false);
    };
    const draw = (floodT: number) => {
      if (!gl || !ready) return;
      shownT = floodT;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MASK_W, MASK_H, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
      gl.uniform1f(u.uTime, time);
      const [l, r, t, b] = span();
      gl.uniform2f(u.uSpan, l, r);
      gl.uniform2f(u.uVSpan, t, b);
      gl.uniform2f(u.uOrigin, origin.x, origin.y);
      gl.uniform1f(u.uFloodT, floodT);
      gl.uniform1f(u.uFloodMode, state === "photo" ? 0 : 1);
      // The band under it carries the drawing's paper on (laptops and desktops, its own drawing).
      const band = bandAfter(wrap);
      gl.uniform1f(u.uCarry, !phoneArt && band?.dataset.mcPaperCarry === "1" ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const clear = () => {
      if (!gl) return;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    };

    const frameLoop = (now: number) => {
      raf = 0;
      if (disposed || !ready) {
        last = 0;
        return;
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      time += dt;
      const { max, feeding, ghosting } = step(dt);
      draw(state === "photo" ? FLOOD_TO : floodT);
      // Keep going while the trail moves, is fed (the hint's ghost too) or can still be seen, or the
      // flood's edge still ripples after a scroll; else rest (on the photo, cleared: below VISIBLE_INK
      // not even the haze shows; with the drawing in, as last drawn). A still ghost's pool, once formed,
      // rests as drawn (GHOST_SETTLE_S), unless something else moves; so does a moving one once it has
      // come to rest (GHOST_MOVE_S) and the rest of its trail has faded, and a lifted finger's circle
      // (PARK_REST_S).
      const rippling = state === "opening" && now - scrolledAt < RIPPLE_MS;
      const restAt = ghostStill.current ? GHOST_SETTLE_S : GHOST_MOVE_S + 2 * TRAIL_FADE_S;
      const settled =
        !rippling &&
        ((ghosting && ghostT >= restAt && !feeding) || (parked && !ghosting && state === "photo" && parkT >= PARK_REST_S));
      if (!settled && (max >= VISIBLE_INK || feeding || ghosting || rippling)) raf = requestAnimationFrame(frameLoop);
      else {
        last = 0;
        if (state === "photo" && !settled) {
          mask.fill(0);
          bytes.fill(0);
          clearBox(inkBox);
          clear();
        }
      }
    };
    const run = () => {
      if (!raf && !disposed) raf = requestAnimationFrame(frameLoop);
    };

    // The reveal follows the scroll, as on Cartier (user, 27 Oct: "apply Cartier like effects":
    // "Cartier's scroll reveal", in place of the photo holding the page): the opener stays
    // pinned for half a screen of scroll (SketchToFire PIN), and over that the drawing floods in
    // from the pointer (or the middle), running back on a scroll up; the header turns dark half
    // way (TONE_AT). On the photo, at the top, the pointer's trail shows the drawing as before.
    const pinned = () => {
      if (!wrap) return { p: 0, dist: 0 };
      let dist = wrap.offsetHeight - frame.offsetHeight;
      // No pin (a window taller than wide: the frame is shorter than the screen, and a pinned
      // frame would sit over an empty screen of ground; review, 28 Oct): the drawing comes in
      // as the frame scrolls away, over its first PORTRAIT_SPAN.
      if (dist <= 1) dist = frame.offsetHeight * PORTRAIT_SPAN;
      if (dist <= 1) return { p: 0, dist: 0 };
      return { p: Math.min(1, Math.max(0, -wrap.getBoundingClientRect().top / dist)), dist };
    };
    // (From the middle under a finger, as before a finger was followed: owner, 1 Dec, "the spread from
    // the middle on scroll stays".)
    const fromPointer = () => (inside && client && !finger ? toPicture(client.x, client.y) : { u: 0.5, v: 0.5 });
    const scrub = () => {
      if (disposed) return;
      const { p } = pinned();
      // A touch screen (owner, 1 Dec, above): found past the top before the reader touched anything (an
      // arrival there), through the whole reveal by the arrow's glide, or focus sent off the screen
      // (onHoldFocus), the chapter counts as opened and its drawing is kept. The
      // arrow's glide ends at the pin's end. At the top on the photo, until then, the page is held, and
      // through the glide too, so a finger cannot cut it short.
      // Only the arrow opens it (owner, 1 Dec: "I told you only when user click -> click to discover
      // only then sketch page open"): until then the page is held at the top whatever moved it (a
      // finger, the header bar, a wheel or trackpad, a key: put back at once), and no scroll floods the
      // drawing in; the photo stays.
      let shut = false;
      if (holdHere()) {
        if (landing && p > PHOTO_AT) opened.current = true;
        if (gliding) {
          if (p >= OPENED_AT) {
            gliding = false;
            window.clearTimeout(glideTimer);
          } else glideIdle();
        }
        if (snapping) {
          if (Math.abs(window.scrollY - snapY) < 1) {
            snapping = false;
            snapThrough = false;
            window.clearTimeout(snapTimer);
          } else snapIdle();
        }
        shut = !opened.current && !gliding;
        hold(gliding || shut || snapping);
        if (shut && window.scrollY > 0.5 && !document.documentElement.hasAttribute("data-nav-lock")) {
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      } else hold(false);
      snapArm(snapZone());
      const keep = kept();
      // The sketch page has no arrow nor "Click to discover" (owner, 2 Dec; ScrollHint): the drawing is open.
      frame.toggleAttribute("data-mc-kept", keep && canOpenNow());
      const back = !keep && (shut || p <= PHOTO_AT || (p < PHOTO_HEADING && scrollGoal() <= 4));
      const next = keep ? "open" : back ? "photo" : p >= 1 ? "open" : "opening";
      if (next !== "photo" && !ready) load();
      const was = state;
      // The flood starts from the pointer; the trail is no longer fed and fades out under it (a mouse;
      // under a finger it starts in the middle and the finger's trail is still fed).
      if (was === "photo" && next !== "photo") {
        const at = fromPointer();
        origin = { x: at.u, y: Math.min(1, Math.max(0, at.v)) };
      }
      state = next;
      floodT = keep ? FLOOD_TO : FLOOD_FROM + (FLOOD_TO - FLOOD_FROM) * easeInOutCubic(p);
      lastP = p;
      header(p);
      // The hint follows: on at the held photo, off as the drawing opens or the chapter goes.
      ghostCheck();
      if (!ready) return;
      if (state === "photo") {
        if (was !== "photo") {
          // The pointer over the photo again, even if it has not moved since it was elsewhere on the
          // page (user, 27 Oct: "I don't see the white circle when I scroll back from the drawing":
          // a trackpad scrolls back under a still pointer, and the trail waited for it to move).
          if (!inside && lastPointer) {
            const r = frame.getBoundingClientRect();
            const { x, y } = lastPointer;
            if (r.width > 0 && x >= r.left && x < r.right && y >= r.top && y < r.bottom) {
              inside = true;
              client = { x, y };
              prev = null;
              head = null;
            }
          }
          // The trail's pool at the pointer at once, where the flood ran back to, so the circle is
          // there without building up from nothing.
          if (inside && client) {
            const m = toMask(client.x, client.y);
            stamp(m.x, m.y, REST_CAP, REST_CAP, finger ? BLOB * FINGER_WIDTH : BLOB);
          }
          draw(FLOOD_TO);
        }
        run();
        return;
      }
      if (state === "open" && was === "open") return;
      scrolledAt = performance.now();
      draw(state === "open" ? FLOOD_TO : floodT);
      if (state === "opening") run();
    };
    // Cartier's click on its opener: a glide through the reveal to the drawing, over
    // 0.5 + 2 x (1 - progress) s (SmoothScroll; natively where the page does not glide).
    const glideIn = () => {
      const { p, dist } = pinned();
      if (!wrap || dist <= 0 || p >= 1) return false;
      const y = wrap.getBoundingClientRect().top + window.scrollY + dist;
      // Slower on a touch screen (owner, 1 Dec: "When user click -> click to discover then the transition
      // effect make it slow"): 4 s from the photo, against a laptop's 2.5 s.
      const seconds = touchOpen ? 0.8 + 3.2 * (1 - p) : 0.5 + 2 * (1 - p);
      if (!smoothScrollTo(y, seconds)) window.scrollTo({ top: y, behavior: "smooth" });
      return true;
    };
    // Leaving the chapter, or picking it again: the photo, at once, with no trail and the header
    // white (the page is put at its top by the hash jump). (On a touch screen the page is let go
    // meanwhile; where it lands, scrub holds it again or keeps the drawing.)
    const reset = () => {
      gliding = false;
      window.clearTimeout(glideTimer);
      snapping = false;
      snapThrough = false;
      window.clearTimeout(snapTimer);
      snapArm(false);
      hold(false);
      // (The hint too: scrub starts it again where it applies.)
      ghostOn = false;
      ghostPrev = null;
      window.clearTimeout(ghostTimer);
      ghostTimer = 0;
      if (parked) finger = false;
      parked = false;
      inside = false;
      client = null;
      prev = null;
      head = null;
      mask.fill(0);
      bytes.fill(0);
      clearBox(inkBox);
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      clear();
      state = "photo";
      lastP = 0;
      header();
      // Where the page lands (the hash jump, or Back to a scrolled place), the reveal follows.
      requestAnimationFrame(scrub);
    };
    // A new visit to the chapter (opened from the main screen or the menu, Back or Forward to it), or the
    // page leaving it: not opened, and the place it lands on decides (scrub: at the top the photo and,
    // on a touch screen, the hold; anywhere else opened). A lost context (onLost) is not a new visit.
    const newVisit = () => {
      opened.current = false;
      landing = true;
      // The hint shows again, from the start of its path.
      touched.current = false;
      ghostT = 0;
      reset();
    };
    // The arrow's glide is over once the page has rested a while, wherever it is (scrub ends it at the
    // pin's end): the drawing is kept from there and the page let go.
    const glideIdle = () => {
      window.clearTimeout(glideTimer);
      glideTimer = window.setTimeout(() => {
        if (!gliding) return;
        gliding = false;
        scrub();
      }, GLIDE_IDLE_MS);
    };
    // The hold (owner, 1 Dec, above): while it holds, a finger's move is cancelled, so the page does not
    // scroll, and the trail still follows the finger (onTouch: with nothing scrolling, its touch events
    // come at their full rate). Listened to only while it holds: a listener that may cancel makes the
    // browser wait on the page before each scroll. Not a touch that starts on a dialog (NOT_HELD) or
    // anything fixed over the page other than the site's header bar (which is held: a swipe on it would
    // scroll the page), nor any while the header's menu holds its own lock (data-nav-lock, header.tsx):
    // those keep their own taps and scrolling.
    let looked: { target: EventTarget | null; free: boolean } = { target: null, free: false };
    const freeTouch = (target: EventTarget | null) => {
      if (document.documentElement.hasAttribute("data-nav-lock")) return true;
      if (target === looked.target) return looked.free;
      let free = target instanceof Element && !!target.closest(NOT_HELD);
      const bar = target instanceof Element && !!target.closest("header");
      for (let el = target instanceof Element ? target : null; !free && !bar && el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).position === "fixed") free = true;
      }
      looked = { target, free };
      return free;
    };
    // A touch on the photo, for the hint: over the frame (the see-through header bar over it included, as
    // the finger's trail draws there too), not on a control (CONTROLS) nor on a dialog or a panel fixed
    // over the page (freeTouch: the cookie notice, the open menu), so a tap on "Reject All" or the menu
    // button leaves the hint running.
    const onPhoto = (x: number, y: number, target: EventTarget | null) => {
      const r = frame.getBoundingClientRect();
      if (!(r.width > 0 && x >= r.left && x < r.right && y >= r.top && y < r.bottom)) return false;
      if (target instanceof Element && target.closest(CONTROLS)) return false;
      return !freeTouch(target);
    };
    const onHoldMove = (e: TouchEvent) => {
      // One finger only: two are a pinch, which zooms as ever, and once the view is zoomed in one finger
      // pans it. (Not cancellable once the browser has begun a scroll: left alone.)
      if (!e.cancelable || e.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.01) return;
      if (freeTouch(e.target)) return;
      e.preventDefault();
    };
    // A wheel or trackpad (a touch screen with a mouse, or a phone-size window on a computer) and the
    // scrolling keys are held too, outside the menu and dialogs.
    const onHoldWheel = (e: WheelEvent) => {
      if (e.ctrlKey || freeTouch(e.target)) return;
      if (e.cancelable) e.preventDefault();
    };
    const onHoldKey = (e: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
      if (freeTouch(t)) return;
      e.preventDefault();
    };
    // Focus sent off the screen while held (Tab past the arrow, a screen reader's next link): the reader
    // goes on down the page, so the chapter counts as opened and the browser's scroll to it stays (final
    // test, 2 Dec: 14 Tabs left the page at the top and the focused link was never shown). Focus on what
    // is in view (the header, the arrow) changes nothing. Not during the arrow's glide.
    const onHoldFocus = (e: FocusEvent) => {
      const t = e.target;
      if (!(t instanceof Element) || gliding || opened.current) return;
      const r = t.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) return;
      opened.current = true;
      requestAnimationFrame(scrub);
    };
    const hold = (on: boolean) => {
      if (on === holding) return;
      holding = on;
      if (on) {
        document.addEventListener("touchmove", onHoldMove, { passive: false });
        document.addEventListener("wheel", onHoldWheel, { passive: false });
        document.addEventListener("keydown", onHoldKey);
        document.addEventListener("focusin", onHoldFocus);
      } else {
        document.removeEventListener("touchmove", onHoldMove);
        document.removeEventListener("wheel", onHoldWheel);
        document.removeEventListener("keydown", onHoldKey);
        document.removeEventListener("focusin", onHoldFocus);
      }
    };
    // The sketch page (SNAP_*): a touch screen with the drawing opened in this visit (kept, or the arrow's
    // glide still running: test, 2 Dec, the owner's "it takes 3-4 scrolls" was swipes during that glide's
    // slow last second, the drawing already whole to the eye, held), this chapter shown, the page at or
    // above the pin's end (the drawing pinned at the top; on a phone the statement band still rising
    // under it).
    const snapZone = () => {
      if (!wrap || snapping || !opened.current || !holdHere()) return false;
      const { dist } = pinned();
      return dist > 0 && window.scrollY <= wrap.getBoundingClientRect().top + window.scrollY + dist + 2;
    };
    // Where the glide lands: the next section's top a little under the site's header (SNAP_BELOW_BAR; on a
    // phone the statement band, which the pin pulls up over the opener's end; without one, the opener's
    // end), within the page.
    const snapTarget = () => {
      if (!wrap) return null;
      const next = bandAfter(wrap);
      const at = next ? next.getBoundingClientRect().top : wrap.getBoundingClientRect().bottom;
      const bar = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return Math.round(Math.min(max, at + window.scrollY - bar - SNAP_BELOW_BAR * window.innerHeight));
    };
    const snapIdle = () => {
      window.clearTimeout(snapTimer);
      snapTimer = window.setTimeout(() => {
        if (!snapping) return;
        snapping = false;
        snapThrough = false;
        scrub();
      }, GLIDE_IDLE_MS);
    };
    // Glides on to the next section, held as the arrow's glide is (a finger, a wheel or a key cannot cut it
    // short); false where there is nowhere further to go. From within the arrow's glide it takes over (the
    // drawing floods on with the scroll to the pin's end: snapThrough).
    const snap = () => {
      const y = snapTarget();
      if (y === null || y <= window.scrollY + 4) return false;
      snapThrough = gliding;
      if (gliding) {
        gliding = false;
        window.clearTimeout(glideTimer);
      }
      const seconds = SNAP_S + (SNAP_PER_SCREEN_S * (y - window.scrollY)) / window.innerHeight;
      if (!smoothScrollTo(y, seconds)) window.scrollTo({ top: y, behavior: "smooth" });
      snapping = true;
      snapY = y;
      snapArm(false);
      hold(true);
      snapIdle();
      return true;
    };
    // A finger on the sketch page: until its way is read its moves are held here, unseen by the page's
    // finger scrolling (SmoothScroll, which starts afresh from where the finger is once let go); up the
    // page (the finger moving up) it glides on once it has gone SNAP_SWIPE_PX, any other way it is let go. Not a pinch, a zoomed view,
    // nor a touch on the menu, a dialog or a panel over the page (freeTouch).
    const onSnapStart = (e: TouchEvent) => {
      const t = e.touches[0];
      snapTouch = e.touches.length === 1 && t && !freeTouch(e.target) ? { id: t.identifier, x: t.clientX, y: t.clientY } : null;
    };
    const onSnapMove = (e: TouchEvent) => {
      const s = snapTouch;
      if (!s) return;
      const t = e.touches[0];
      if (!e.cancelable || e.touches.length !== 1 || t.identifier !== s.id || (window.visualViewport?.scale ?? 1) > 1.01) {
        snapTouch = null;
        return;
      }
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SNAP_DECIDE_PX) {
        e.preventDefault();
        return;
      }
      if (!(dy < 0 && -dy >= Math.abs(dx))) {
        snapTouch = null;
        return;
      }
      // Down the page: held still until it is a real swipe.
      if (-dy < SNAP_SWIPE_PX) {
        e.preventDefault();
        return;
      }
      snapTouch = null;
      if (snap()) e.preventDefault();
    };
    // A wheel or trackpad down (an iPad with one), and the keys that scroll down.
    const onSnapWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !e.cancelable || e.deltaY <= 0 || Math.abs(e.deltaX) > e.deltaY || freeTouch(e.target)) return;
      if (snap()) e.preventDefault();
    };
    const onSnapKey = (e: KeyboardEvent) => {
      if (!SNAP_KEYS.has(e.key) || e.altKey || e.ctrlKey || e.metaKey || (e.key === " " && e.shiftKey)) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
      if (freeTouch(t)) return;
      if (snap()) e.preventDefault();
    };
    // Listened to only on the sketch page (scrub), as the hold's are while it holds.
    const snapArm = (on: boolean) => {
      if (on === snapArmed) return;
      snapArmed = on;
      if (on) {
        document.addEventListener("touchstart", onSnapStart, { passive: true });
        document.addEventListener("touchmove", onSnapMove, { passive: false });
        document.addEventListener("wheel", onSnapWheel, { passive: false });
        document.addEventListener("keydown", onSnapKey);
      } else {
        document.removeEventListener("touchstart", onSnapStart);
        document.removeEventListener("touchmove", onSnapMove);
        document.removeEventListener("wheel", onSnapWheel);
        document.removeEventListener("keydown", onSnapKey);
        snapTouch = null;
      }
    };

    // The pointer is followed on the whole document and checked against the frame's rect, so
    // the water also follows it where the header lies over the photo (the header takes the
    // pointer there, and the frame's own events stopped at it: user, 26 Oct, "why is the effect
    // not working in the upper part?"). A hidden chapter's frame has no rect.
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // (A mouse after a finger's circle left on the photo: the mouse's trail, from here.)
      if (parked) {
        parked = false;
        finger = false;
        prev = null;
        head = null;
      }
      lastPointer = { x: e.clientX, y: e.clientY };
      const r = frame.getBoundingClientRect();
      const over = r.width > 0 && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
      if (!over) {
        if (inside) onLeave();
        return;
      }
      if (!inside) {
        inside = true;
        prev = null;
      }
      load();
      client = { x: e.clientX, y: e.clientY };
      if (state === "photo") run();
    };
    const onLeave = () => {
      inside = false;
      client = null;
      head = null;
    };
    // The pointer out of the window: no place to lay the trail when the photo comes back
    // (review, 28 Oct: a circle stayed where it had left).
    const onOut = (e: PointerEvent) => {
      // (Not a finger's pointer, which leaves as the page starts to scroll under it: the finger's own
      // touch events say when it lifts, onTouch.)
      if (finger && e.pointerType !== "mouse") return;
      onLeave();
      lastPointer = null;
    };
    // A finger (owner, 1 Dec, above): one finger feeds the same trail as the mouse (fingerTo, as
    // onMove), and lifting it is the mouse leaving, so the trail fades the same way and nothing stays.
    // Two fingers (a pinch) lay nothing until all are up. From touch events, passive and never
    // cancelled here (the hold cancels a move with its own listener, onHoldMove), so wherever the page
    // is not held it scrolls and zooms as ever: a finger's pointer events stop once the page scrolls
    // under it (pointercancel), its touch events go on. (The mouse is followed as before.)
    let pinch = false;
    // The finger's last reported place, and the page's scroll then.
    let touchAt: { x: number; y: number; sx: number; sy: number } | null = null;
    const fingerTo = (x: number, y: number) => {
      // A new touch after a circle was left: the trail starts afresh under it (no stroke from the old
      // place), and the old circle fades as a moving pointer's does.
      if (parked) {
        parked = false;
        prev = null;
        head = null;
      }
      finger = true;
      lastPointer = { x, y };
      const r = frame.getBoundingClientRect();
      const over = r.width > 0 && x >= r.left && x < r.right && y >= r.top && y < r.bottom;
      if (!over) {
        if (inside) onLeave();
        return;
      }
      if (!inside) {
        inside = true;
        prev = null;
        head = null;
      }
      load();
      client = { x, y };
      if (state !== "open") run();
    };
    // The finger lifted (or its touch was cancelled: iOS's long press on the picture): on the photo, one
    // finger (not a pinch), its circle stays where it stopped (park, PARK_REST_S); anywhere else it goes.
    const fingerUp = (park = false) => {
      touchAt = null;
      if (!finger || parked) return;
      // (Touch screens only: a touchscreen laptop's finger leaves as before.)
      if (park && touchOpen && inside && client && state === "photo" && canOpenNow()) {
        parked = true;
        parkT = 0;
        // (The trail's glide lands on the finger's last place.)
        touched.current = true;
        ghostCheck();
        run();
        return;
      }
      finger = false;
      onLeave();
      lastPointer = null;
    };
    const onTouch = (e: TouchEvent) => {
      touchedAt = performance.now();
      // The reader has touched the page: from now on a move past the top is theirs, not an arrival.
      if (e.type === "touchstart") landing = false;
      // The first touch on the photo hands the hint over to the finger, for the rest of the visit.
      if (e.type === "touchstart" && !touched.current) {
        for (const t of Array.from(e.changedTouches)) {
          if (!onPhoto(t.clientX, t.clientY, e.target)) continue;
          touched.current = true;
          ghostCheck();
          break;
        }
      }
      const n = e.touches.length;
      const wasPinch = pinch;
      if (n > 1) pinch = true;
      else if (n === 0) pinch = false;
      const t = e.touches[0];
      if (n !== 1 || pinch || !t) {
        fingerUp(n === 0 && !wasPinch);
        return;
      }
      touchAt = { x: t.clientX, y: t.clientY, sx: window.scrollX, sy: window.scrollY };
      fingerTo(t.clientX, t.clientY);
    };
    // While the page scrolls under the finger, Chrome sends its touch events only about every 200 ms
    // (test, 1 Dec: 217 ms apart), so in between it is followed by the scroll: a finger holds its place
    // on the page as it pans it, so on the screen it has moved by what the page scrolled.
    const onFingerScroll = () => {
      if (touchAt) fingerTo(touchAt.x - (window.scrollX - touchAt.sx), touchAt.y - (window.scrollY - touchAt.sy));
    };
    // Whether a click came from a mouse: never just after a finger touched, else by its pointer's type
    // where the browser gives one. (Safari on an iPhone calls a finger's tap a mouse's click, Chrome there a
    // touch: a tap beside the arrow started the glide with the chapter not opened, so the name came in over
    // the photo for 4 s and went again; user, 12 Dec, video from an iPhone.)
    const byMouse = (e: MouseEvent) => {
      if (performance.now() - touchedAt <= 1000) return false;
      const type = (e as Partial<PointerEvent>).pointerType;
      return type ? type === "mouse" : true;
    };
    // Opens the drawing on a touch screen held at its photo: the glide, and the chapter counts as opened
    // (a glide without that is put back to the top by scrub at every step).
    const openDrawing = () => {
      load();
      if (!glideIn()) return false;
      opened.current = true;
      gliding = true;
      hold(true);
      glideIdle();
      // (The hint stops: the drawing opens.)
      ghostCheck();
      return true;
    };
    // The arrow, when a point is on it or on its words (ScrollHint; the words take no pointer, so a tap on
    // them reaches the frame), with a little room around each, while they show.
    const arrowAt = (x: number, y: number) => {
      const hint = frame.querySelector<HTMLElement>("[data-mc-hint]");
      const button = hint?.querySelector<HTMLElement>("button");
      // (Not on the sketch page, where the arrow is hidden: data-mc-kept, ScrollHint.)
      if (!hint || !button || hint.dataset.away === "true" || frame.hasAttribute("data-mc-kept")) return null;
      for (const el of [hint.querySelector("p"), button]) {
        const r = el?.getBoundingClientRect();
        if (r && r.width > 0 && x >= r.left - ARROW_ROOM && x <= r.right + ARROW_ROOM && y >= r.top - ARROW_ROOM && y <= r.bottom + ARROW_ROOM) return button;
      }
      return null;
    };
    // A click on the opener glides through the reveal (the "Scroll to discover" arrow has its
    // own say, onDiscover). On a touch screen whose drawing can open, a finger's tap does not: only the
    // arrow opens it there (owner, 1 Dec: "when user click on below Click to discover"), its words
    // included; a mouse's click still glides.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest("[data-mc-hint]")) return;
      landing = false;
      if (holdHere() && !byMouse(e)) {
        arrowAt(e.clientX, e.clientY)?.click();
        return;
      }
      if (holdHere() && !opened.current) {
        openDrawing();
        return;
      }
      load();
      glideIn();
    };
    const onChapterOpen = (e: Event) => {
      if (chapterId && (e as CustomEvent<string>).detail === chapterId) newVisit();
    };
    // Back or Forward to this chapter: the browser puts the reader back straight after popstate and
    // only then sends hashchange (review, 2 Nov, traced: at hashchange y was already the 3000 left
    // at). A pin arriving there pushed the page down by its height, by the shift above or by the
    // browser's scroll anchoring, half a screen too far each time. Set here, the page is its full
    // height, pin included, when the position comes back. (Only set: leaving is left to hashchange.)
    const onPop = () => {
      if (chapterId && idOf(window.location.hash) === chapterId) header();
    };
    // The opener's "Scroll to discover" arrow (ScrollHint) glides through the reveal, as a click. On a
    // touch screen at the photo it is what opens the drawing ("Click to discover"; owner, 1 Dec): the
    // chapter counts as opened, the page stays held through the glide (scrub), then is let go with the
    // drawing kept. With the drawing kept it glides to the pin's end, where the story starts.
    const onDiscover = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== chapterId) return;
      landing = false;
      if (holdHere() && !opened.current) {
        if (openDrawing()) e.preventDefault();
        return;
      }
      if (glideIn()) e.preventDefault();
    };
    // A lost graphics context: the photo again; set up afresh if the browser restores it (setup shows
    // the canvas again). Hidden meanwhile, as OpenerLight's: once its layout changes (the pin going)
    // Chrome paints a lost canvas opaque white with a broken-canvas mark, so the photo under it
    // showed as a white screen (test, 30 Nov). The pin goes with it (canOpen), as where WebGL is off.
    const onLost = (e: Event) => {
      e.preventDefault();
      ready = false;
      lost = true;
      canvas.style.visibility = "hidden";
      reset();
    };
    const onRestored = () => {
      if (drawingImg) setup(drawingImg);
      else {
        lost = false;
        load();
      }
    };
    const ro = new ResizeObserver(() => {
      // A resize clears the canvas: draw what was there again.
      if (size() && ready) draw(shownT);
    });
    ro.observe(canvas);
    document.addEventListener("pointermove", onMove, { passive: true });
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) {
      document.addEventListener(type, onTouch, { passive: true });
    }
    // (Before the reveal's own scroll, so it finds the finger where it now is.)
    window.addEventListener("scroll", onFingerScroll, { passive: true });
    document.documentElement.addEventListener("pointerleave", onOut);
    frame.addEventListener("click", onClick);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    window.addEventListener("hashchange", newVisit);
    window.addEventListener("popstate", onPop);
    window.addEventListener("mc:chapter-open", onChapterOpen);
    window.addEventListener("mc:discover", onDiscover);
    window.addEventListener("scroll", scrub, { passive: true });
    // The ink's top moved (InkWash, in its own frame): the bar's see-through state follows it.
    const onInkTop = () => header();
    window.addEventListener("mc:ink-top", onInkTop);
    // The band now carries the paper on, or no longer: drawn again at once.
    const onCarry = () => draw(shownT);
    window.addEventListener("mc:paper-carry", onCarry);
    // Each glided step (SmoothScroll), in its own frame.
    const unfollow = onScrollFrame(scrub);
    // The hint (touch screens only): it waits for the colour transition to clear off the page and stops
    // while the page is hidden.
    const transitionWatch = touchOpen ? new MutationObserver(ghostCheck) : null;
    transitionWatch?.observe(document.documentElement, { attributes: true, attributeFilter: [TRANSITION_ATTR] });
    document.addEventListener("visibilitychange", ghostCheck);
    load();
    scrub();
    return () => {
      unfollow();
      disposed = true;
      hold(false);
      snapArm(false);
      window.clearTimeout(snapTimer);
      frame.removeAttribute("data-mc-kept");
      window.clearTimeout(glideTimer);
      window.clearTimeout(ghostTimer);
      transitionWatch?.disconnect();
      document.removeEventListener("visibilitychange", ghostCheck);
      if (loadingImg) loadingImg.onload = loadingImg.onerror = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("pointermove", onMove);
      for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) {
        document.removeEventListener(type, onTouch);
      }
      window.removeEventListener("scroll", onFingerScroll);
      document.documentElement.removeEventListener("pointerleave", onOut);
      frame.removeEventListener("click", onClick);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      window.removeEventListener("hashchange", newVisit);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("mc:chapter-open", onChapterOpen);
      window.removeEventListener("mc:discover", onDiscover);
      window.removeEventListener("scroll", scrub);
      window.removeEventListener("mc:ink-top", onInkTop);
      window.removeEventListener("mc:paper-carry", onCarry);
      header();
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [on, phone, phoneArt, motionReady, touchOpen, art.url, art.width, art.height]);

  if (!on) return null;
  // On a pinned phone frame the canvas is the screen: across, the screen's part of a picture wider
  // than it (SketchToFire LAYER_COVER), a pixel over each edge so sub-pixel rounding leaves no
  // hairline of the photo; up and down, from the screen's top (half the screen less half the
  // picture above an upright phone picture shorter than the screen, LAYER_PHONE; else 0: the
  // layer's own height, so a classic scrollbar's width cannot shift it) and a screen tall, a pixel
  // over each. A new canvas whenever the mode changes: the old one's context is lost on cleanup, and the
  // browser gives it back for the same canvas, still lost. So the key holds all that starts the effect
  // again: with the layout alone in it, a screen that turned into a phone first and a touch screen a
  // moment later lost its drawing and its "Click to discover" for good (user, 12 Dec: "WHere is click to
  // discover?", Chrome put into phone view without a refresh).
  // With the chapter's upright phone pair, LAYER_PHONE may also lift the picture so the name stays 48px
  // above the frame's bottom (100lvh down; under that the frame's part behind a floating bar, --mc-under,
  // SketchToFire, which the canvas covers too); the canvas follows that lift too (LAYER_PHONE's min() turned round, and
  // today's rule under the same media query where LAYER_PHONE turns to the landscape picture), or it
  // ended up to 26px short of the frame's bottom, a straight line under the name (test, 30 Nov, 740 x 951).
  return (
    <canvas
      key={`${phone ? "phone" : "wide"}-${touchOpen ? "touch" : "mouse"}-${art.url}`}
      ref={ref}
      aria-hidden="true"
      className={
        "pointer-events-none absolute inset-y-0 -left-8 block h-full w-[calc(100%+4rem)] " +
        "[html[data-mc-phone-pin]_&]:left-[calc(50%-50vw-1px)] [html[data-mc-phone-pin]_&]:w-[calc(100vw+2px)] " +
        (sketchPhone
          ? "[html[data-mc-phone-pin]_&]:top-[calc(max((100%_-_100lvh)/2,0.84*100%_+_48px_-_100lvh)_-_1px)] " +
            "[@media(max-width:1023px)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!top-[calc((100%-100lvh)/2-1px)] [@media(min-width:1024px)_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)_and_(min-aspect-ratio:791/1000)]:[html[data-mc-phone-pin]_&]:!top-[calc((100%-100lvh)/2-1px)] "
          : "[html[data-mc-phone-pin]_&]:top-[calc((100%-100lvh)/2-1px)] ") +
        "[html[data-mc-phone-pin]_&]:h-[calc(100lvh+2px+var(--mc-under,0px))]"
      }
    />
  );
}
