import type { MEENAKARI_PAGE_SLUG } from "@/blocks/MeenakariColours/config";

/*
 * Code words for the Colour's Story page. Only small UI words live here; every
 * visible line of the page is content (the block's fields).
 */

/**
 * The one page this block renders on. Typed against the block config's constant
 * (a type-only import, so the config never reaches the browser bundle): if the
 * two ever differ, `npx tsc --noEmit` fails.
 */
export const PAGE_SLUG: typeof MEENAKARI_PAGE_SLUG = "colours-story";

/** The hero's own id. Chapter anchors may not reuse it (block config, RESERVED_ANCHORS). */
export const HERO_ID = "colours";

export const COPY = {
  heroNav: "Meenakari colours",
  footerNav: "All Meenakari colours",
  /** The footer lockup's link name (D13 proposal). */
  backToAll: "Back to all colours",
  /** The motes' control (WCAG 2.2.2), PauseMotion. */
  pauseMotion: "Pause motion",
  playMotion: "Play motion",
  /** The line above the title on phones (Cartier's "Choose a stone" / "Discover {stone}"). */
  chooseColour: "Choose a colour",
  discover: "Discover",
  /** The opener's hint and its arrow (ScrollHint; Cartier's "Scroll to discover"). */
  scrollToDiscover: "Scroll to discover",
  /** The same on a phone or an iPad, where the arrow is what opens the drawing (owner, 1 Dec). */
  clickToDiscover: "Click to discover",
  /** On a plaque whose chapter is not live yet (owner, 10 Dec: "not designed yet"), PlaqueLink. */
  comingSoon: "Coming soon",
} as const;
