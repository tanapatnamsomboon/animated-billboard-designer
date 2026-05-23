# Animated Billboard Designer

A browser-based tool for creating shape-morphing animations using cubic Bézier curves.
Built for the Computer Graphics course (Bézier Curve mini-project).

## Quick Start

> ES modules require a local HTTP server — opening `index.html` directly via `file://` will fail.

```bash
# Option A — Python (built-in)
python -m http.server 8080
# then open http://localhost:8080

# Option B — Node.js npx
npx serve .
# then open the printed URL

# Option C — VS Code
# Install the "Live Server" extension, right-click index.html → Open with Live Server
```

## How to Draw & Animate

### Step 1 — Draw your first shape
1. Stay in **Draw** mode (default).
2. Set **Curves per shape** (e.g. `4` gives a 12-point shape).
3. Click on the canvas to place points in this repeating order:
   ```
   anchor → handle 1 → handle 2  →  anchor → handle 1 → handle 2  → ...
   ```
   The status bar shows exactly which point type is next.
4. When all points are placed, click **Finish Shape**.

### Step 2 — Draw more shapes
- Repeat Step 1 for each additional shape.
- **Every shape must use the same "Curves per shape" value.**
- The sidebar lists all shapes with their point counts.

### Step 3 — Animate
1. Switch to **Animate** mode.
2. Choose an **easing** function and **transition speed**.
3. Click **Play Animation** — the canvas will loop through all shapes.
4. Click **Stop** to return to the static view.

### Edit mode
- Switch to **Edit** mode, click a shape in the list to select it.
- Drag any control point (anchor or handle) to reshape it live.

## Controls Reference

| Action | How |
|---|---|
| Place point | Left-click on canvas (Draw mode) |
| Undo last point | Right-click on canvas (Draw mode) |
| Finish shape | Sidebar → **Finish Shape** button |
| Cancel / reset drawing | Sidebar → **Cancel / Clear** button |
| Select shape | Edit mode → click shape in list |
| Move control point | Edit mode → drag point on canvas |
| Delete shape | Click **×** next to shape name in list |

## Validation Checklist

See `VALIDATION.md` for step-by-step testing instructions.

## File Structure

```
animated-billboard-designer/
├── index.html          # Layout and styles
└── js/
    ├── bezier.js       # Bézier math, rendering, interpolation
    ├── shape.js        # Shape model and ShapeBuilder
    ├── animator.js     # Easing functions + animation loop
    ├── ui.js           # DOM rendering helpers
    └── app.js          # Application state and event wiring
```

## License

MIT — see `LICENSE`.
