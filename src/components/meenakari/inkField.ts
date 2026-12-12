/**
 * The ink trail's arithmetic (OpenerReveal): the same numbers as before, worked out only where there is ink.
 *
 * The whole field (410 cells wide) was gone over on every frame, empty or not, also all the while the drawing
 * floods in (user, 12 Dec, on a phone: "it get break and not smooth at all"). `box` is the part that holds
 * ink; every cell outside it is 0 in the field and in the bytes, and stays 0, so it is left alone. Checked
 * value for value against the old loops over random strokes, the field's edges included.
 *
 * Plain functions with the arrays handed in, not closures over the component's: Safari runs that much faster
 * in a development build.
 */

/** The cells that may hold ink, both ends included; none while x1 < x0. */
export type InkBox = { x0: number; y0: number; x1: number; y1: number };

export const emptyBox = (): InkBox => ({ x0: Infinity, y0: Infinity, x1: -1, y1: -1 });

export const hasInk = (box: InkBox) => box.x1 >= box.x0;

export function clearBox(box: InkBox) {
  box.x0 = box.y0 = Infinity;
  box.x1 = box.y1 = -1;
}

/** Takes in the cells a blob of ink was laid on. */
export function growBox(box: InkBox, x0: number, y0: number, x1: number, y1: number) {
  if (x1 < x0 || y1 < y0) return;
  box.x0 = Math.min(box.x0, x0);
  box.y0 = Math.min(box.y0, y0);
  box.x1 = Math.max(box.x1, x1);
  box.y1 = Math.max(box.y1, y1);
}

/** One step of the spread and the fade: each cell keeps `self` of its ink and takes `s` from each of its four
 *  neighbours (its own at the field's edge), then fades by `keep` and `drain`. `next` is scratch. Ink moves
 *  one cell a step, so the box grows by one each way. */
export function spreadInk(
  ink: Float32Array,
  next: Float32Array,
  w: number,
  h: number,
  box: InkBox,
  self: number,
  s: number,
  keep: number,
  drain: number,
) {
  if (!hasInk(box)) return;
  const x0 = (box.x0 = Math.max(0, box.x0 - 1));
  const y0 = (box.y0 = Math.max(0, box.y0 - 1));
  const x1 = (box.x1 = Math.min(w - 1, box.x1 + 1));
  const y1 = (box.y1 = Math.min(h - 1, box.y1 + 1));
  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    const up = y > 0 ? -w : 0;
    const down = y < h - 1 ? w : 0;
    for (let x = x0; x <= x1; x++) {
      const i = row + x;
      const l = ink[x > 0 ? i - 1 : i];
      const r = ink[x < w - 1 ? i + 1 : i];
      const v = (ink[i] * self + (l + r + ink[i + up] + ink[i + down]) * s) * keep - drain;
      next[i] = v > 0 ? v : 0;
    }
  }
  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    for (let i = row + x0; i <= row + x1; i++) ink[i] = next[i];
  }
}

/** The field as the shader reads it (1 - exp(-ink), 0 to 255), the last traces dropped; the box drawn in to
 *  what is left. Returns the most ink in a cell. */
export function inkToBytes(ink: Float32Array, bytes: Uint8Array, w: number, box: InkBox) {
  if (!hasInk(box)) return 0;
  const { x0, y0, x1, y1 } = box;
  clearBox(box);
  let max = 0;
  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    let first = -1;
    let end = -1;
    for (let x = x0; x <= x1; x++) {
      const i = row + x;
      const v = ink[i];
      if (v < 0.004) {
        ink[i] = 0;
        bytes[i] = 0;
        continue;
      }
      if (v > max) max = v;
      bytes[i] = 255 * (1 - Math.exp(-v));
      if (first < 0) first = x;
      end = x;
    }
    if (first >= 0) growBox(box, first, y, end, y);
  }
  return max;
}
