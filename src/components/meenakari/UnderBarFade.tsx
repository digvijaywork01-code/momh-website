"use client";
import { headerLogo } from "./momhHeader";

import { useEffect } from "react";
import { SCRUB } from "./effects";
import { getMotion, useMotion } from "./motion";
import { onScrollFrame } from "./SmoothScroll";

/*
 * Phones and tablets: the header is see-through all the way down this page, so a line of lettering
 * would slide under the logo, white on white (user, 4 Nov: "why is this text not fading on iPad and
 * mobile as well"). As on a laptop (ChapterScrub, SCRUB.display.fade), each line fades out as it nears
 * the logo's bottom edge, and comes back on the way down. On a phone the opening statement already does
 * (ChapterScrub, data-mc-phone-fade); on a tablet ChapterScrub does not run, so it is taken here too.
 * With filter, not opacity: the lines' own reveals (ChapterMotion) use opacity. Not motion, so it runs
 * with reduced motion, Save-Data and "Pause motion" too. Renders nothing.
 */

const LINES = '[data-mc-range="display"]';
const STATEMENT = '[data-mc-statement] [data-mc-scrub~="fade"]';

export default function UnderBarFade({ anchor }: { anchor: string }) {
  const motion = useMotion();
  // (Not on a touch screen as wide as a laptop's layout: ChapterScrub fades its lines there.)
  const on = motion.ready && !motion.desktop && !motion.wide;
  const phone = motion.phone;

  useEffect(() => {
    const section = document.getElementById(anchor);
    if (!on || !section) return;
    const lines = Array.from(section.querySelectorAll<HTMLElement>(phone ? LINES : `${LINES}, ${STATEMENT}`));
    if (lines.length === 0) return;
    const [from, to] = SCRUB.display.fade;
    let raf = 0;
    const update = () => {
      raf = 0;
      const logo = headerLogo();
      if (!logo) return;
      const vh = window.innerHeight;
      const edge = logo.getBoundingClientRect().bottom;
      const start = edge + from * vh;
      const end = edge + to * vh;
      for (const el of lines) {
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
      for (const el of lines) el.style.filter = "";
    };
  }, [anchor, on, phone]);

  return null;
}
