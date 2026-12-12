"use client";

import { useEffect } from "react";
import { mayAnimate, mayMoveAmbient, useMotion } from "./motion";
import {
  BLEED_PARALLAX,
  EASE_SETTLE,
  INK_MASK,
  INK_REVEAL,
  INK_TOUCH,
  LINE_GLOW,
  LINE_REVEAL,
  OPENER,
  OPENER_AFTER_COLOUR,
  UNDER_BAR,
} from "./effects";
import { coverWithInk, type PhotoInk } from "./photoInk";
import { CLEAR_EVENT, TRANSITION_ATTR } from "./colourTransition";
import { idOf } from "./FocusOnHash";
import { onScrollFrame } from "./SmoothScroll";

/*
 * The chapter's motion (effects 5, 6 and 8). Renders nothing; it only adds motion to the
 * server-rendered chapter, which is complete and readable without it.
 *
 * 5. The opener arrives: each time the chapter is opened in this visit (a plaque in the
 *    hero, a footer plaque, Back or Forward: "mc:chapter-open" from FocusOnHash) the
 *    finished piece comes in from a soft blur, a little closer, and fades up from the
 *    ground. Not on a full load of a chapter link: it is already painted. After the
 *    colour transition (colourTransition.ts) it is Cartier's arrival instead, timed to the
 *    colour clearing (its CLEAR_EVENT): the whole frame (the picture and its mirrored stone,
 *    so no seam shows) starts larger, soft and over-bright and settles from the top centre
 *    as it is uncovered (OPENER_AFTER_COLOUR; user, 24 Oct).
 * 6. The worn photo (section B) moves down inside its own frame at a tenth of the scroll,
 *    but only once the frame's top has left the screen. While the whole frame is on
 *    screen it is exactly the designer's frame; the strip it opens at the top is always
 *    above the screen, and the part it slides away at the bottom is under the fade.
 * 8. Reveals: lines rise and fade in as you reach them (line 1's second clause, "set
 *    alight", then glows briefly in the rim gold); photos open through a soft ink-like
 *    mask of four growing blobs. Only what is off-screen when this starts is hidden and
 *    revealed; anything already on screen is left as it is, so nothing ever blinks out. Each
 *    time you reach them, not just the first (user, 1 Nov, on an iPad: "when I scrolled back to
 *    the top and started scrolling again the effects didn't work"): whatever has left the screen
 *    entirely is hidden again, out of sight, so it plays again when you come back to it.
 *
 *    On laptops and desktops the lines are ChapterScrub's instead (26 Oct, Cartier: their
 *    words come into focus with the scroll), so this leaves any line with data-mc-scrub to
 *    it there; photos keep their ink reveal there.
 *
 *
 *    On a touch screen the photos have an effect of their own (8b), drawn another way and played on
 *    the way down only, and a line shown there stays shown until it is below the screen again (user,
 *    12 Dec, on an iPhone: "i want that effect one side ie on scroll down").
 *
 * Reduced motion: as for everyone (motion.ts). Save-Data and
 * "Pause motion": no parallax and no reveals (anything waiting is shown at once); the
 * arrival is kept (the visitor started it). No layout shift: only opacity, transforms
 * and masks change, and every inline style is removed when an effect ends.
 */

type Props = { anchor: string };

// The ink spreads slowly at first, then opens: an ease-in-out, so the lobes are seen growing.
const easeInOutSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

/** Line 1's brief warm glow on its second clause ([data-mc-glow]), once its words are in. */
export const glowLine = (line: HTMLElement) => {
  const span = line.querySelector<HTMLElement>("[data-mc-glow]");
  if (!span) return;
  span.animate(
    [
      { textShadow: LINE_GLOW.rest },
      { textShadow: LINE_GLOW.peak, offset: 0.35 },
      { textShadow: LINE_GLOW.rest },
    ],
    { duration: LINE_REVEAL.glowDuration, delay: LINE_REVEAL.glowDelay, easing: "ease-in-out" },
  );
};

const setMask = (el: HTMLElement, mask: string | null) => {
  if (mask === null) {
    el.style.removeProperty("mask-image");
    el.style.removeProperty("-webkit-mask-image");
    el.style.removeProperty("--mc-ink");
    return;
  }
  el.style.setProperty("mask-image", mask);
  el.style.setProperty("-webkit-mask-image", mask);
};

export default function ChapterMotion({ anchor }: Props) {
  const motion = useMotion();
  const animate = mayAnimate(motion);
  const ambient = mayMoveAmbient(motion);

  // 5. The opener's arrival.
  useEffect(() => {
    if (!animate) return;
    let anims: Animation[] = [];
    const opener = () => document.getElementById(anchor)?.querySelector<HTMLElement>("[data-mc-opener]") ?? null;
    const stop = (el: HTMLElement | null) => {
      anims.forEach((a) => a.cancel());
      anims = [];
      el?.style.removeProperty("transform-origin");
    };
    const onOpen = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== anchor) return;
      // Under the colour transition: onClear plays the arrival as the colour clears.
      if (document.documentElement.hasAttribute(TRANSITION_ATTR)) return;
      const el = opener();
      if (!el) return;
      stop(el);
      anims = [
        el.animate(
          [
            { opacity: 0, scale: String(OPENER.fromScale), filter: `blur(${OPENER.fromBlur}px)` },
            { opacity: 1, scale: "1", filter: "blur(0px)" },
          ],
          { duration: OPENER.duration, easing: EASE_SETTLE },
        ),
      ];
    };
    // Cartier's arrival: from a zoom, soft and over-bright, settling as the colour clears.
    // Only on the chapter now shown (Back during the transition may have left the hero).
    const onClear = () => {
      if (idOf(window.location.hash) !== anchor) return;
      const el = opener();
      if (!el) return;
      const a = OPENER_AFTER_COLOUR;
      stop(el);
      el.style.transformOrigin = a.origin;
      const timing = { delay: a.delay, easing: a.easing, fill: "backwards" } as const;
      const settle = el.animate([{ scale: String(a.fromScale) }, { scale: "1" }], { ...timing, duration: a.duration });
      const haze = el.animate(
        [
          { filter: `blur(${a.fromBlur}px) brightness(${a.fromBright}) saturate(${a.fromSaturate})` },
          { filter: "blur(0px) brightness(1) saturate(1)" },
        ],
        { ...timing, duration: a.hazeDuration },
      );
      anims = [settle, haze];
      settle.finished.then(
        () => {
          if (anims[0] === settle) el.style.removeProperty("transform-origin");
        },
        () => undefined,
      );
    };
    window.addEventListener("mc:chapter-open", onOpen);
    window.addEventListener(CLEAR_EVENT, onClear);
    return () => {
      window.removeEventListener("mc:chapter-open", onOpen);
      window.removeEventListener(CLEAR_EVENT, onClear);
      stop(opener());
    };
  }, [anchor, animate]);

  // 6. Section B parallax, while the frame is near the screen.
  useEffect(() => {
    const section = document.getElementById(anchor);
    const frame = section?.querySelector<HTMLElement>("[data-mc-bleed]");
    const img = frame?.querySelector<HTMLElement>("[data-mc-bleed-img]");
    if (!ambient || !frame || !img) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      // The frame's own box: ChapterScrub may be growing it (scale, from its centre).
      const r = frame.getBoundingClientRect();
      const h = frame.offsetHeight;
      const top = r.top + (r.height - h) / 2;
      const past = Math.min(Math.max(-top, 0), h);
      img.style.translate = past > 0 ? `0 ${(past * BLEED_PARALLAX).toFixed(2)}px` : "";
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    let listening = false;
    // Each glided step (SmoothScroll), in its own frame.
    const unfollow = onScrollFrame(() => {
      if (listening) update();
    });
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !listening) {
        window.addEventListener("scroll", onScroll, { passive: true });
        listening = true;
        update();
      } else if (!e.isIntersecting && listening) {
        window.removeEventListener("scroll", onScroll);
        listening = false;
        update();
      }
    });
    io.observe(frame);
    // A jump from past it to above it (Home, a link) never brings it into view: no translate left
    // for when it does (review, 28 Oct: a one-frame jump of the photo).
    const onAway = () => {
      if (!listening && img.style.translate && frame.getBoundingClientRect().top > 0) img.style.translate = "";
    };
    window.addEventListener("scroll", onAway, { passive: true });
    // A turn of the screen moves the frame with no scroll (test, 3 Nov: the old value left a strip of
    // the red between the band and the photo until the next scroll).
    window.addEventListener("resize", onScroll);
    return () => {
      unfollow();
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onAway);
      window.removeEventListener("resize", onScroll);
      img.style.translate = "";
    };
  }, [anchor, ambient]);

  // 8. Reveals of lines and photos.
  useEffect(() => {
    if (!motion.ready) return;
    const section = document.getElementById(anchor);
    if (!section) return;
    // Lines ChapterScrub reveals on laptops, desktops and phones are left to it there (its "words":
    // they follow the scroll, as Cartier's do).
    const scrubbing = (motion.desktop || motion.phone || motion.wide) && ambient;
    // (With a mouse the photos' ink is always this timed reveal (on a touch screen: 8b): it plays on its own as a photo
    // arrives, so it is seen whole and the photo is never an empty box for long; user, 1 Nov, "plays
    // on arrival": tied to the scroll it either came up as an empty red box or spread mostly off the
    // screen.)
    const scrubbed = (el: HTMLElement) => el.dataset.mcReveal === "line" && el.hasAttribute("data-mc-scrub");
    const touch = !motion.finePointer;
    const targets = Array.from(section.querySelectorAll<HTMLElement>("[data-mc-reveal]")).filter(
      (el) => !(scrubbing && scrubbed(el)) && !(touch && el.dataset.mcReveal === "ink"),
    );
    // The reveals running now, each with what stops it.
    const running = new Map<HTMLElement, () => void>();
    // The rise in px: LINE_REVEAL.rise design px (the section's --mc-u), at least 12 px.
    const rise = () => {
      const u = Math.min(section.clientWidth || window.innerWidth, 2560) / 1440;
      return `0 ${Math.max(12, LINE_REVEAL.rise * u).toFixed(2)}px`;
    };

    const show = (el: HTMLElement) => {
      el.dataset.mcState = "done";
      // (Only a line's: the ink never writes these, and on the floating photo the translate is
      // ChapterScrub's float, so taking it off here made the photo jump on a still page; review,
      // 2 Nov.)
      if (el.dataset.mcReveal !== "ink") {
        el.style.removeProperty("opacity");
        el.style.removeProperty("translate");
      }
      setMask(el, null);
    };
    if (!ambient) {
      targets.forEach((el) => el.dataset.mcState === "pending" && show(el));
      return;
    }

    const hide = (el: HTMLElement) => {
      el.dataset.mcState = "pending";
      if (el.dataset.mcReveal === "ink") {
        el.style.setProperty("--mc-ink", "0");
        setMask(el, INK_MASK);
      } else {
        el.style.opacity = "0";
        el.style.translate = rise();
      }
    };

    const reveal = (el: HTMLElement) => {
      el.dataset.mcState = "running";
      if (el.dataset.mcReveal === "ink") {
        // Drive the mask with a JS-set custom property (no @property, no @keyframes).
        const t0 = performance.now();
        let raf = 0;
        const stop = () => {
          cancelAnimationFrame(raf);
          running.delete(el);
        };
        const step = (now: number) => {
          const t = Math.min((now - t0) / INK_REVEAL.duration, 1);
          el.style.setProperty("--mc-ink", (easeInOutSine(t) * INK_REVEAL.to).toFixed(4));
          if (t < 1) raf = requestAnimationFrame(step);
          else {
            stop();
            show(el);
          }
        };
        raf = requestAnimationFrame(step);
        running.set(el, stop);
        return;
      }
      const a = el.animate(
        [
          { opacity: 0, translate: rise() },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: LINE_REVEAL.duration, easing: EASE_SETTLE, fill: "forwards" },
      );
      el.style.removeProperty("opacity");
      el.style.removeProperty("translate");
      const stop = () => {
        a.cancel();
        running.delete(el);
      };
      running.set(el, stop);
      a.finished.then(() => {
        stop();
        show(el);
      }, () => undefined);
      glowLine(el);
    };

    // The first report for each target says whether it is on screen now: leave it if so,
    // hide it if not. Later reports reveal a line once a fifth of it (or 160 px) is in view, a
    // photo as soon as it starts to come up (2% of it, or 24 px), and
    // hide it again (stopping it if it is still running) once it has left the screen entirely.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          const state = el.dataset.mcState;
          if (!state) {
            if (e.isIntersecting) el.dataset.mcState = "done";
            else hide(el);
          } else if (!e.isIntersecting) {
            // (On a touch screen not one that has left over the top: it is there as it was on the way back.)
            if (state !== "pending" && !(touch && e.boundingClientRect.top < window.innerHeight)) {
              running.get(el)?.();
              hide(el);
            }
          } else if (state === "pending") {
            const ink = el.dataset.mcReveal === "ink";
            const enough = ink
              ? e.intersectionRatio >= 0.02 || e.intersectionRect.height >= 24
              : e.intersectionRatio >= 0.2 || e.intersectionRect.height >= 160;
            if (enough) reveal(el);
          }
        }
      },
      { threshold: [0, 0.01, 0.02, 0.05, 0.1, 0.2] },
    );
    targets.forEach((el) => io.observe(el));
    // On a touch screen a line that left over the top is still shown when the chapter is closed there and
    // opened again: below the screen now, it waits for its turn as on the first visit.
    const onReopen = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== anchor) return;
      for (const el of targets) {
        const state = el.dataset.mcState;
        if (!state || state === "pending" || el.getBoundingClientRect().top < window.innerHeight) continue;
        running.get(el)?.();
        hide(el);
      }
    };
    if (touch) window.addEventListener("mc:chapter-open", onReopen);
    return () => {
      io.disconnect();
      window.removeEventListener("mc:chapter-open", onReopen);
      Array.from(running.values()).forEach((stop) => stop());
      // Anything left waiting or half-way is shown: the static page is the floor.
      targets.forEach((el) => el.dataset.mcState !== "done" && show(el));
    };
  }, [anchor, motion.ready, motion.finePointer, motion.desktop, motion.phone, motion.wide, ambient]);

  // 8b. The photos on a touch screen (INK_TOUCH, photoInk.ts).
  useEffect(() => {
    const section = document.getElementById(anchor);
    if (!section || !ambient || motion.finePointer) return;
    type Photo = { slot: HTMLElement; img: HTMLElement | null; ink: PhotoInk | null; p: number };
    const photos: Photo[] = Array.from(section.querySelectorAll<HTMLElement>("[data-mc-reveal=ink]")).map((slot) => ({
      slot,
      img: slot.querySelector<HTMLElement>("img"),
      ink: null,
      p: 1,
    }));
    if (photos.length === 0) return;
    const colour = getComputedStyle(section).backgroundColor;
    // p: 0 covered, 1 open. Covered, the photo itself is hidden too, so it cannot show early.
    const cover = (t: Photo) => {
      t.ink ??= coverWithInk(t.slot, colour);
      if (!t.ink) return;
      t.p = 0;
      t.ink.draw(0);
      if (t.img) t.img.style.opacity = "0";
    };
    const open = (t: Photo) => {
      t.p = 1;
      t.ink?.remove();
      t.ink = null;
      t.img?.style.removeProperty("opacity");
    };
    let raf = 0;
    let last = 0;
    let lastY = window.scrollY;
    const update = () => {
      const now = performance.now();
      const dt = last ? Math.min(50, now - last) : 1000 / 60;
      last = now;
      const y = window.scrollY;
      const down = Math.max(0, y - lastY);
      lastY = y;
      const vh = window.innerHeight;
      let opening = false;
      for (const t of photos) {
        const r = t.slot.getBoundingClientRect();
        // (A hidden chapter has no box: covered or open, as it was.)
        if (r.width === 0) continue;
        if (r.top >= vh + UNDER_BAR) {
          if (t.p > 0) cover(t);
          continue;
        }
        if (t.p >= 1) continue;
        if (t.p === 0) {
          if (vh - r.top < Math.min(INK_TOUCH.start * r.height, INK_TOUCH.startPx)) continue;
          // Reached from above, or jumped past: there, with no effect.
          if (r.top < 0) {
            open(t);
            continue;
          }
          t.img?.style.removeProperty("opacity");
        }
        t.p = Math.min(1, t.p + dt / INK_TOUCH.duration + down / (INK_TOUCH.screens * vh));
        if (t.p >= 1 || r.bottom <= 0) open(t);
        else {
          t.ink?.draw(easeInOutSine(t.p) * INK_TOUCH.to);
          opening = true;
        }
      }
      if (opening) kick();
      else if (!raf) last = 0;
    };
    const kick = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };
    // Whatever is on screen as this starts is left as it is; what is below it waits, covered.
    update();
    // Each glided step, in its own frame (that frame's own turn is then done).
    const unfollow = onScrollFrame(() => {
      cancelAnimationFrame(raf);
      raf = 0;
      update();
    });
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("mc:chapter-open", kick);
    // (A turn of the screen gives the photos another size: the covered ones are covered afresh.)
    const ro = new ResizeObserver(() => {
      for (const t of photos) {
        if (t.p > 0 || !t.ink) continue;
        // (The chapter closed: nothing to measure, and the cover is right for its next opening.)
        if (t.slot.clientWidth === 0) continue;
        t.ink.remove();
        t.ink = null;
        cover(t);
      }
      kick();
    });
    ro.observe(section);
    return () => {
      ro.disconnect();
      unfollow();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("mc:chapter-open", kick);
      cancelAnimationFrame(raf);
      photos.forEach(open);
    };
  }, [anchor, ambient, motion.finePointer]);

  // 9. The plaque row on screen: <html data-mc-row-in>, under which the site's back-to-top button
  // steps aside on a phone (BackToTop; review, 29 Oct: at 390 it covered the fourth plaque by
  // 23 x 40 px, as Cartier's close button leaves before its stone chooser). One flag for every
  // chapter's row (a hidden chapter's never shows).
  useEffect(() => {
    const row = document.getElementById(anchor)?.querySelector<HTMLElement>("[data-mc-plaque-row]");
    if (!row) return;
    // (The last entry: a chapter closing straight after it opened can bring in and out together. Test,
    // 4 Nov: the flag left on after Back to all colours, with no back-to-top button for the page.)
    const io = new IntersectionObserver((entries) => {
      if (entries[entries.length - 1].isIntersecting) rowsIn.add(row);
      else rowsIn.delete(row);
      flagRows();
    });
    io.observe(row);
    return () => {
      io.disconnect();
      rowsIn.delete(row);
      flagRows();
    };
  }, [anchor]);

  return null;
}

/** The chapters' plaque rows on screen now (ChapterMotion effect 9). */
const rowsIn = new Set<HTMLElement>();
const flagRows = () => {
  const html = document.documentElement;
  if (rowsIn.size > 0) html.setAttribute("data-mc-row-in", "");
  else html.removeAttribute("data-mc-row-in");
};
