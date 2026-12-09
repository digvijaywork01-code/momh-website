import { INK_WASH } from "./effects";

/*
 * The drawing's paper carried on past its image's textured rows (user, 1 Nov: "why don't you
 * straight away add that texture in place of the creamish one"). The drawing's image is flat cream
 * from 0.9 of its height down (its paper texture fades out from about 0.86: measured on
 * meenakari-colours-red-sketch-v7.jpg, 1 Nov), which showed as a cream strip under the drawing. From
 * INK_WASH.paper.to on down, its last textured rows (paper.from to paper.to) are mirrored back and
 * forth instead, with a second, slightly narrower copy half a repeat down mixed in from the
 * reflection, so the rows never pair up into a pattern or a line; across the lowest pendant, the
 * only drawing in those rows (+-paper.clear of the width about its centre), the paper paper.shift
 * beside it.
 *
 * One GLSL snippet for both canvases, so they draw the same paper in the same place: OpenerReveal
 * over the drawing's last rows, InkWash on down the band under it. It reads the sampler `uSketch`
 * (the drawing's image). `carriedPaper(su, y, beyond)`: su, picture widths with the sides already
 * mirrored (OpenerReveal's mapping); y, picture heights down; beyond, how far past the picture's side.
 */

const f = (v: number) => v.toFixed(4);
const P = INK_WASH.paper;

export const PAPER_CARRY = `
const float PC_MIRROR_MAX = 0.16;
const float PC_TOP = ${f(P.from)};
const float PC_END = ${f(P.to)};
const float PC_CLEAR_C = ${f(0.5 + INK_WASH.pendant.x)};
const float PC_CLEAR = ${f(P.clear)};
const float PC_SHIFT = ${f(P.shift)};
// The paper at su, v (in its textured rows), taking the paper beside the lowest pendant across it.
vec3 pcPaperAt(float su, float v) {
  float off = su - PC_CLEAR_C;
  float t = 1.0 - smoothstep(PC_CLEAR, PC_CLEAR + 0.03, abs(off));
  float su2 = su + (off < 0.0 ? -PC_SHIFT : PC_SHIFT);
  return mix(texture2D(uSketch, vec2(su, v)).rgb, texture2D(uSketch, vec2(su2, v)).rgb, t);
}
// Below the textured rows: those rows mirrored back and forth, from the phase on.
float pcMirrored(float y, float phase) {
  float span = PC_END - PC_TOP;
  float m = mod(max(y - PC_END, 0.0) + phase, 2.0 * span);
  return PC_END - (m < span ? m : 2.0 * span - m);
}
vec3 carriedPaper(float su, float y, float beyond) {
  float span = PC_END - PC_TOP;
  float pv = y < PC_END ? y : pcMirrored(y, 0.0);
  vec3 d = pcPaperAt(su, pv);
  // A second copy, a little narrower (so it never wraps into a seam) and half a repeat down, comes
  // in from where the reflection starts; the mix keeps the paper's contrast.
  float w = 0.5 * smoothstep(PC_END - 0.005, PC_END + 0.025, y);
  if (w > 0.0) {
    vec3 d2 = pcPaperAt(0.11 + su * 0.83, pcMirrored(y, 0.5 * span));
    vec3 mean = (d + d2) * 0.5;
    d = mix(d, d2, w);
    d = mean + (d - mean) * (1.0 + 0.6 * w);
  }
  // Far beyond the picture's sides, softened up and down as OpenerReveal's far paper is.
  if (beyond > PC_MIRROR_MAX - 0.04) {
    vec3 far = vec3(0.0);
    for (int k = -2; k <= 2; k++) far += texture2D(uSketch, vec2(su, clamp(pv + float(k) * 0.015, PC_TOP, PC_END))).rgb;
    d = mix(d, far / 5.0, smoothstep(PC_MIRROR_MAX - 0.04, PC_MIRROR_MAX, beyond));
  }
  return d;
}
`;
