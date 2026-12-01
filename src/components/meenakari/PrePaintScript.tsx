"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";

/*
 * The page's pre-paint script (headerLinks.ts), written into the <head> of the server HTML through
 * Next's useServerInsertedHTML (as CSS-in-JS registries do) instead of into the page's markup:
 * - In the page's markup it came after MOMH's header (the site layout renders the header before the
 *   page; on sunitashekhawat.com the page rendered it before its header), and Chrome may paint once
 *   right after an inline script in the body: a frame of the half-read page, the white canvas with
 *   only the header's logo, during a reload or full load of a chapter (test 1 Dec, 4x CPU
 *   slow-down: 5 of 5 reloads with the script after the header, 0 of 5 with it in the <head>).
 * - It is not part of the React tree, so a client-side arrival (a link, Back) renders no <script>:
 *   React would create one that never runs, and its development build logs "Encountered a script
 *   tag while rendering React component". The script only matters on a full load; on a client-side
 *   arrival OpenerReveal and FocusOnHash set the same things on mount.
 * Renders nothing. Next calls the callback at every flush of the HTML stream, so it answers once.
 */
export default function PrePaintScript({ code }: { code: string }) {
  const sent = useRef(false);
  useServerInsertedHTML(() => {
    if (sent.current) return null;
    sent.current = true;
    return <script dangerouslySetInnerHTML={{ __html: code }} />;
  });
  return null;
}
