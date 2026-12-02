"use client";

import { useEffect } from "react";
import { HERO_ID } from "./copy";
import { getMotion, mayAnimate } from "./motion";
import { canGemTransition, isGem, playGemTransition, prepareGemTransition } from "./colourTransition";
import { endPress, holdPress, pressStartFor } from "./PlaquePress";

/*
 * Makes the CSS-only chapter switch (ChapterStage, :target) work with Next's App Router
 * and with the keyboard. Renders nothing; touches window only in an effect. Plan 5.4, 5.5.
 *
 * 1. Hand each hash entry to Next. A native fragment jump creates a history entry with
 *    null state, and Next 15.3.6 ignores a popstate with null state (app-router.js
 *    L333-337), so Back from a next/link page would change the URL and leave the other
 *    page on screen. replaceState(null, "", href) goes through Next's patched
 *    replaceState, which sees no __NA and dispatches its own RESTORE for the hash URL,
 *    keeping the current page tree (restore-reducer.js L15-23). Next then writes its
 *    state into the entry.
 * 2. Re-assert on mount. A deep link that arrives by client-side navigation (next/link
 *    uses pushState, which does not set :target) or by Back shows no chapter. If the hash
 *    names a chapter (or the hero) and nothing is :target, location.replace(href) makes
 *    the same-document fragment navigation that sets it, then step 1 stamps the entry.
 * 3. Same-page chapter links. A next/link on this page that points at a chapter is a
 *    hash-only pushState for Next (no :target, no hashchange). A capture-phase click
 *    listener turns a plain left click on such a link into `location.hash = ...`; Next's
 *    Link skips clicks that are already default-prevented (app-dir/link.js L309).
 * 4. Header nudge. After a full load of a chapter link the browser jumps to the fragment
 *    before hydration, so the header's scroll listener never ran and it stays
 *    see-through over the chapter. Re-firing "scroll" lets the header's own handler read
 *    the position (no shared edit; its threshold is 80 px, up to about 142 px since #208).
 * On hashchange, focus moves to the chapter's hidden H2 (preventScroll), or back to the
 * plaque of the chapter just left when the hash returns to the hero, but only for a reader on
 * the keyboard: the chapter opened, or the hero picked, with Enter. Otherwise focus leaves the
 * closed chapter (user, 14 Nov: a white ring stayed on the plaque after coming back; the browser
 * draws the focus ring after a key such as the space bar to scroll, then Back).
 *
 * Effects (23 Oct):
 * 5. The gemstone transition (the user's gemstone-marble-transition-code, 24 Oct). A plain
 *    left click, tap or Enter on a live plaque, in the hero or a chapter footer: the
 *    plaque's gem (data-gem) covers the screen, with its video where it has one (the red, as
 *    Cartier's; user, 30 Oct), else as smoke growing from the plaque's centre; the hash is
 *    set only once the screen is covered, so the colour's view appears under the
 *    overlay, and once its first photos can be painted the overlay fades out
 *    (colourTransition.ts). On every device. A second pick while it runs is ignored; if Back
 *    or Forward moves the page meanwhile, that navigation wins. With a plaque without a gem or a
 *    pick of the view already showing, the jump is plain (reduced motion plays it, as Cartier). Modifier and
 *    middle clicks are never touched (new tab as usual). The lockup back to the hero stays
 *    a plain jump.
 *    A tap (a finger or a pen, PlaquePress) shows the plaque's look first (owner, 1 Dec: "show the
 *    laptop look first"): the colour starts FILM_AFTER_PRESS_MS after the finger went down, so the
 *    look is seen, and the look is held until the colour covers the screen. A second tap, or any
 *    link, during that wait is ignored as during the colour; Back, Forward or leaving the page in
 *    the wait cancels it. A mouse, a trackpad, the keyboard and a finger on a laptop's touchscreen
 *    (PlaquePress isPressPointer) start the colour at once, as before.
 * 6. Prefetch. A chapter's images are lazy, so a hidden chapter costs nothing. After a
 *    150 ms hover on its plaque, on focus, or at the first touch, the chapter's opener is
 *    switched to eager, so it is usually there when it opens.
 * 7. Every time a chapter is opened (hash change, or a pick of the chapter already
 *    showing) "mc:chapter-open" is sent on window; ChapterMotion plays the opener's
 *    arrival on it. A full load of a chapter link sends nothing: it is already painted.
 */

type Props = {
  anchors: string[];
};

const DWELL_MS = 150;
/** A tap on the live plaque: its colour starts this long after the finger went down (owner, 1 Dec). */
const FILM_AFTER_PRESS_MS = 500;
/** Resolves once an image can be painted (or has failed). */
const imageReady = (img: HTMLImageElement): Promise<unknown> => {
  if (img.complete) return img.decode().catch(() => undefined);
  return new Promise((resolve) => {
    img.addEventListener("load", () => img.decode().then(resolve, resolve), { once: true });
    img.addEventListener("error", resolve, { once: true });
  });
};

/** Resolves once the chapter's first images (its sketch, if any, and its finished piece:
 *  the ones prefetched before a pick) can be painted. */
const openerReady = (id: string): Promise<unknown> =>
  Promise.all(Array.from(document.getElementById(id)?.querySelectorAll<HTMLImageElement>("img[data-mc-prefetch]") ?? []).map(imageReady));

export const idOf = (hash: string): string => {
  const raw = hash.replace(/^#/, "");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default function FocusOnHash({ anchors }: Props) {
  const key = anchors.join("|");

  useEffect(() => {
    const live = new Set(key ? key.split("|") : []);
    let dwell = 0;
    // The running colour transition (or one waiting for a tap's look): its stop function, and a second
    // pick is ignored meanwhile.
    let stopTransition: (() => void) | null = null;
    // The wait before a tapped plaque's colour starts (FILM_AFTER_PRESS_MS), while it runs.
    let filmTimer = 0;
    const known = (id: string) => live.has(id) || id === HERO_ID;
    let last = idOf(window.location.hash);
    // The chapter was opened, or the way back taken, from the keyboard (a click with no pointer
    // behind it: Enter on a link, or a screen reader's activation).
    let openedByKeys = false;
    let backByKeys = false;

    const stamp = () => {
      if (window.history.state == null) window.history.replaceState(null, "", window.location.href);
    };

    // The reader's place in the chapter, kept in its history entry (history.state.mcY). Back or
    // Forward to a chapter's address from another page makes the browser jump to the #hash, the
    // chapter's top, instead of restoring the place as on MOMH's other pages (test 1 Dec, Chrome; the
    // same on sunitashekhawat.com). Written when the scrolling stops and on a click that leaves the
    // page; only into an entry Next has stamped (__NA), which its replaceState passes through as is.
    let placeTimer = 0;
    const savePlace = () => {
      const t = document.querySelector(":target");
      const state = window.history.state as Record<string, unknown> | null;
      const y = Math.round(window.scrollY);
      if (!t || !live.has(t.id) || idOf(window.location.hash) !== t.id || !state?.__NA || state.mcY === y) return;
      // Safari and Firefox throw once a page passes their history-write limit; the place is only a nicety.
      try {
        window.history.replaceState({ ...state, mcY: y }, "", window.location.href);
      } catch {}
    };
    const onScroll = () => {
      window.clearTimeout(placeTimer);
      placeTimer = window.setTimeout(savePlace, 150);
    };

    const focusFor = (id: string, previous: string) => {
      if (live.has(id)) {
        document
          .getElementById(id)
          ?.querySelector<HTMLElement>("[data-chapter-heading]")
          ?.focus({ preventScroll: true });
        window.dispatchEvent(new CustomEvent("mc:chapter-open", { detail: id }));
      } else if ((id === HERO_ID || id === "") && live.has(previous)) {
        if (openedByKeys || backByKeys) {
          document
            .getElementById(HERO_ID)
            ?.querySelector<HTMLElement>(`[data-plaque-link="${CSS.escape(previous)}"]`)
            ?.focus({ preventScroll: true });
        } else {
          const active = document.activeElement;
          if (active instanceof HTMLElement && document.getElementById(previous)?.contains(active)) active.blur();
        }
        openedByKeys = backByKeys = false;
      }
    };

    const onHashChange = () => {
      // The page moved (Back, Forward) while a tapped plaque's colour waited to start: no colour.
      if (filmTimer) stopTransition?.();
      // A new entry (the address bar, a script's location.hash) has no state until stamp() below; Back
      // and Forward land on one already stamped, where the browser has put the reader's place back.
      const newEntry = window.history.state == null;
      stamp();
      const id = idOf(window.location.hash);
      // A chapter closed by a new address whose hash names nothing on view here (typed into the address
      // bar, an old link): the browser has nowhere to scroll and leaves the window where it was, at the
      // foot of the now short main screen (test 30 Nov). Start the main screen at its top, as a full load
      // of that address does. Back and Forward keep the place the browser put back (review, 1 Dec).
      if (newEntry && live.has(last) && id !== "" && !known(id) && !document.querySelector(":target")?.getClientRects().length) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      focusFor(id, last);
      last = id;
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      // While the colour runs, no link: the hash it sets would land on the page just reached (test,
      // 3 Nov: the Contact page under the address /colours-story#koon-e-kabouter).
      if (stopTransition) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      const here = window.location;
      if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search) {
        savePlace();
        return;
      }
      // This page's own address with no hash (the site menu's "Colour's Story") while a chapter shows:
      // Next treats it as a hash-only change and pushes the bare address, which leaves :target, and so
      // the chapter, as it is (test 1 Dec: the chapter's opener under /colours-story). It goes back to
      // the main screen as the lockup does.
      if (!url.hash && live.has(idOf(here.hash))) url.hash = `#${HERO_ID}`;
      const id = idOf(url.hash);
      if (!known(id)) return;
      e.preventDefault();
      if (live.has(id)) openedByKeys = e.detail === 0;
      else backByKeys = e.detail === 0;
      if (url.hash === here.hash) {
        // Same hash: no hashchange fires. Scroll and focus as a fresh pick would.
        document.getElementById(id)?.scrollIntoView();
        focusFor(id, last);
        return;
      }
      // The switch waits for the colour to cover the screen; if Back or Forward has moved the
      // page meanwhile, that navigation wins and the colour just fades off it.
      const from = here.href;
      const go = () => {
        if (here.href === from) here.hash = url.hash;
      };
      const gem = a.dataset.gem;
      if (!a.hasAttribute("data-plaque-link") || !isGem(gem) || !mayAnimate(getMotion()) || !canGemTransition()) {
        go();
        return;
      }
      const play = () => {
        // From the clicked plaque's centre.
        const box = a.getBoundingClientRect();
        let ended = false;
        const stop = playGemTransition({
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
          gem,
          video: !getMotion().saveData,
          onCovered: () => {
            go();
            return openerReady(id);
          },
          onDone: () => {
            ended = true;
            stopTransition = null;
            // Normally already flat: the hash change under the colour ended the press. Not when Back
            // or Forward won meanwhile (go() did nothing).
            endPress(a);
          },
        });
        if (!ended) stopTransition = stop;
      };
      // A finger or a pen on this plaque (PlaquePress): its look is held, and the colour starts
      // FILM_AFTER_PRESS_MS after the finger went down. Anything else (a mouse, a key): at once.
      const pressedAt = pressStartFor(a);
      if (pressedAt === null) {
        play();
        return;
      }
      holdPress(a);
      const wait = pressedAt + FILM_AFTER_PRESS_MS - performance.now();
      if (wait <= 0) {
        play();
        return;
      }
      const cancel = () => {
        window.clearTimeout(filmTimer);
        filmTimer = 0;
        stopTransition = null;
        endPress(a);
      };
      filmTimer = window.setTimeout(() => {
        filmTimer = 0;
        stopTransition = null;
        if (here.href !== from) {
          endPress(a);
        } else if (!canGemTransition()) {
          // The overlay went meanwhile: the plain jump, as above.
          endPress(a);
          go();
        } else {
          play();
        }
      }, wait);
      stopTransition = cancel;
    };

    // Prefetch a chapter's opener before it is chosen (the chapter's images are lazy).
    const prefetch = (target: EventTarget | null) => {
      const link = target instanceof Element ? target.closest<HTMLElement>("[data-plaque-link]") : null;
      const id = link?.dataset.plaqueLink;
      if (!id || !live.has(id)) return;
      // Make the transition's smoke images (and fetch its video) in idle time, so the click
      // starts it at once.
      prepareGemTransition({ video: !getMotion().saveData });
      document
        .getElementById(id)
        ?.querySelectorAll<HTMLImageElement>("img[data-mc-prefetch]")
        .forEach((img) => {
          if (img.loading !== "eager") img.loading = "eager";
        });
    };
    const onOver = (e: PointerEvent) => {
      window.clearTimeout(dwell);
      const t = e.target;
      if (!(t instanceof Element) || !t.closest("[data-plaque-link]")) return;
      if (e.pointerType === "mouse") dwell = window.setTimeout(() => prefetch(t), DWELL_MS);
      else prefetch(t);
    };
    const onOut = () => window.clearTimeout(dwell);
    const onFocusIn = (e: FocusEvent) => prefetch(e.target);
    // Leaving the page while a tapped plaque's colour waits: no colour on a return from the back-forward cache.
    const onPageHide = () => {
      if (filmTimer) stopTransition?.();
    };

    // Get the transition's smoke worker and its video ready once the page has settled, so even
    // a first, quick click (or a tap, which has no hover) finds them ready. Sooner on a touch screen
    // (owner, 1 Dec: on a phone most taps got the smoke, the video still on its way): a tap there
    // has no hover to fetch it ahead.
    const warm = window.setTimeout(
      () => {
        const m = getMotion();
        if (mayAnimate(m)) prepareGemTransition({ video: !m.saveData });
      },
      getMotion().finePointer ? 1500 : 300,
    );

    // A pick made while the page hydrates: the router's first history write puts back the address the
    // page loaded with, while the screen stays on the pick (test, 4 Nov: the chapter under a bare
    // /colours-story, or the main screen under the chapter's address with its plaque dead). The
    // address follows the screen.
    const heal = () => {
      const t = document.querySelector(":target");
      if (!t?.id || !known(t.id) || idOf(window.location.hash) === t.id) return;
      window.history.replaceState(null, "", `#${encodeURIComponent(t.id)}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    };
    const healAgain = window.setTimeout(heal, 1000);
    const raf = window.requestAnimationFrame(() => {
      heal();
      const id = idOf(window.location.hash);
      // The place this entry remembers, read before location.replace below: that replaces the entry,
      // and not every browser carries the state over (Chrome does, review 1 Dec; heal's write drops it).
      const place = (window.history.state as { mcY?: unknown } | null)?.mcY;
      if (window.location.hash && known(id) && !document.querySelector(":target")) {
        window.location.replace(window.location.href);
      }
      stamp();
      // Back or Forward to the chapter: the browser has put the window at the chapter's top; return the
      // reader to the place this entry remembers. (A reload restores the place itself, so the window
      // is not at the top then, and an entry made by a link has no place.)
      const chapter = live.has(id) ? document.getElementById(id) : null;
      if (chapter && typeof place === "number" && place > 0 && Math.abs(chapter.getBoundingClientRect().top) < 2) {
        window.scrollTo({ top: place, behavior: "instant" });
      }
      if (window.scrollY > 80) window.dispatchEvent(new Event("scroll"));
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(dwell);
      window.clearTimeout(warm);
      window.clearTimeout(healAgain);
      window.clearTimeout(placeTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("focusin", onFocusIn);
      stopTransition?.();
    };
  }, [key]);

  return null;
}
