// UI: DOM wiring, event handlers, canvas rendering for draw/edit modes

import { drawShape, drawHandles, hitTest, buildSegments } from './bezier.js';

// ── Toast helper ─────────────────────────────────────────────────────────────

let _toastTimer = null;
export function toast(msg, duration = 2500) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// ── Shape list renderer ───────────────────────────────────────────────────────

export function renderShapeList(shapes, selectedId, onSelect, onDelete) {
  const list = document.getElementById('shape-list');
  document.getElementById('shape-count').textContent = shapes.length;
  list.innerHTML = '';
  shapes.forEach(s => {
    const item = document.createElement('div');
    item.className = 'shape-item' + (s.id === selectedId ? ' active' : '');
    item.innerHTML = `
      <div class="shape-color" style="background:${s.color}"></div>
      <span class="shape-name">${s.name}</span>
      <span class="shape-pts">${s.pointCount}pts</span>
      <button class="shape-del" title="Delete">×</button>`;
    item.querySelector('.shape-del').addEventListener('click', e => {
      e.stopPropagation();
      onDelete(s.id);
    });
    item.addEventListener('click', () => onSelect(s.id));
    list.appendChild(item);
  });
}

// ── Status bar updater ────────────────────────────────────────────────────────

export function updateStatus(builder) {
  const curvesN = builder.curvesCount;
  const placed = builder.placed;
  const total = builder.totalPts;
  const seg = builder.currentSegment;
  const posNames = ['anchor', 'handle 1', 'handle 2'];

  document.getElementById('st-pts').textContent = placed;
  document.getElementById('st-total').textContent = total;
  document.getElementById('st-seg').textContent =
    placed < total ? `Curve ${seg + 1}/${curvesN} — ${posNames[builder.posInSegment]}` : 'Done';
  document.getElementById('pts-fill').style.width = `${(placed / total) * 100}%`;
}

// ── Canvas renderer (draw + edit modes) ──────────────────────────────────────

export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shapes = [];
    this.selectedId = null;
    this.builder = null;       // ShapeBuilder | null
    this.mousePos = null;      // {x,y} cursor for live preview
    this.mode = 'draw';        // 'draw' | 'select'
    this.dragIdx = -1;         // index of point being dragged in edit mode
    this.editShape = null;     // Shape being edited (reference)
  }

  render() {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // draw grid
    this._drawGrid();

    // draw completed shapes
    this.shapes.forEach(s => {
      const isSelected = s.id === this.selectedId;
      const alpha = isSelected ? 'aa' : '33';
      drawShape(ctx, s.segments, s.color + alpha, s.color, isSelected ? 2.5 : 1.5);
      if (isSelected && this.mode === 'select') {
        s.segments.forEach(seg => drawHandles(ctx, seg, s.color, '#4fc3f7'));
      }
    });

    // draw in-progress shape
    if (this.builder) this._drawBuilder();
  }

  _drawGrid() {
    const { ctx, canvas } = this;
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = 0; x <= canvas.width; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
  }

  _drawBuilder() {
    const { ctx, builder, mousePos } = this;

    // completed preview segments
    const segs = builder.previewSegments();
    if (segs.length > 0) {
      drawShape(ctx, segs, 'rgba(233,69,96,0.15)', '#e94560', 2);
      segs.forEach(seg => drawHandles(ctx, seg));
    }

    // placed dots
    builder.pts.forEach((p, i) => {
      const isAnchor = i % 3 === 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isAnchor ? 5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = isAnchor ? '#e94560' : '#4fc3f7';
      ctx.fill();
    });

    // rubber-band line from last placed point to cursor
    if (mousePos && builder.pts.length > 0 && !builder.isComplete) {
      const last = builder.pts[builder.pts.length - 1];
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(mousePos.x, mousePos.y);
      ctx.strokeStyle = 'rgba(233,69,96,0.4)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // ghost cursor dot
      ctx.beginPath();
      ctx.arc(mousePos.x, mousePos.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(233,69,96,0.5)';
      ctx.fill();
    }

    // closing preview: when last segment's handle2 is placed, show closing line
    if (builder.placed === builder.totalPts - 0 && builder.pts.length > 3) {
      const first = builder.pts[0];
      const lastSeg = builder.pts.slice(-3);
      // preview last closing segment if we have enough pts
    }
  }

  // ── Edit mode drag ──────────────────────────────────────────────────────────

  startDrag(mx, my) {
    if (!this.editShape) return false;
    const idx = hitTest(this.editShape.flatPts, mx, my, 10);
    if (idx === -1) return false;
    this.dragIdx = idx;
    return true;
  }

  doDrag(mx, my) {
    if (this.dragIdx === -1 || !this.editShape) return;
    this.editShape.movePoint(this.dragIdx, mx, my);
    // rebuild segments already done inside movePoint
    this.render();
  }

  endDrag() {
    this.dragIdx = -1;
  }
}

// ── Mode & toolbar wiring ─────────────────────────────────────────────────────

export function bindModeButtons(onChange) {
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(btn.dataset.mode);
    });
  });
}

export function setToolbarHint(text) {
  document.getElementById('tb-hint').textContent = text;
}

export function setHintBox(html) {
  document.getElementById('hint').innerHTML = html;
}

export function setPlayEnabled(enabled) {
  document.getElementById('btn-play').disabled = !enabled;
  document.getElementById('btn-stop').disabled = true;
}

export function setStopEnabled(enabled) {
  document.getElementById('btn-stop').disabled = !enabled;
  document.getElementById('btn-play').disabled = enabled;
}
