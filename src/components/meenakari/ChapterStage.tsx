import React from "react";
import ColourChapter from "./ColourChapter";
import SmoothScroll from "./SmoothScroll";
import type { MeenakariVM } from "./toViewModel";

/*
 * The live chapters, one <section id={anchor}> each. Each chapter is its own view,
 * chosen by the URL hash and switched by CSS :target alone, so it works without
 * JavaScript and nothing reads the hash during render (no hydration mismatch). Plan 5.5,
 * with the flow the user set on 23 Oct (D14: the hero stands alone):
 * - a chapter is the :target (/colours-story#koon-e-kabouter): only that chapter shows, and
 *   the block root hides the hero (MeenakariColoursBlock), so the view starts on the
 *   chapter's opener at the top of the page, as a2 does;
 * - no chapter is the :target (no hash, #colours, an unknown or not-live anchor): no
 *   chapter shows, and the hero stands alone, as a1 draws it.
 * :target alone needs no :has(), so even a browser without :has() shows only the chosen
 * chapter (under the hero there, since only the root's :has() rule can hide it).
 */

const STAGE = "w-full [&>section:not(:target)]:hidden";

export default function ChapterStage({ vm }: { vm: MeenakariVM }) {
  if (vm.chapters.length === 0) return null;
  return (
    <div data-mc-stage className={STAGE}>
      <SmoothScroll anchors={vm.chapters.map((c) => c.anchor)} />
      {vm.chapters.map((c) => (
        <ColourChapter key={c.anchor} chapter={c} plaques={vm.plaques} heading={vm.heading} motes={vm.motes} />
      ))}
    </div>
  );
}
