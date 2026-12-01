"use client";

import { useEffect, useState } from "react";

/**
 * True once the window load event has fired (immediately true when the page
 * was already fully loaded at mount). Used to defer heavy media (hero films,
 * card videos) out of the first-paint window — shared by HeroGatedVideo and
 * MediaCard so the gate logic can't drift between them.
 */
export function useWindowLoaded(): boolean {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (document.readyState === "complete") {
      setLoaded(true);
      return;
    }
    const start = () => setLoaded(true);
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  return loaded;
}
