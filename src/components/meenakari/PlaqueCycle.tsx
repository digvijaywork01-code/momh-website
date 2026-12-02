"use client";

import React, { useEffect, useRef, useState } from "react";
import { COPY } from "./copy";
import { PRESS_EVENT, isPressPointer, type PressDetail } from "./PlaquePress";

/*
 * The line above the title on phones, modelled on Cartier's phone page (captured 23 Oct):
 * "CHOOSE A STONE" above the title becomes "DISCOVER {stone}" while a stone is lit.
 *
 * - The line reads "Choose a colour", and "Discover {name}" while a plaque is hovered or
 *   has keyboard focus. It fades out and back in as it changes.
 * - On a phone or an iPad, "Discover {name}" while a finger presses a plaque (PlaquePress; owner,
 *   1 Dec): the phone layout has no room for a name under a plaque, so the name shows here. It
 *   follows the press, not the finger: a finger that lands on a plaque to scroll at once names
 *   nothing (one that rests there first, past PlaquePress's PRESS_DELAY_MS, is a press until it
 *   moves), and the live plaque stays named until its colour covers the screen. The swap is quicker
 *   for a press (PRESS_FADE_MS), as the colour starts about half a second after the finger lands.
 *   A laptop's touchscreen has no press (PlaquePress): a finger names there through its pointerover,
 *   as before.
 * - The automatic lighting on touch devices at 1024 and wider (a random plaque's bloom
 *   every 3 s) was removed on 24 Oct (user: "I don't want effects on iPad, users can't
 *   hover on a plaque there"); a press now lights the plaque under the finger instead.
 * - The line is aria-hidden: each plaque link already carries its colour's name.
 */

const FADE_MS = 250;
const PRESS_FADE_MS = 120;

export default function PlaqueCycle({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [name, setName] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  const [fade, setFade] = useState(FADE_MS);

  // Fade the line out, swap the words, fade back in. Back to the words on show before the swap
  // (a quick tap, under FADE_MS): only the fade back in is left to do.
  useEffect(() => {
    if (name === shown) {
      setVisible(true);
      return;
    }
    setVisible(false);
    const t = window.setTimeout(() => {
      setShown(name);
      setVisible(true);
    }, fade);
    return () => window.clearTimeout(t);
  }, [name, shown, fade]);

  // Hover and keyboard focus name the plaque, on any device; a finger, through its press only.
  useEffect(() => {
    const hero = ref.current?.closest<HTMLElement>("[data-mc-hero]");
    if (!hero) return;
    const plaqueOf = (t: EventTarget | null) =>
      t instanceof Element ? t.closest<HTMLElement>("[data-plaque-hover]") : null;
    const on = (e: Event) => {
      const el = plaqueOf(e.target);
      if (!el) return;
      setFade(FADE_MS);
      setName(el.dataset.name ?? null);
    };
    // A finger's pointerover and pointerout come with the touch itself, scroll or not: on a phone or
    // an iPad the press names instead. A laptop's touchscreen: as before (isPressPointer).
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !isPressPointer(e)) on(e);
    };
    const onOut = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !isPressPointer(e)) off(e);
    };
    const onPress = (e: Event) => {
      const el = plaqueOf(e.target);
      const d = (e as CustomEvent<PressDetail>).detail;
      if (!el || !d) return;
      const pressed = el.dataset.name ?? null;
      setFade(PRESS_FADE_MS);
      setName((n) => (d.on ? pressed : n === pressed ? null : n));
    };
    // Keyboard focus only: FocusOnHash also moves focus to the plaque when a visitor returns to
    // this screen, and that must not name it.
    const onFocus = (e: Event) => {
      if (e.target instanceof Element && e.target.matches(":focus-visible")) on(e);
    };
    const off = (e: Event) => {
      const el = plaqueOf(e.target);
      const to = (e as FocusEvent).relatedTarget;
      if (el && !(to instanceof Node && el.contains(to))) setName(null);
    };
    hero.addEventListener("pointerover", onOver);
    hero.addEventListener("pointerout", onOut);
    hero.addEventListener("focusin", onFocus);
    hero.addEventListener("focusout", off);
    hero.addEventListener(PRESS_EVENT, onPress);
    return () => {
      hero.removeEventListener("pointerover", onOver);
      hero.removeEventListener("pointerout", onOut);
      hero.removeEventListener("focusin", onFocus);
      hero.removeEventListener("focusout", off);
      hero.removeEventListener(PRESS_EVENT, onPress);
    };
  }, []);

  const words = shown ? `${COPY.discover} ${shown}` : COPY.chooseColour;
  return (
    <p
      ref={ref}
      aria-hidden="true"
      className={`transition-opacity ${fade === PRESS_FADE_MS ? "[transition-duration:120ms]" : "[transition-duration:250ms]"} ${visible ? "opacity-100" : "opacity-0"} ${className}`}
    >
      {words}
    </p>
  );
}
