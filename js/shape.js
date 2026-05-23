// Shape data model

import { buildSegments, alignStartPoint } from './bezier.js';

const PALETTE = [
  '#e94560', '#4fc3f7', '#a5d6a7', '#fff176',
  '#ce93d8', '#ffb74d', '#80cbc4', '#f48fb1',
];
let colorIdx = 0;

export class Shape {
  constructor(name, flatPts, curvesCount) {
    this.id = Date.now() + Math.random();
    this.name = name;
    this.color = PALETTE[colorIdx % PALETTE.length];
    colorIdx++;
    this.flatPts = flatPts;           // array of {x,y}, length = 3 * curvesCount
    this.curvesCount = curvesCount;
    this.segments = buildSegments(flatPts);
  }

  get pointCount() { return this.flatPts.length; }

  /** Return a clone with points aligned to a reference shape's first anchor. */
  aligned(refShape) {
    const refPt = refShape.flatPts[0];
    const aligned = alignStartPoint(this.flatPts, refPt);
    const s = new Shape(this.name, aligned, this.curvesCount);
    s.id = this.id;
    s.color = this.color;
    return s;
  }

  /** Update a single control point (for edit mode). */
  movePoint(idx, x, y) {
    this.flatPts[idx] = { x, y };
    this.segments = buildSegments(this.flatPts);
  }
}

/**
 * ShapeBuilder — accumulates clicks into a shape being drawn.
 *
 * A closed cubic-Bézier shape with K curves has 3K control points:
 *   [a0, h01, h10,  a1, h11, h21,  a2, ...]
 * where segment i goes from a_i through handles h_i1, h_i2 to a_{i+1 mod K}.
 *
 * Drawing flow:
 *   - Every 3 clicks define one full segment (anchor + 2 handles).
 *   - After the final segment, the shape auto-closes back to a0.
 */
export class ShapeBuilder {
  constructor(curvesCount) {
    this.curvesCount = curvesCount;
    this.totalPts = 3 * curvesCount;  // flat point count
    this.pts = [];                    // accumulated {x,y}
  }

  get placed() { return this.pts.length; }
  get remaining() { return this.totalPts - this.pts.length; }
  get isComplete() { return this.pts.length >= this.totalPts; }

  /** Returns which segment (0-based) we're currently working on. */
  get currentSegment() { return Math.floor(this.pts.length / 3); }

  /** Position within the current segment (0=anchor, 1=handle1, 2=handle2). */
  get posInSegment() { return this.pts.length % 3; }

  addPoint(x, y) {
    if (this.isComplete) return false;
    this.pts.push({ x, y });
    return true;
  }

  undoLast() {
    if (this.pts.length > 0) this.pts.pop();
  }

  build(name) {
    if (!this.isComplete) return null;
    return new Shape(name, [...this.pts], this.curvesCount);
  }

  /** Preview segments for what we've placed so far. */
  previewSegments() {
    const segs = [];
    const n = Math.floor(this.pts.length / 3);
    for (let i = 0; i < n; i++) {
      const a0 = this.pts[3 * i];
      const h1 = this.pts[3 * i + 1];
      const h2 = this.pts[3 * i + 2];
      // next anchor: either next placed anchor or wrap to first
      const a1 = this.pts[3 * (i + 1)] || this.pts[0];
      if (a0 && h1 && h2 && a1) segs.push([a0, h1, h2, a1]);
    }
    return segs;
  }
}
