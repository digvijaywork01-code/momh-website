"use client";

import { useEffect } from "react";
import { DESKTOP_QUERY, PHONE_QUERY } from "./motion";

/*
 * A touch screen wide enough for the site's desktop header (an iPad on its side: at least 1024 px,
 * no mouse that hovers; not one held upright up to 1366 px, the biggest iPads, which have the phone
 * design, motion.ts PHONE_QUERY; owner, 1 Dec): while a chapter is shown, the header shows
 * only its logo and the menu button, as on a laptop over the chapter's photo (user, 1 Nov: "why
 * didn't these links and the navbar hide on the iPad in landscape"). <html data-header-menu>,
 * which only the header reads (header.tsx), set before the first paint by headerLinks.ts and
 * kept here as the chapter, the window's size or the device's turn change. The laptop's own
 * <html data-header-links>, which also pins the opener for the drawing's reveal, is set there too
 * now (headerLinks.ts, OpenerReveal; user, 14 Nov: the laptop's design on an iPad on its side).
 * Also, on any screen but a laptop's, while the main screen shows: <html data-mc-over-hero>, which
 * only the header reads. The bar is see-through there, so past its 80 px scroll rule the logo and
 * icons stay light over the dark plaster (user, 1 Nov: "see-through, the logo adapts"). Every
 * chapter counts, finished or not: any of them as the hash hides the hero. Renders nothing.
 * And for two frames as the screen turns across that width, <html data-mc-turning>: the change is
 * made at once, with no fade of the links.
 */

const WIDE = "(min-width: 1024px)";
const ATTR = "data-header-menu";
const HERO_ATTR = "data-mc-over-hero";
const TURN_ATTR = "data-mc-turning";

export default function TabletHeader({ anchors, allAnchors }: { anchors: string[]; allAnchors: string[] }) {
  const key = anchors.join("\n");
  const allKey = allAnchors.join("\n");
  useEffect(() => {
    const list = key ? key.split("\n") : [];
    const all = allKey ? allKey.split("\n") : [];
    const html = document.documentElement;
    const wide = window.matchMedia(WIDE);
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const phone = window.matchMedia(PHONE_QUERY);
    const update = () => {
      let hash = window.location.hash.slice(1);
      try {
        hash = decodeURIComponent(hash);
      } catch {}
      const on = wide.matches && !desktop.matches && !phone.matches && list.includes(hash);
      if (on !== html.hasAttribute(ATTR)) html.toggleAttribute(ATTR, on);
      const hero = !desktop.matches && !all.includes(hash);
      if (hero !== html.hasAttribute(HERO_ATTR)) html.toggleAttribute(HERO_ATTR, hero);
    };
    update();
    let turnRaf = 0;
    const onTurn = () => {
      html.setAttribute(TURN_ATTR, "");
      update();
      cancelAnimationFrame(turnRaf);
      turnRaf = requestAnimationFrame(() => {
        turnRaf = requestAnimationFrame(() => html.removeAttribute(TURN_ATTR));
      });
    };
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    wide.addEventListener("change", onTurn);
    phone.addEventListener("change", onTurn);
    desktop.addEventListener("change", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
      wide.removeEventListener("change", onTurn);
      phone.removeEventListener("change", onTurn);
      desktop.removeEventListener("change", update);
      cancelAnimationFrame(turnRaf);
      html.removeAttribute(TURN_ATTR);
      html.removeAttribute(ATTR);
      html.removeAttribute(HERO_ATTR);
    };
  }, [key, allKey]);
  return null;
}
