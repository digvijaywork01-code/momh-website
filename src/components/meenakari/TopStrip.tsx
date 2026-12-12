"use client";

import { useEffect, useRef } from "react";
import { CLEAR_EVENT, OVERLAY_ID, TRANSITION_ATTR, VIDEO_DELAY_MS, VIDEO_OUT_MS } from "./colourTransition";
import { STORY } from "./layout1440";

/*
 * The strip behind the clock on an iPhone. From iOS 26 Safari fills it with the background colour of the fixed
 * element at the top of the page, and keeps it: with the site's see-through header there it was white over
 * the dark plaster, or the opener's fill all the way down, and once the colour film had played it stayed the
 * film's red over the paper and the photo (user, 12 Dec, video from an iPhone: "Now the red strip is on top
 * header level"; the same read out of Safari's own engine on a Mac). theme-color does nothing there.
 * So a fixed element of its own lies at the top, above everything, unseen (its background is clipped to text
 * it does not have) and taking no taps, whose background colour is what the page shows at its top: the
 * plaster, the photo, the drawing's paper, the red, the footer, the film while it plays.
 * iPhones held upright only (page.tsx sets the same condition for --mc-under); elsewhere it is not there
 * (display: none) and nothing runs. The first colours are in its classes, for the first paint.
 */

type Rgb = readonly [number, number, number];
const rgb = (css: string): Rgb | null => {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(css.trim());
  if (hex) return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16)];
  const parts = css.match(/[\d.]+/g)?.map(Number);
  return parts && parts.length >= 3 && parts[3] !== 0 ? [parts[0], parts[1], parts[2]] : null;
};

const WHITE: Rgb = [255, 255, 255];
const PAPER = rgb(STORY.paper) ?? WHITE;
/** One ground to the next, ms: soft, but done before the eye is on it. */
const CHANGE_MS = 250;
/** At most one new colour this often, ms (each is a small layout and a message to Safari). */
const STEP_MS = 50;
/** A picture is measured on a small copy of it, this many pixels. */
const SMALL_W = 32;
const SMALL_H = 64;

/** The colour a picture gives the top edge of its frame, measured once for each file: from the part of it that
 *  shows there (object-fit: cover, centred), or, where the picture starts lower, from the same distance down
 *  it (its own mirror image fills the gap: SketchToFire). */
const tops = new Map<string, Rgb>();
/** The files whose decoding has been waited for (once each). */
const waited = new Set<string>();
function topOf(frame: HTMLElement, img: HTMLImageElement | null, again: () => void): Rgb | null {
  if (!img?.complete || !img.naturalWidth || !img.offsetWidth) return null;
  const known = tops.get(img.currentSrc);
  if (known) return known;
  // (Layout's own numbers: the arrival's zoom does not count.)
  let down = 0;
  for (let el: HTMLElement | null = img; el && el !== frame; el = el.offsetParent as HTMLElement | null) down += el.offsetTop;
  const { naturalWidth: nw, naturalHeight: nh, offsetWidth: w, offsetHeight: h } = img;
  const scale = Math.max(w / nw, h / nh);
  // Shares of the picture: the row at the frame's top, and the columns on show.
  const row = Math.min(1, Math.max(0, (1 - h / scale / nh) / 2 + Math.abs(down) / scale / nh));
  const side = (1 - w / scale / nw) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = SMALL_W;
  canvas.height = SMALL_H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    // The whole picture, small (a part of it would be read in the file's pixels by one browser and in the
    // page's by another).
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, SMALL_W, SMALL_H);
    const x = Math.round(side * SMALL_W);
    const n = Math.max(1, SMALL_W - 2 * x);
    const { data } = ctx.getImageData(x, Math.min(SMALL_H - 1, Math.floor(row * SMALL_H)), n, 1);
    // Loaded but not yet decoded, Safari draws nothing: measured again once it is.
    if (data[3] < 255) {
      if (!waited.has(img.currentSrc)) {
        waited.add(img.currentSrc);
        img.decode().then(again, () => undefined);
      }
      return null;
    }
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += data[i + k];
    const top: Rgb = [sum[0] / n, sum[1] / n, sum[2] / n];
    tops.set(img.currentSrc, top);
    return top;
  } catch {
    return null;
  }
}
const groundOf = (el: Element) => rgb(getComputedStyle(el).backgroundColor);

/** What the page shows at its top now; null while it cannot be told (a picture still loading: `again` is
 *  called when it can). */
function pageTop(again: () => void): Rgb | null {
  // The site's menu, open over the page (header.tsx MobileNav).
  if (document.body.style.overflow === "hidden") return WHITE;
  // The page's end: the black block that holds the flowers and the footer (layout.tsx).
  const footer = document.querySelector("footer")?.parentElement;
  if (footer && footer.getBoundingClientRect().top <= 1) return groundOf(footer);
  const chapter = document.querySelector("[data-mc-stage] > section:target");
  if (!chapter) {
    const hero = document.querySelector<HTMLElement>("[data-mc-hero]");
    // (Its first picture is the plaster.)
    return hero && topOf(hero, hero.querySelector("img"), again);
  }
  // The red: from where its ink is deep at the top of the screen (InkWash; the line it gives stays as it was
  // once the ink is off the screen, so only with the ink's canvas there), else from the band's own top.
  const band = chapter.querySelector<HTMLElement>("[data-mc-statement]");
  const line = band?.dataset.mcInkY;
  const ink = line === undefined ? null : band?.querySelector("canvas");
  const top = (ink ?? band)?.getBoundingClientRect().top ?? Infinity;
  const opener = chapter.querySelector<HTMLElement>("[data-mc-opener]");
  if (!opener || (top <= 1 && (!ink || Number(line) <= 0))) return groundOf(chapter);
  if (document.documentElement.dataset.headerTone === "dark") return PAPER;
  return topOf(opener, opener.querySelector("img[data-mc-prefetch]"), again);
}

export default function TopStrip() {
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const html = document.documentElement;
    let raf = 0;
    let shown: Rgb = rgb(getComputedStyle(el).backgroundColor) ?? WHITE;
    let from = shown;
    let to = shown;
    let start = 0;
    let ms = 0;
    let stepped = 0;
    /** The film plays: its colour, not the page's. */
    let film = false;
    /** It has begun to fade off the new page: not its colour again, though its flags are still there. */
    let cleared = false;

    const same = (a: Rgb, b: Rgb) => a.every((v, k) => Math.abs(v - b[k]) < 1);
    const show = (c: Rgb) => {
      shown = c;
      el.style.backgroundColor = `rgb(${c.map(Math.round).join(", ")})`;
      // Safari looks again after a layout, not after a new colour alone.
      el.style.height = el.style.height === "17px" ? "16px" : "17px";
    };
    const go = (c: Rgb, over: number, delay = 0) => {
      if (same(c, to)) return;
      from = shown;
      to = c;
      start = performance.now() + delay;
      ms = over;
    };
    const tick = () => {
      raf = 0;
      if (getComputedStyle(el).display === "none") return;
      const now = performance.now();
      if (!film) {
        const top = pageTop(kick);
        // (While one change runs, a new goal starts from the colour it has come to.)
        if (top) go(top, now < start + ms ? Math.max(CHANGE_MS, start + ms - now) : CHANGE_MS);
      }
      if (same(shown, to)) return;
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      if (t === 1 || now - stepped >= STEP_MS) {
        stepped = now;
        const next = from.map((v, k) => v + (to[k] - v) * t) as unknown as Rgb;
        if (!same(next, shown) || t === 1) show(t === 1 ? to : next);
      }
      kick();
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onState = () => {
      const colour = html.hasAttribute(TRANSITION_ATTR) ? rgb(document.getElementById(OVERLAY_ID)?.dataset.top ?? "") : null;
      if (!colour) cleared = false;
      if (colour && !film && !cleared) {
        film = true;
        go(colour, CHANGE_MS, VIDEO_DELAY_MS);
      } else if (film && !html.hasAttribute(TRANSITION_ATTR)) film = false;
      kick();
    };
    // The film fades off the new page: so does its colour here.
    const onClear = () => {
      cleared = true;
      if (!film) return;
      film = false;
      const top = pageTop(kick);
      if (top) go(top, VIDEO_OUT_MS, VIDEO_DELAY_MS);
      kick();
    };
    const watch = new MutationObserver(onState);
    watch.observe(html, { attributes: true, attributeFilter: [TRANSITION_ATTR, "data-header-tone"] });
    watch.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    window.addEventListener(CLEAR_EVENT, onClear);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    window.addEventListener("hashchange", kick);
    // Any picture that comes in (load does not bubble).
    document.addEventListener("load", kick, true);
    kick();
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener(CLEAR_EVENT, onClear);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      window.removeEventListener("hashchange", kick);
      document.removeEventListener("load", kick, true);
    };
  }, []);

  return (
    <div
      ref={strip}
      aria-hidden="true"
      data-mc-top-strip
      className={
        "pointer-events-none fixed inset-x-0 top-0 z-[100000] hidden h-4 bg-[#343434] bg-clip-text [html[data-mc-phone-pin]_&]:bg-[#c5b2a2] " +
        "[@supports(-webkit-touch-callout:none)]:[@media(max-width:599px)_and_(orientation:portrait)]:block"
      }
    />
  );
}
