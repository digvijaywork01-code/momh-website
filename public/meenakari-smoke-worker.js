/*
 * The smoke of the Colour's Story plaque transition, drawn off the main thread.
 * The page hands this worker its canvas (transferControlToOffscreen) and tells it when to start,
 * clear and stop. Drawing here keeps the smoke flowing while the page switches underneath it: on
 * the main thread the switch froze it for 50-70 ms (measured at 2x pixels).
 *
 * Served as a plain file so it is same-origin (script-src 'self'), with no bundling.
 *
 * Messages in:
 *   { type: "init", canvas }  make the WebGL context and program; answers "ready" or "fail"
 *   { type: "start", ... }    size, place and colour the smoke, then draw it every frame
 *   { type: "clear" }         start clearing from right to left
 *   { type: "stop" }          stop drawing and leave the canvas transparent
 */

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uReach;
uniform float uTime;
uniform float uSpread;
uniform float uFull;
uniform float uIn;
uniform float uFade;
uniform float uSeed;
uniform vec3 uGem;
uniform vec3 uBlend;
uniform vec3 uStone;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = px / uRes;
  float t = uTime;

  // Billowing smoke, flowing to the right: fractal noise warped by itself twice.
  vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * 1.7 + uSeed;
  vec2 flow = vec2(-0.32, 0.1) * t;
  vec2 q = vec2(fbm(p + flow), fbm(p + vec2(5.2, 1.3) - flow * 0.6));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + 0.22 * t), fbm(p + 3.0 * q + vec2(8.3, 2.8) - 0.18 * t));
  float s = fbm(p + 3.4 * r);
  // Light on the billows' edges.
  float edge = pow(1.0 - abs(2.0 * fbm(p * 1.6 + 2.6 * r) - 1.0), 7.0);

  // The palette: ruby on the left and top, champagne and stone to the right.
  float k = clamp(0.08 + (uv.x * 0.78 + uv.y * 0.22) * 0.8 + (s - 0.5) * 1.15 + (length(r) - 0.62) * 0.45, 0.0, 1.0);
  vec3 deep = uGem * 0.55;
  vec3 cream = mix(uStone, vec3(1.0, 0.97, 0.93), 0.5);
  vec3 c = mix(deep, uGem, smoothstep(0.0, 0.3, k));
  c = mix(c, uBlend, smoothstep(0.32, 0.62, k));
  c = mix(c, uStone, smoothstep(0.58, 0.86, k));
  c = mix(c, cream, smoothstep(0.82, 1.0, k) * 0.85);
  c = mix(c, cream, edge * 0.4);
  c *= 0.88 + 0.22 * s;

  // The spread from the plaque: further to the right, a soft and smoky edge; it fades in.
  vec2 d = (px - uOrigin) / uReach;
  float dist = length(vec2(d.x * (d.x > 0.0 ? 0.7 : 1.1), d.y * 1.15));
  dist += (s - 0.5) * 0.6 + (r.x - 0.5) * 0.3;
  float T = mix(-0.5, 1.7, uSpread);
  float a = max(1.0 - smoothstep(T - 0.28, T, dist), uFull) * uIn;

  // The clearing, from right to left: a smoky front that enters at the right edge as it
  // starts and leaves the left edge as it ends; the smoke turns a little creamy as it thins.
  float fd = clamp(((1.0 - uv.x) + (s - 0.5) * 0.45 + (uv.y - 0.5) * 0.1 + 0.15) / 1.3, 0.0, 1.0);
  float F = mix(-0.22, 1.0, uFade);
  float keep = smoothstep(F, F + 0.22, fd);
  float thin = (1.0 - smoothstep(F + 0.02, F + 0.3, fd)) * smoothstep(0.0, 0.03, uFade);
  c = mix(c, cream, thin * 0.3);
  a *= keep;

  gl_FragColor = vec4(c * a, a);
}`;

const NAMES = ["uRes", "uOrigin", "uReach", "uTime", "uSpread", "uFull", "uIn", "uFade", "uSeed", "uGem", "uBlend", "uStone"];

let gl = null;
let canvas = null;
let u = {};
let job = null; // the running transition
let frameId = 0;

const nextFrame =
  typeof self.requestAnimationFrame === "function"
    ? (cb) => self.requestAnimationFrame(cb)
    : (cb) => setTimeout(() => cb(performance.now()), 16);
const cancelFrame =
  typeof self.cancelAnimationFrame === "function" ? (id) => self.cancelAnimationFrame(id) : (id) => clearTimeout(id);

/** Slow start, then a steady build. */
const spreadPace = (t) => 0.35 * t + 0.65 * t * t;
const smoothstep01 = (t) => t * t * (3 - 2 * t);
/** Almost even, softened at both ends. */
const clearPace = (t) => 0.85 * t + 0.15 * (0.5 - 0.5 * Math.cos(Math.PI * t));

function compile(type, src) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
}

function init(offscreen) {
  canvas = offscreen;
  gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  // The noise needs highp (its hash overflows half floats).
  const hp = gl && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  if (!gl || !hp || hp.precision === 0) return false;
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const prog = vs && fs ? gl.createProgram() : null;
  if (!prog) return false;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
  gl.useProgram(prog);
  // One triangle that covers the screen.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  for (const name of NAMES) u[name] = gl.getUniformLocation(prog, name);
  // A first, empty draw, so the first real frame does not pay for setting the pipeline up.
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return !gl.isContextLost();
}

function clearCanvas() {
  if (!gl || gl.isContextLost()) return;
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

function frame(now) {
  if (!job || !gl) return;
  if (!job.start) job.start = now;
  const elapsed = now - job.start;
  const spread = Math.min(1, elapsed / job.spreadMs);
  const fade = job.clearFrom ? Math.min(1, (now - job.clearFrom) / job.clearMs) : 0;
  if (!gl.isContextLost()) {
    gl.uniform1f(u.uTime, elapsed / 1000);
    gl.uniform1f(u.uSpread, spreadPace(spread));
    gl.uniform1f(u.uFull, spread >= 1 ? 1 : 0);
    gl.uniform1f(u.uIn, smoothstep01(Math.min(1, elapsed / job.appearMs)));
    gl.uniform1f(u.uFade, clearPace(fade));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  frameId = nextFrame(frame);
}

self.onmessage = (e) => {
  const m = e.data || {};
  if (m.type === "init") {
    let ok = false;
    try {
      ok = init(m.canvas);
    } catch {
      ok = false;
    }
    self.postMessage({ type: ok ? "ready" : "fail" });
  } else if (m.type === "start" && gl) {
    cancelFrame(frameId);
    canvas.width = m.width;
    canvas.height = m.height;
    gl.viewport(0, 0, m.width, m.height);
    clearCanvas();
    gl.uniform2f(u.uRes, m.width, m.height);
    gl.uniform2f(u.uOrigin, m.x, m.y);
    gl.uniform1f(u.uReach, m.reach);
    gl.uniform1f(u.uSeed, m.seed);
    gl.uniform3f(u.uGem, m.gem[0], m.gem[1], m.gem[2]);
    gl.uniform3f(u.uBlend, m.blend[0], m.blend[1], m.blend[2]);
    gl.uniform3f(u.uStone, m.stone[0], m.stone[1], m.stone[2]);
    job = { start: 0, clearFrom: 0, spreadMs: m.spreadMs, appearMs: m.appearMs, clearMs: m.clearMs };
    frameId = nextFrame(frame);
  } else if (m.type === "clear" && job) {
    job.clearFrom = performance.now();
  } else if (m.type === "stop") {
    job = null;
    cancelFrame(frameId);
    clearCanvas();
  }
};
