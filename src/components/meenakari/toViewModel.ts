import type { Media, MeenakariColoursBlock } from "@/payload-types";
import { HERO, PLAQUES, SECTION, SLOTS } from "./layout1440";
import { HERO_ID } from "./copy";
import { GEM_BY_SLOT, type Gem } from "./colourTransition";

/*
 * Turns the block's stored data into what the page renders. Pure and synchronous:
 * it runs in the server render and again in the browser, and must give the same
 * result both times.
 *
 * - Only live chapters are kept (at most 4, as the hero draws), in their stored order.
 * - Every hex is re-checked before it becomes a CSS custom property, so stored text
 *   can never inject CSS. A live chapter whose ground or ink fails the check is left
 *   out rather than drawn in the wrong colours (the save check makes this rare).
 * - A live chapter that has lost a required image is left out too, rather than drawn with
 *   holes: deleting a Media record empties the relation without any save. Its plaque is
 *   then drawn without a link. The sketch is optional, and a missing plaque image does not
 *   take the rest of a complete chapter with it, so neither counts.
 * - An empty or invalid glowHex / washHex stays empty: no glow. (washHex is not read by the
 *   click transition, which uses the user's fixed gem themes since 24 Oct; decide before
 *   the migration is final whether to keep the field.)
 * - `plaques` holds the first four stored rows, live or not, in plaque order: the hero
 *   and every chapter footer draw all four, as a1 and a2 do. Only a live chapter's
 *   plaque gets an anchor (a link); the others are shown but lead nowhere (23 Oct).
 * - defaultAnchor is not used. D14 is answered (user, 23 Oct): with no hash the hero
 *   stands alone, and a chapter is only ever shown as its own view, never under the hero.
 */

// The same patterns as blocks/MeenakariColours.ts (not exported there).
const HEX_RE = /^#[0-9A-F]{6}$/;
const GLOW_RE = /^#[0-9A-F]{6}(?:[0-9A-F]{2})?$/;
const ANCHOR_RE = /^[a-z0-9-]+$/;
const MAX_CHAPTERS = PLAQUES.length;

export type ImageVM = { url: string; width: number; height: number; alt: string };

export type ChapterVM = {
  anchor: string;
  /**
   * The chapter's place in the stored rows (0 to 3): plaque i belongs to row i, so its
   * rim box is PLAQUES[slot] even when some rows are not live yet.
   */
  slot: number;
  localName: string;
  englishName: string;
  ground: string;
  ink: string;
  glow: string;
  wash: string;
  plaque: ImageVM | null;
  sketch: ImageVM | null;
  finished: ImageVM | null;
  /** The upright opener pair for phones (finishedPhone, sketchPhone): the drawing only with its
   *  picture and, on a chapter with a sketch, the picture only with its drawing. Otherwise a phone
   *  would squeeze the landscape sketch across the upright picture; it keeps the cover opener. */
  finishedPhone: ImageVM | null;
  sketchPhone: ImageVM | null;
  bleed: ImageVM | null;
  portrait: ImageVM | null;
  square: ImageVM | null;
  large: ImageVM | null;
  bleedLine: string;
  /** At most two lines, split where the editor pressed Enter. */
  pairLines: string[];
  closingLine: string;
};

/** One plaque of the row, live or not. */
export type PlaqueVM = {
  /** The stored row (0 to 3): the plaque's rim box is PLAQUES[slot]. */
  slot: number;
  /** The live chapter's anchor; null when the chapter is not live (no link). */
  anchor: string | null;
  localName: string;
  englishName: string;
  /** Only for a live chapter: its validated glowHex, for the hover bloom and the motes' tint. */
  glow: string;
  /**
   * Only for a live chapter: the gem of its click transition (colourTransition.ts), from the
   * plaque's fixed slot in the design. Empty: not a link.
   */
  gem: Gem | "";
  plaque: ImageVM | null;
};

export type MeenakariVM = {
  heading: string;
  ground: ImageVM | null;
  /** The block's `motes` box: the gold motes (hero and chapter ground), the opener's bokeh and "Pause motion". */
  motes: boolean;
  chapters: ChapterVM[];
  /** The first four stored rows in plaque order, live or not. */
  plaques: PlaqueVM[];
};

type Upload = number | Media | null | undefined;
type Shape = { w: number; h: number };

const str = (v: string | null | undefined): string => (typeof v === "string" ? v.trim() : "");

/**
 * Media to url, width, height and alt. Width and height come from the Media record so
 * the box is reserved before the image loads; a record without them falls back to the
 * slot's drawn shape. Non-images are ignored.
 */
/** An upright 9:16 phone opener, when its record has no size. */
const PHONE_OPENER: Shape = { w: 225, h: 400 };

const image = (m: Upload, shape: Shape): ImageVM | null => {
  if (!m || typeof m !== "object" || typeof m.url !== "string" || m.url === "") return null;
  if (m.mimeType && !m.mimeType.startsWith("image/")) return null;
  const ok = (n: number | null | undefined): n is number => typeof n === "number" && n > 0;
  const [width, height] = ok(m.width) && ok(m.height) ? [m.width, m.height] : [shape.w * 4, shape.h * 4];
  return { url: m.url, width, height, alt: str(m.alt) };
};

export function toViewModel(block: MeenakariColoursBlock): MeenakariVM {
  const seen = new Set<string>();
  const chapters: ChapterVM[] = [];

  for (const [i, row] of (block.chapters ?? []).entries()) {
    if (chapters.length >= MAX_CHAPTERS || i >= MAX_CHAPTERS) break;
    if (row?.live !== true) continue;
    const anchor = str(row.anchor);
    if (!ANCHOR_RE.test(anchor) || anchor === HERO_ID || seen.has(anchor)) continue;
    const ground = str(row.backgroundHex);
    const ink = str(row.inkHex);
    if (!HEX_RE.test(ground) || !HEX_RE.test(ink)) continue;
    const required = [row.finishedImage, row.bleedImage, row.portraitImage, row.squareImage, row.largeImage];
    if (!required.every((m) => image(m, SECTION.finished))) continue;
    seen.add(anchor);

    const plaqueShape = PLAQUES[i];
    const glow = str(row.glowHex);
    const wash = str(row.washHex);
    const sketch = image(row.sketchImage, SECTION.finished);
    const sketchPhone = image(row.sketchPhone, PHONE_OPENER);
    const finishedPhone = sketch && !sketchPhone ? null : image(row.finishedPhone, PHONE_OPENER);
    chapters.push({
      anchor,
      slot: i,
      localName: str(row.localName),
      englishName: str(row.englishName),
      ground,
      ink,
      glow: GLOW_RE.test(glow) ? glow : "",
      wash: HEX_RE.test(wash) ? wash : "",
      plaque: image(row.plaqueImage, plaqueShape),
      sketch,
      finished: image(row.finishedImage, SECTION.finished),
      finishedPhone,
      sketchPhone: finishedPhone ? sketchPhone : null,
      bleed: image(row.bleedImage, SECTION.bleed),
      portrait: image(row.portraitImage, SLOTS.portrait),
      square: image(row.squareImage, SLOTS.square),
      large: image(row.largeImage, SLOTS.large),
      bleedLine: str(row.bleedLine),
      pairLines: str(row.pairLine)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 2),
      closingLine: str(row.closingLine),
    });
  }

  const plaques: PlaqueVM[] = (block.chapters ?? []).slice(0, MAX_CHAPTERS).map((row, i) => {
    const live = chapters.find((c) => c.slot === i);
    return {
      slot: i,
      anchor: live ? live.anchor : null,
      localName: live ? live.localName : str(row?.localName),
      englishName: live ? live.englishName : str(row?.englishName),
      // A plaque that is not live yet keeps its hover bloom (validated the same way), so
      // the row reads as one set; it is still not a link.
      glow: live ? live.glow : GLOW_RE.test(str(row?.glowHex)) ? str(row?.glowHex) : "",
      gem: live ? (GEM_BY_SLOT[i] ?? "") : "",
      plaque: live ? live.plaque : image(row?.plaqueImage, PLAQUES[i]),
    };
  });

  return {
    heading: str(block.heading),
    ground: image(block.groundDesktop, HERO.frame),
    motes: block.motes === true,
    chapters,
    plaques,
  };
}
