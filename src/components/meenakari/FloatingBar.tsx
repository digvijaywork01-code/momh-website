"use client";

import { useEffect } from "react";

/*
 * Whether this iPhone browser's bar floats over the page (Safari from iOS 26, and the browser inside apps
 * that use it), which no CSS says. Renders nothing: where it does not (Chrome, Firefox, Edge, older
 * Safari), <html data-mc-solid-bar>, under which the plaques' screen is one screen tall as ever instead of
 * reaching on under the bar (page.tsx --mc-hero-h). Only what is below the screen changes as it
 * is set: the plaster keeps its own height (--mc-ground-h), so its texture does not move.
 */

const SOLID_BAR = "data-mc-solid-bar";
/** Other browsers on an iPhone (all on the same engine, with bars of their own). */
const OTHERS = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser|GSA\//;
const FLOATS_FROM = 26;

export default function FloatingBar() {
  useEffect(() => {
    const ua = navigator.userAgent;
    const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
    if (version >= FLOATS_FROM && !OTHERS.test(ua)) return;
    const html = document.documentElement;
    html.setAttribute(SOLID_BAR, "");
    return () => html.removeAttribute(SOLID_BAR);
  }, []);
  return null;
}
