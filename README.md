# Mantis Labs Corp — Official Website (Bare Bones v0.1)

Zero-dependency interactive foundation for **Mantis Labs Corp**, built to be reviewed structurally first before detailing full UI/UX polish.

## Quick Preview
Open `index.html` directly in any browser (or serve the folder with VS Code Live Server / `python3 -m http.server`).

## File Structure
- `index.html` — Semantic sections: Hero, Mission, Capabilities, Experience → Growth Loop, Team Tech Stats, Contact stub, and Member Detail Modal.
- `css/tokens.css` — Centralized OLED dark (`#000000`) & volt green (`#D4FF00`) design tokens.
- `css/layout.css` — Structural grids, cards, filter bar, stat bars, modal, and responsive breakpoints.
- `css/semi3d.css` — CSS 3D `preserve-3d` tilt depth layers, hero rings, and `3D: ON/OFF` toggle rules.
- `js/team-data.js` — Editable data store for capabilities, team members, stack tags, and tech stat values.
- `js/scene3d.js` — Lightweight 60fps interactive 3D wireframe lattice rendered on HTML5 `<canvas>` (mouse parallax, drag rotation, scroll depth).
- `js/tilt.js` — Pointer-driven CSS 3D card tilt controller.
- `js/app.js` — Renders cards, category filters, SVG radar chart modal, depth/wireframe toggles, and demo contact form handler.

## Phase 2 UI/UX Polish Checklist
- [ ] Replace baseline placeholder stat numbers and add missing member names in `js/team-data.js`
- [ ] Custom typography pairing & micro-interaction choreography
- [ ] Real WebGL/Three.js Mantis centerpiece or upgraded GLSL shader background (optional)
- [ ] Case study pages (starting with PulseDesk) & real contact form backend
