/**
 * The MOMH site header's logo that is on screen: the desktop bar's or the phone header's
 * (components/header/header.tsx, LOGO_SRC). The slide-in menu carries the logo too, but off the
 * screen while it is closed, so only an image inside the window counts. null when none shows.
 * (On sunitashekhawat.com, where this page was built, the logo was found by the SS header's grid.)
 */
export function headerLogo(): HTMLElement | null {
  const imgs = document.querySelectorAll<HTMLElement>('header img[src="/momh-logo.jpg"]');
  for (const img of imgs) {
    const r = img.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth && r.bottom > 0) return img;
  }
  return null;
}
