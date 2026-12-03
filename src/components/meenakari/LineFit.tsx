"use client";

import { useLayoutEffect } from "react";

/*
 * A display line marked data-mc-fit keeps to its drawn box on one line (user, 28 Oct: "add space
 * on both sides, it seems stuck" to the screen's edges). A line running wider than its box at the
 * drawn cap height is scaled down (--mc-fit, read by DisplayLine's font size) until it fits; a line
 * that fits stays as drawn.
 * Renders nothing.
 *
 * From 1024 only (the laptop layout: not on a touch screen held upright up to 1366, which has the phone
 * design, motion.ts PHONE_QUERY): below it the interim stack lets the line wrap. Measured in a layout effect, so
 * before ChapterScrub lays out the words (its listeners come after these too), and again once the
 * fonts are in, on a resize and when a chapter is shown. A chapter reached by Back or a next/link
 * appears with no event at all, so the section's own size change (0 to its real size) refits it
 * too. Without JavaScript the line wraps inside its box.
 */

type Props = { anchor: string };

/** A little room, so rounding never pushes the last letter to a second line. */
const ROOM = 0.995;

export default function LineFit({ anchor }: Props) {
  useLayoutEffect(() => {
    const section = document.getElementById(anchor);
    const lines = section ? Array.from(section.querySelectorAll<HTMLElement>("[data-mc-fit]")) : [];
    if (!section || lines.length === 0) return;
    // (The laptop layout's own condition, as the page's lg classes: 1024 and wider, but not a touch screen
    // held upright up to 1366.98 px.)
    const wide = window.matchMedia(
      "(min-width: 1024px) and (orientation: landscape), (min-width: 1367px), (min-width: 1024px) and (hover: hover)",
    );

    const fit = () => {
      for (const p of lines) {
        if (!wide.matches || !p.offsetParent) {
          p.style.removeProperty("--mc-fit");
          continue;
        }
        // The text's width on one line at the current scale, then at the drawn size. The words
        // only (not the screen reader's copy).
        const was = parseFloat(p.style.getPropertyValue("--mc-fit")) || 1;
        p.style.whiteSpace = "nowrap";
        const range = document.createRange();
        range.selectNodeContents(p.querySelector<HTMLElement>(":scope > [aria-hidden='true']") ?? p);
        const natural = range.getBoundingClientRect().width / was;
        p.style.removeProperty("white-space");
        const scale = natural > 0 ? Math.min(1, (p.clientWidth * ROOM) / natural) : 1;
        if (scale < 1) p.style.setProperty("--mc-fit", scale.toFixed(4));
        else p.style.removeProperty("--mc-fit");
      }
    };

    fit();
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) fit();
    });
    const ro = new ResizeObserver(() => fit());
    ro.observe(section);
    window.addEventListener("resize", fit);
    window.addEventListener("mc:chapter-open", fit);
    wide.addEventListener("change", fit);
    return () => {
      alive = false;
      ro.disconnect();
      window.removeEventListener("resize", fit);
      window.removeEventListener("mc:chapter-open", fit);
      wide.removeEventListener("change", fit);
      for (const p of lines) p.style.removeProperty("--mc-fit");
    };
  }, [anchor]);

  return null;
}
