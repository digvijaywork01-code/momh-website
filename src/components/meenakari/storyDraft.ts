/*
 * TEMPORARY words for a chapter's opening statement (ChapterStory's StoryOpening), until the designers send the
 * real content (user, 26 Oct: "for now add some temporary text; it will change in future when
 * the designers give us the content"). Then the words move into the block's fields, with a
 * hand-written migration, and this file goes.
 *
 * The statement follows Cartier's pattern and says nothing about the necklace's materials.
 * Keyed by chapter anchor: no entry, no opening statement.
 */

export type StoryDraft = {
  /** S1, right after the drawing (Cartier: "Cartier celebrates the centre stone through this spectacular necklace."). */
  opening: string;
};

export const STORY_DRAFT: Record<string, StoryDraft> = {
  "koon-e-kabouter": {
    opening: "Sunita Shekhawat celebrates the red of Jaipur through this necklace.",
  },
};

/** The draft for a chapter's anchor: its own entry only (an anchor such as "constructor" must not
 *  find Object's own members; review, 28 Oct). */
export const draftFor = (anchor: string): StoryDraft | undefined =>
  Object.prototype.hasOwnProperty.call(STORY_DRAFT, anchor) ? STORY_DRAFT[anchor] : undefined;
