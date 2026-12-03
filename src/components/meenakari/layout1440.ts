import type { CSSProperties } from "react";

/*
 * Colour's Story (block meenakariColours): every measured value, in one place.
 *
 * Source: the designer's artboards, measured from the pixels in
 * ssj-meenakari-colours-plan/research/design-spec-from-artboards.md
 * (a1 = hero, 1440 x 1080; a2 = the red chapter, 1440 x 5255.75).
 * Units are CSS px at 1440 (artboard px / 4), accurate to 0.25 px.
 * No layout number for this page is typed anywhere else.
 *
 * How the numbers become CSS:
 * - Each section (hero, chapter) is an [container-type:inline-size] and sets --mc-u, one design px:
 *   calc(min(100cqw, 2560px) / 1440). So the page is exact at 1440, keeps the same
 *   composition from 1024 to 1439, and above 1440 grows in proportion and stops at
 *   2560, as PR #208's clamp(N, 100vw*N/1440, N*16/9) does everywhere else.
 * - Elements receive their numbers as unitless CSS variables (vars() below) and
 *   multiply them by --mc-u in literal Tailwind classes, so Tailwind finds every
 *   class in the source and every number stays here.
 * - Below 1024 (lg) the interim phone stack applies (PHONE_INTERIM). There is no
 *   phone design yet (D7); the only rule there is no overflow and no crop.
 * - So does a touch screen held upright up to 1366 px wide (the biggest iPads; owner, 1 Dec,
 *   motion.ts PHONE_QUERY). "From 1024" and "below 1024" on this page's files mean the laptop
 *   layout and the phone stack: every lg class also carries an arbitrary media variant that leaves
 *   out such a screen, and every phone class under 1024 has a twin for it.
 */

// ---------------------------------------------------------------- switches
/**
 * Hover glow on the plaques. On since 23 Oct: the user asked for the Cartier-style effects
 * in this build. The values are ours (effects.ts) until the designer signs them off (D9).
 */
export const GLOW_ON = true;
/**
 * Plaque names, shown on hover and focus only (Cartier's "Discover {stone}"). On since
 * 23 Oct, as GLOW_ON. Place, size and type are stand-ins until the designer draws them (D12).
 */
export const NAMES_ON = true;
/** Our proposal (D13): footer plaques link to their chapters, the footer lockup back to the hero. */
export const FOOTER_LINKS_ON = true;
/**
 * How the display lines are typed (plan 3.3).
 * false: editors type sentence case and CSS sets the capitals.
 * true: the text is stored exactly as drawn and screen readers get the plain words.
 */
export const LINES_AS_DRAWN = false;

// ---------------------------------------------------------------- frame
export const DESIGN_WIDTH = 1440;
/** #208: wide-screen growth stops at 2560 (N * 16 / 9). */
const WIDE_STOP = 2560;
/** Tailwind's lg breakpoint, where the measured desktop layout starts. */
const LG = 1024;

// ---------------------------------------------------------------- colours (spec section 1)
/** Plaster average under the hero (a1). Shows only while the photo loads, or beside it if it is not 4:3. */
export const PLASTER_AVERAGE = "#303030";
/** The hero lockup, flat, measured in a1 (10.7:1 on the plaster average). */
export const HERO_LOCKUP_COLOUR = "#E6E7E8";
/** Focus ring on the plaster: brand cream (12.0:1 on the plaster average). */
export const HERO_RING = "#F7F4EF";

// ---------------------------------------------------------------- hero, a1 (spec section 3)
export const HERO = {
  /** The artboard frame. D11 asks whether it stays 4:3 on short screens. */
  frame: { w: 1440, h: 1080 },
  /** The hero's plaques are drawn 8% larger than the 232 grid (user, 23 Oct). */
  plaqueSize: 1.08,
  /** Top of the plaque row (rims). a1 measures 330.75; moved 32 down on 23 Oct at the user's
   * request ("move the palettes a little bit down, not much"). Hero only; a footer is FOOTER. */
  rowTop: 362.75,
  /** Lockup box, top left. */
  lockup: { x: 214, y: 741.75 },
} as const;

/**
 * [slug] pulls a transparent-header page up under the sticky header by more than the
 * header's own height: 113 px against the 104 px mobile bar below 1024, and #208's clamp
 * of 184 px against the 170 px header from 1024 (#208 scales both above 1440; measured
 * 23 Oct). Without a correction whatever comes first, the a1 frame or a colour view's
 * opener photo (a2 section A), would start 9 / 14 px above the page and lose that strip.
 * The block root pads its top by the difference, so both views start on the page's first
 * row under the see-through header, as a1 and a2 draw them (a1's plaque-and-lockup group
 * is centred on the 170 to 1080 band the header leaves). The padding itself is above the
 * page. Exact up to 1440; at 2560 the header measures 300.6 against the clamp's 302.22,
 * so at most 1.6 px stays above the page there.
 */
export const HEADER_OVERLAP_PHONE = "9px"; // 113 - 104
export const HEADER_OVERLAP_LG =
  "calc(clamp(11.5rem, calc(100vw * 184 / 1440), 327.11px) - clamp(170px, calc(100vw * 170 / 1440), 302.22px))";

// ---------------------------------------------------------------- plaques (spec 3 and 4.2 E)
/**
 * The four plaques, left to right, the same on the hero and in every chapter footer.
 * A regular grid (the user, 23 Oct: "the palettes are not in a proper grid"): four equal
 * squares of 232 with a 37 gap, tops aligned. The photographed rims in a1 and a2 vary
 * from 224.25 to 238.25 wide and sit up to 1.5 lower; 232 and 37 are their means, and
 * the row keeps the drawn span (x 201.25 to 1239.50, centre 720.4) to within 0.75.
 * Each plaque image is a straightened square cut along its outer gold rim, so it fills
 * its box edge to edge with no background at the corners.
 * Plaque i belongs to chapter row i, so chapters are entered in the hero's order:
 * ivory, red, emerald, powder blue.
 */
const PLAQUE_SIDE = 232;
const PLAQUE_GAP = 37;
export const PLAQUES = [
  { w: PLAQUE_SIDE, h: PLAQUE_SIDE, gap: 0, dy: 0 }, // ivory, x 200.5 to 432.5
  { w: PLAQUE_SIDE, h: PLAQUE_SIDE, gap: PLAQUE_GAP, dy: 0 }, // red, x 469.5 to 701.5
  { w: PLAQUE_SIDE, h: PLAQUE_SIDE, gap: PLAQUE_GAP, dy: 0 }, // emerald, x 738.5 to 970.5
  { w: PLAQUE_SIDE, h: PLAQUE_SIDE, gap: PLAQUE_GAP, dy: 0 }, // powder blue, x 1007.5 to 1239.5
] as const;
/** The row: four equal squares on one line, centred on the 1440 page. */
export const PLAQUE_ROW = {
  x: 720 - (4 * PLAQUE_SIDE + 3 * PLAQUE_GAP) / 2,
  w: 4 * PLAQUE_SIDE + 3 * PLAQUE_GAP,
  h: PLAQUE_SIDE,
  /** Not drawn: only a local build with fewer than four live chapters uses it (plan 5.2). */
  fallbackGap: 37,
} as const;
/** Estimate until the designer confirms (D4). A drop-shadow filter, so it follows the cut-out. */
const PLAQUE_SHADOW = { x: 6, y: 6, blur: 14, colour: "rgb(0 0 0 / 0.75)" } as const;

// ---------------------------------------------------------------- lockups (spec 3 and 4.2 E)
export type LockupPart = {
  text: string;
  x: number;
  w: number;
  capTop: number;
  cap: number;
  italic?: boolean;
  /** How many first letters stay out of the face's joined pairs, where the design draws them apart. */
  unjoined?: number;
};
export type LockupSpec = { w: number; h: number; parts: readonly LockupPart[] };
/**
 * Keyed by the exact heading text; the parts joined with single spaces must equal it.
 * Positions are relative to the lockup box (a1: x 214, y 741.75; a2 footer: x 211.5,
 * y 4948.5; the footer parts sit at the same offsets). Measured on flat-topped letters;
 * `cap` is the cap height ("FIRE": the italic F top to the baseline); `w` is the drawn
 * width of the word, which the text is fitted to. Any other heading is a plain
 * serif H1.
 */
export const LOCKUPS: Record<string, LockupSpec> = {
  "The Colours of Fire": {
    w: 974.25,
    h: 170,
    parts: [
      { text: "The", x: 0, w: 85.75, capTop: 49.25, cap: 41.0 }, // baseline 90.25
      { text: "Colours", x: 110, w: 509.5, capTop: 0, cap: 93.5, unjoined: 1 }, // baseline 93.5; C and O apart, L-O and R-S joined
      { text: "of", x: 583.25, w: 64.75, capTop: 128.5, cap: 41.5 }, // baseline 170
      { text: "Fire", x: 684.25, w: 290.0, capTop: 58.5, cap: 110.5, italic: true }, // baseline 169
    ],
  },
};

// ---------------------------------------------------------------- lettering (spec section 2)
/**
 * Every chapter line: cap height 53, two-line baseline to baseline 86.5. The face is
 * Cormorant, through font-serif. font-size-adjust: cap-height pins
 * the cap height whatever the face, and text-box trim puts the box top on the cap top
 * and its bottom on the baseline, so lines are placed by cap top and baseline and only
 * the font swap is left.
 */
const DISPLAY = { cap: 53, lineGap: 86.5, capRatio: 0.7 } as const;
/** Font size that gives a cap height of `cap` under font-size-adjust: cap-height capRatio. */
export const fontSizeFor = (cap: number): number => +(cap / DISPLAY.capRatio).toFixed(3);

// ---------------------------------------------------------------- chapter, a2 (spec 4.2 to 4.6)
/** Section A (finished piece) and B (bleed photo): full width, 1440 x 1080 each. */
export const SECTION = { finished: { w: 1440, h: 1080 }, bleed: { w: 1440, h: 1080 } } as const;
/** a2 y where section B's slot ends and the flat ground runs on (measured flat from 2159). */
export const GROUND_START = 2160;
/** a2 y of the end of the chapter artboard. */
export const CHAPTER_END = 5255.75;

/** Line 1, "Kabutri Laal, set alight.": centred over the fade, baseline at a2 y 2063.25. */
const BLEED_LINE = { baseline: 2063.25 } as const;
/** Distance from line 1's baseline to the bottom of section B. */
export const BLEED_LINE_BOTTOM = GROUND_START - BLEED_LINE.baseline;

/** Section C and D slots, at a2 coordinates (top left). Ratios are held on save (block config). */
export const SLOTS = {
  portrait: { x: 165, y: 2281, w: 460, h: 690 }, // c10, 2:3
  square: { x: 883.5, y: 2760, w: 372.75, h: 372.75 }, // c11, 1:1
  large: { x: 199, y: 3240, w: 828.5, h: 930.25 }, // c12, 0.8906
} as const;
/** Two-line headline, left aligned at x 767: cap tops 2427.75 and 2514.25. */
export const PAIR_LINE = { x: 767, capTop: 2427.75 } as const;
/**
 * Line 3, "Pigeon’s red, in a garden of polki.": centred, cap top at a2 y 4311.25, drawn from
 * x 120.75 to 1315.75 (`width` 1195; spec: centre 718.25, read as centred). It keeps to that box,
 * centred (LineFit; user, 28 Oct: "add space on both sides, it seems stuck" to the screen's edges).
 */
export const CLOSING_LINE = { capTop: 4311.25, width: 1195 } as const;
/** Section E: the plaque row (top = the highest rim, powder blue, a2 y 4555.0) and the lockup, in the ink colour. */
export const FOOTER = {
  rowTop: 4555.0,
  lockup: { x: 211.5, y: 4948.5 },
} as const;

/**
 * The section B fade into the ground, measured from a2 (23 Oct). With the unfaded photo
 * in hand (the user's Artboard 9), every a2 row from y 1786 to 2159 fits
 *   design = (1 - a) * photo + a * (a * ground)
 * within about 1 level: a gradient from transparent BLACK to the ground, mixed without
 * premultiplying, so it darkens as it reddens. (A CSS `transparent -> ground` gradient
 * keeps the ground's own colour all the way down and missed a2 by up to 37 levels.)
 * Each stop is the ground mixed with black by `a`, at opacity `a`; `at` is % of the
 * photo's height. Seven stops: every row mean within 2.5 levels of a2, 1.0 on average.
 * Vertical only; flat ground at the bottom. The designer may still confirm (D3).
 */
const FADE_STOPS = [
  { at: 65, a: 0 },
  { at: 73, a: 0.32 },
  { at: 78, a: 0.495 },
  { at: 84.5, a: 0.7 },
  { at: 93, a: 0.905 },
  { at: 97.5, a: 0.978 },
  { at: 100, a: 1 },
] as const;
const fadeStop = (s: (typeof FADE_STOPS)[number]): string => {
  if (s.a === 0) return `transparent ${s.at}%`;
  if (s.a === 1) return `var(--ground) ${s.at}%`;
  const pct = +(s.a * 100).toFixed(1);
  return `color-mix(in srgb, color-mix(in srgb, var(--ground) ${pct}%, black) ${pct}%, transparent) ${s.at}%`;
};
const FADE_GRADIENT = `linear-gradient(to bottom, ${FADE_STOPS.map(fadeStop).join(", ")})`;

// ---------------------------------------------------------------- story (interim, 26 Oct)
/**
 * The chapter's opening statement (ChapterStory's StoryOpening), Cartier's pattern (the user's
 * Cartier screenshots, 26 Oct: the piece's name in spaced capitals over a large serif sentence,
 * right after the drawing). No artboard draws it,
 * so every number here is interim, taken from Cartier's measures (wf-content/cartier-study) or
 * a2's where one fits, until the designer draws them (user, 26 Oct: "add some temporary text;
 * it will change when the designers give us the content").
 */
export const STORY = {
  /** S1 sits on the drawing's own paper (its edge rows average #EDE9E0, measured from media
   * 609 on 26 Oct), so the drawing runs on into it, in the brand charcoal. */
  paper: "#EDE9E0",
  paperInk: "#1E1E1E",
  /** S1's room above and below (Cartier leaves about 20vw, 288 px, under its first statement).
   * Above: 48 (user, 27 Oct: "reduce this space, it seems too much"; was 200), as the drawing's
   * own paper under the necklace already leaves room. Below: 144 (user, 27 Oct, a screenshot of
   * the empty red under the statement: "reduce this gap"; was 288). */
  openingPad: { top: 48, bottom: 144 },
  /** How far the opening statement may hang back as it scrolls (design px; ChapterScrub "drift"
   *  at Cartier's rate, user, 27 Oct: "apply Cartier like effects"), short of the band's 144
   *  room under it. */
  drift: { opening: 120 },
  /** A statement: serif, centred across Cartier's ten columns (1144 at 1440). */
  statement: { size: 64, leading: 70, width: 1144 },
  /** The name over a statement: spaced capitals, and its gap to the statement. */
  label: { size: 24, gap: 48 },
} as const;

// ---------------------------------------------------------------- phones, interim
/**
 * Below 1024 there is no design (D7). These keep the page usable until the 390
 * artboards arrive: one column, nothing cropped, nothing wider than the screen.
 * They are placeholders, not measurements, and are replaced by the 390 design.
 */
const PHONE_INTERIM = {
  /** The see-through mobile header bar the hero sits under (104 px; the root pads the 9 px rest of the 113 px pull-up). */
  headerClear: 104,
  side: 16,
  gap: 40,
  heroTop: 40,
  heroBottom: 56,
  chapterBottom: 64,
  /** About 72 px per plaque at 390 (plan section 1). */
  rowMax: 324,
  lockupMax: 340,
  lineSize: "clamp(26px, 7.4cqw, 40px)",
  lineLeading: 1.14,
  /** Plain serif H1 for any heading without a drawn lockup. */
  plainHeadingSize: "clamp(30px, 8.5cqw, 46px)",
} as const;

// ---------------------------------------------------------------- helpers
type CssVars = CSSProperties & Record<`--${string}`, string | number>;

/** Unitless numbers (or strings) as CSS variables: vars({ x: 165 }) gives { "--x": "165" }. */
export const vars = (o: Record<string, number | string>): CssVars => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) out[`--${k}`] = String(v);
  return out as CssVars;
};

/** One design px, inside a section that is an @container. */
const UNIT = `calc(min(100cqw, ${WIDE_STOP}px) / ${DESIGN_WIDTH})`;
/** Phone units: the plaque row and the lockup scale to the screen, never past their caps. */
/** The phone plaque unit for a row `rowW` design px wide: the row fills the phone width, up to its cap. */
export const phoneRowUnit = (rowW: number): string =>
  `calc(min(100cqw - ${2 * PHONE_INTERIM.side}px, ${PHONE_INTERIM.rowMax}px) / ${rowW})`;
const PHONE_ROW_UNIT = phoneRowUnit(PLAQUE_ROW.w);
const lockupPhoneUnit = (w: number) =>
  `calc(min(100cqw - ${2 * PHONE_INTERIM.side}px, ${PHONE_INTERIM.lockupMax}px) / ${w})`;

/**
 * Variables every section (hero and chapter) sets on itself. They contain cqw, so they
 * are only USED on descendants, where cqw resolves against the section. (Unregistered
 * custom properties keep cqw as text; it is resolved where the variable is used.)
 */
export const sectionVars = (): CssVars =>
  vars({
    "mc-u": UNIT,
    "mc-stop": `${WIDE_STOP}px`,
    "mc-cap": DISPLAY.capRatio,
    "mc-fs": fontSizeFor(DISPLAY.cap),
    "mc-lh": DISPLAY.lineGap,
    "mc-rp": PHONE_ROW_UNIT,
    "mc-lp": lockupPhoneUnit(LOCKUPS["The Colours of Fire"].w),
    // Plain values only: a custom property that referenced var(--mc-r) here would be
    // resolved on the section, where --mc-r does not exist yet, and become invalid.
    "mc-sx": PLAQUE_SHADOW.x,
    "mc-sy": PLAQUE_SHADOW.y,
    "mc-sb": PLAQUE_SHADOW.blur,
    "mc-sc": PLAQUE_SHADOW.colour,
    "mc-fade": FADE_GRADIENT,
    "mc-p-side": `${PHONE_INTERIM.side}px`,
    "mc-p-gap": `${PHONE_INTERIM.gap}px`,
    "mc-p-hero-top": `${PHONE_INTERIM.headerClear + PHONE_INTERIM.heroTop}px`,
    "mc-p-hero-bottom": `${PHONE_INTERIM.heroBottom}px`,
    "mc-p-bottom": `${PHONE_INTERIM.chapterBottom}px`,
    "mc-p-line": PHONE_INTERIM.lineSize,
    "mc-p-lh": PHONE_INTERIM.lineLeading,
    "mc-p-h1": PHONE_INTERIM.plainHeadingSize,
  });

/** The lockup's phone unit for a given lockup width. */
export const lockupVars = (spec: LockupSpec, x: number, y: number): CssVars =>
  vars({ lw: spec.w, lh: spec.h, lx: x, ly: y, "mc-lp": lockupPhoneUnit(spec.w) });

/**
 * `sizes` for a slot `w` design px wide: its share of the viewport from 1024, capped at
 * 2560 like the layout, and `phone` below 1024 and on a touch screen held upright up to 1366
 * (the phone stack there too, motion.ts PHONE_QUERY).
 */
export const sizesFor = (w: number, phone: string): string =>
  `(max-width: 1366.98px) and (orientation: portrait) and (hover: none) ${phone}, ` +
  `(min-width: ${WIDE_STOP}px) ${Math.round((w * WIDE_STOP) / DESIGN_WIDTH)}px, ` +
  `(min-width: ${LG}px) ${+((w / DESIGN_WIDTH) * 100).toFixed(2)}vw, ${phone}`;

/** Full-bleed images (hero plaster, sections A and B). */
export const FULL_BLEED_SIZES = "100vw";
/** Phone sizes for images in the interim one-column stack (16 px side gutters). */
export const PHONE_COLUMN_SIZES = `calc(100vw - ${2 * PHONE_INTERIM.side}px)`;
/** Phone sizes for one plaque in the interim row (about 72 px at 390). */
export const PHONE_PLAQUE_SIZES = `${Math.ceil((PHONE_INTERIM.rowMax * PLAQUES[2].w) / PLAQUE_ROW.w)}px`;
/** The row's width cap on a tablet held upright (PlaqueRow's TABLET_ROW; owner, 1 Dec: bigger plaques on iPad). */
export const TABLET_ROW_MAX = 675;
/** `sizes` for one plaque of that tablet row (about 152 px), put ahead of the phone's 72 px (final test,
 *  2 Dec: the tiles grew but still loaded the phone's small file). */
export const TABLET_PLAQUE_SIZES =
  `(min-width: 600px) and (max-width: 1366.98px) and (orientation: portrait) and (hover: none) ` +
  `${Math.ceil((TABLET_ROW_MAX * PLAQUES[2].w) / PLAQUE_ROW.w)}px`;
