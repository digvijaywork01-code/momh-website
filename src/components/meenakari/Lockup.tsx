import React from "react";
import { LOCKUPS, fontSizeFor, lockupVars, vars, type LockupSpec } from "./layout1440";
import { COPY, HERO_ID } from "./copy";

/*
 * The designer's lockup "THE COLOURS OF FIRE", drawn to the a1 / a2 measurements.
 *
 * It is an inline SVG whose viewBox is the lockup box in design px (974.25 x 170), so the
 * whole lockup scales as one piece. Each word is a <text> placed on its measured baseline
 * at its measured x, sized by its cap height (font-size-adjust: cap-height pins the cap
 * height whatever the face) and fitted to its drawn width with textLength. The face is
 * Cormorant, through font-serif (MeenakariColoursBlock FACE_VARS; the design's Caseopia had
 * no licence). "Fire" is slanted as in the design. The part's `unjoined` leaves the C out of
 * the shaping run (Caseopia drew the O inside the C; user, 2 Nov: "in live you place o inside
 * c"); Cormorant joins no letters, so it changes nothing now. textContent stays the plain word.
 *
 * - As the hero H1: live text. The words are the heading's own, in reading order, with
 *   spaces between them, and aria-label gives the heading exactly.
 * - In a chapter footer: in the chapter's ink (white on red, as drawn). Our proposal
 *   (D13) makes it a link back to the hero named "Back to all colours", letters aria-hidden.
 * - A heading without a drawn lockup is a plain serif H1 (and plain lettering in a footer).
 */

type Props = {
  heading: string;
  /** Where the lockup box sits from 1024, in design px within its positioned parent. */
  x: number;
  y: number;
  /** A CSS colour: the measured hex on the hero, var(--ink) in a footer. */
  colour: string;
  variant: "h1" | "footer-link" | "footer";
  /** Extra classes on the box (the hero's parallax lean). */
  className?: string;
};

// The box. Phones (interim): centred in the flow, scaled to the screen. From 1024: placed.
const BOX =
  "[--mc-l:var(--mc-lp)] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:[--mc-l:var(--mc-u)] relative z-[2] mx-auto block shrink-0 " +
  "w-[calc(var(--lw)*var(--mc-l))] h-[calc(var(--lh)*var(--mc-l))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:m-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:left-[calc(var(--lx)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--ly)*var(--mc-u))] " +
  "text-[color:var(--lc)] no-underline";
const RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ring)]";
const SVG = "block size-full overflow-visible fill-current";
const WORD = "font-[family-name:var(--font-serif)] font-normal uppercase [font-size-adjust:cap-height_var(--mc-cap)]";
const SLANTED = "[font-synthesis:style]";
const UNJOINED = "[font-variant-ligatures:none]";
// Any heading the designer has not drawn: plain serif lettering (stand-in sizes).
const PLAIN =
  "relative z-[2] mx-auto block max-w-full px-[var(--mc-p-side)] text-center font-[family-name:var(--font-serif)] font-normal " +
  "uppercase text-[length:var(--mc-p-h1)] leading-tight text-[color:var(--lc)] text-balance " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--ly)*var(--mc-u))] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:px-0 " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:text-[length:calc(var(--mc-fs)*var(--mc-u))] [font-size-adjust:cap-height_var(--mc-cap)]";

// Its own entry only, as draftFor (a heading such as "constructor" must not find Object's members).
const specFor = (heading: string): LockupSpec | null => {
  const spec = Object.prototype.hasOwnProperty.call(LOCKUPS, heading) ? LOCKUPS[heading] : undefined;
  return spec && spec.parts.map((p) => p.text).join(" ") === heading ? spec : null;
};

function Drawing({ spec }: { spec: LockupSpec }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${spec.w} ${spec.h}`} className={SVG}>
      {spec.parts.map((p, i) => (
        <React.Fragment key={p.text}>
          {/* A space between words for the text content; SVG does not paint it. */}
          {i > 0 && " "}
          <text
            x={p.x}
            y={p.capTop + p.cap}
            fontSize={fontSizeFor(p.cap)}
            fontStyle={p.italic ? "italic" : undefined}
            textLength={p.w}
            lengthAdjust="spacingAndGlyphs"
            className={p.italic ? `${WORD} ${SLANTED}` : WORD}
          >
            {p.unjoined ? (
              <>
                <tspan className={UNJOINED}>{p.text.slice(0, p.unjoined)}</tspan>
                {p.text.slice(p.unjoined)}
              </>
            ) : (
              p.text
            )}
          </text>
        </React.Fragment>
      ))}
    </svg>
  );
}

export default function Lockup({ heading, x, y, colour, variant, className = "" }: Props) {
  const spec = specFor(heading);

  if (!spec) {
    const style = vars({ ly: y, lc: colour });
    const plain = `${PLAIN} ${className}`;
    if (variant === "h1") return <h1 className={plain} style={style}>{heading}</h1>;
    if (variant === "footer-link") {
      return (
        <a href={`#${HERO_ID}`} className={`${plain} ${RING}`} style={style}>
          <span className="sr-only">{COPY.backToAll}</span>
          <span aria-hidden="true">{heading}</span>
        </a>
      );
    }
    return <p aria-hidden="true" className={plain} style={style}>{heading}</p>;
  }

  const style = { ...lockupVars(spec, x, y), ...vars({ lc: colour }) };
  const box = `${BOX} ${className}`;
  if (variant === "h1") {
    return (
      <h1 aria-label={heading} className={box} style={style}>
        <Drawing spec={spec} />
      </h1>
    );
  }
  if (variant === "footer-link") {
    return (
      <a href={`#${HERO_ID}`} className={`${box} ${RING}`} style={style}>
        <span className="sr-only">{COPY.backToAll}</span>
        <Drawing spec={spec} />
      </a>
    );
  }
  return (
    <div aria-hidden="true" className={box} style={style}>
      <Drawing spec={spec} />
    </div>
  );
}
