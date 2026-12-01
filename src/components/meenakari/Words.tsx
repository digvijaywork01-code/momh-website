import React from "react";

/*
 * Text as one span per word (data-mc-w), for ChapterScrub's word reveals (what
 * Cartier does with SplitText in the browser, done here on the server, so nothing re-renders).
 * Plain inline spans with the spaces left between them as text: the line breaks, the boxes and
 * what a screen reader reads are those of the plain text.
 */
export default function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((part, i) =>
        part === "" || /^\s+$/.test(part) ? (
          part
        ) : (
          <span key={i} data-mc-w="">
            {part}
          </span>
        ),
      )}
    </>
  );
}
