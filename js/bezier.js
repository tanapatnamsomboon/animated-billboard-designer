// Bézier curve math and canvas rendering utilities

/**
 * Evaluate a cubic Bézier at parameter t.
 * pts: [p0, p1, p2, p3]  each { x, y }
 */
export function cubicBezierPoint(pts, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * pts[0].x + 3 * mt2 * t * pts[1].x + 3 * mt * t2 * pts[2].x + t2 * t * pts[3].x,
    y: mt2 * mt * pts[0].y + 3 * mt2 * t * pts[1].y + 3 * mt * t2 * pts[2].y + t2 * t * pts[3].y,
  };
}

/**
 * Draw a single cubic Bézier segment on ctx.
 * pts: [p0, p1, p2, p3]
 */
export function drawCubicSegment(ctx, pts) {
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.bezierCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y);
}

/**
 * Draw a full closed shape from an array of cubic segments.
 * Each segment is [p0, p1, p2, p3].
 */
export function drawShape(ctx, segments, fillColor, strokeColor, lineWidth = 2) {
  if (!segments || segments.length === 0) return;
  ctx.beginPath();
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (i === 0) {
      ctx.moveTo(seg[0].x, seg[0].y);
    }
    ctx.bezierCurveTo(seg[1].x, seg[1].y, seg[2].x, seg[2].y, seg[3].x, seg[3].y);
  }
  ctx.closePath();
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * Draw control-point handles for a segment.
 */
export function drawHandles(ctx, pts, anchorColor = '#e94560', handleColor = '#4fc3f7') {
  // handle lines
  ctx.strokeStyle = 'rgba(79,195,247,0.4)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.moveTo(pts[3].x, pts[3].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.stroke();
  ctx.setLineDash([]);

  // handle circles
  [[pts[1], handleColor], [pts[2], handleColor]].forEach(([p, c]) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  // anchor squares
  [[pts[0], anchorColor], [pts[3], anchorColor]].forEach(([p, c]) => {
    ctx.beginPath();
    ctx.rect(p.x - 4, p.y - 4, 8, 8);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

/**
 * Build cubic segments from a flat control-point list.
 * Expects points in groups of 4 (cubic) with shared anchors:
 * layout per segment: [anchor, handle1, handle2, anchor]
 * The last anchor of segment n == first anchor of segment n+1.
 * For a closed shape with K curves: total points = 3K
 * stored as: [a0, h01, h10, a1, h11, h21, a2, ...] length = 3K
 * where segment i = [pts[3i], pts[3i+1], pts[3i+2], pts[(3i+3) % len]]
 */
export function buildSegments(flatPts) {
  const n = flatPts.length;
  if (n < 3 || n % 3 !== 0) return [];
  const k = n / 3;
  const segs = [];
  for (let i = 0; i < k; i++) {
    segs.push([
      flatPts[3 * i],
      flatPts[3 * i + 1],
      flatPts[3 * i + 2],
      flatPts[(3 * i + 3) % n],
    ]);
  }
  return segs;
}

/**
 * Interpolate two flat control-point arrays at t.
 * Both must have the same length.
 */
export function interpolatePts(ptsA, ptsB, t) {
  return ptsA.map((p, i) => ({
    x: p.x + (ptsB[i].x - p.x) * t,
    y: p.y + (ptsB[i].y - p.y) * t,
  }));
}

/**
 * Hit-test: returns index of point within radius, or -1.
 */
export function hitTest(pts, mx, my, radius = 8) {
  for (let i = pts.length - 1; i >= 0; i--) {
    const dx = pts[i].x - mx;
    const dy = pts[i].y - my;
    if (dx * dx + dy * dy <= radius * radius) return i;
  }
  return -1;
}

/**
 * Reorder flatPts so that the point closest to refPt comes first.
 * Helps align corresponding points between shapes to reduce twisting.
 * Only rotates by groups of 3 (to keep segment structure intact).
 */
export function alignStartPoint(flatPts, refPt) {
  const k = flatPts.length / 3;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < k; i++) {
    const p = flatPts[3 * i];
    const d = (p.x - refPt.x) ** 2 + (p.y - refPt.y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  if (best === 0) return flatPts;
  return [...flatPts.slice(3 * best), ...flatPts.slice(0, 3 * best)];
}
