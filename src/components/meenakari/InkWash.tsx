"use client";

import { useEffect, useRef, useState } from "react";
import { getImageProps } from "next/image";
import { mayMoveAmbient, useMotion } from "./motion";
import { INK_WASH } from "./effects";
import { onScrollFrame } from "./SmoothScroll";
import type { ImageVM } from "./toViewModel";
import { PAPER_CARRY } from "./paperCarry";

/*
 * The chapter's colour spreading through the opening band like ink as you scroll (user, 27 Oct:
 * "as the Kabutri Laal text arrives the red should come as spread ink, smooth, just like in
 * Cartier"). Cartier's ink wash (wf-content/cartier-study, section 5): ink from the bottom edge
 * of the SCREEN grows upward with the scroll, soft-edged, always slowly moving; it runs back on a
 * scroll up.
 *
 * A smooth gradient, not the chapter's colour straight onto the cream (user, 27 Oct: "the contrast
 * between the cream and the red is too much, so the start looks odd: start with a lower tone of red
 * that matches the cream, and midway change so it matches the dark red it ends at, in phases";
 * then, 31 Oct, of the two rolling waves it was drawn in: "change this wave effect into gradient
 * effect and the effect should be smooth"): the paper deepens downward through a blush close to
 * the cream into a rose and on into the chapter's colour, every tone deepening as it rises, until
 * the band is the chapter's colour. Two level fronts with wide, soft edges (INK_WASH.edge) that
 * run into one another, so no line, crest or step shows; no grain, no feathering, nothing rolling:
 * it moves only with the scroll.
 *
 * Slowly (user: "it should cover slowly, so that only when Kabutri Laal touches the top it covers
 * everything"): it starts as the band's lettering comes up into the screen, and while the band's
 * top is below the header the gradient's top stays INK_WASH.gap under it, rising with
 * it, so no straight edge ever shows. The rest fills as the lettering goes up to the header (the
 * band's top is then under the header). While the header hides its links it is see-through
 * (HeaderBackdrop), so "the header" is then the screen's top. For the logo's colour the band says
 * where its deep ink reaches (data-mc-ink-y). The ink follows the page's scroll exactly, both ways,
 * as Cartier's ink does: the softness is the page's own glide (SmoothScroll), each glided step
 * redrawing it in the same frame; so the last fill is spread over at least INK_WASH.flood of a
 * screen of scroll. Its bottom stretch, below the words, blends into the full colour, whole
 * (INK_WASH.seam), so the band meets B's red without a step wherever its bottom is on the screen.
 *
 * Inside the opening band (the red section below meets it), and above it over the opener's plain
 * paper up to just under the drawing, never over the drawing itself: on a laptop or desktop the
 * gradient's lightest front starts right under the drawing (INK_WASH.drawn; user, 31 Oct: "the
 * cream area between the image and the red gradient colour, remove these as it's not looking
 * good"), the rest as before; on a phone over the drawing's lower edge just above the band
 * (INK_WASH.phone), where the canvas reaches up so the gradient can ride above the band's name.
 * Each word turns to the chapter's ink (data-washed on the word, StoryOpening) as soon as that
 * reads at least as well as its charcoal on the colour drawn behind it, so no word is ever white on
 * the paper or on a pale tone, and none waits on a red it would read better on.
 *
 * A WebGL canvas behind the statement and under the bubbles (PaperMotes), only while the band is
 * on screen and the ink is partly in. Laptops, desktops and phones (motion.phone), never
 * with Save-Data or "Pause motion": then the band is its static paper (reduced motion: as for
 * everyone, motion.ts, as Cartier). Decorative
 * and aria-hidden.
 */

const W = INK_WASH;
const E = W.edge;
const T = W.tones;

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

const f = (v: number) => v.toFixed(4);

// Comments inside a shader string reach the browser, so they stay technical: no names, no quotes.
// What the shader's drawing branches answer (user, 31 Oct: "why is it a straight line, it looks very
// cheap; the image and gradient should blend so it looks like a continuation"; 1 Nov: "why is there
// still this creamish strip below the drawing, which is not part of the drawing"; 1 Nov: "make the
// effect movement smooth").
const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec2 uSize;     // the band, CSS px
uniform float uTop;     // the band's top on the screen, px
uniform float uVh;      // the screen's height, px
uniform float uR1;      // the first front's height, screen heights above the screen's bottom
uniform float uR2;      // the second front's
uniform float uAhead1;  // the first front's softness above its line, screen heights
uniform float uBelow2;  // the second front's softness below it, screen heights
uniform float uFill;    // how full the band is, 0..1
uniform float uLimit;   // the ink fades out just under this height (screen heights)
uniform float uBottom;  // the band's bottom, CSS px down from the canvas's top (it reaches a little below)
uniform float uTail;    // the band's bottom stretch that blends into the full colour, CSS px
uniform vec4 uKeep;     // under a drawing, its lowest pendant: centre x, half width, softness, bottom (canvas px)
uniform float uKeepV;   // ... and how softly it ends below its bottom, px
uniform vec3 uPaper;    // the band's paper
uniform vec3 uInk;      // the chapter's colour
uniform float uUp;      // how far the canvas reaches above the band, px
uniform float uRim;     // on a pinned phone: how far down from the canvas's top the ink fades in, px
uniform float uUnder;   // 1 under a drawing (laptops and desktops), else 0
uniform sampler2D uSketch; // ... the drawing (OpenerReveal's own image)
uniform vec4 uPic;      // ... its picture, which the drawing covers exactly: left, top, width, height (canvas px)
uniform float uSheet;   // ... 1 once the drawing's image is here
uniform float uProg;    // ... how far the band has come, 0..1 (else -1: the fronts)

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
${PAPER_CARRY}
// The drawing's own paper below its picture: its sides mirrored as OpenerReveal mirrors them, and its
// paper carried on (paperCarry, the same as OpenerReveal draws over the drawing's last rows).
vec3 drawingPaper(vec2 pu) {
  float beyond = max(-pu.x, pu.x - 1.0);
  float sd = min(max(beyond, 0.0), PC_MIRROR_MAX);
  float su = pu.x < 0.0 ? sd : (pu.x > 1.0 ? 1.0 - sd : pu.x);
  return carriedPaper(su, pu.y, beyond);
}
// A tone: 0 the paper, 1 the chapter's colour.
vec3 tone(float t) { return mix(uPaper, uInk, pow(clamp(t, 0.0, 1.0), ${f(T.curve)})); }

void main() {
  // This pixel's height on the screen, in screen heights up from the screen's bottom edge.
  float y = (uVh - (uTop + vUv.y * uSize.y)) / uVh;
  // Under a drawing, the image goes on into the gradient, with no straight line or flat strip where
  // they meet: the drawing's own paper carries on under it (drawingPaper, over the drawing's last
  // rows too, where OpenerReveal settles them into the band's flat, lighter paper), and the ink's
  // soft fronts lie unevenly on it, as ink soaks into paper, so no level line shows.
  vec2 pb = vec2(vUv.x * uSize.x, vUv.y * uSize.y - uUp);
  vec2 pu = (vec2(vUv.x * uSize.x, vUv.y * uSize.y) - uPic.xy) / uPic.zw;
  float uneven = ((vn(pb / 150.0) - 0.5) * 0.6 + (vn(pb / 45.0 + 2.7) - 0.5) * 0.4) * ${f(W.grainEdge)} * uUnder;
  float d1 = y - uR1 + uneven;
  float d2 = y - uR2 + uneven * 0.5;
  // Each front: clear its softness above its line, whole its softness below; the two run into one
  // another.
  float a1 = 1.0 - smoothstep(-${f(E.first)}, uAhead1, d1);
  float a2 = 1.0 - smoothstep(-uBelow2, ${f(E.ahead)}, d2);
  // Each front's tone, deepening as the band fills, and deeper further below its line.
  float k = smoothstep(0.0, 1.0, uFill);
  vec3 c1 = tone(mix(${f(T.first[0])}, ${f(T.first[1])}, k) + ${f(T.deepen[0])} * smoothstep(0.0, 0.4, -d1));
  vec3 c2 = tone(mix(${f(T.second[0])}, ${f(T.second[1])}, k) + ${f(T.deepen[1])} * smoothstep(0.0, 0.4, -d2));
  // The second over the first; a safety under the band's top while it is on the screen; and,
  // under a drawing, none on its lowest pendant (the ink starts beside it, higher).
  float guard = 1.0 - smoothstep(uLimit - 0.035, uLimit, y);
  float keep = (1.0 - smoothstep(uKeep.y, uKeep.y + uKeep.z, abs(vUv.x * uSize.x - uKeep.x)))
    * (1.0 - smoothstep(uKeep.w, uKeep.w + uKeepV, vUv.y * uSize.y));
  // On a pinned phone the canvas's top never shows as an edge: the see-through bar leaves it on the
  // screen (test, 3 Nov: a straight line across the drawing as the red passed under the bar).
  float rim = uRim > 0.0 ? smoothstep(0.0, uRim, vUv.y * uSize.y) : 1.0;
  a1 *= guard * (1.0 - keep) * rim;
  a2 *= guard * (1.0 - keep) * rim;
  float a = a1 * (1.0 - a2) + a2;
  vec3 c = c1 * a1 * (1.0 - a2) + c2 * a2;
  // Under a drawing (laptops and desktops) one gradient on the band instead, keeping to the page and
  // deepening evenly from the bottom up as the band comes up (the fronts, measured from the screen's
  // bottom, slid against the page and then raced up it, and the band's dark last stretch rose as a
  // band of its own); so it moves exactly with the page.
  if (uProg >= 0.0) {
    float s = (vUv.y * uSize.y + uneven * uVh) / uBottom;
    float lo = mix(${f(W.prog.lo[0])}, ${f(W.prog.lo[1])}, uProg);
    float D = smoothstep(lo, lo + mix(${f(W.prog.width[0])}, ${f(W.prog.width[1])}, uProg), s);
    // ...and always fading to nothing up over the drawing's last paper (the canvas's top, and the
    // pendant held clear in it, never show as an edge or a box).
    a = smoothstep(0.0, 0.25, D) * (1.0 - keep) * smoothstep(0.0, uUp + ${f(W.prog.topFade)}, vUv.y * uSize.y);
    c = tone(D) * a;
  }
  // The band's last stretch, below its words, deepens into the full colour, whole (and so the
  // little the canvas reaches below the band), so the band always meets B's red without a step.
  float tail = smoothstep(uBottom - uTail, uBottom, vUv.y * uSize.y);
  c = mix(c, uInk, tail);
  a = mix(a, 1.0, tail);
  // A touch of dither, so the long, slow gradient shows no bands on an 8-bit screen.
  float n = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  // Under the ink, the drawing's own paper on down the band, from the picture's bottom (OpenerReveal
  // draws the same paper down to there; over its last rows the two meet softly).
  float pa = smoothstep(0.985, 1.0, pu.y) * uUnder * uSheet;
  vec3 sheet = drawingPaper(pu);
  // The ink soaks into that paper: its texture shows in the ink too (not in the band's last stretch,
  // which meets B's flat red).
  c *= mix(vec3(1.0), sheet / uPaper, pa * (1.0 - tail));
  gl_FragColor = vec4(c + n * a + sheet * pa * (1.0 - a), a + pa * (1.0 - a));
}`;

const hexToRgb = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => smooth((x - e0) / (e1 - e0));
// WCAG relative luminance of an sRGB colour (0..1 channels), and the contrast of two luminances.
const luminance = (c: readonly number[]) => {
  const l = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * l(c[0]) + 0.7152 * l(c[1]) + 0.0722 * l(c[2]);
};
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
// The first front's height once the screen is full: the second, then level with it, sits above the
// screen's top edge with its whole soft edge. The waves' value, kept, so the fill, the words and the
// bar keep their timing. Screen heights.
const FULL = W.full;
// The ink's look for the first front's height: the second W.lag behind, level with it once full;
// the second's edge a little crisper below as it starts (as the waves' were), softer once full.
const lookAt = (r1: number) => {
  const fill = clamp01(r1 / FULL);
  const young = 1 - smooth(fill / 0.7);
  return {
    fill,
    young,
    r2: r1 - W.lag * (1 - smooth(fill)),
    below2: mix(E.second[1], E.second[0], young),
  };
};

export default function InkWash({ sketch = null }: { sketch?: ImageVM | null }) {
  // (By value: the chapter's image object is new on each render.)
  const sketchUrl = sketch?.url ?? "";
  const sketchW = sketch?.width ?? 0;
  const sketchH = sketch?.height ?? 0;
  const ref = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  // Phones too (user, 29 Oct: Cartier's phone page floods its colour in the same way); the
  // canvas is the band's own CSS size (INK_WASH.res), so a phone's pixel ratio adds nothing.
  const phone = motion.phone;
  const on = (motion.desktop || phone || motion.wide) && mayMoveAmbient(motion);
  // A fresh canvas after a lost WebGL context is restored (as OpenerLight).
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    const canvas = ref.current;
    const band = canvas?.parentElement;
    if (!on || !canvas || !band) return;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    const css = getComputedStyle(band);
    const ink = hexToRgb(css.getPropertyValue("--ground"));
    const paper = hexToRgb(css.getPropertyValue("--paper"));
    if (!gl || !ink || !paper) return;
    // The words' two colours: on the paper (charcoal) and washed (the chapter's ink, white).
    const onPaper = hexToRgb(css.getPropertyValue("--paper-ink")) ?? [0.118, 0.118, 0.118];
    const washed = hexToRgb(css.getPropertyValue("--ink")) ?? [1, 1, 1];
    const lumPaper = luminance(onPaper);
    const lumWashed = luminance(washed);
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const prog = vs && fs ? gl.createProgram() : null;
    if (!prog || !vs || !fs) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(
      ["uSize", "uTop", "uVh", "uR1", "uR2", "uAhead1", "uBelow2", "uFill", "uLimit", "uBottom", "uTail", "uKeep", "uKeepV", "uPaper", "uInk", "uUp", "uRim", "uUnder", "uSketch", "uPic", "uSheet", "uProg"].map(
        (n) => [n, gl.getUniformLocation(prog, n)],
      ),
    );
    gl.uniform3f(u.uInk, ink[0], ink[1], ink[2]);
    gl.uniform3f(u.uPaper, paper[0], paper[1], paper[2]);
    // An element's bottom in the band's layout (no transforms), px from the band's top.
    const restBottom = (el: HTMLElement) => {
      let y = el.offsetHeight;
      let n: Element | null = el;
      while (n instanceof HTMLElement && n !== band) {
        y += n.offsetTop;
        n = n.offsetParent;
      }
      return n === band ? y : -Infinity;
    };
    // The band's name label (StoryOpening's Statement), and every word in the band.
    const label =
      band.querySelector<HTMLElement>("p[data-mc-range='names']") ??
      band.querySelector<HTMLElement>("p[data-mc-scrub~='words']") ??
      band;
    const words = Array.from(band.querySelectorAll<HTMLElement>("[data-mc-w]"));
    // ...and their paragraphs (the lines' boxes keep their place while the words rise into them).
    const lines = Array.from(new Set(words.map((el) => el.closest<HTMLElement>("p") ?? el)));
    const header = document.querySelector("header");
    // The opener just above the band (SketchToFire) and its picture, which the drawing covers
    // exactly. On a laptop or desktop while its drawing's reveal runs (<html data-header-links>,
    // OpenerReveal) in a landscape window, the opener is pinned for the reveal (SketchToFire PIN),
    // so whenever the band is on the screen the drawing is whole there. (A window taller than wide
    // has no pin: the drawing comes in as the frame scrolls away, over the band's arrival, so the
    // photo may still show there; the ink stays in the band.)
    const picture = band.previousElementSibling?.querySelector<HTMLImageElement>("img[data-mc-prefetch]") ?? null;
    const landscape = window.matchMedia("(orientation: landscape)");
    // Tells OpenerReveal that this band carries the drawing's paper on under it (a landscape laptop
    // or desktop window, its image here), so the drawing carries its paper on to its bottom too;
    // else the drawing settles into the band's flat paper, so the two always meet without an edge.
    const carry = () => {
      const on = sheetReady && !lost && landscape.matches;
      if (on !== (band.dataset.mcPaperCarry === "1")) {
        if (on) band.dataset.mcPaperCarry = "1";
        else delete band.dataset.mcPaperCarry;
        window.dispatchEvent(new Event("mc:paper-carry"));
      }
    };
    const onTurn = () => carry();
    landscape.addEventListener("change", onTurn);
    const drawingShows = () =>
      !phone && !!picture && !!document.documentElement.dataset.headerLinks && landscape.matches;

    let raf = 0;
    let reach = -1; // the first front's height, shown, screen heights (-1: not yet placed)
    let drawn = -2;
    // On a laptop or desktop, the first front's own height (from just under the drawing; else as
    // `reach`), shown, and as drawn.
    let first = -1;
    let drawnFirst = -2;
    let firstTo = -1; // ... where target() last put it
    let visible = false;
    // The graphics context was lost (a GPU reset or switch): the band stays its plain paper, its
    // words charcoal, until the context is restored and a fresh canvas takes over (epoch) (review,
    // 28 Oct: the words turned white on the paper as the ink's sums went on without the ink).
    let lost = false;
    let limit = 0;
    // Under a drawing: its image (OpenerReveal's, from the browser's cache), for its paper.
    let sheetReady = false;
    let picDrawn = "";
    // Under a drawing: how far the band has come, 0..1: its name from the screen's bottom up to the
    // header (the screen's top while the header is see-through), evenly with the scroll; -1 elsewhere.
    // (Nothing holds on the screen meanwhile: a hold of the statement while the red filled was tried
    // and taken out; user, 1 Nov: "these texts stick to the screen for a few seconds, which doesn't
    // look good".)
    const progNow = () => {
      if (!above) return -1;
      const vh = window.innerHeight;
      const head = !document.documentElement.dataset.headerLinks ? Math.max(0, header?.getBoundingClientRect().bottom ?? 0) : 0;
      return clamp01((vh - label.getBoundingClientRect().top) / Math.max(1, vh - head));
    };
    let drawnProg = -2;
    const picKey = (b: DOMRect) => `${Math.round(b.left * 4)},${Math.round(b.top * 4)},${Math.round(b.width * 4)},${Math.round(b.height * 4)}`;
    let sketchImg: HTMLImageElement | null = null;
    if (sketchUrl && !phone) {
      const { props } = getImageProps({ src: sketchUrl, alt: "", width: sketchW, height: sketchH, quality: 75 });
      sketchImg = new Image();
      sketchImg.decoding = "async";
      sketchImg.onload = () => {
        if (lost || !sketchImg) return;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, sketchImg);
        gl.uniform1i(u.uSketch, 0);
        sheetReady = true;
        carry();
        drawn = -2;
        kick();
      };
      sketchImg.src = props.src;
    }

    // The canvas: the band, and on a phone whose opener is pinned (the band then rises over the
    // drawing's paper: ChapterStory PHONE_RISE) up to INK_WASH.gap + phone.lift above the name, over
    // the drawing (its rect is the field from here on); `extra`, how far above the band, px. On a
    // laptop or desktop while the drawing shows, up over the opener's paper beside the drawing's
    // lowest pendant (INK_WASH.inkFrom of the picture's height from its top; the pendant kept clear,
    // INK_WASH.pendant); `above`, how far, px. From the
    // picture's layout height, not its place: the frame meets the band whenever the band is on the
    // screen (the pin is over by then), but not while the frame is still pinned.
    let extra = 0;
    let above = 0;
    const pinned = () => phone && document.documentElement.hasAttribute("data-mc-phone-pin");
    let sizedPinned = false;
    let sizedDrawing = false;
    const size = () => {
      const room = label === band ? 0 : label.getBoundingClientRect().top - band.getBoundingClientRect().top;
      sizedPinned = pinned();
      sizedDrawing = drawingShows();
      extra = sizedPinned ? Math.max(0, Math.round((W.gap + W.phone.lift) * window.innerHeight - room)) : 0;
      above = !extra && sizedDrawing && picture ? Math.max(0, Math.floor((1 - W.inkFrom) * picture.offsetHeight) - 1) : 0;
      // ...and always a little below the band (W.seam.over), so its last row is the canvas's inside,
      // never its scaled, soft edge: at a fractional display scale that edge row let the band's
      // paper through as a light hairline at the join (review, 31 Oct, 1915 x 862 at 125%).
      const up = extra || above;
      canvas.style.top = up ? `${-up}px` : "";
      canvas.style.height = `calc(100% + ${up + W.seam.over}px)`;
      const w = Math.max(2, Math.round(canvas.clientWidth * W.res));
      const h = Math.max(2, Math.round(canvas.clientHeight * W.res));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        drawn = -2;
      }
    };
    // Where the first front should be for the page as it is (screen heights above the screen's bottom).
    const target = () => {
      if (pinned() !== sizedPinned || drawingShows() !== sizedDrawing) size();
      const vh = window.innerHeight;
      const r = canvas.getBoundingClientRect();
      const labelTop = label.getBoundingClientRect().top;
      // While the header hides its links it is see-through (HeaderBackdrop): the screen's top.
      const solid = !document.documentElement.dataset.headerLinks;
      const head = solid ? Math.max(0, header?.getBoundingClientRect().bottom ?? 0) : 0;
      const top = (vh - r.top) / vh; // the canvas's top (the band's, but on a pinned phone or under a drawing)
      const bandTop = top - above / vh; // the band's top, but on a pinned phone (the canvas's there)
      const under = (vh - head) / vh; // ... as it goes under the header (or off the screen)
      // The gradient's top stays W.gap under the band's top (`lead`). On a pinned phone the
      // canvas reaches higher: it stays under the band's top while the words come into focus
      // on the paper, then rises over them to its place above the name as the name goes up the
      // screen (INK_WASH.phone.rise).
      const [from, to] = W.phone.rise;
      const rise = extra ? smooth((from * vh - labelTop) / ((from - to) * vh)) : 1;
      const lead = bandTop - ((1 - rise) * extra) / vh;
      const ride = lead - W.gap;
      // The rest fills as that line goes under the header, as the lettering reaches it, over at
      // least INK_WASH.flood (on a pinned phone the bar is solid by then: OpenerReveal turns it
      // solid as the ink reaches it, data-mc-ink-top below).
      const touch = under + Math.max(W.flood * vh, labelTop - vh * (1 - lead)) / vh;
      const k = smooth((lead - under) / Math.max(0.001, touch - under));
      // (Under a drawing the ink may go up to the canvas's top: the drawing's, just above it.)
      limit = (above ? top : lead) + 2 * k;
      const next = Math.max(0, Math.min(FULL, (1 - k) * ride + k * FULL));
      // Under a drawing the first front's line sits INK_WASH.drawnBlend under the canvas's top, its
      // soft edge as long, so the blush begins at nothing right under the drawing and eases in (user,
      // 31 Oct: "the straight separate line is not looking good, it should look like they both are
      // blending"), and it joins the rest as the band fills; the second front and the fill keep
      // their timing (`next`).
      firstTo = above ? Math.max(next, Math.min(FULL, (1 - k) * (top - W.drawnBlend) + k * FULL)) : next;
      inkTop(next, r.top, vh);
      return next;
    };
    // On a pinned phone, where the ink starts on the screen (the gradient's top, where the first
    // front's soft edge begins; the canvas's top once it reaches it; far below with none):
    // OpenerReveal keeps the site's bar see-through over the opener only until the ink reaches it,
    // so no ink and no straight edge ever shows behind the see-through bar and its charcoal logo.
    const inkTop = (r1: number, canvasTop: number, vh: number) => {
      if (!extra) {
        delete band.dataset.mcInkTop;
        return;
      }
      let y = 1e5;
      if (r1 > 0.0005) y = Math.round(Math.max(canvasTop, vh * (1 - Math.min(r1 + E.ahead, limit))));
      if (band.dataset.mcInkTop === String(y)) return;
      band.dataset.mcInkTop = String(y);
      // (In its own frame, after the scroll's: the bar is looked at again now.)
      window.dispatchEvent(new Event("mc:ink-top"));
    };
    const draw = () => {
      if (lost) return;
      const r = canvas.getBoundingClientRect();
      const vh = window.innerHeight;
      const look = lookAt(reach);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // The band's bottom, and the room below its words for the tail (all of it, at most W.seam.vh
      // of the screen, at least W.seam.min): the full colour comes up from the band's bottom to just
      // under the words, never behind them. Where they are on a laptop or desktop (the statement
      // hangs back while it shows); on a phone where their lines rest (the words wait lower, unseen,
      // before they rise into place, and the band's bottom is often on the screen by then).
      const bandBox = band.getBoundingClientRect();
      const bandBottom = bandBox.bottom;
      let textBottom = -Infinity;
      if (phone) for (const el of lines) textBottom = Math.max(textBottom, bandBox.top + restBottom(el));
      else for (const el of words) textBottom = Math.max(textBottom, el.getBoundingClientRect().bottom);
      const tail = Math.max(W.seam.min, Math.min(W.seam.vh * vh, bandBottom - textBottom - W.seam.margin));
      const ahead1 = above ? W.drawnBlend : E.ahead;
      const rim = extra ? Math.max(extra, W.phone.rim * vh) : 0;
      const prog = progNow();
      const shown = prog >= 0 || Math.max(reach, first) > 0.0005 || bandBottom < vh;
      // Under a drawing the paper carries on even before the ink comes in.
      if (shown) {
        gl.uniform2f(u.uSize, r.width, r.height);
        gl.uniform1f(u.uTop, r.top);
        gl.uniform1f(u.uVh, vh);
        gl.uniform1f(u.uR1, first);
        gl.uniform1f(u.uAhead1, ahead1);
        gl.uniform1f(u.uR2, look.r2);
        gl.uniform1f(u.uBelow2, look.below2);
        gl.uniform1f(u.uFill, look.fill);
        gl.uniform1f(u.uLimit, limit);
        gl.uniform1f(u.uBottom, bandBottom - r.top);
        gl.uniform1f(u.uTail, tail);
        // The pendant, where the picture is now (it leans with the pointer, OpenerParallax).
        if (above && picture) {
          const pic = picture.getBoundingClientRect();
          const pw = pic.width;
          gl.uniform4f(
            u.uKeep,
            pic.left + pic.width / 2 + W.pendant.x * pw - r.left,
            W.pendant.half * pw,
            W.pendant.soft * pw,
            pic.top + W.drawn * pic.height - r.top,
          );
          gl.uniform1f(u.uKeepV, W.pendant.below * pic.height);
          // The picture, for the drawing's paper carried on under it.
          gl.uniform4f(u.uPic, pic.left - r.left, pic.top - r.top, pic.width, pic.height);
          gl.uniform1f(u.uUnder, 1);
          gl.uniform1f(u.uSheet, sheetReady ? 1 : 0);
          picDrawn = picKey(pic);
        } else {
          gl.uniform4f(u.uKeep, 0, 0, 1, -1e6);
          gl.uniform1f(u.uKeepV, 1);
          gl.uniform4f(u.uPic, 0, 0, 1, 1);
          gl.uniform1f(u.uUnder, 0);
          gl.uniform1f(u.uSheet, 0);
        }
        gl.uniform1f(u.uUp, above);
        gl.uniform1f(u.uRim, rim);
        gl.uniform1f(u.uProg, prog);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      drawn = reach;
      drawnFirst = first;
      drawnProg = prog;
      // The colour drawn at a screen row (px), over the band's paper: the shader's sums, here.
      const kk = smooth(look.fill);
      const tone = (t: number) => {
        const m = Math.pow(clamp01(t), T.curve);
        return paper.map((p, i) => p + (ink[i] - p) * m);
      };
      const colourAt = (py: number) => {
        if (!shown || py < r.top || py > r.bottom) return paper;
        if (prog >= 0) {
          const s = (py - r.top) / Math.max(1, bandBottom - r.top);
          const lo = mix(W.prog.lo[0], W.prog.lo[1], prog);
          const D = smoothstep(lo, lo + mix(W.prog.width[0], W.prog.width[1], prog), s);
          const a = smoothstep(0, 0.25, D) * smoothstep(0, above + W.prog.topFade, py - r.top);
          const c = tone(D);
          const end = smoothstep(bandBottom - tail, bandBottom, py);
          return paper.map((p, i) => {
            const cc = c[i] * a;
            return cc + (ink[i] - cc) * end + p * (1 - (a + (1 - a) * end));
          });
        }
        const y = (vh - py) / vh;
        const d1 = y - first;
        const d2 = y - look.r2;
        const guard = (1 - smoothstep(limit - 0.035, limit, y)) * (rim ? smoothstep(0, rim, py - r.top) : 1);
        const a1 = (1 - smoothstep(-E.first, ahead1, d1)) * guard;
        const a2 = (1 - smoothstep(-look.below2, E.ahead, d2)) * guard;
        const c1 = tone(mix(T.first[0], T.first[1], kk) + T.deepen[0] * smoothstep(0, 0.4, -d1));
        const c2 = tone(mix(T.second[0], T.second[1], kk) + T.deepen[1] * smoothstep(0, 0.4, -d2));
        const end = smoothstep(bandBottom - tail, bandBottom, py);
        const a = a1 * (1 - a2) + a2;
        return paper.map((p, i) => {
          const c = c1[i] * a1 * (1 - a2) + c2[i] * a2;
          return c + (ink[i] - c) * end + p * (1 - (a + (1 - a) * end));
        });
      };
      // White as soon as it reads at least as well as charcoal on the colour behind it (user, 31 Oct:
      // "Kabutri Laal colour is not changing into white, as there is a lot of delay"): the crossover
      // of the two contrasts, at the word's upper part (the colour deepens downward, so the rest of
      // it is deeper still). Never on the paper or a pale blush: white is the weaker there.
      const whiteReads = (py: number) => {
        const l = luminance(colourAt(py));
        return contrast(lumWashed, l) >= contrast(lumPaper, l);
      };
      const inside = words.map((el) => {
        if (!shown) return false;
        const b = el.getBoundingClientRect();
        return whiteReads(b.top + 0.15 * b.height);
      });
      words.forEach((el, i) => el.toggleAttribute("data-washed", inside[i]));
      // For HeaderBackdrop (the see-through header's logo): the screen line under which the ink is
      // deep enough for white, as for the words (the first such row from the top: it deepens
      // downward); far above the screen once full, far below it with no such ink.
      let line = 1e5;
      if (prog >= 0 ? prog >= 0.999 : reach >= FULL - 0.0005) line = -1e5;
      else if (shown) {
        for (let py = Math.max(0, Math.floor(r.top)); py <= Math.min(vh, r.bottom); py += 2) {
          if (whiteReads(py)) {
            line = py;
            break;
          }
        }
      }
      if (band.dataset.mcInkY !== String(line)) band.dataset.mcInkY = String(line);
    };
    const frame = () => {
      raf = 0;
      if (lost) return;
      reach = target();
      first = firstTo;
      // Redrawn only when it moves; while it is partly in it is looked at each frame (the header
      // can change without a scroll); once settled (none, or full) it rests.
      // (Under a drawing also when the picture moves, as it leans with the pointer: the drawing's
      // paper carried on under the ink must stay on it.)
      const moved = !!above && !!picture && picKey(picture.getBoundingClientRect()) !== picDrawn;
      if (reach !== drawn || first !== drawnFirst || moved || progNow() !== drawnProg) draw();
      if (visible && ((Math.max(reach, first) > 0.0005 && reach < FULL - 0.0005) || above))
        raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        size();
        kick();
      } else if (band.dataset.mcInkTop) band.dataset.mcInkTop = "100000";
    });
    const ro = new ResizeObserver(() => {
      size();
      drawn = -2;
      kick();
    });
    io.observe(canvas);
    ro.observe(band);
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
      // Hidden, so the band's own paper shows: once repainted, Chrome paints a lost canvas opaque
      // white (test, 30 Nov). A restored context gets a fresh canvas (epoch).
      canvas.style.visibility = "hidden";
      words.forEach((el) => el.removeAttribute("data-washed"));
      delete band.dataset.mcInkY;
      delete band.dataset.mcInkTop;
      carry();
    };
    const onRestored = () => setEpoch((n) => n + 1);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    // (A phone's canvas reach is a share of the screen's height.)
    const onResize = () => {
      size();
      drawn = -2;
      kick();
    };
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", onResize);
    // Each glided step, redrawn in its own frame.
    const unfollow = onScrollFrame(() => {
      if (!visible) return;
      const to = target();
      if (to !== reach || firstTo !== first) {
        reach = to;
        first = firstTo;
        draw();
      }
      kick();
    });
    return () => {
      // (A drawing still loading must not set the band's paper flag or restart the frames after this.)
      if (sketchImg) sketchImg.onload = null;
      unfollow();
      cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", onResize);
      canvas.style.removeProperty("top");
      canvas.style.removeProperty("height");
      words.forEach((el) => el.removeAttribute("data-washed"));
      delete band.dataset.mcInkY;
      delete band.dataset.mcInkTop;
      landscape.removeEventListener("change", onTurn);
      if (band.dataset.mcPaperCarry) {
        delete band.dataset.mcPaperCarry;
        window.dispatchEvent(new Event("mc:paper-carry"));
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [on, phone, sketchUrl, sketchW, sketchH, epoch]);

  if (!on) return null;
  // A new canvas whenever the mode changes or a lost context is restored: the old one's context is
  // lost on cleanup.
  return (
    <canvas
      key={`${phone ? "phone" : "wide"}-${sketchUrl}-${epoch}`}
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 block h-full w-full"
    />
  );
}
