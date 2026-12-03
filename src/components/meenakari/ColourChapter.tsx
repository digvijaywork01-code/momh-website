import React from "react";
import SketchToFire from "./SketchToFire";
import ChapterLayout from "./ChapterLayout";
import ChapterFooter from "./ChapterFooter";
import ChapterMotion from "./ChapterMotion";
import ChapterScrub from "./ChapterScrub";
import UnderBarFade from "./UnderBarFade";
import HeaderBackdrop from "./HeaderBackdrop";
import LineFit from "./LineFit";
import { StoryOpening } from "./ChapterStory";
import { PaperMotes } from "./islands";
import type { ChapterVM, PlaqueVM } from "./toViewModel";
import { FOOTER, sectionVars, vars } from "./layout1440";

/*
 * One colour chapter, in a2 order: a visually hidden H2 (the focus target after a pick,
 * U4), section A (SketchToFire), B to D (ChapterLayout), E (ChapterFooter). No buttons:
 * none is drawn (D13).
 *
 * The section is the [container-type:inline-size] the measured layout scales against, and carries the
 * chapter's validated colours: --ground (backgroundHex, from section B down) and --ink
 * (inkHex: all lettering, the footer lockup and the focus ring). It is not focusable.
 * A chosen chapter is its own view and starts at the top of the page (ChapterStage), so
 * a jump to it lands at scroll 0 with section A under the see-through header, as the
 * hero does. scroll-margin only matters where :has() is missing and the chapter follows
 * the hero: it puts the chapter's top edge right under the sticky header. It is the
 * header's own height, measured on 23 Oct: 104 px below 1024 (mobile bar) and 170 px
 * from 1024 to 1440, growing above 1440 like #208's clamp (226 px measured at 1920,
 * 300.6 px at 2560; the clamp gives 226.7 and 302.2).
 *
 * Effects (23 Oct): ChapterMotion adds the opener's arrival, the section B parallax and
 * the reveals; with the block's `motes` box on, the opener gets its two bokeh discs
 * (SketchToFire) and the ground its motes and the "Pause motion" button (ChapterLayout).
 * All of it is client only and leaves the chapter at rest exactly as a2 draws it.
 * 26 Oct: ChapterScrub adds Cartier's scroll reveals on laptops and desktops, and the opening
 * statement between A and B (StoryOpening, TEMPORARY words). The making and colour parts that
 * went between D and E were removed on 28 Oct (user: "after these remove the images or
 * content as it's not in the design": a2 goes from the closing line to the plaque row). 27 Oct: with `motes`, Cartier's bokeh floats over the opener (the
 * colour photo and the drawing) and the statement band (PaperMotes).
 */

type Props = {
  chapter: ChapterVM;
  plaques: PlaqueVM[];
  heading: string;
  /** The block's `motes` box: bokeh on the opener, motes on the ground. */
  motes: boolean;
};

// overflow-x-clip: the footer plaques' hover pools (PlaqueBloom, 3.2x a plaque) reach past
// the screen's edges and made the page scroll sideways by 55 px at 1440 (user, 24 Oct);
// clip, not hidden, so the section is no scroll box and the sticky Pause row still sticks.
const SECTION =
  "[container-type:inline-size] relative w-full overflow-x-clip bg-[var(--ground)] text-[color:var(--ink)] " +
  "scroll-mt-[104px] lg:[@media_not_all_and_(max-width:1366.98px)_and_(orientation:portrait)_and_(hover:none)]:scroll-mt-[clamp(170px,calc(100vw*170/1440),302.22px)]";

export default function ColourChapter({ chapter: c, plaques, heading, motes }: Props) {
  const headingId = `${c.anchor}-name`;
  return (
    <section
      id={c.anchor}
      aria-labelledby={headingId}
      className={SECTION}
      style={{ ...sectionVars(), ...vars({ ground: c.ground, ink: c.ink, ring: c.ink }) }}
    >
      <h2 id={headingId} tabIndex={-1} data-chapter-heading className="sr-only">
        <span lang="hi-Latn">{c.localName}</span>
        {c.englishName ? `, ${c.englishName}` : ""}
      </h2>
      {/* The opener and the statement band are one paper: Cartier's bokeh floats over both. */}
      <div className="relative">
        <SketchToFire chapter={c} bokeh={motes} />
        <StoryOpening chapter={c} />
        {motes && <PaperMotes />}
      </div>
      <ChapterLayout chapter={c} motes={motes}>
        <ChapterFooter heading={heading} plaques={plaques} current={c.anchor} frameTop={FOOTER.rowTop} />
      </ChapterLayout>
      <LineFit anchor={c.anchor} />
      <ChapterMotion anchor={c.anchor} />
      <ChapterScrub anchor={c.anchor} />
      <UnderBarFade anchor={c.anchor} />
      <HeaderBackdrop anchor={c.anchor} />
    </section>
  );
}
