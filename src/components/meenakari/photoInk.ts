import { INK_BLOBS } from "./effects";

/*
 * A photo opening like ink on a touch screen: the ground's colour laid over the photo on a small canvas,
 * with the same four growing blobs (effects.ts INK_BLOBS) cut out of it, scaled up to the photo's size, so
 * the edges are soft by themselves. Laptops open it with a CSS mask of the same blobs (ChapterMotion). On
 * an iPhone, Safari painted that mask only once the page had slowed: the photo came up whole, then
 * vanished and opened from nothing (user, 12 Dec, video from an iPhone: "they pop too fast and not smooth
 * at all"). A canvas is shown in the very frame it is drawn in, and one this small costs next to nothing.
 */

/** The canvas's width, px; its height follows the photo's shape. */
const COLS = 60;

export type PhotoInk = {
  /** Draws the ground over the photo with the ink `spread` open (0 covered to INK_TOUCH.to, clear). */
  draw: (spread: number) => void;
  remove: () => void;
};

/** Covers `slot` (a positioned box that clips) with `colour`; null where a canvas cannot be drawn. */
export function coverWithInk(slot: HTMLElement, colour: string): PhotoInk | null {
  const canvas = document.createElement("canvas");
  const w = slot.clientWidth;
  const h = slot.clientHeight;
  if (w < 1 || h < 1) return null;
  canvas.width = COLS;
  canvas.height = Math.max(2, Math.round((COLS * h) / w));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  canvas.setAttribute("aria-hidden", "true");
  // (A pixel past each edge: the slot clips it, so no hairline of the photo shows.)
  canvas.style.cssText = "position:absolute;left:-1px;top:-1px;width:calc(100% + 2px);height:calc(100% + 2px);max-width:none;pointer-events:none;";
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = image;
  // How far each cell lies from each blob's centre, as a share of the blob's own gradient ray.
  const rays = INK_BLOBS.map((b) => {
    const out = new Float32Array(width * height);
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i++) {
        const dx = ((x + 0.5) / width - b.x) * w;
        const dy = ((y + 0.5) / height - b.y) * h;
        // (An ellipse's radii are shares of the box; a circle reaches the farthest corner, as CSS's does.)
        const rx = b.rx ? b.rx * w : Math.hypot(Math.max(b.x, 1 - b.x) * w, Math.max(b.y, 1 - b.y) * h);
        const ry = b.ry ? b.ry * h : rx;
        out[i] = Math.hypot(dx / rx, dy / ry);
      }
    }
    return out;
  });
  const draw = (spread: number) => {
    const reach = INK_BLOBS.map((b) => (Math.max(0, spread - b.delay) * b.rate) / 100);
    for (let i = 0; i < width * height; i++) {
      let cover = 1;
      for (let k = 0; k < rays.length && cover > 0; k++) {
        const t = Math.min(1, Math.max(0, (reach[k] - rays[k][i]) / (INK_BLOBS[k].soft / 100)));
        cover *= 1 - t * t * (3 - 2 * t);
      }
      data[i * 4 + 3] = Math.round(cover * 255);
    }
    ctx.putImageData(image, 0, 0);
  };
  slot.append(canvas);
  return { draw, remove: () => canvas.remove() };
}
