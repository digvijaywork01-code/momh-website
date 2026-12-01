import React, { type CSSProperties } from "react";
import Words from "./Words";
import { LINES_AS_DRAWN } from "./layout1440";

/*
 * The chapter lettering (a2: "KABUTRI LAAL, SET ALIGHT.", "A GARDEN, / FIRED IN RED.",
 * "PIGEON’S RED, IN A GARDEN OF POLKI."). A paragraph, not a heading (U4).
 *
 * - Colour: the chapter's --ink (white on the red, as drawn).
 * - Size: cap height 53 at 1440 for every line; two lines sit 86.5 apart, baseline to
 *   baseline. font-size-adjust: cap-height pins the cap height whatever the face, and
 *   text-box trim makes the box run from the cap top of the first line to the baseline
 *   of the last, so callers place a line by its cap top (or its baseline, from below).
 * - Face: Cormorant, through font-serif (MeenakariColoursBlock FACE_VARS).
 * - Casing (plan 3.3): with LINES_AS_DRAWN off, editors type sentence case
 *   and CSS sets the capitals; with it on, the stored text is shown exactly as drawn
 *   (aria-hidden) and screen readers get the plain words.
 * - Phones (interim): centred, allowed to wrap, stand-in size.
 * - Effects (23 Oct): every line is a reveal target (data-mc-reveal="line", ChapterMotion:
 *   it rises and fades in as you reach it). With `glowAfterComma`, the words after the
 *   first comma ("set alight." in "Kabutri Laal, set alight.") sit in their own span,
 *   which glows briefly after the reveal. The span is plain text without JavaScript.
 * - Scroll (26 Oct, Cartier): each word is its own span (Words.tsx) and the line is a
 *   ChapterScrub target (data-mc-scrub="words", plus `scrub`'s effects): on laptops and
 *   desktops its words come into focus with the scroll instead of the timed rise.
 * - Reading time (28 Oct): data-mc-range="display" (SCRUB.display): the words are whole lower on
 *   the screen and the line fades closer to the floating logo, so it stays readable longer.
 * - `fit` (28 Oct): from 1024 the line keeps to its box on one line, scaled down (--mc-fit, set
 *   by LineFit) when it runs wider than its box; at most its drawn size.
 */

type Props = {
  lines: string[];
  className?: string;
  style?: CSSProperties;
  /** Line 1: the clause after the first comma gets the brief warm glow. */
  glowAfterComma?: boolean;
  /** ChapterScrub effects besides the word reveal, e.g. "drift fade". */
  scrub?: string;
  /** With "drift": how far it may hang back (design px; ChapterScrub data-mc-drift-cap). */
  driftCap?: number;
  /** Scale down to fit its box on one line (LineFit, data-mc-fit). */
  fit?: boolean;
};

/** "Kabutri Laal, set alight." -> "Kabutri Laal," and " set alight." (no comma: no glow). */
const splitAtComma = (line: string): [string, string] | null => {
  const i = line.indexOf(",");
  return i > 0 && i < line.length - 1 ? [line.slice(0, i + 1), line.slice(i + 1)] : null;
};

const BASE =
  "relative z-[1] m-0 font-[family-name:var(--font-serif)] font-normal text-[color:var(--ink)] text-balance " +
  "text-[length:var(--mc-p-line)] leading-[var(--mc-p-lh)] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:text-[length:calc(var(--mc-fs)*var(--mc-u)*var(--mc-fit,1))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:leading-[calc(var(--mc-lh)*var(--mc-u))] " +
  "[font-size-adjust:cap-height_var(--mc-cap)] [text-box:trim-both_cap_alphabetic]";

export default function DisplayLine({ lines, className = "", style, glowAfterComma = false, scrub, driftCap, fit = false }: Props) {
  const shown = lines.filter(Boolean);
  if (shown.length === 0) return null;
  const scrubs = scrub ? `words ${scrub}` : "words";
  const text = shown.map((l, i) => {
    const parts = glowAfterComma && i === 0 ? splitAtComma(l) : null;
    return (
      <React.Fragment key={i}>
        {i > 0 && <br />}
        {parts ? (
          <>
            <Words text={parts[0]} />
            <span data-mc-glow>
              <Words text={parts[1]} />
            </span>
          </>
        ) : (
          <Words text={l} />
        )}
      </React.Fragment>
    );
  });
  if (LINES_AS_DRAWN) {
    return (
      <p data-mc-reveal="line" data-mc-scrub={scrubs} data-mc-range="display" data-mc-drift-cap={driftCap} data-mc-fit={fit ? "" : undefined} className={`${BASE} ${className}`} style={style}>
        <span aria-hidden="true">{text}</span>
        <span className="sr-only">{shown.join(" ").toLowerCase()}</span>
      </p>
    );
  }
  return (
    <p data-mc-reveal="line" data-mc-scrub={scrubs} data-mc-range="display" data-mc-drift-cap={driftCap} data-mc-fit={fit ? "" : undefined} className={`${BASE} uppercase ${className}`} style={style}>
      {text}
    </p>
  );
}
