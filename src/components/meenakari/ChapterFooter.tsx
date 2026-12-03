import React from "react";
import PlaqueRow from "./PlaqueRow";
import Lockup from "./Lockup";
import type { PlaqueVM } from "./toViewModel";
import { CHAPTER_END, FOOTER, FOOTER_LINKS_ON, vars } from "./layout1440";
import { COPY } from "./copy";

/*
 * Section E as drawn in a2: the four plaques again at the hero's x positions, with their
 * shadow, then the lockup in the chapter's ink. No buttons and no "Next" text: a2 draws
 * none (D13). As our proposal (D13), the plaques link to their chapters (this one marked
 * aria-current; a plaque whose chapter is not live is shown but is not a link) and the
 * lockup links back to the hero (#colours, named "Back to all colours"), the only way
 * back besides the browser's Back button; FOOTER_LINKS_ON turns that off.
 *
 * From 1024 the footer is a box placed in the chapter frame at the row's measured top,
 * running to the end of the artboard; the row and the lockup are placed inside it.
 */

type Props = {
  heading: string;
  plaques: PlaqueVM[];
  current: string;
  /** a2 y where the footer's box starts (ChapterLayout: the top of the plaque row). */
  frameTop: number;
};

const BOX =
  "relative flex w-full flex-col items-center gap-[var(--mc-p-gap)] pb-[var(--mc-p-bottom)] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:block lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:p-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-[calc(var(--ft)*var(--mc-u))] " +
  "lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:h-[calc(var(--fh)*var(--mc-u))]";

// A positioned wrapper at the footer box's top edge, so the row's measured top is
// relative to the footer box from 1024. In the flow on phones.
const ROW_WRAP = "relative w-full lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:absolute lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:inset-x-0 lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:top-0";

export default function ChapterFooter({ heading, plaques, current, frameTop }: Props) {
  const row = (
    <PlaqueRow plaques={plaques} top={0} linked={FOOTER_LINKS_ON} current={current} />
  );
  return (
    <div className={BOX} style={vars({ ft: FOOTER.rowTop - frameTop, fh: CHAPTER_END - FOOTER.rowTop })}>
      {FOOTER_LINKS_ON ? (
        <nav aria-label={COPY.footerNav} data-mc-plaque-row className={ROW_WRAP}>
          {row}
        </nav>
      ) : (
        <div data-mc-plaque-row className={ROW_WRAP}>
          {row}
        </div>
      )}
      <Lockup
        heading={heading}
        x={FOOTER.lockup.x}
        y={FOOTER.lockup.y - FOOTER.rowTop}
        colour="var(--ink)"
        variant={FOOTER_LINKS_ON ? "footer-link" : "footer"}
      />
    </div>
  );
}
