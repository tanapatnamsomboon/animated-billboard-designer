// Main application — state management and event wiring

import { ShapeBuilder } from './shape.js';
import { alignStartPoint } from './bezier.js';
import { Animator } from './animator.js';
import {
  CanvasRenderer, renderShapeList, updateStatus, toast,
  bindModeButtons, setToolbarHint, setHintBox,
  setPlayEnabled, setStopEnabled,
} from './ui.js';

// ── State ─────────────────────────────────────────────────────────────────────

const state = {
  shapes: [],          // Shape[]
  selectedId: null,
  mode: 'draw',        // 'draw' | 'select' | 'animate'
  builder: null,       // ShapeBuilder | null
  shapeCounter: 0,
};

// ── DOM refs ──────────────────────────────────────────────────────────────────

const canvas = document.getElementById('main-canvas');
const container = document.getElementById('canvas-container');

const renderer = new CanvasRenderer(canvas);
const animator = new Animator(canvas);

// ── Helpers ───────────────────────────────────────────────────────────────────

function curvesPerShape() {
  return parseInt(document.getElementById('curves-per-shape').value, 10) || 4;
}

function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function refreshShapeList() {
  renderShapeList(state.shapes, state.selectedId,
    id => selectShape(id),
    id => deleteShape(id));
  setPlayEnabled(state.shapes.length >= 2);
}

function refreshCanvas() {
  renderer.shapes = state.shapes;
  renderer.selectedId = state.selectedId;
  renderer.builder = state.builder;
  renderer.mode = state.mode;
  renderer.render();
}

function selectShape(id) {
  state.selectedId = id;
  renderer.editShape = state.shapes.find(s => s.id === id) || null;
  refreshShapeList();
  refreshCanvas();
}

function deleteShape(id) {
  state.shapes = state.shapes.filter(s => s.id !== id);
  if (state.selectedId === id) { state.selectedId = null; renderer.editShape = null; }
  refreshShapeList();
  refreshCanvas();
  toast('Shape deleted');
}

function startNewBuilder() {
  state.builder = new ShapeBuilder(curvesPerShape());
  renderer.builder = state.builder;
  document.getElementById('st-mode').textContent = 'Drawing new shape';
  updateStatus(state.builder);
}

// ── Mode switching ────────────────────────────────────────────────────────────

const HINTS = {
  draw: `<b>Draw mode:</b><br/>Left-click → place point<br/>Right-click → undo last<br/>Click "Finish Shape" when done`,
  select: `<b>Edit mode:</b><br/>Click a shape to select<br/>Drag control points to move`,
  animate: `<b>Animate mode:</b><br/>Need ≥ 2 shapes<br/>Press Play to preview`,
};

function setMode(mode) {
  state.mode = mode;
  container.className = `mode-${mode}`;

  animator.stop();
  setStopEnabled(false);
  setPlayEnabled(state.shapes.length >= 2);

  setHintBox(HINTS[mode]);

  if (mode === 'draw') {
    setToolbarHint('Place control points: anchor → handle1 → handle2 → repeat');
    if (!state.builder) startNewBuilder();
  } else if (mode === 'select') {
    setToolbarHint('Click a shape to select, then drag its control points');
    state.builder = null;
    renderer.builder = null;
  } else {
    setToolbarHint('Press Play to start the morphing animation');
    state.builder = null;
    renderer.builder = null;
  }

  refreshCanvas();
}

// ── Canvas mouse events ───────────────────────────────────────────────────────

canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('mousemove', e => {
  const pos = getCanvasPos(e);
  renderer.mousePos = pos;
  if (state.mode === 'select' && renderer.dragIdx !== -1) {
    renderer.doDrag(pos.x, pos.y);
  } else if (state.mode !== 'animate') {
    refreshCanvas();
  }
});

canvas.addEventListener('mouseleave', () => {
  renderer.mousePos = null;
  if (state.mode !== 'animate') refreshCanvas();
});

canvas.addEventListener('mousedown', e => {
  if (state.mode === 'animate') return;
  const pos = getCanvasPos(e);

  if (state.mode === 'select') {
    if (!renderer.startDrag(pos.x, pos.y)) {
      // click on empty — try to select a shape by proximity to its points
      let found = null;
      let bestD = Infinity;
      state.shapes.forEach(s => {
        s.flatPts.forEach(p => {
          const d = (p.x - pos.x) ** 2 + (p.y - pos.y) ** 2;
          if (d < bestD) { bestD = d; found = s; }
        });
      });
      if (found && bestD < 900) selectShape(found.id);
    }
    return;
  }

  // draw mode
  if (!state.builder) startNewBuilder();
  const b = state.builder;

  if (e.button === 2) {
    b.undoLast();
    updateStatus(b);
    refreshCanvas();
    return;
  }

  b.addPoint(pos.x, pos.y);
  updateStatus(b);

  if (b.isComplete) {
    finishShape();
  } else {
    refreshCanvas();
  }
});

canvas.addEventListener('mouseup', () => {
  if (state.mode === 'select') renderer.endDrag();
});

// ── Finish / cancel ───────────────────────────────────────────────────────────

function finishShape() {
  const b = state.builder;
  if (!b || !b.isComplete) {
    toast(`Need ${b ? b.remaining : '?'} more points to finish`);
    return;
  }

  state.shapeCounter++;
  const name = `Shape ${state.shapeCounter}`;

  // Align to first shape's start point to reduce twisting
  let newShape = b.build(name);
  if (state.shapes.length > 0 && state.shapes[0].pointCount === newShape.pointCount) {
    const aligned = alignStartPoint(newShape.flatPts, state.shapes[0].flatPts[0]);
    newShape.flatPts = aligned;
    // rebuild segments after alignment
    const n = newShape.flatPts.length;
    const k = n / 3;
    const segs = [];
    for (let i = 0; i < k; i++) {
      segs.push([
        newShape.flatPts[3 * i],
        newShape.flatPts[3 * i + 1],
        newShape.flatPts[3 * i + 2],
        newShape.flatPts[(3 * i + 3) % n],
      ]);
    }
    newShape.segments = segs;
  }

  // Check point-count compatibility
  if (state.shapes.length > 0) {
    const expected = state.shapes[0].pointCount;
    if (newShape.pointCount !== expected) {
      toast(`Point count mismatch! Expected ${expected}, got ${newShape.pointCount}. Change "Curves per shape" to match.`);
      state.builder = null;
      startNewBuilder();
      return;
    }
  }

  state.shapes.push(newShape);
  state.selectedId = newShape.id;
  state.builder = null;
  renderer.editShape = newShape;

  refreshShapeList();
  refreshCanvas();
  toast(`${name} added! (${newShape.pointCount} pts)`);

  startNewBuilder();
}

document.getElementById('btn-finish').addEventListener('click', () => {
  if (state.builder && !state.builder.isComplete) {
    toast(`Still need ${state.builder.remaining} more points`);
    return;
  }
  finishShape();
});

document.getElementById('btn-cancel').addEventListener('click', () => {
  startNewBuilder();
  refreshCanvas();
  toast('Canvas cleared — start drawing');
});

// ── Animation controls ────────────────────────────────────────────────────────

document.getElementById('btn-play').addEventListener('click', () => {
  if (state.shapes.length < 2) { toast('Add at least 2 shapes first'); return; }
  animator.easingName = document.getElementById('easing-select').value;
  animator.transitionMs = parseFloat(document.getElementById('speed-range').value) * 1000;
  animator.showHandles = document.getElementById('show-ctrl-pts').checked;
  animator.start(state.shapes);
  setStopEnabled(true);
  setMode_noswitch('animate');
});

document.getElementById('btn-stop').addEventListener('click', () => {
  animator.stop();
  setStopEnabled(false);
  setPlayEnabled(state.shapes.length >= 2);
  refreshCanvas();
});

document.getElementById('easing-select').addEventListener('change', () => {
  if (animator.running) {
    animator.easingName = document.getElementById('easing-select').value;
  }
});

document.getElementById('speed-range').addEventListener('input', e => {
  document.getElementById('speed-val').textContent = parseFloat(e.target.value).toFixed(1);
  if (animator.running) animator.transitionMs = parseFloat(e.target.value) * 1000;
});

document.getElementById('show-ctrl-pts').addEventListener('change', e => {
  animator.showHandles = e.target.checked;
});

document.getElementById('curves-per-shape').addEventListener('change', () => {
  if (state.mode === 'draw') startNewBuilder();
});

// ── Helper: switch mode UI without full setMode side-effects ──────────────────

function setMode_noswitch(mode) {
  state.mode = mode;
  container.className = `mode-${mode}`;
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === mode);
  });
}

// ── Mode buttons ──────────────────────────────────────────────────────────────

bindModeButtons(mode => setMode(mode));

// ── Boot ──────────────────────────────────────────────────────────────────────

setMode('draw');
refreshShapeList();
