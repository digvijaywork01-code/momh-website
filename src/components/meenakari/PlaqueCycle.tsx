"use client";

import React, { useEffect, useRef, useState } from "react";
import { COPY } from "./copy";

/*
 * The line above the title on phones, modelled on Cartier's phone page (captured 23 Oct):
 * "CHOOSE A STONE" above the title becomes "DISCOVER {stone}" while a stone is lit.
 *
 * - The line reads "Choose a colour", and "Discover {name}" while a plaque is hovered or
 *   has keyboard focus. It fades out and back in as it changes.
 * - The automatic lighting on touch devices at 1024 and wider (a random plaque's bloom
 *   every 3 s) was removed on 24 Oct (user: "I don't want effects on iPad, users can't
 *   hover on a plaque there"); iPads now have no bloom at all.
 * - The line is aria-hidden: each plaque link already carries its colour's name.
 */

const FADE_MS = 250;

export default function PlaqueCycle({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [name, setName] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);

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
    }, FADE_MS);
    return () => window.clearTimeout(t);
  }, [name, shown]);

  // Hover and keyboard focus name the plaque, on any device.
  useEffect(() => {
    const hero = ref.current?.closest<HTMLElement>("[data-mc-hero]");
    if (!hero) return;
    const plaqueOf = (t: EventTarget | null) =>
      t instanceof Element ? t.closest<HTMLElement>("[data-plaque-hover]") : null;
    const on = (e: Event) => {
      const el = plaqueOf(e.target);
      if (el) setName(el.dataset.name ?? null);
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
    hero.addEventListener("pointerover", on);
    hero.addEventListener("pointerout", off);
    hero.addEventListener("focusin", onFocus);
    hero.addEventListener("focusout", off);
    return () => {
      hero.removeEventListener("pointerover", on);
      hero.removeEventListener("pointerout", off);
      hero.removeEventListener("focusin", onFocus);
      hero.removeEventListener("focusout", off);
    };
  }, []);

  const words = shown ? `${COPY.discover} ${shown}` : COPY.chooseColour;
  return (
    <p
      ref={ref}
      aria-hidden="true"
      className={`transition-opacity [transition-duration:250ms] ${visible ? "opacity-100" : "opacity-0"} ${className}`}
    >
      {words}
    </p>
  );
}
