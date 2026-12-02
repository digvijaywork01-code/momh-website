"use client";
import { headerLogo } from "./momhHeader";

import { useEffect } from "react";
import { SCRUB } from "./effects";
import { getMotion, mayMoveAmbient, useMotion } from "./motion";
import { onScrollFrame } from "./SmoothScroll";

/*
 * Phones and tablets: the header is see-through all the way down this page, so a line of lettering
 * would slide under the logo, white on white (user, 4 Nov: "why is this text not fading on iPad and
 * mobile as well"). As on a laptop (ChapterScrub, SCRUB.display.fade), each line fades out as it nears
 * the logo's bottom edge, and comes back on the way down; the opening statement too.
 * With filter, not opacity: the lines' own reveals (ChapterMotion) use opacity. Not motion, so it runs
 * with reduced motion, Save-Data and "Pause motion" too. Renders nothing.
 * On a phone (and an iPad held upright, the phone design) every line fades as it comes up to the logo
 * instead, gone as its top reaches the logo's bottom edge, so none is seen going behind it (owner, 2 Dec:
 * "as the text reaches logo it start fading instead of hiding behind it"; SCRUB.phoneEdge). There
 * ChapterScrub does it line by line wherever it runs; here only where it does not (Save-Data, "Pause
 * motion"), each word by its own line's top.
 */

const LINES = '[data-mc-range="display"]';
const STATEMENT = '[data-mc-statement] [data-mc-scrub~="fade"]';

export default function UnderBarFade({ anchor }: { anchor: string }) {
  const motion = useMotion();
  // (Not on a touch screen as wide as a laptop's layout: ChapterScrub fades its lines there.)
  const phone = motion.phone;
  // (On a phone, only where ChapterScrub does not run: it fades the lines itself.)
  const on = motion.ready && !motion.desktop && !motion.wide && !(phone && mayMoveAmbient(motion));

  useEffect(() => {
    const section = document.getElementById(anchor);
    if (!on || !section) return;
    const lines = Array.from(section.querySelectorAll<HTMLElement>(`${LINES}, ${STATEMENT}`));
    if (lines.length === 0) return;
    // On a phone each word fades by its own line's top (line by line, as ChapterScrub does elsewhere); a
    // block without word spans as one.
    const parts = phone
      ? lines.flatMap((el) => {
          const words = Array.from(el.querySelectorAll<HTMLElement>("[data-mc-w]"));
          return words.length ? words : [el];
        })
      : lines;
    const [from, to] = SCRUB.display.fade;
    let raf = 0;
    const update = () => {
      raf = 0;
      const logo = headerLogo();
      if (!logo) return;
      const vh = window.innerHeight;
      const edge = logo.getBoundingClientRect().bottom;
      // A phone: whole SCRUB.phoneEdge.span logo heights under the logo's bottom edge, gone at that edge.
      const start = phone ? edge + SCRUB.phoneEdge.span * logo.getBoundingClientRect().height : edge + from * vh;
      const end = phone ? edge : edge + to * vh;
      for (const el of parts) {
        const top = el.getBoundingClientRect().top;
        const shown = Math.min(1, Math.max(0, (top - end) / (start - end)));
        const filter = shown < 0.999 ? `opacity(${shown.toFixed(3)})` : "";
        if (el.style.filter !== filter) el.style.filter = filter;
      }
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    // On a touch screen the page's scroll is written by SmoothScroll (a finger's too, 1 Dec): faded in
    // that same frame, not a frame later from the scroll event (which then finds it done). A mouse as before.
    let synced = Number.NaN;
    const onScroll = () => {
      if (window.scrollY !== synced) kick();
    };
    const unfollow = onScrollFrame(() => {
      if (getMotion().finePointer) return;
      cancelAnimationFrame(raf);
      update();
      synced = window.scrollY;
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", kick);
    window.addEventListener("hashchange", kick);
    kick();
    return () => {
      unfollow();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", kick);
      window.removeEventListener("hashchange", kick);
      for (const el of parts) el.style.filter = "";
    };
  }, [anchor, on, phone]);

  return null;
}
