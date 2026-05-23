// Animation engine: easing functions + morphing loop

import { interpolatePts, buildSegments, drawShape, drawHandles } from './bezier.js';

// ── Easing functions ────────────────────────────────────────────────────────

const EASING = {
  linear: t => t,
  easeInOut: t => -(Math.cos(Math.PI * t) - 1) / 2,
  easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  easeInOutElastic: t => {
    if (t === 0 || t === 1) return t;
    const c5 = (2 * Math.PI) / 4.5;
    return t < 0.5
      ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * c5)) / 2
      : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * c5)) / 2 + 1;
  },
};

export function getEasingFn(name) {
  return EASING[name] || EASING.easeInOut;
}

// ── Animator class ──────────────────────────────────────────────────────────

export class Animator {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shapes = [];          // Shape[] — must all have same pointCount
    this.easingName = 'easeInOut';
    this.transitionMs = 2000;  // ms per A→B transition
    this.showHandles = true;

    this._rafId = null;
    this._startTime = null;
    this._running = false;
  }

  get running() { return this._running; }

  start(shapes) {
    if (shapes.length < 2) return;
    this.shapes = shapes;
    this._running = true;
    this._startTime = null;
    this._rafId = requestAnimationFrame(ts => this._tick(ts));
  }

  stop() {
    this._running = false;
    if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = null; }
  }

  _tick(timestamp) {
    if (!this._running) return;
    if (!this._startTime) this._startTime = timestamp;

    const elapsed = timestamp - this._startTime;
    const totalCycle = this.transitionMs * this.shapes.length;
    const cyclePos = elapsed % totalCycle;

    const segIdx = Math.floor(cyclePos / this.transitionMs);
    const localT = (cyclePos % this.transitionMs) / this.transitionMs;

    const fromShape = this.shapes[segIdx];
    const toShape = this.shapes[(segIdx + 1) % this.shapes.length];

    const easeFn = getEasingFn(this.easingName);
    const t = easeFn(localT);

    const morphedPts = interpolatePts(fromShape.flatPts, toShape.flatPts, t);
    const segs = buildSegments(morphedPts);

    this._draw(segs, morphedPts, fromShape.color, toShape.color, t);
    this._rafId = requestAnimationFrame(ts => this._tick(ts));
  }

  _draw(segs, flatPts, colorA, colorB, t) {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // interpolate fill/stroke color
    const fill = lerpColor(colorA + '33', colorB + '33', t);
    const stroke = lerpColor(colorA, colorB, t);

    drawShape(ctx, segs, fill, stroke, 2.5);

    if (this.showHandles) {
      const k = flatPts.length / 3;
      for (let i = 0; i < k; i++) {
        const seg = [
          flatPts[3 * i],
          flatPts[3 * i + 1],
          flatPts[3 * i + 2],
          flatPts[(3 * i + 3) % flatPts.length],
        ];
        drawHandles(ctx, seg, stroke, '#4fc3f7');
      }
    }
  }
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const len = h.length === 3 ? 1 : 2;
  const r = parseInt(h.substring(0, len), 16);
  const g = parseInt(h.substring(len, len * 2), 16);
  const b = parseInt(h.substring(len * 2, len * 3), 16);
  return [r, g, b];
}

function lerpColor(hexA, hexB, t) {
  // Strip alpha suffix if present
  const a = hexA.length > 7 ? hexA.slice(0, 7) : hexA;
  const b = hexB.length > 7 ? hexB.slice(0, 7) : hexB;
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}
