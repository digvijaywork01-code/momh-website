/*
 * Colour's Story: the effect values (23 Oct, the user brought the Cartier-style effects
 * into this build). None of these is measured from an artboard: the artboards draw the
 * page at rest only. They are our own values, set by eye against Cartier's timings
 * (research/u2-cartier-bubble-mechanics.md, cartier-research-sep/cartier-01.txt) and the
 * prototype (bubble-proto/), and every one waits on the designer's sign-off (D9).
 * Layout numbers stay in layout1440.ts; nothing here moves anything at rest.
 *
 * Cartier technique -> ours:
 *  hover bloom (painted plate, noise mask, ~0.83 s)   -> a radial bloom in glowHex behind the plaque, 0.8 s
 *  camera zoom 5% toward the stone + gem glint         -> plaque lift 6 px, scale 1.04, longer shadow, gloss sweep
 *  "Discover {stone}" hint                             -> the plaque's names fade in under it
 *  camera parallax (fine pointers only)                -> plaques 8 px, ground and lockup 4 px
 *  5x dive + transition video                          -> the user's own video for the red, else smoke from the click (colourTransition.ts)
 *  packshot bokeh pair at the right edge               -> two generated bokeh discs over the opener
 *  ~1,200 bokeh particles over the paper section       -> gold motes behind the photos on the chapter ground
 *  GPU fluid ink reveal                                -> a CSS mask of growing soft blobs, per photo
 */

/** A soft settle for reveals. */
export const EASE_SETTLE = "cubic-bezier(.2,.7,.2,1)";

/** Section A: the opener arrives from a soft blur and a little closer. */
export const OPENER = { duration: 1500, fromScale: 1.045, fromBlur: 8 } as const;
/**
 * Section A after the colour transition, as on Cartier's stone pages (user, 24 Oct: "the
 * jewellery image moves from out to inside, like a zoom"): the picture arrives larger, soft
 * and over-bright, and settles as the colour clears. Cartier's Haryma at 1440 x 900, from
 * the first frame it shows: 1.39x, 1.16x half a second later, 1.03x at 0.95 s, at rest by
 * about 1.3 s, scaled from the top centre (the necklace hangs from the top edge); its haze
 * and blur gone by about 1 s. Our colour uncovers the jewellery from right to left, its
 * right edge about 0.75 s after the clearing starts: so the picture waits, larger and hazy,
 * under the colour (`delay`, held), and then settles on Cartier's curve. Measured here at
 * 1440 x 900 (24 Oct): 1.37x at first sight, 1.18x 0.43 s later, 1.06x at 0.9 s, at rest
 * 2.3 s after the colour starts to clear.
 */
export const OPENER_AFTER_COLOUR = {
  fromScale: 1.45,
  delay: 600,
  duration: 1700,
  easing: "cubic-bezier(.25,.46,.45,.94)",
  fromBlur: 12,
  fromBright: 1.3,
  fromSaturate: 0.8,
  hazeDuration: 1200,
  origin: "50% 0%",
} as const;

/** Section B: the worn photo moves down inside its own frame at this share of the scroll. */
export const BLEED_PARALLAX = 0.1;

/** Lines: rise (design px) and fade. Line 1's second clause then glows briefly. */
export const LINE_REVEAL = { rise: 28, duration: 1100, glowDelay: 600, glowDuration: 2200 } as const;
/** Line 1's glow: the gold of the plaque rims (spec section 1, about #E5AD3A) and a warm white. */
export const LINE_GLOW = {
  peak: "0 0 0.22em rgb(255 236 200 / 0.95), 0 0 0.75em rgb(229 173 58 / 0.8)",
  rest: "0 0 0em rgb(255 236 200 / 0), 0 0 0em rgb(229 173 58 / 0)",
} as const;

/** Photos: the ink mask grows from 0 to `to` over `duration`. */
// (About a second: it plays on its own as a photo arrives, user, 1 Nov; it was 2 s.)
export const INK_REVEAL = { duration: 1100, to: 1.5 } as const;
/**
 * Four soft blobs that grow at their own pace and centre, so the edge spreads in lobes
 * like ink on paper. --mc-ink runs from 0 to INK_REVEAL.to; each blob starts after its
 * delay and grows at its rate. Stops are % of each gradient's ray.
 */
type Blob = { rx?: number; ry?: number; x: number; y: number; delay: number; rate: number; soft: number };
/** The blobs: radii (none: a circle) and centre as shares of the photo; also drawn by photoInk.ts. */
export const INK_BLOBS: readonly Blob[] = [
  { rx: 0.62, ry: 0.7, x: 0.28, y: 0.7, delay: 0, rate: 120, soft: 18 },
  { rx: 0.7, ry: 0.55, x: 0.74, y: 0.32, delay: 0.12, rate: 118, soft: 20 },
  { x: 0.5, y: 0.48, delay: 0.2, rate: 105, soft: 22 },
  { rx: 0.45, ry: 0.6, x: 0.88, y: 0.82, delay: 0.32, rate: 160, soft: 24 },
];
const share = (v: number) => `${Math.round(v * 100)}%`;
const blob = ({ rx, ry, x, y, delay, rate, soft }: Blob) => {
  const r = `max(0, var(--mc-ink) - ${delay}) * ${rate}%`;
  const shape = rx && ry ? `ellipse ${share(rx)} ${share(ry)}` : "circle";
  return `radial-gradient(${shape} at ${share(x)} ${share(y)}, #000 calc(${r} - ${soft}%), #0000 calc(${r}))`;
};
export const INK_MASK = INK_BLOBS.map(blob).join(", ");
/**
 * Photos on a touch screen (photoInk.ts; user, 12 Dec, on an iPhone: the photos "pop too fast and not
 * smooth at all and also when scroll back they again show the effect i want that effect one side ie on
 * scroll down"). Slower than a laptop's, and on with the finger: `duration` ms on a page at rest, sooner
 * the faster the page moves (whole after `screens` of scroll down at most). `to`: the ink's spread at the
 * end, just past the photo's last corner, so none of the time is spent once it is whole. It begins once the
 * photo is `start` of its height, or `startPx` at most, up the screen, so the opening is seen and not spent
 * at the screen's edge. Only on the way down: a photo stays open once it has opened, also scrolled back to, and
 * closes only once it is below the screen again, unseen, for the next way down.
 */
export const INK_TOUCH = { duration: 2400, screens: 1.8, to: 1.12, start: 0.15, startPx: 60 } as const;
/** How far under the window's bottom a thing may still show: behind Safari's floating bar on an iPhone, px. */
export const UNDER_BAR = 140;
/** On a touch screen a word's focus follows the scroll this far behind it, s, so a flick does not snap it in. */
export const WORDS_LAG = 0.16;

/**
 * Cartier's scroll reveals in a chapter (ChapterScrub; user, 26 Oct: "on scroll add effects just
 * like Cartier"). Measured on Cartier's Haryma and Olorra pages at 1440 x 900 (26 Oct,
 * wf-content/cartier-study): words come in from blur(5px) with a 0.2 stagger, lines fan up from
 * 33% (cubic) and settle quad-out, headings hang back 0.3 of the screen, photos float 0.1 of
 * the screen, full-bleed pictures grow from and shrink to the 1144 px column (0.794 of 1440).
 * Every effect follows the page's scroll exactly, as Cartier's scrub:true does; the softness is
 * the page's own glide (SmoothScroll, SMOOTH). Caps in design px where a2's gaps are tighter
 * than Cartier's (drift 90, float 80).
 */
/**
 * The page's glide (SmoothScroll; Cartier's Lenis 1.3.23 measured 27 Oct, research/cartier-scroll-
 * 2026-10-27: lerp 0.1, so the rest of the way shrinks by e^-0.1 every 60 Hz frame; one notch is
 * half done in 0.1 s, all but 1% in 0.77 s). `lambda`: that damping a second (0.1 x 60);
 * `wheel`: how far a wheel or trackpad swipe moves the page, as a share of its delta (Cartier's
 * 0.5 from 27 Oct; user, 28 Oct, with the glide measured the same as Cartier's: "the whole page
 * moves too far", so 0.35, 30% less, picked over 0.25 and 0.5); `dtCap`: the longest step counted (s); `click`: a glide to
 * a point lasts base + perScreen x screens (s), CSS ease (Cartier's footer-stone clicks).
 */
export const SMOOTH = { lambda: 6, wheel: 0.35, dtCap: 0.2, click: { base: 0.5, perScreen: 0.3 } } as const;
/**
 * B's entrance (the full-width picture after the statement band; ChapterScrub's "bleed"). Of five
 * shown (grow, circle, ink, doors, zoom settle), the user picked "option 1 grow" (27 Oct): the
 * whole picture grows from `from` of its size to whole as it comes up the screen; its bottom fades
 * into the ground as drawn.
 */
export const BLEED_GROW = { from: 0.6 } as const;

export const SCRUB = {
  /** A word's blur at the start, design px. */
  blur: 5,
  stagger: 0.2,
  /** Line k of n starts fan x (n - 1) x (k / (n - 1))^3 line heights lower. */
  fan: 0.33,
  drift: { vh: 0.3, cap: 90 },
  /** The chapter's display lines (ChapterScrub data-mc-range="display"; user, 28 Oct: "their
   *  reading time is too short, they just appear and disappear instantly"; each was whole for
   *  only 100 to 160 px of scroll, Cartier's headings for about 540): their words come into focus
   *  as their top runs from reveal[0] to reveal[1] of the screen (lower than a statement's, so
   *  they are whole sooner), and they fade as it runs from fade[0] to fade[1] of the screen below
   *  the floating logo's bottom edge (a statement's: 0.2 to 0.02), still gone before the logo.
   *  They also hang back at Cartier's rate (drift) meanwhile. */
  display: { reveal: [0.9, 0.65], fade: [0.14, 0.02] },
  /** On a phone, the opening statement's fade (ChapterScrub data-mc-phone-fade), and the display lines'
   *  (UnderBarFade where ChapterScrub does not run): line by line, each line as a whole, as it comes up
   *  to the MOMH logo: whole until its top is phoneEdge.span logo heights under the logo's bottom edge,
   *  gone as its top reaches that edge, so no line is ever seen going behind the logo (owner, 2 Dec:
   *  "all I want as the text reaches logo it start fading instead of hiding behind it"; before that, a
   *  fade begun lower was "too soon" and one still running over the logo was "hiding behind it").
   *  INK_WASH.phone has turned the statement white by then. */
  phoneEdge: { span: 1.2 },
  float: { cap: 80 },
  /** A photo's picture slides and zooms slowly inside its frame across the frame's whole pass,
   *  Cartier's MediaElement (user, 28 Oct, on Cartier's Haryma: "there is a frame that moves
   *  slowly and looks elegant, apply those"; chose "exactly like Cartier", knowing it hides a thin
   *  edge of each photo): from -shift to +shift of the frame's height (yPercent -10 -> 10) while
   *  it zooms from zoom[0] to zoom[1] on an exponential curve (expoScale). The frame stays put. */
  depth: { shift: 0.1, zoom: [1.1, 1.2] },
  /** Statements lean with a fine pointer: Cartier's PannedElement, 0.02 x 0.3 of the screen's
   * width and height either way (about 8.6 x 5.4 px at 1440 x 900), eased over about 0.2 s. */
  pan: { share: 0.006, tau: 0.2 },
} as const;

/**
 * The chapter's colour spreading through the opening band like ink (InkWash; user, 27 Oct, in
 * steps: "as the Kabutri Laal text arrives the red should come as spread ink, smooth, just like in
 * Cartier"; "it should cover slowly, so that only when Kabutri Laal touches the top it covers
 * everything"; then "the contrast between the cream and the red is too much, so the start looks
 * odd: start with a lower tone of red that matches the cream, and midway change so it matches the
 * dark red it ends at, in phases"; then, 31 Oct, of the two rolling waves it was drawn in: "change
 * this wave effect into gradient effect and the effect should be smooth"). A smooth gradient rises
 * up the band: two level fronts, each a tone between the paper and the chapter's colour (a blush
 * close to the cream ahead, a rose behind it), with wide soft edges that run into one another,
 * both deepening as they rise and deeper further below their lines, until the band is the
 * chapter's colour. Pairs are [as it starts, once well in].
 * `gap`: while the band's top is below the header, the gradient's top stays this far under it
 * (screen heights; more than `edge.ahead`), so the top edge never cuts it; `flood`: the rest fills
 * over at least this share of a screen of scroll after the band's top has gone (the lettering's own
 * rise, if longer), since the ink follows the glided scroll exactly with no lag of its own; `seam`:
 * the band's bottom stretch blends into the full colour, whole, so it meets B's red without a step
 * whenever its bottom is on the screen: all the room below the words less `margin` px, at most `vh`
 * of the screen, at least `min` px (31 Oct: the earlier share of the screen capped at 100 design
 * px came to 27 px on a phone, a hard rose-to-red step at the join); `over`, how far the canvas
 * reaches below the band (px), so the band's last row is never the canvas's soft edge (a light
 * hairline at 125% display scaling); `lag`: how far the second front starts behind the
 * first (screen heights; it closes as the band fills); `edge`: each front's softness (screen
 * heights): `ahead`, how far above its line its tone begins (the gradient's top: data-mc-ink-top);
 * `first`, how far below the first's line it is whole; `second`, the second's below, which also
 * sets when a word may turn (as the waves' edges did); `full`: the first front's height once the
 * screen is full (the waves' value, kept, so the timing of the fill, the words and the site's bar
 * is unchanged); `res`: the canvas's resolution.
 * `tones`: `first` and `second`, each front's tone (0 the paper, 1 the chapter's colour) as it
 * starts and once full; `deepen`, how much deeper each is 0.4 of a screen below its line;
 * `curve`, how the tone runs from the paper to the colour (over 1: it stays light longer).
 * A word turns white as soon as white reads at least as well as its charcoal on the colour drawn
 * behind it (the two contrasts cross; user, 31 Oct: "there is a lot of delay").
 * `phone.lift`: on a phone the band's name sits just under the drawing, with no room above it for
 * the gradient, and the site's solid bar is the ceiling, so the words turned white only once under
 * it (user, 29 Oct: as the red comes up the words should "turn white and start fading as they move
 * upward"): there the canvas reaches up over the drawing's lower edge, and the first front rides
 * this far (screen heights) above the name's top, so the words turn white while still in full
 * view, before they fade (ChapterScrub, data-mc-phone-fade). It gets there as the name's top runs
 * from rise[0] to rise[1] of the screen; before that it stays under the band's top, as elsewhere,
 * so the words come into focus on the paper first.
 * `drawn`, `inkFrom`, `pendant`: on a laptop or desktop the ink reaches up over the opener's paper
 * beside the drawing (user, 31 Oct: "the cream area between the image and the red gradient colour,
 * remove these as it's not looking good"; then "there is still this white shade between the
 * creamish image and the gradient": the drawing's paper loses its texture over its last rows and
 * a tint starting under them came too late to fill that smooth, pale stretch). It starts at
 * `inkFrom` of the picture's height, over the textured paper, beside the drawing's lowest pendant,
 * which it keeps clear: a soft column `pendant.half` of the picture's width either side of its
 * centre (`pendant.x` from the picture's middle), feathered over `pendant.soft`, down to `drawn` of
 * the height (just under the pendant's lowest pencil) and fading over `pendant.below` under it.
 * Measured on Kabutri Laal's drawing (sketch-v7, 2000 x 1125): below 0.76 of the height only the
 * pendant is drawn, from -0.015 to +0.027 of the width about the middle, its lowest pencil at 0.855
 * (its pearls' faint shadow gone by 0.87). A chapter with another drawing needs them measured again.
 * `drawnBlend`: there, the first front's line sits this far (screen heights) under the ink's top and
 * its soft edge above the line is as long, so the blush begins at nothing right under the drawing
 * and eases in over drawnBlend + `edge.first` of the screen (about 180-230 px), the paper and the
 * pink melting into each other (user, 31 Oct: "the straight separate line is not looking good, it
 * should look like they both are blending"; a shorter start, faded in under the ink's top, read as
 * a straight line).
 */
export const INK_WASH = {
  gap: 0.12,
  flood: 0.2,
  seam: { vh: 0.25, min: 24, margin: 10, over: 2 },
  lag: 0.16,
  edge: { ahead: 0.1, first: 0.1, second: [0.036, 0.065] },
  full: 1.147,
  res: 1,
  tones: { first: [0.22, 0.8], second: [0.5, 1], deepen: [0.18, 0.25], curve: 1.4 },
  // (rim: how far down from the canvas's top its ink fades in, at least, in screen heights.)
  phone: { lift: 0.07, rise: [0.45, 0.3], rim: 0.14 },
  drawn: 0.865,
  inkFrom: 0.82,
  pendant: { x: 0.006, half: 0.03, soft: 0.025, below: 0.015 },
  drawnBlend: 0.11,
  // Under a drawing: its paper carried on under the ink (InkWash drawingPaper), in picture heights:
  // the last textured rows of the drawing's image (its paper is flat from 0.9: measured, 1 Nov),
  // mirrored on down from `to`; across the lowest pendant (+-`clear` of the width about its
  // centre, the only drawing in those rows) the paper `shift` beside it. And the ink's fronts lying
  // unevenly on the paper (screen heights).
  paper: { from: 0.78, to: 0.86, clear: 0.06, shift: 0.12 },
  grainEdge: 0.03,
  // ...and the one gradient there (InkWash uProg), across the canvas to the band's bottom (0..1):
  // where it starts and how long it is, as the band arrives and once its name is at the header; and
  // it fades to nothing up over the drawing's paper above the band and topFade px into it.
  prog: { lo: [0.0, -0.6], width: [2.2, 0.75], topFade: 60 },
} as const;

/** The hero's pointer parallax, in design px at its largest (pointer at an edge). */
export const PARALLAX = { ground: 4, tau: 0.35 } as const;
/**
 * The chapter opener's pointer parallax (OpenerParallax), px at 1440 at its largest either way.
 * Cartier's Haryma packshot moves about 30 px across the screen's width and 12 px across its
 * height (26 Oct, cartier-motion.mjs): x 15 as there; y 4, kept small because the necklace's
 * top tips sit at the photo's top edge.
 */
export const OPENER_PARALLAX = { x: 15, y: 4, tau: 0.35 } as const;

/** Motes colours: brand gold and cream (CLAUDE.md palette). */
export const MOTE_GOLD = "#A29667";
export const MOTE_CREAM = "#F7F4EF";
/** Canvas backing-store budget (pixels), and the resolution caps. */
export const MAX_CANVAS_PX = 4.2e6;
export const DPR_CAP = { fine: 2, touch: 1.5 } as const;
