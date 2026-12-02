"use client";

import { useEffect } from "react";
import { getMotion } from "./motion";
import { onScrollFrame } from "./SmoothScroll";

/*
 * What the see-through header's logo sits over, for its colour (user, 27 Oct, a screenshot of the
 * scrolled header: "why is this white strip coming?"). While the Colour's Story hides the header's
 * links (<html data-header-links>, OpenerReveal), the header stays see-through when
 * scrolled too, its white bar coming back only under the pointer (components/header/header.tsx).
 * Its logo is dark as usual; this sets <html data-header-over="dark"> while it should show white.
 * One rule (user, 4 Nov: "on colour image and red bg it will be white and only black when it is
 * sketch image"):
 * - white over the colour photos and the red, the opener's photo and the row of plaques included;
 * - dark over the drawing (OpenerReveal's data-header-tone) and over the statement band's paper, until
 *   its ink is deep enough for white (InkWash's data-mc-ink-y: the screen line under which it is),
 *   which rises above the band over the drawing too. (A tablet has no drawing, only that paper, where
 *   white would not show.)
 * Also wherever the header's phone bar shows (under 1024 px), which on this page is see-through
 * all the way down (header.tsx; user, 1 Nov: "why is the white strip showing in the header on
 * mobile", then chose "see-through, the logo adapts"), and on a touch screen showing the desktop
 * header (<html data-header-menu>, TabletHeader; an iPad on its side), see-through all the way down
 * too.
 * Only while this chapter is the one shown; checked on scroll, on resize and as the ink or the
 * header's state changes, at most once a frame.
 */

type Props = { anchor: string };

// The phone bar shows below the desktop header's lg breakpoint. Also where the page has its phone design
// on a touch screen held upright up to 1366 (motion.ts PHONE_QUERY; owner, 1 Dec), where MOMH's header
// shows the same phone bar as under 1024 (header.tsx: the desktop bar needs a mouse), so the logo is
// read as on an iPad 1 px narrower.
const PHONE_BAR = "(max-width: 1023px), (max-width: 1366.98px) and (orientation: portrait) and (hover: none)";

export default function HeaderBackdrop({ anchor }: Props) {
  useEffect(() => {
    const html = document.documentElement;
    const section = document.getElementById(anchor);
    if (!section) return;
    let raf = 0;
    let mine = false;

    const set = (dark: boolean) => {
      if (dark) {
        if (html.dataset.headerOver !== "dark") html.dataset.headerOver = "dark";
        mine = true;
      } else if (mine) {
        if (html.dataset.headerOver) delete html.dataset.headerOver;
        mine = false;
      }
    };
    const check = () => {
      raf = 0;
      const header = document.querySelector("header");
      let hash = window.location.hash.slice(1);
      try {
        hash = decodeURIComponent(hash);
      } catch {}
      const shown = hash === anchor;
      const phoneBar = window.matchMedia(PHONE_BAR).matches;
      const menu = html.hasAttribute("data-header-menu");
      if (!header || !shown || !(html.dataset.headerLinks || phoneBar || menu)) return set(false);
      // The logo showing: the phone bar's, or the desktop header's.
      const logo = phoneBar
        ? header.querySelector<HTMLElement>(":scope > div:first-child img")
        : header.querySelector<HTMLElement>(".grid > :nth-child(2) img");
      const box = (logo ?? header).getBoundingClientRect();
      const centre = box.top + box.height / 2;
      const under = document.elementsFromPoint(box.left + box.width / 2, centre).filter((el) => !header.contains(el));
      const behind = under[0];
      if (!behind || !section.contains(behind)) return set(false);
      // The ink first: above its band it lies over the opener, which is what the logo finds behind it
      // (the canvas takes no pointer; test, 3 Nov: a black logo on solid red for about 90 px).
      // (Only with its canvas there: the line stays as it was once the band is off the screen. Test,
      // 4 Nov: a jump back to the top found it far above the screen and turned the logo white.)
      const ink = section.querySelector<HTMLElement>("[data-mc-ink-y]");
      const inkTop = ink?.querySelector("canvas")?.getBoundingClientRect().top ?? Infinity;
      if (ink && centre >= inkTop && centre >= Number(ink.dataset.mcInkY) && centre < ink.getBoundingClientRect().bottom) return set(true);
      if (behind.closest("[data-mc-opener]")) return set(html.dataset.headerTone !== "dark");
      if (behind.closest("[data-mc-statement]")) return set(false);
      set(true);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    // On a touch screen the page's scroll is written by SmoothScroll (a finger's too, 1 Dec): looked at in
    // that same frame, once every effect has moved with it (the ink's line, the header's tone: a
    // microtask, after the glided step), not a frame later from the scroll event. A mouse as before.
    let synced = Number.NaN;
    let alive = true;
    const onScroll = () => {
      if (window.scrollY !== synced) kick();
    };
    const unfollow = onScrollFrame(() => {
      if (getMotion().finePointer) return;
      queueMicrotask(() => {
        if (!alive) return;
        cancelAnimationFrame(raf);
        check();
        synced = window.scrollY;
      });
    });
    const watch = new MutationObserver(kick);
    watch.observe(html, { attributes: true, attributeFilter: ["data-header-links", "data-header-tone", "data-header-menu"] });
    watch.observe(section, { attributes: true, subtree: true, attributeFilter: ["data-mc-ink-y"] });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", kick);
    window.addEventListener("hashchange", kick);
    kick();
    return () => {
      alive = false;
      unfollow();
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", kick);
      window.removeEventListener("hashchange", kick);
      set(false);
    };
  }, [anchor]);

  return null;
}
