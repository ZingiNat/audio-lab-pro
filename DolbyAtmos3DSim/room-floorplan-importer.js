/* ==========================================================================
   ACOUSTIC.LAB — Модуль импорта схем (Floorplan-to-3D) и 2D CAD-редактор
   Чистый ES6+ + Canvas 2D без внешних зависимостей.
   Наследует темы Dark (по умолчанию) / Light / System через CSS-токены.
   ========================================================================== */

const STYLE_ID = 'fp-importer-injected-styles';
const MAX_UNDO_HISTORY = 30;
const STANDARD_SCALES = [10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500];
const SHEET_FORMATS_MM = {
  A4: { short: 210, long: 297 },
  A3: { short: 297, long: 420 },
  A2: { short: 420, long: 594 },
  A1: { short: 594, long: 841 }
};

function injectImporterStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .fp-modal-backdrop {
      --fp-marquee-fill: rgba(34, 211, 238, 0.14);
      --fp-marquee-stroke: #22d3ee;
      --fp-sel-fill: #f59e0b;
      --fp-sel-stroke: #fef3c7;
      --fp-sel-halo: rgba(245, 158, 11, 0.34);
      --fp-warn-bg: rgba(245, 158, 11, 0.13);
      --fp-warn-fg: #fbbf24;
      --fp-warn-border: rgba(245, 158, 11, 0.38);
      --fp-danger-bg: rgba(244, 63, 94, 0.15);
      --fp-danger-fg: #fb7185;
      --fp-danger-border: rgba(244, 63, 94, 0.42);
      position: fixed;
      inset: 0;
      z-index: 9990;
      display: none;
      align-items: center;
      justify-content: center;
      padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
      background: rgba(5, 8, 16, 0.78);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      font-family: var(--font-sans, 'Manrope', system-ui, sans-serif);
      color: var(--text-primary, #f1f5f9);
    }
    html[data-theme="light"] .fp-modal-backdrop {
      --fp-marquee-fill: rgba(2, 132, 199, 0.13);
      --fp-marquee-stroke: #0284c7;
      --fp-sel-fill: #d97706;
      --fp-sel-stroke: #ffffff;
      --fp-sel-halo: rgba(217, 119, 6, 0.28);
      --fp-warn-bg: rgba(245, 158, 11, 0.12);
      --fp-warn-fg: #b45309;
      --fp-warn-border: rgba(217, 119, 6, 0.42);
      --fp-danger-bg: rgba(225, 29, 72, 0.10);
      --fp-danger-fg: #be123c;
      --fp-danger-border: rgba(225, 29, 72, 0.36);
      background: rgba(15, 23, 42, 0.52);
    }
    .fp-modal-backdrop.is-open {
      display: flex;
    }
    .fp-modal-shell {
      width: min(1400px, 100%);
      height: min(92dvh, 940px);
      display: grid;
      grid-template-rows: auto 1fr auto;
      background: var(--bg-surface, #0f172a);
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.22));
      border-radius: 20px;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.55);
      overflow: hidden;
    }
    html[data-theme="light"] .fp-modal-shell {
      background: var(--bg-surface, #ffffff);
      border-color: var(--border-subtle, rgba(15, 23, 42, 0.14));
      box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22);
    }
    .fp-modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 1.25rem;
      border-bottom: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
      background: var(--bg-elevated, rgba(255, 255, 255, 0.03));
    }
    .fp-modal-title-wrap h2 {
      margin: 0;
      font-family: var(--font-display, 'Unbounded', sans-serif);
      font-size: clamp(0.95rem, 1.3vw, 1.15rem);
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .fp-modal-title-wrap p {
      margin: 0.2rem 0 0;
      font-size: 0.78rem;
      color: var(--text-muted, #94a3b8);
    }
    .fp-header-tools {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .fp-body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 380px;
      min-height: 0;
      overflow: hidden;
    }
    @media (max-width: 1020px) {
      .fp-body {
        grid-template-columns: 1fr;
        grid-template-rows: minmax(260px, 46dvh) auto;
        overflow-y: auto;
      }
      .fp-body .fp-sidebar {
        border-left: none;
        border-top: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
        overflow-y: visible;
      }
    }
    @media (max-width: 480px) {
      .fp-scale-presets {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    .fp-canvas-stage {
      position: relative;
      display: flex;
      flex-direction: column;
      min-height: 0;
      background: var(--bg-canvas, #090d16);
      overflow: hidden;
    }
    html[data-theme="light"] .fp-canvas-stage {
      background: #f1f5f9;
    }
    .fp-canvas-toolbar {
      position: absolute;
      top: 0.75rem;
      left: 0.75rem;
      right: 0.75rem;
      z-index: 4;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
      flex-wrap: wrap;
      pointer-events: none;
    }
    .fp-toolbar-left,
    .fp-toolbar-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.45rem;
      pointer-events: none;
    }
    .fp-tool-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.32rem;
      padding: 0.32rem;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.80);
      border: 1px solid rgba(148, 163, 184, 0.22);
      backdrop-filter: blur(10px);
      pointer-events: auto;
    }
    html[data-theme="light"] .fp-tool-group {
      background: rgba(255, 255, 255, 0.90);
      border-color: rgba(15, 23, 42, 0.12);
    }
    .fp-tool-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-primary, #e2e8f0);
      font: inherit;
      font-size: 0.74rem;
      font-weight: 600;
      padding: 0.36rem 0.62rem;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.32rem;
      transition: background 140ms ease, border-color 140ms ease, color 140ms ease, opacity 140ms ease;
    }
    html[data-theme="light"] .fp-tool-btn {
      color: #0f172a;
    }
    .fp-tool-btn:hover:not(:disabled) {
      background: rgba(148, 163, 184, 0.14);
    }
    .fp-tool-btn:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    .fp-tool-btn.is-active {
      background: rgba(34, 211, 238, 0.18);
      border-color: var(--accent-primary, #22d3ee);
      color: var(--accent-primary, #22d3ee);
    }
    html[data-theme="light"] .fp-tool-btn.is-active {
      background: rgba(2, 132, 199, 0.14);
      border-color: #0284c7;
      color: #0284c7;
    }
    .fp-tool-btn--danger {
      color: var(--fp-danger-fg);
    }
    .fp-tool-btn--danger:hover:not(:disabled) {
      background: var(--fp-danger-bg);
      border-color: var(--fp-danger-border);
    }
    .fp-sel-counter {
      font-size: 0.73rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      padding: 0.28rem 0.52rem;
      border-radius: 7px;
      background: rgba(148, 163, 184, 0.12);
      color: var(--text-muted, #94a3b8);
      white-space: nowrap;
    }
    .fp-sel-counter.has-sel {
      background: var(--fp-warn-bg);
      color: var(--fp-warn-fg);
    }
    .fp-tool-btn:focus-visible,
    .fp-btn:focus-visible,
    .fp-input:focus-visible,
    .fp-seg-btn:focus-visible,
    .fp-mini-pill:focus-visible {
      outline: 2px solid var(--accent-primary, #22d3ee);
      outline-offset: 2px;
    }
    .fp-canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: crosshair;
      touch-action: none;
    }
    .fp-drop-hint {
      position: absolute;
      inset: 0;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(34, 211, 238, 0.14);
      border: 2px dashed var(--accent-primary, #22d3ee);
      color: var(--text-primary, #f8fafc);
      font-weight: 700;
      font-size: 1rem;
      z-index: 6;
      pointer-events: none;
    }
    .fp-canvas-stage.is-dragover .fp-drop-hint {
      display: flex;
    }
    .fp-stage-notice {
      position: absolute;
      bottom: 0.85rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 6;
      display: none;
      align-items: center;
      gap: 0.45rem;
      padding: 0.46rem 0.85rem;
      border-radius: 10px;
      font-size: 0.76rem;
      font-weight: 600;
      background: rgba(15, 23, 42, 0.94);
      border: 1px solid var(--fp-warn-border);
      color: var(--fp-warn-fg);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
      pointer-events: none;
      max-width: min(92%, 560px);
      text-align: center;
    }
    html[data-theme="light"] .fp-stage-notice {
      background: #ffffff;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.16);
    }
    .fp-stage-notice.is-open {
      display: flex;
    }
    .fp-stage-notice.is-danger {
      border-color: var(--fp-danger-border);
      color: var(--fp-danger-fg);
    }
    .fp-ruler-popover {
      position: absolute;
      bottom: 0.85rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 5;
      display: none;
      align-items: center;
      gap: 0.45rem;
      padding: 0.55rem 0.8rem;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.94);
      border: 1px solid var(--accent-primary, #22d3ee);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
      font-size: 0.76rem;
      max-width: min(95%, 680px);
    }
    html[data-theme="light"] .fp-ruler-popover {
      background: #ffffff;
      color: #0f172a;
    }
    .fp-ruler-popover.is-open {
      display: flex;
      flex-wrap: wrap;
    }
    .fp-ruler-equiv {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      color: var(--accent-primary, #22d3ee);
      padding: 0.2rem 0.45rem;
      border-radius: 6px;
      background: rgba(34, 211, 238, 0.12);
    }
    html[data-theme="light"] .fp-ruler-equiv {
      color: #0284c7;
      background: rgba(2, 132, 199, 0.1);
    }
    .fp-sidebar {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 0.85rem 0.95rem;
      border-left: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
      background: var(--bg-elevated, rgba(255, 255, 255, 0.02));
      overflow-y: auto;
    }
    .fp-card {
      padding: 0.75rem 0.82rem;
      border-radius: 12px;
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.16));
      background: rgba(148, 163, 184, 0.04);
      display: flex;
      flex-direction: column;
      gap: 0.52rem;
    }
    .fp-card-title {
      font-size: 0.73rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted, #94a3b8);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.4rem;
    }
    .fp-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.45rem;
    }
    .fp-btn {
      appearance: none;
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.25));
      background: rgba(148, 163, 184, 0.08);
      color: inherit;
      font: inherit;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.42rem 0.68rem;
      border-radius: 9px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      transition: background 140ms ease, border-color 140ms ease;
    }
    .fp-btn:hover:not(:disabled) {
      background: rgba(148, 163, 184, 0.16);
    }
    .fp-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .fp-btn--primary {
      background: var(--accent-primary, #22d3ee);
      border-color: var(--accent-primary, #22d3ee);
      color: #06131f;
      font-weight: 700;
    }
    html[data-theme="light"] .fp-btn--primary {
      color: #ffffff;
    }
    .fp-btn--primary:hover:not(:disabled) {
      filter: brightness(1.06);
      background: var(--accent-primary, #22d3ee);
    }
    .fp-btn--accent {
      background: rgba(34, 211, 238, 0.14);
      border-color: rgba(34, 211, 238, 0.45);
      color: var(--accent-primary, #22d3ee);
    }
    .fp-seg-group {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.25rem;
      padding: 0.22rem;
      border-radius: 9px;
      background: rgba(15, 23, 42, 0.42);
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
    }
    html[data-theme="light"] .fp-seg-group {
      background: #e2e8f0;
    }
    .fp-seg-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--text-muted, #94a3b8);
      font: inherit;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.34rem 0.4rem;
      border-radius: 7px;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
    }
    .fp-seg-btn.is-active {
      background: rgba(34, 211, 238, 0.2);
      color: var(--accent-primary, #22d3ee);
    }
    html[data-theme="light"] .fp-seg-btn.is-active {
      background: #ffffff;
      color: #0284c7;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.12);
    }
    .fp-scale-input-row {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.78rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .fp-scale-presets {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0.25rem;
    }
    .fp-dpi-presets {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.25rem;
    }
    .fp-sheet-presets {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.25rem;
    }
    .fp-mini-pill {
      appearance: none;
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.22));
      background: rgba(148, 163, 184, 0.06);
      color: inherit;
      font: inherit;
      font-size: 0.69rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      padding: 0.28rem 0.2rem;
      border-radius: 7px;
      cursor: pointer;
      text-align: center;
      transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
    }
    .fp-mini-pill:hover {
      background: rgba(148, 163, 184, 0.15);
    }
    .fp-mini-pill.is-active {
      background: rgba(34, 211, 238, 0.18);
      border-color: var(--accent-primary, #22d3ee);
      color: var(--accent-primary, #22d3ee);
    }
    html[data-theme="light"] .fp-mini-pill.is-active {
      background: rgba(2, 132, 199, 0.12);
      border-color: #0284c7;
      color: #0284c7;
    }
    .fp-scale-pane {
      display: flex;
      flex-direction: column;
      gap: 0.42rem;
    }
    .fp-scale-pane[hidden] {
      display: none;
    }
    .fp-meta-note {
      font-size: 0.71rem;
      color: var(--text-muted, #94a3b8);
      font-variant-numeric: tabular-nums;
      line-height: 1.35;
    }
    .fp-scale-readout {
      padding: 0.4rem 0.55rem;
      border-radius: 8px;
      background: rgba(148, 163, 184, 0.08);
      font-size: 0.73rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    .fp-scale-warn {
      display: none;
      padding: 0.42rem 0.58rem;
      border-radius: 8px;
      font-size: 0.72rem;
      font-weight: 600;
      line-height: 1.35;
      background: var(--fp-warn-bg);
      color: var(--fp-warn-fg);
      border: 1px solid var(--fp-warn-border);
      font-variant-numeric: tabular-nums;
    }
    .fp-scale-warn.is-visible {
      display: block;
    }
    .fp-slider-row {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 0.75rem;
    }
    .fp-slider-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .fp-slider-head span:last-child {
      font-variant-numeric: tabular-nums;
      color: var(--accent-primary, #22d3ee);
      font-weight: 600;
    }
    .fp-input {
      background: rgba(15, 23, 42, 0.5);
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.25));
      color: inherit;
      border-radius: 7px;
      padding: 0.3rem 0.48rem;
      font: inherit;
      font-size: 0.77rem;
      font-variant-numeric: tabular-nums;
    }
    .fp-input option {
      background: var(--bg-secondary, #0f172a);
      color: var(--text-primary, #f1f5f9);
    }
    html[data-theme="light"] .fp-input {
      background: #f8fafc;
    }
    html[data-theme="light"] .fp-input option {
      background: #ffffff;
      color: #111827;
    }
    .fp-check-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      font-size: 0.76rem;
      cursor: pointer;
    }
    .fp-stats-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.4rem;
      font-variant-numeric: tabular-nums;
    }
    .fp-stat-box {
      padding: 0.42rem 0.5rem;
      border-radius: 8px;
      background: rgba(148, 163, 184, 0.06);
      font-size: 0.72rem;
    }
    .fp-stat-box span {
      display: block;
      color: var(--text-muted, #94a3b8);
      font-size: 0.66rem;
    }
    .fp-stat-box strong {
      font-size: 0.82rem;
    }
    .fp-status-pill {
      padding: 0.35rem 0.6rem;
      border-radius: 8px;
      font-size: 0.73rem;
      font-weight: 600;
    }
    .fp-status-pill.is-ok {
      background: rgba(16, 185, 129, 0.14);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.35);
    }
    html[data-theme="light"] .fp-status-pill.is-ok {
      background: rgba(16, 185, 129, 0.14);
      color: #047857;
      border-color: rgba(4, 120, 87, 0.4);
    }
    .fp-status-pill.is-err {
      background: var(--fp-danger-bg);
      color: var(--fp-danger-fg);
      border: 1px solid var(--fp-danger-border);
    }
    .fp-modal-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.8rem;
      padding: 0.72rem 1.25rem;
      border-top: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
      background: var(--bg-elevated, rgba(255, 255, 255, 0.02));
      flex-wrap: wrap;
    }
    .fp-help-hint {
      font-size: 0.73rem;
      color: var(--text-muted, #94a3b8);
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-tool-btn, .fp-btn, .fp-seg-btn, .fp-mini-pill { transition: none; }
    }
  `;
  document.head.appendChild(style);
}


/* --------------------------------------------------------------------------
   Геометрические утилиты и пресеты нестандартных залов
   -------------------------------------------------------------------------- */
export const COMPLEX_ROOM_TEMPLATES = {
  rect: {
    label: 'Прямоугольник (6.8×4.8)',
    screenWallIndex: 0,
    points: [
      { x: -3.4, z: -2.4 },
      { x: -3.4, z: 2.4 },
      { x: 3.4, z: 2.4 },
      { x: 3.4, z: -2.4 }
    ]
  },
  lShape: {
    label: 'Г-образная (с нишей)',
    screenWallIndex: 0,
    points: [
      { x: -3.6, z: -2.6 },
      { x: -3.6, z: 2.6 },
      { x: 0.4, z: 2.6 },
      { x: 0.4, z: 0.3 },
      { x: 3.6, z: 0.3 },
      { x: 3.6, z: -2.6 }
    ]
  },
  tShape: {
    label: 'Т-образная / Эркер',
    screenWallIndex: 0,
    points: [
      { x: -3.5, z: -2.0 },
      { x: -3.5, z: 2.0 },
      { x: -0.4, z: 2.0 },
      { x: -0.4, z: 3.1 },
      { x: 2.6, z: 3.1 },
      { x: 2.6, z: 2.0 },
      { x: 3.5, z: 2.0 },
      { x: 3.5, z: -2.0 }
    ]
  },
  trapezoid: {
    label: 'Трапеция (без стоячих волн)',
    screenWallIndex: 0,
    points: [
      { x: -3.6, z: -2.0 },
      { x: -3.6, z: 2.0 },
      { x: 3.6, z: 2.95 },
      { x: 3.6, z: -2.95 }
    ]
  },
  bayWindow: {
    label: 'Скошенный угол / Эркер',
    screenWallIndex: 0,
    points: [
      { x: -3.4, z: -2.3 },
      { x: -3.4, z: 2.3 },
      { x: 1.5, z: 2.3 },
      { x: 3.2, z: 1.1 },
      { x: 3.2, z: -1.1 },
      { x: 1.5, z: -2.3 }
    ]
  }
};

function signedAreaXZ(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.z * b.x - b.z * a.x;
  }
  return 0.5 * s;
}

function segmentsIntersect2D(a1, a2, b1, b2) {
  const ccw = (p1, p2, p3) => (p3.z - p1.z) * (p2.x - p1.x) - (p2.z - p1.z) * (p3.x - p1.x);
  const d1 = ccw(b1, b2, a1);
  const d2 = ccw(b1, b2, a2);
  const d3 = ccw(a1, a2, b1);
  const d4 = ccw(a1, a2, b2);
  if (((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
      ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))) {
    return true;
  }
  return false;
}

function validatePoly2D(pts) {
  if (!Array.isArray(pts) || pts.length < 3) {
    return { valid: false, area: 0, perimeter: 0, reason: 'Минимум 3 вершины' };
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    if (Math.hypot(a2.x - a1.x, a2.z - a1.z) < 0.25) {
      return { valid: false, area: 0, perimeter: 0, reason: `Стена #${i + 1} короче 0.25 м` };
    }
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsIntersect2D(a1, a2, pts[j], pts[(j + 1) % n])) {
        return { valid: false, area: 0, perimeter: 0, reason: `Пересечение стен #${i + 1} и #${j + 1}` };
      }
    }
  }
  const area = Math.abs(signedAreaXZ(pts));
  if (area < 3.0) {
    return { valid: false, area, perimeter: 0, reason: 'Площадь зала менее 3.0 м²' };
  }
  let perimeter = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    perimeter += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return { valid: true, area, perimeter, reason: 'Контур валиден' };
}

function distToSegmentSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-10) return { d2: (px - ax) ** 2 + (pz - az) ** 2, t: 0, x: ax, z: az };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const qx = ax + t * dx;
  const qz = az + t * dz;
  return { d2: (px - qx) ** 2 + (pz - qz) ** 2, t, x: qx, z: qz };
}

/* --------------------------------------------------------------------------
   Парсинг DPI из бинарных метаданных PNG (pHYs) и JPEG (JFIF / EXIF)
   -------------------------------------------------------------------------- */
export function parsePngDpi(bytes, view) {
  if (bytes.length < 33) return null;
  const sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== sig[i]) return null;
  }
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const chunkLen = view.getUint32(offset, false);
    if (chunkLen > 0x7fffffff || offset + 12 + chunkLen > bytes.length) break;
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    if (type === 'pHYs' && chunkLen === 9) {
      const ppuX = view.getUint32(offset + 8, false);
      const ppuY = view.getUint32(offset + 12, false);
      const unit = bytes[offset + 16];
      if (unit === 1 && ppuX > 0) {
        const avgPpm = ppuY > 0 ? (ppuX + ppuY) * 0.5 : ppuX;
        const dpi = Math.round(avgPpm * 0.0254);
        if (dpi >= 10 && dpi <= 10000) {
          return { dpi, source: 'PNG pHYs' };
        }
      }
      return null;
    }
    if (type === 'IEND' || type === 'IDAT') break;
    offset += 12 + chunkLen;
  }
  return null;
}

export function parseJpegDpi(bytes, view) {
  if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;
  let offset = 2;
  let jfifResult = null;
  let exifResult = null;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xFF) break;
    while (offset < bytes.length && bytes[offset] === 0xFF) offset++;
    if (offset >= bytes.length) break;
    const marker = bytes[offset++];
    if (marker === 0xD9 || marker === 0xDA) break; // EOI или SOS
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) continue;
    if (offset + 2 > bytes.length) break;

    const segLen = view.getUint16(offset, false);
    if (segLen < 2 || offset + segLen > bytes.length) break;
    const segEnd = offset + segLen;

    // APP0 JFIF
    if (marker === 0xE0 && segLen >= 16) {
      if (bytes[offset + 2] === 0x4A && bytes[offset + 3] === 0x46 &&
          bytes[offset + 4] === 0x49 && bytes[offset + 5] === 0x46 &&
          bytes[offset + 6] === 0x00) {
        const units = bytes[offset + 9];
        const xDens = view.getUint16(offset + 10, false);
        const yDens = view.getUint16(offset + 12, false);
        const dens = xDens > 0 ? xDens : yDens;
        if (units === 1 && dens >= 10 && dens <= 10000) {
          jfifResult = { dpi: Math.round(dens), source: 'JPEG JFIF' };
        } else if (units === 2 && dens >= 4 && dens <= 4000) {
          jfifResult = { dpi: Math.round(dens * 2.54), source: 'JPEG JFIF' };
        }
      }
    }

    // APP1 EXIF
    if (marker === 0xE1 && segLen >= 18) {
      if (bytes[offset + 2] === 0x45 && bytes[offset + 3] === 0x78 &&
          bytes[offset + 4] === 0x69 && bytes[offset + 5] === 0x66 &&
          bytes[offset + 6] === 0x00 && bytes[offset + 7] === 0x00) {
        const tiff = offset + 8;
        if (tiff + 8 <= segEnd) {
          const endianTag = view.getUint16(tiff, false);
          if (endianTag === 0x4949 || endianTag === 0x4D4D) {
            const le = endianTag === 0x4949;
            if (view.getUint16(tiff + 2, le) === 0x002A) {
              const ifd0Offset = view.getUint32(tiff + 4, le);
              const ifd0 = tiff + ifd0Offset;
              if (ifd0 + 2 <= segEnd) {
                const count = view.getUint16(ifd0, le);
                let xRes = 0;
                let yRes = 0;
                let resUnit = 2; // 2 = inches по стандарту EXIF
                for (let e = 0; e < count; e++) {
                  const ent = ifd0 + 2 + e * 12;
                  if (ent + 12 > segEnd) break;
                  const tag = view.getUint16(ent, le);
                  const type = view.getUint16(ent + 2, le);
                  if (tag === 0x0128) {
                    resUnit = view.getUint16(ent + 8, le);
                  } else if ((tag === 0x011A || tag === 0x011B) && type === 5) {
                    const valOff = tiff + view.getUint32(ent + 8, le);
                    if (valOff + 8 <= segEnd) {
                      const num = view.getUint32(valOff, le);
                      const den = view.getUint32(valOff + 4, le);
                      if (den > 0 && num > 0) {
                        if (tag === 0x011A) xRes = num / den;
                        else yRes = num / den;
                      }
                    }
                  }
                }
                const res = xRes || yRes;
                if (res > 0) {
                  const dpi = resUnit === 3 ? Math.round(res * 2.54) : Math.round(res);
                  if (dpi >= 10 && dpi <= 10000) {
                    exifResult = { dpi, source: 'JPEG EXIF' };
                  }
                }
              }
            }
          }
        }
      }
    }

    offset = segEnd;
  }

  return exifResult || jfifResult;
}

export function parseImageDpiFromArrayBuffer(buffer) {
  if (!buffer || buffer.byteLength < 8) return null;
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  return parsePngDpi(bytes, view) || parseJpegDpi(bytes, view) || null;
}

function roundArchitecturalScale(n) {
  if (!Number.isFinite(n) || n <= 1) return 1;
  for (let i = 0; i < STANDARD_SCALES.length; i++) {
    const std = STANDARD_SCALES[i];
    if (Math.abs(n - std) / std <= 0.045) return std;
  }
  return Math.max(1, Math.round(n));
}

/* --------------------------------------------------------------------------
   Computer Vision: Grayscale -> Otsu -> Морфология -> Flood-Fill -> Moore -> RDP
   -------------------------------------------------------------------------- */
function computeOtsuThreshold(gray) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sumTotal = 0;
  for (let t = 0; t < 256; t++) sumTotal += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumTotal - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > maxVar) {
      maxVar = v;
      threshold = t;
    }
  }
  return threshold;
}

function dilateBinaryMask(mask, w, h, radius) {
  if (radius <= 0) return new Uint8Array(mask);
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      let hit = 0;
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      for (let kx = x0; kx <= x1; kx++) {
        if (mask[rowOff + kx]) {
          hit = 1;
          break;
        }
      }
      tmp[rowOff + x] = hit;
    }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      let hit = 0;
      for (let ky = y0; ky <= y1; ky++) {
        if (tmp[ky * w + x]) {
          hit = 1;
          break;
        }
      }
      out[y * w + x] = hit;
    }
  }
  return out;
}

function floodFillInterior(wallsMask, w, h, seedX, seedY) {
  const sx = Math.max(0, Math.min(w - 1, Math.round(seedX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(seedY)));
  if (wallsMask[sy * w + sx]) return null;

  const visited = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  stack[sp++] = sy * w + sx;
  visited[sy * w + sx] = 1;
  let area = 0;
  let touchesBorder = false;

  while (sp > 0) {
    const idx = stack[--sp];
    const x = idx % w;
    const y = (idx - x) / w;
    area++;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesBorder = true;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && !wallsMask[n]) { visited[n] = 1; stack[sp++] = n; }
    }
    if (x < w - 1) {
      const n = idx + 1;
      if (!visited[n] && !wallsMask[n]) { visited[n] = 1; stack[sp++] = n; }
    }
    if (y > 0) {
      const n = idx - w;
      if (!visited[n] && !wallsMask[n]) { visited[n] = 1; stack[sp++] = n; }
    }
    if (y < h - 1) {
      const n = idx + w;
      if (!visited[n] && !wallsMask[n]) { visited[n] = 1; stack[sp++] = n; }
    }
  }
  return { mask: visited, area, touchesBorder };
}

function mooreNeighborTrace(mask, w, h) {
  let sx = -1;
  let sy = -1;
  outer: for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      if (mask[row + x]) {
        sx = x;
        sy = y;
        break outer;
      }
    }
  }
  if (sx < 0) return [];

  const dirs = [
    [-1, 0], [-1, -1], [0, -1], [1, -1],
    [1, 0], [1, 1], [0, 1], [-1, 1]
  ];
  const contour = [];
  let cx = sx;
  let cy = sy;
  let backDir = 0;
  let firstNx = -1;
  let firstNy = -1;
  const maxSteps = w * h * 2;

  for (let step = 0; step < maxSteps; step++) {
    contour.push({ x: cx, y: cy });
    let found = false;
    for (let k = 0; k < 8; k++) {
      const dIdx = (backDir + 1 + k) & 7;
      const nx = cx + dirs[dIdx][0];
      const ny = cy + dirs[dIdx][1];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && mask[ny * w + nx]) {
        if (step === 0) {
          firstNx = nx;
          firstNy = ny;
        } else if (cx === sx && cy === sy && nx === firstNx && ny === firstNy) {
          contour.pop();
          return contour;
        }
        cx = nx;
        cy = ny;
        backDir = (dIdx + 4) & 7;
        found = true;
        break;
      }
    }
    if (!found) break;
  }
  return contour;
}

function rdpOpen(pts, eps) {
  if (pts.length < 3) return pts;
  const start = pts[0];
  const end = pts[pts.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  let maxD = -1;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d = len < 1e-9
      ? Math.hypot(p.x - start.x, p.y - start.y)
      : Math.abs(dy * p.x - dx * p.y + end.x * start.y - end.y * start.x) / len;
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps) {
    const left = rdpOpen(pts.slice(0, idx + 1), eps);
    const right = rdpOpen(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [start, end];
}

function rdpClosed(pts, eps) {
  if (pts.length <= 3) return pts;
  const p0 = pts[0];
  let farIdx = 1;
  let maxD2 = -1;
  for (let i = 1; i < pts.length; i++) {
    const d2 = (pts[i].x - p0.x) ** 2 + (pts[i].y - p0.y) ** 2;
    if (d2 > maxD2) {
      maxD2 = d2;
      farIdx = i;
    }
  }
  const a = rdpOpen(pts.slice(0, farIdx + 1), eps);
  const b = rdpOpen(pts.slice(farIdx).concat([pts[0]]), eps);
  return a.slice(0, -1).concat(b.slice(0, -1));
}

function orthogonalizePolygon2D(pts, snapDeg = 9) {
  if (pts.length < 3) return pts;
  const n = pts.length;
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    const deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    const targets = [0, 45, 90, 135, 180, -180, -135, -90, -45];
    let snapped = deg;
    for (let t = 0; t < targets.length; t++) {
      if (Math.abs(deg - targets[t]) <= snapDeg) {
        snapped = targets[t];
        break;
      }
    }
    const rad = snapped * Math.PI / 180;
    lines.push({ p: mid, d: { x: Math.cos(rad), y: Math.sin(rad) } });
  }

  const res = [];
  for (let i = 0; i < n; i++) {
    const l1 = lines[(i - 1 + n) % n];
    const l2 = lines[i];
    const det = l1.d.x * l2.d.y - l1.d.y * l2.d.x;
    if (Math.abs(det) < 1e-4) {
      res.push({ ...pts[i] });
    } else {
      const dx = l2.p.x - l1.p.x;
      const dy = l2.p.y - l1.p.y;
      const t = (dx * l2.d.y - dy * l2.d.x) / det;
      const ix = l1.p.x + t * l1.d.x;
      const iy = l1.p.y + t * l1.d.y;
      if (Math.hypot(ix - pts[i].x, iy - pts[i].y) < 32) {
        res.push({ x: ix, y: iy });
      } else {
        res.push({ ...pts[i] });
      }
    }
  }
  return res;
}

/* --------------------------------------------------------------------------
   Главный класс модального редактора FloorplanImporterModal
   -------------------------------------------------------------------------- */


export class FloorplanImporterModal {
  constructor(options = {}) {
    this.onApply = typeof options.onApply === 'function' ? options.onApply : () => {};
    this.mode = 'edit'; // 'edit' | 'seed' | 'ruler' | 'screen'
    this.image = null;
    this.imageName = '';
    this.imgAnalysis = null; // { w, h, scale, gray, otsu }

    // Архитектурный масштаб 1 : N
    this.scaleMode = 'dpi'; // 'dpi' | 'sheet' | 'ruler'
    this.lastPhysicalScaleMode = 'dpi'; // 'dpi' | 'sheet'
    this.scaleDenom = 100;
    this.dpi = 96;
    this.detectedDpi = null;
    this.detectedDpiSource = '';
    this.sheetPreset = 'A4'; // 'A4' | 'A3' | 'A2' | 'A1' | 'custom'
    this.sheetOrientation = 'landscape'; // 'landscape' | 'portrait'
    this.sheetWidthMm = 297;
    this.metersPerPixel = (0.0254 / this.dpi) * this.scaleDenom;

    this.bgOpacity = 0.65;
    this.thresholdOffset = 0;
    this.closeRadius = 6;
    this.rdpEpsilon = 6;
    this.invertWalls = false;
    this.orthoSnap = true;
    this.gridSnap = true;
    this.unitMode = 'm'; // 'm' | 'mm'
    this.rulerUnit = 'm'; // 'm' | 'mm'
    this.roomHeight = 3.1;
    this.screenWallIndex = 0;

    // Вершины в экранных мировых метрах (x = глубина/вертикаль, z = ширина/горизонталь)
    this.vertices = [];
    this.selectedIndices = new Set();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this.draggingVertex = -1;
    this.dragStartWorld = null;
    this.dragStartVertices = null;
    this._dragUndoPending = null;
    this._dragDidMove = false;
    this.marquee = null; // { startX, startY, curX, curY, additive }
    this.panning = false;
    this.spaceDown = false;
    this.panStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.rulerPoints = [];
    this.rulerPixelDist = 0;
    this.seedPointImg = null;
    this.lastMaskPreview = null;

    // История Undo (минимум 20, используем 30 состояний)
    this.undoStack = [];
    this._noticeTimer = null;
    this._openAbortController = null;
    this._themeObserver = null;

    // Камера 2D canvas: (z_m, x_m) -> screen pixel
    this.cam = { x: 0, y: 0, pxPerMeter: 72 };

    this._buildDOM();
    this._bindStaticEvents();
    this.loadTemplate('lShape', { recordUndo: false });
    this._updateScaleUI();
    this._updateSelectionUI();
  }

  _buildDOM() {
    injectImporterStyles();
    const wrap = document.createElement('div');
    wrap.className = 'fp-modal-backdrop';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'fpModalTitle');

    wrap.innerHTML = `
      <div class="fp-modal-shell">
        <header class="fp-modal-header">
          <div class="fp-modal-title-wrap">
            <h2 id="fpModalTitle">Импорт плана помещения и редактор N стен</h2>
            <p>Загрузите чертёж (PNG/JPG/WebP или Ctrl+V), задайте масштаб 1:N или откалибруйте линейкой, отредактируйте вершины</p>
          </div>
          <div class="fp-header-tools">
            <label class="fp-btn fp-btn--accent" for="fpFileInput">
              <input type="file" id="fpFileInput" accept="image/*" hidden>
              Загрузить схему
            </label>
            <button type="button" class="fp-btn" id="fpFitViewBtn">По центру</button>
            <button type="button" class="fp-btn" id="fpCloseBtn" aria-label="Закрыть редактор">✕ Закрыть</button>
          </div>
        </header>

        <div class="fp-body">
          <div class="fp-canvas-stage" id="fpCanvasStage">
            <div class="fp-canvas-toolbar">
              <div class="fp-toolbar-left">
                <div class="fp-tool-group" role="toolbar" aria-label="Инструменты 2D-редактора">
                  <button type="button" class="fp-tool-btn is-active" data-fp-tool="edit" title="Рамка выделения, перетаскивание группы, клик по + на стене добавляет угол">✦ Редактор углов</button>
                  <button type="button" class="fp-tool-btn" data-fp-tool="seed" title="Кликните внутри комнаты на загруженной картинке для авто-захвата стен">⌖ Точка внутри</button>
                  <button type="button" class="fp-tool-btn" data-fp-tool="ruler" title="Укажите 2 точки на чертеже для калибровки масштаба">📏 Линейка</button>
                  <button type="button" class="fp-tool-btn" data-fp-tool="screen" title="Кликните по стене, на которой расположен экран / L-C-R">🎬 Экран</button>
                </div>

                <div class="fp-tool-group" role="group" aria-label="Выделение и отмена">
                  <span class="fp-sel-counter" id="fpSelCounter">Выбрано: 0</span>
                  <button type="button" class="fp-tool-btn fp-tool-btn--danger" id="fpDeleteSelectedBtn" disabled title="Удалить выбранные вершины (Del)">🗑 Удалить выбранные</button>
                  <button type="button" class="fp-tool-btn" id="fpUndoBtn" disabled title="Отменить последнее изменение (Ctrl+Z)">↺ Отменить</button>
                </div>
              </div>

              <div class="fp-toolbar-right">
                <div class="fp-tool-group">
                  <button type="button" class="fp-tool-btn" id="fpZoomInBtn" title="Приблизить" aria-label="Приблизить">+</button>
                  <button type="button" class="fp-tool-btn" id="fpZoomOutBtn" title="Отдалить" aria-label="Отдалить">−</button>
                  <button type="button" class="fp-tool-btn" id="fpUnitToggleBtn" title="Единицы размеров стен">м / мм</button>
                </div>
              </div>
            </div>

            <canvas class="fp-canvas" id="fpEditorCanvas"></canvas>
            <div class="fp-drop-hint">Отпустите изображение схемы (PNG / JPG / WebP)</div>
            <div class="fp-stage-notice" id="fpStageNotice" role="status" aria-live="polite"></div>

            <div class="fp-ruler-popover" id="fpRulerPopover">
              <span>Отрезок:</span>
              <input type="number" class="fp-input" id="fpRulerMetersInput" step="0.01" min="0.01" max="50000" value="4.00" style="width: 84px;" aria-label="Реальная длина отрезка">
              <select class="fp-input" id="fpRulerUnitSelect" aria-label="Единица измерения линейки" style="padding: 0.3rem 0.35rem;">
                <option value="m" selected>м</option>
                <option value="mm">мм</option>
              </select>
              <span class="fp-ruler-equiv" id="fpRulerEquiv">≈ 1 : 100</span>
              <button type="button" class="fp-btn fp-btn--primary" id="fpRulerApplyBtn">Откалибровать</button>
              <button type="button" class="fp-btn fp-btn--accent" id="fpRulerRoundApplyBtn">Как 1 : 100</button>
              <button type="button" class="fp-btn" id="fpRulerCancelBtn">Отмена</button>
            </div>
          </div>

          <aside class="fp-sidebar">
            <div class="fp-card">
              <div class="fp-card-title"><span>1. Распознавание схемы (CV)</span></div>
              <div class="fp-row">
                <button type="button" class="fp-btn fp-btn--accent" id="fpAutoDetectBtn">Автопоиск контура</button>
                <button type="button" class="fp-btn" id="fpClearBgBtn">Убрать картинку</button>
              </div>
              <div class="fp-slider-row">
                <div class="fp-slider-head"><span>Прозрачность подложки</span><span id="fpOpacityVal">65%</span></div>
                <input type="range" id="fpBgOpacity" min="0" max="100" step="5" value="65">
              </div>
              <div class="fp-slider-row">
                <div class="fp-slider-head"><span>Порог контраста (Otsu)</span><span id="fpThreshVal">0</span></div>
                <input type="range" id="fpThreshOffset" min="-80" max="80" step="2" value="0">
              </div>
              <div class="fp-slider-row">
                <div class="fp-slider-head"><span>Зашивка проёмов (двери/окна)</span><span id="fpCloseVal">6 px</span></div>
                <input type="range" id="fpCloseRadius" min="0" max="14" step="1" value="6">
              </div>
              <div class="fp-slider-row">
                <div class="fp-slider-head"><span>Детализация углов (RDP ε)</span><span id="fpEpsVal">6 px</span></div>
                <input type="range" id="fpRdpEps" min="2" max="24" step="1" value="6">
              </div>
              <label class="fp-check-row">
                <span>Инвертировать (тёмный фон схемы)</span>
                <input type="checkbox" id="fpInvertCheck">
              </label>
              <label class="fp-check-row">
                <span>Привязка углов к 90° / 45°</span>
                <input type="checkbox" id="fpOrthoCheck" checked>
              </label>
            </div>

            <div class="fp-card">
              <div class="fp-card-title">
                <span>2. Архитектурный масштаб (1 : N)</span>
                <span id="fpScaleBadge" style="color: var(--accent-primary, #22d3ee);">1 : 100</span>
              </div>

              <div class="fp-seg-group" role="tablist" aria-label="Режим расчёта масштаба">
                <button type="button" class="fp-seg-btn is-active" data-fp-scale-mode="dpi" role="tab" aria-selected="true">DPI</button>
                <button type="button" class="fp-seg-btn" data-fp-scale-mode="sheet" role="tab" aria-selected="false">Лист A4–A1</button>
                <button type="button" class="fp-seg-btn" data-fp-scale-mode="ruler" role="tab" aria-selected="false">Линейка</button>
              </div>

              <div class="fp-scale-input-row">
                <label for="fpScaleDenomInput">Масштаб 1 :</label>
                <input type="number" class="fp-input" id="fpScaleDenomInput" min="1" max="5000" step="1" value="100" style="width: 82px;">
                <span class="fp-meta-note" id="fpScaleModeHint" style="margin-left: auto;">по DPI</span>
              </div>

              <div class="fp-scale-presets" role="group" aria-label="Пресеты масштаба 1 к N">
                <button type="button" class="fp-mini-pill" data-fp-scale-n="25">1:25</button>
                <button type="button" class="fp-mini-pill" data-fp-scale-n="50">1:50</button>
                <button type="button" class="fp-mini-pill" data-fp-scale-n="75">1:75</button>
                <button type="button" class="fp-mini-pill is-active" data-fp-scale-n="100">1:100</button>
                <button type="button" class="fp-mini-pill" data-fp-scale-n="150">1:150</button>
                <button type="button" class="fp-mini-pill" data-fp-scale-n="200">1:200</button>
              </div>

              <!-- Подраздел DPI -->
              <div class="fp-scale-pane" id="fpScaleDpiPane">
                <div class="fp-scale-input-row">
                  <label for="fpDpiInput">DPI:</label>
                  <input type="number" class="fp-input" id="fpDpiInput" min="10" max="2400" step="1" value="96" style="width: 76px;">
                  <div class="fp-dpi-presets" style="flex: 1;">
                    <button type="button" class="fp-mini-pill" data-fp-dpi="72">72</button>
                    <button type="button" class="fp-mini-pill is-active" data-fp-dpi="96">96</button>
                    <button type="button" class="fp-mini-pill" data-fp-dpi="150">150</button>
                    <button type="button" class="fp-mini-pill" data-fp-dpi="300">300</button>
                  </div>
                </div>
                <div class="fp-meta-note" id="fpDpiMetaInfo">DPI по умолчанию: 96 (загрузите PNG/JPG для авточтения)</div>
              </div>

              <!-- Подраздел Лист A4-A1 -->
              <div class="fp-scale-pane" id="fpScaleSheetPane" hidden>
                <div class="fp-sheet-presets" role="group" aria-label="Формат листа чертежа">
                  <button type="button" class="fp-mini-pill is-active" data-fp-sheet="A4">A4</button>
                  <button type="button" class="fp-mini-pill" data-fp-sheet="A3">A3</button>
                  <button type="button" class="fp-mini-pill" data-fp-sheet="A2">A2</button>
                  <button type="button" class="fp-mini-pill" data-fp-sheet="A1">A1</button>
                  <button type="button" class="fp-mini-pill" data-fp-sheet="custom">Свой</button>
                </div>
                <div class="fp-scale-input-row">
                  <label for="fpSheetWidthInput">Ширина (мм):</label>
                  <input type="number" class="fp-input" id="fpSheetWidthInput" min="50" max="5000" step="1" value="297" style="width: 78px;">
                  <button type="button" class="fp-btn" id="fpSheetOrientBtn" style="padding: 0.28rem 0.5rem; font-size: 0.7rem; margin-left: auto;">Альбом.</button>
                </div>
                <div class="fp-meta-note" id="fpSheetMetaInfo">Лист A4 (297 мм) • загрузка картинки подставит ширину в px</div>
              </div>

              <!-- Подраздел Линейка -->
              <div class="fp-scale-pane" id="fpScaleRulerPane" hidden>
                <div class="fp-meta-note" id="fpRulerSummaryInfo">Укажите 2 точки инструментом «Линейка» на чертеже для вычисления масштаба.</div>
                <div class="fp-row">
                  <button type="button" class="fp-btn fp-btn--accent" id="fpStartRulerBtn">📏 Взять 2 точки</button>
                  <button type="button" class="fp-btn" id="fpApplyRoundedScaleBtn" disabled>Применить 1 : 100</button>
                </div>
              </div>

              <div class="fp-scale-readout" id="fpScaleReadout">
                <span id="fpPxPerMmText">1 px = 2.65 мм</span>
                <span id="fpRoomDimsText">Зал: 7.20 × 5.20 м</span>
              </div>
              <div class="fp-scale-warn" id="fpScaleWarn" role="status" aria-live="polite"></div>
            </div>

            <div class="fp-card">
              <div class="fp-card-title"><span>3. Шаблоны залов и сетка</span></div>
              <div class="fp-row">
                <button type="button" class="fp-btn" data-fp-tpl="lShape">Г-образная</button>
                <button type="button" class="fp-btn" data-fp-tpl="tShape">Т-образная</button>
                <button type="button" class="fp-btn" data-fp-tpl="trapezoid">Трапеция</button>
                <button type="button" class="fp-btn" data-fp-tpl="bayWindow">Эркер / Скос</button>
              </div>
              <label class="fp-check-row">
                <span>Привязка вершин к сетке 0.05 м</span>
                <input type="checkbox" id="fpGridSnapCheck" checked>
              </label>
              <div class="fp-slider-row">
                <div class="fp-slider-head"><span>Высота потолка (H)</span><span id="fpHeightVal">3.10 м</span></div>
                <input type="range" id="fpHeightRange" min="2.3" max="5.5" step="0.05" value="3.1">
              </div>
            </div>

            <div class="fp-card">
              <div class="fp-card-title"><span>4. Параметры полигона</span><span id="fpWallCountBadge">6 стен</span></div>
              <div class="fp-stats-grid">
                <div class="fp-stat-box"><span>Площадь</span><strong id="fpStatArea">0.0 м²</strong></div>
                <div class="fp-stat-box"><span>Периметр</span><strong id="fpStatPerim">0.0 м</strong></div>
                <div class="fp-stat-box"><span>Объём V</span><strong id="fpStatVol">0.0 м³</strong></div>
              </div>
              <div class="fp-status-pill is-ok" id="fpValidBadge">Контур валиден • Стена экрана #1</div>
            </div>
          </aside>
        </div>

        <footer class="fp-modal-footer">
          <div class="fp-help-hint">
            Совет: ЛКМ на пустом месте — рамка выделения (Shift добавляет); Shift/Ctrl+клик — выбор точек; Del — удалить; Ctrl+Z — отмена; Пробел/Alt+ЛКМ или СКМ — панорама.
          </div>
          <div style="display: flex; gap: 0.5rem;">
            <button type="button" class="fp-btn" id="fpCancelBtn">Отмена</button>
            <button type="button" class="fp-btn fp-btn--primary" id="fpApplyBtn">Применить геометрию в 3D-симулятор</button>
          </div>
        </footer>
      </div>
    `;

    document.body.appendChild(wrap);
    this.el = wrap;
    this.canvas = wrap.querySelector('#fpEditorCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.stage = wrap.querySelector('#fpCanvasStage');
  }

  _bindStaticEvents() {
    const q = sel => this.el.querySelector(sel);

    q('#fpCloseBtn').addEventListener('click', () => this.close());
    q('#fpCancelBtn').addEventListener('click', () => this.close());
    q('#fpApplyBtn').addEventListener('click', () => this.applyToSimulator());
    q('#fpFitViewBtn').addEventListener('click', () => this.fitView());
    q('#fpZoomInBtn').addEventListener('click', () => this._zoomBy(1.22));
    q('#fpZoomOutBtn').addEventListener('click', () => this._zoomBy(0.82));
    q('#fpUnitToggleBtn').addEventListener('click', () => {
      this.unitMode = this.unitMode === 'm' ? 'mm' : 'm';
      this.render();
    });

    q('#fpDeleteSelectedBtn').addEventListener('click', () => this.deleteSelectedVertices());
    q('#fpUndoBtn').addEventListener('click', () => this.undo());

    this.el.querySelectorAll('[data-fp-tool]').forEach(btn => {
      btn.addEventListener('click', () => this.setTool(btn.dataset.fpTool));
    });

    this.el.querySelectorAll('[data-fp-tpl]').forEach(btn => {
      btn.addEventListener('click', () => this.loadTemplate(btn.dataset.fpTpl));
    });

    q('#fpFileInput').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) this.loadImageFile(f);
      e.target.value = '';
    });

    // Drag & Drop схемы
    this.stage.addEventListener('dragover', e => {
      e.preventDefault();
      this.stage.classList.add('is-dragover');
    });
    this.stage.addEventListener('dragleave', () => this.stage.classList.remove('is-dragover'));
    this.stage.addEventListener('drop', e => {
      e.preventDefault();
      this.stage.classList.remove('is-dragover');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && f.type.startsWith('image/')) this.loadImageFile(f);
    });

    // CV-слайдеры
    q('#fpBgOpacity').addEventListener('input', e => {
      this.bgOpacity = Number(e.target.value) / 100;
      q('#fpOpacityVal').textContent = `${e.target.value}%`;
      this.render();
    });
    q('#fpThreshOffset').addEventListener('input', e => {
      this.thresholdOffset = Number(e.target.value);
      q('#fpThreshVal').textContent = `${e.target.value}`;
      this._rerunIfSeeded();
    });
    q('#fpCloseRadius').addEventListener('input', e => {
      this.closeRadius = Number(e.target.value);
      q('#fpCloseVal').textContent = `${e.target.value} px`;
      this._rerunIfSeeded();
    });
    q('#fpRdpEps').addEventListener('input', e => {
      this.rdpEpsilon = Number(e.target.value);
      q('#fpEpsVal').textContent = `${e.target.value} px`;
      this._rerunIfSeeded();
    });
    q('#fpInvertCheck').addEventListener('change', e => {
      this.invertWalls = e.target.checked;
      this._rerunIfSeeded();
    });
    q('#fpOrthoCheck').addEventListener('change', e => {
      this.orthoSnap = e.target.checked;
      this._rerunIfSeeded();
    });
    q('#fpGridSnapCheck').addEventListener('change', e => {
      this.gridSnap = e.target.checked;
    });
    q('#fpHeightRange').addEventListener('input', e => {
      this.roomHeight = Number(e.target.value);
      q('#fpHeightVal').textContent = `${this.roomHeight.toFixed(2)} м`;
      this._updateStats();
    });

    q('#fpAutoDetectBtn').addEventListener('click', () => this.autoDetectContour());
    q('#fpClearBgBtn').addEventListener('click', () => {
      this.image = null;
      this.imgAnalysis = null;
      this.seedPointImg = null;
      this.lastMaskPreview = null;
      this.detectedDpi = null;
      this.detectedDpiSource = '';
      this._updateScaleUI();
      this.render();
    });

    // Масштаб 1 : N — режим расчёта
    this.el.querySelectorAll('[data-fp-scale-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.fpScaleMode;
        if (nextMode === 'ruler') {
          this.scaleMode = 'ruler';
          this.setTool('ruler');
        } else {
          this.scaleMode = nextMode;
          this.lastPhysicalScaleMode = nextMode;
          this._recalculateScaleFromParams();
        }
        this._updateScaleUI();
      });
    });

    // Ввод знаменателя N (1 : N)
    const scaleDenomInput = q('#fpScaleDenomInput');
    scaleDenomInput.addEventListener('input', () => {
      const val = parseFloat(scaleDenomInput.value);
      if (Number.isFinite(val) && val >= 1 && val <= 5000) {
        this.scaleDenom = val;
        if (this.scaleMode === 'ruler') {
          this.scaleMode = this.lastPhysicalScaleMode;
        }
        this._recalculateScaleFromParams();
      }
    });
    scaleDenomInput.addEventListener('blur', () => {
      const val = parseFloat(scaleDenomInput.value);
      this.scaleDenom = Number.isFinite(val) ? Math.max(1, Math.min(5000, val)) : 100;
      scaleDenomInput.value = String(this.scaleDenom);
      this._recalculateScaleFromParams();
    });

    // Пресеты 1 : N
    this.el.querySelectorAll('[data-fp-scale-n]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.scaleDenom = Number(btn.dataset.fpScaleN);
        if (this.scaleMode === 'ruler') {
          this.scaleMode = this.lastPhysicalScaleMode;
        }
        this._recalculateScaleFromParams();
      });
    });

    // Ввод DPI и пресеты DPI
    const dpiInput = q('#fpDpiInput');
    dpiInput.addEventListener('input', () => {
      const val = parseFloat(dpiInput.value);
      if (Number.isFinite(val) && val >= 10 && val <= 2400) {
        this.dpi = val;
        this.scaleMode = 'dpi';
        this.lastPhysicalScaleMode = 'dpi';
        this._recalculateScaleFromParams();
      }
    });
    dpiInput.addEventListener('blur', () => {
      const val = parseFloat(dpiInput.value);
      this.dpi = Number.isFinite(val) ? Math.max(10, Math.min(2400, Math.round(val))) : 96;
      dpiInput.value = String(this.dpi);
      this._recalculateScaleFromParams();
    });
    this.el.querySelectorAll('[data-fp-dpi]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.dpi = Number(btn.dataset.fpDpi);
        this.scaleMode = 'dpi';
        this.lastPhysicalScaleMode = 'dpi';
        this._recalculateScaleFromParams();
      });
    });

    // Формат листа A4–A1 и ширина чертежа
    this.el.querySelectorAll('[data-fp-sheet]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sheetPreset = btn.dataset.fpSheet;
        this.scaleMode = 'sheet';
        this.lastPhysicalScaleMode = 'sheet';
        if (this.sheetPreset !== 'custom' && SHEET_FORMATS_MM[this.sheetPreset]) {
          const fmt = SHEET_FORMATS_MM[this.sheetPreset];
          this.sheetWidthMm = this.sheetOrientation === 'landscape' ? fmt.long : fmt.short;
        }
        this._recalculateScaleFromParams();
      });
    });
    q('#fpSheetOrientBtn').addEventListener('click', () => {
      this.sheetOrientation = this.sheetOrientation === 'landscape' ? 'portrait' : 'landscape';
      if (this.sheetPreset !== 'custom' && SHEET_FORMATS_MM[this.sheetPreset]) {
        const fmt = SHEET_FORMATS_MM[this.sheetPreset];
        this.sheetWidthMm = this.sheetOrientation === 'landscape' ? fmt.long : fmt.short;
      }
      this.scaleMode = 'sheet';
      this.lastPhysicalScaleMode = 'sheet';
      this._recalculateScaleFromParams();
    });
    const sheetWidthInput = q('#fpSheetWidthInput');
    sheetWidthInput.addEventListener('input', () => {
      const val = parseFloat(sheetWidthInput.value);
      if (Number.isFinite(val) && val >= 50 && val <= 5000) {
        this.sheetWidthMm = val;
        this.sheetPreset = 'custom';
        this.scaleMode = 'sheet';
        this.lastPhysicalScaleMode = 'sheet';
        this._recalculateScaleFromParams();
      }
    });
    sheetWidthInput.addEventListener('blur', () => {
      const val = parseFloat(sheetWidthInput.value);
      this.sheetWidthMm = Number.isFinite(val) ? Math.max(50, Math.min(5000, Math.round(val))) : 297;
      sheetWidthInput.value = String(this.sheetWidthMm);
      this._recalculateScaleFromParams();
    });

    q('#fpStartRulerBtn').addEventListener('click', () => this.setTool('ruler'));
    q('#fpApplyRoundedScaleBtn').addEventListener('click', () => {
      const roundedN = roundArchitecturalScale(this.scaleDenom);
      this.scaleDenom = roundedN;
      this.scaleMode = this.lastPhysicalScaleMode;
      this._recalculateScaleFromParams();
      this._showNotice(`Применён архитектурный масштаб 1 : ${roundedN}`);
    });

    // Калибровка линейкой + расчёт эквивалента 1 : N
    q('#fpRulerMetersInput').addEventListener('input', () => this._updateRulerPopoverEquiv());
    q('#fpRulerUnitSelect').addEventListener('change', () => {
      const newUnit = q('#fpRulerUnitSelect').value;
      const input = q('#fpRulerMetersInput');
      const val = parseFloat(input.value);
      if (Number.isFinite(val) && val > 0) {
        if (newUnit === 'mm' && this.rulerUnit === 'm') {
          input.value = String(Math.round(val * 1000));
          input.step = '1';
        } else if (newUnit === 'm' && this.rulerUnit === 'mm') {
          input.value = (val / 1000).toFixed(2);
          input.step = '0.01';
        }
      }
      this.rulerUnit = newUnit;
      this._updateRulerPopoverEquiv();
    });

    q('#fpRulerApplyBtn').addEventListener('click', () => {
      const meters = this._getRulerInputMeters();
      if (!Number.isFinite(meters) || meters <= 0.01 || this.rulerPixelDist < 3) return;
      const newScale = meters / this.rulerPixelDist;
      const equivN = newScale / this._getBaseMetersPerPixel1to1();
      this.scaleMode = 'ruler';
      this.scaleDenom = Number(Math.max(1, equivN).toFixed(1));
      this._applyMetersPerPixel(newScale, { rescaleVertices: true, preserveView: false });
      this.rulerPoints = [];
      q('#fpRulerPopover').classList.remove('is-open');
      this.setTool('edit');
      this.fitView();
      this._showNotice(`Масштаб откалиброван линейкой (≈ 1 : ${this.scaleDenom})`);
    });

    q('#fpRulerRoundApplyBtn').addEventListener('click', () => {
      const meters = this._getRulerInputMeters();
      if (!Number.isFinite(meters) || meters <= 0.01 || this.rulerPixelDist < 3) return;
      const candidateScale = meters / this.rulerPixelDist;
      const equivN = candidateScale / this._getBaseMetersPerPixel1to1();
      const roundedN = roundArchitecturalScale(equivN);
      this.scaleDenom = roundedN;
      this.scaleMode = this.lastPhysicalScaleMode;
      const newScale = this._getBaseMetersPerPixel1to1() * roundedN;
      this._applyMetersPerPixel(newScale, { rescaleVertices: true, preserveView: false });
      this.rulerPoints = [];
      q('#fpRulerPopover').classList.remove('is-open');
      this.setTool('edit');
      this.fitView();
      this._showNotice(`Применён округлённый масштаб 1 : ${roundedN}`);
    });

    q('#fpRulerCancelBtn').addEventListener('click', () => {
      this.rulerPoints = [];
      q('#fpRulerPopover').classList.remove('is-open');
      this.render();
    });

    // События непосредственно на Canvas
    this.canvas.addEventListener('pointerdown', e => this._onPointerDown(e));
    this.canvas.addEventListener('wheel', e => this._onWheel(e), { passive: false });
    this.canvas.addEventListener('contextmenu', e => this._onContextMenu(e));
  }

  _attachOpenListeners() {
    this._detachOpenListeners();
    const ac = new AbortController();
    this._openAbortController = ac;
    const { signal } = ac;

    window.addEventListener('paste', e => {
      if (!this.el.classList.contains('is-open')) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) this.loadImageFile(blob);
          break;
        }
      }
    }, { signal });

    window.addEventListener('keydown', e => {
      if (!this.el.classList.contains('is-open')) return;
      const inputFocused = this._isInputFocused();

      if (e.key === 'Escape') {
        if (this.marquee) {
          this.marquee = null;
          this.render();
          return;
        }
        if (this.el.querySelector('#fpRulerPopover').classList.contains('is-open') || this.rulerPoints.length > 0) {
          this.rulerPoints = [];
          this.el.querySelector('#fpRulerPopover').classList.remove('is-open');
          this.render();
          return;
        }
        if (this.selectedIndices.size > 0) {
          this.selectedIndices.clear();
          this.selectedVertex = -1;
          this._updateSelectionUI();
          this.render();
          return;
        }
        this.close();
        return;
      }

      if (inputFocused) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!this.spaceDown) {
          this.spaceDown = true;
          this.canvas.style.cursor = 'grab';
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        this.undo();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.selectedIndices.size > 0) {
          e.preventDefault();
          this.deleteSelectedVertices();
        }
      }
    }, { signal });

    window.addEventListener('keyup', e => {
      if (e.code === 'Space') {
        this.spaceDown = false;
        this._syncCursor();
      }
    }, { signal });

    window.addEventListener('blur', () => {
      this.spaceDown = false;
      this.panning = false;
      this.marquee = null;
      this.draggingVertex = -1;
      this._dragUndoPending = null;
      this._dragDidMove = false;
      this._syncCursor();
      this.render();
    }, { signal });

    window.addEventListener('pointermove', e => this._onPointerMove(e), { signal });
    window.addEventListener('pointerup', e => this._onPointerUp(e), { signal });
    window.addEventListener('resize', () => {
      if (this.el.classList.contains('is-open')) this._resizeCanvas();
    }, { signal });

    if (typeof MutationObserver !== 'undefined') {
      this._themeObserver = new MutationObserver(() => {
        if (this.el.classList.contains('is-open')) this.render();
      });
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
  }

  _detachOpenListeners() {
    if (this._openAbortController) {
      this._openAbortController.abort();
      this._openAbortController = null;
    }
    if (this._themeObserver) {
      this._themeObserver.disconnect();
      this._themeObserver = null;
    }
  }

  _isInputFocused() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }


  open(initialState = null) {
    if (initialState) {
      if (Number.isFinite(initialState.H)) {
        this.roomHeight = initialState.H;
        const hr = this.el.querySelector('#fpHeightRange');
        hr.value = String(this.roomHeight);
        this.el.querySelector('#fpHeightVal').textContent = `${this.roomHeight.toFixed(2)} м`;
      }
      if (Array.isArray(initialState.polygon) && initialState.polygon.length >= 3) {
        this.vertices = initialState.polygon.map(p => ({ x: Number(p.x), z: Number(p.z) }));
        this.screenWallIndex = Math.max(0, Math.min(this.vertices.length - 1, initialState.screenWallIndex || 0));
        this.selectedIndices.clear();
        this.selectedVertex = -1;
        this.undoStack = [];
      }
    }
    this.el.classList.add('is-open');
    this._attachOpenListeners();
    requestAnimationFrame(() => {
      this._resizeCanvas();
      this.fitView();
      this._updateStats();
      this._updateScaleUI();
      this._updateSelectionUI();
      this.render();
    });
  }

  close() {
    this._detachOpenListeners();
    this.panning = false;
    this.spaceDown = false;
    this.marquee = null;
    this.draggingVertex = -1;
    this._dragUndoPending = null;
    this._dragDidMove = false;
    clearTimeout(this._noticeTimer);
    const notice = this.el.querySelector('#fpStageNotice');
    if (notice) notice.classList.remove('is-open');
    this.el.classList.remove('is-open');
  }

  destroy() {
    this.close();
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
  }

  setTool(tool) {
    this.mode = tool;
    this.el.querySelectorAll('[data-fp-tool]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.fpTool === tool);
    });
    if (tool !== 'ruler') {
      this.rulerPoints = [];
      this.el.querySelector('#fpRulerPopover').classList.remove('is-open');
    }
    this.marquee = null;
    this._syncCursor();
    this.render();
  }

  _syncCursor() {
    if (this.spaceDown || this.panning) {
      this.canvas.style.cursor = 'grab';
    } else if (this.mode === 'edit') {
      this.canvas.style.cursor = this.hoverVertex >= 0 ? 'grab' : (this.hoverEdge >= 0 ? 'copy' : 'default');
    } else if (this.mode === 'screen') {
      this.canvas.style.cursor = this.hoverEdge >= 0 ? 'pointer' : 'crosshair';
    } else {
      this.canvas.style.cursor = 'crosshair';
    }
  }

  loadTemplate(key, options = {}) {
    if (options.recordUndo !== false && this.vertices.length >= 3) {
      this._pushUndo();
    }
    const tpl = COMPLEX_ROOM_TEMPLATES[key] || COMPLEX_ROOM_TEMPLATES.lShape;
    this.vertices = tpl.points.map(p => ({ ...p }));
    this.screenWallIndex = tpl.screenWallIndex || 0;
    this.selectedIndices.clear();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this.fitView();
    this.render();
  }

  /* ------------------------------------------------------------------------
     История Undo и групповое выделение / удаление вершин
     ------------------------------------------------------------------------ */
  _createSnapshot() {
    return {
      vertices: this.vertices.map(v => ({ x: v.x, z: v.z })),
      screenWallIndex: this.screenWallIndex,
      selectedIndices: Array.from(this.selectedIndices)
    };
  }

  _pushUndoSnapshot(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.vertices) || snapshot.vertices.length < 3) return;
    this.undoStack.push(snapshot);
    if (this.undoStack.length > MAX_UNDO_HISTORY) {
      this.undoStack.shift();
    }
    this._updateSelectionUI();
  }

  _pushUndo() {
    this._pushUndoSnapshot(this._createSnapshot());
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const prev = this.undoStack.pop();
    this.vertices = prev.vertices.map(v => ({ x: v.x, z: v.z }));
    this.screenWallIndex = Math.max(0, Math.min(this.vertices.length - 1, prev.screenWallIndex || 0));
    this.selectedIndices = new Set(
      (prev.selectedIndices || []).filter(i => i >= 0 && i < this.vertices.length)
    );
    this.selectedVertex = this.selectedIndices.size > 0
      ? Array.from(this.selectedIndices)[this.selectedIndices.size - 1]
      : -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this.render();
    this._showNotice('Последнее изменение отменено (Undo)');
  }

  _showNotice(message, variant = 'warn') {
    const notice = this.el.querySelector('#fpStageNotice');
    if (!notice) return;
    notice.textContent = message;
    notice.classList.toggle('is-danger', variant === 'danger');
    notice.classList.add('is-open');
    clearTimeout(this._noticeTimer);
    this._noticeTimer = setTimeout(() => {
      notice.classList.remove('is-open');
    }, 3600);
  }

  _updateSelectionUI() {
    const count = this.selectedIndices.size;
    const counter = this.el.querySelector('#fpSelCounter');
    const delBtn = this.el.querySelector('#fpDeleteSelectedBtn');
    const undoBtn = this.el.querySelector('#fpUndoBtn');
    if (counter) {
      counter.textContent = `Выбрано: ${count}`;
      counter.classList.toggle('has-sel', count > 0);
    }
    if (delBtn) {
      delBtn.disabled = count === 0;
    }
    if (undoBtn) {
      undoBtn.disabled = this.undoStack.length === 0;
    }
  }

  _remapScreenWallIndexAfterDeletion(oldLen, oldScreenIdx, deletedSet, oldToNew) {
    if (oldLen <= 0 || oldScreenIdx < 0 || oldScreenIdx >= oldLen) return 0;
    if (!deletedSet.has(oldScreenIdx) && oldToNew[oldScreenIdx] !== undefined) {
      return oldToNew[oldScreenIdx];
    }
    // Если стартовая вершина стены экрана удалена — ищем ближайшую выжившую вершину перед ней
    for (let step = 1; step < oldLen; step++) {
      const candidate = (oldScreenIdx - step + oldLen) % oldLen;
      if (!deletedSet.has(candidate) && oldToNew[candidate] !== undefined) {
        return oldToNew[candidate];
      }
    }
    return 0;
  }

  deleteSelectedVertices() {
    const delCount = this.selectedIndices.size;
    if (delCount === 0) return;

    const oldLen = this.vertices.length;
    if (oldLen - delCount < 3) {
      this._showNotice('Нельзя удалить: в помещении должно остаться минимум 3 стены', 'danger');
      return;
    }

    this._pushUndo();

    const oldToNew = new Array(oldLen);
    const nextVertices = [];
    for (let i = 0; i < oldLen; i++) {
      if (!this.selectedIndices.has(i)) {
        oldToNew[i] = nextVertices.length;
        nextVertices.push(this.vertices[i]);
      }
    }

    this.screenWallIndex = this._remapScreenWallIndexAfterDeletion(
      oldLen,
      this.screenWallIndex,
      this.selectedIndices,
      oldToNew
    );
    this.vertices = nextVertices;
    this.selectedIndices.clear();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;

    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this.render();
    this._showNotice(`Удалено вершин: ${delCount}`);
  }

  _deleteVertex(idx) {
    if (idx < 0 || idx >= this.vertices.length) return;
    if (this.vertices.length <= 3) {
      this._showNotice('Нельзя удалить: в помещении должно остаться минимум 3 стены', 'danger');
      return;
    }
    this._pushUndo();
    const oldLen = this.vertices.length;
    const delSet = new Set([idx]);
    const oldToNew = new Array(oldLen);
    const nextVertices = [];
    for (let i = 0; i < oldLen; i++) {
      if (i !== idx) {
        oldToNew[i] = nextVertices.length;
        nextVertices.push(this.vertices[i]);
      }
    }
    this.screenWallIndex = this._remapScreenWallIndexAfterDeletion(oldLen, this.screenWallIndex, delSet, oldToNew);
    this.vertices = nextVertices;

    const nextSelected = new Set();
    this.selectedIndices.forEach(s => {
      if (s !== idx && oldToNew[s] !== undefined) nextSelected.add(oldToNew[s]);
    });
    this.selectedIndices = nextSelected;
    this.selectedVertex = nextSelected.size > 0 ? Array.from(nextSelected)[nextSelected.size - 1] : -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;

    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this.render();
  }

  /* ------------------------------------------------------------------------
     Архитектурный масштаб 1 : N (DPI / Лист A4–A1 / Линейка)
     ------------------------------------------------------------------------ */
  _getBaseMetersPerPixel1to1(forMode = null) {
    const mode = forMode || (this.scaleMode === 'ruler' ? this.lastPhysicalScaleMode : this.scaleMode);
    if (mode === 'sheet') {
      const imgPx = this.image && this.image.width > 0 ? this.image.width : 1600;
      return (this.sheetWidthMm / 1000) / imgPx;
    }
    return 0.0254 / Math.max(10, this.dpi);
  }

  _recalculateScaleFromParams() {
    const baseMpp = this._getBaseMetersPerPixel1to1();
    const newMpp = baseMpp * Math.max(1, this.scaleDenom);
    this._applyMetersPerPixel(newMpp, { rescaleVertices: true, preserveView: true });
  }

  _applyMetersPerPixel(newMpp, options = {}) {
    if (!Number.isFinite(newMpp) || newMpp <= 1e-6 || newMpp >= 1.0) return;
    const oldMpp = this.metersPerPixel;
    const ratio = newMpp / oldMpp;
    this.metersPerPixel = newMpp;

    if (options.rescaleVertices !== false && Math.abs(ratio - 1) > 1e-7) {
      this.vertices = this.vertices.map(v => ({
        x: Number((v.x * ratio).toFixed(6)),
        z: Number((v.z * ratio).toFixed(6))
      }));
      if (this.rulerPoints.length > 0) {
        this.rulerPoints = this.rulerPoints.map(p => ({
          x: p.x * ratio,
          z: p.z * ratio
        }));
      }
      this.undoStack.forEach(entry => {
        entry.vertices = entry.vertices.map(v => ({
          x: Number((v.x * ratio).toFixed(6)),
          z: Number((v.z * ratio).toFixed(6))
        }));
      });
      if (options.preserveView !== false) {
        this.cam.x *= ratio;
        this.cam.y *= ratio;
        this.cam.pxPerMeter = Math.max(4, Math.min(800, this.cam.pxPerMeter / ratio));
      }
    }

    this._updateStats();
    this._updateScaleUI();
    this.render();
  }

  _getRulerInputMeters() {
    const raw = parseFloat(this.el.querySelector('#fpRulerMetersInput').value);
    if (!Number.isFinite(raw) || raw <= 0) return NaN;
    return this.rulerUnit === 'mm' ? raw / 1000 : raw;
  }

  _updateRulerPopoverEquiv() {
    const meters = this._getRulerInputMeters();
    const equivEl = this.el.querySelector('#fpRulerEquiv');
    const roundBtn = this.el.querySelector('#fpRulerRoundApplyBtn');
    if (!Number.isFinite(meters) || meters <= 0.005 || this.rulerPixelDist < 3) {
      equivEl.textContent = '≈ 1 : —';
      roundBtn.disabled = true;
      return;
    }
    const candidateScale = meters / this.rulerPixelDist;
    const base1to1 = this._getBaseMetersPerPixel1to1();
    const equivN = Math.max(1, candidateScale / base1to1);
    const roundedN = roundArchitecturalScale(equivN);
    const refText = this.lastPhysicalScaleMode === 'sheet'
      ? `лист ${this.sheetWidthMm} мм`
      : `${Math.round(this.dpi)} DPI`;
    equivEl.textContent = `≈ 1 : ${equivN >= 10 ? equivN.toFixed(1) : equivN.toFixed(2)} (${refText})`;
    roundBtn.textContent = `Как 1 : ${roundedN}`;
    roundBtn.disabled = false;
  }

  _updateScaleUI() {
    const q = sel => this.el.querySelector(sel);
    const roundedDisplayN = Number.isInteger(this.scaleDenom) ? String(this.scaleDenom) : this.scaleDenom.toFixed(1);
    q('#fpScaleBadge').textContent = `1 : ${roundedDisplayN}`;

    this.el.querySelectorAll('[data-fp-scale-mode]').forEach(btn => {
      const active = btn.dataset.fpScaleMode === this.scaleMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    q('#fpScaleDpiPane').hidden = this.scaleMode !== 'dpi';
    q('#fpScaleSheetPane').hidden = this.scaleMode !== 'sheet';
    q('#fpScaleRulerPane').hidden = this.scaleMode !== 'ruler';

    const modeHintMap = { dpi: 'по DPI', sheet: 'по листу', ruler: 'линейкой' };
    q('#fpScaleModeHint').textContent = modeHintMap[this.scaleMode] || 'по DPI';

    const denomInput = q('#fpScaleDenomInput');
    if (document.activeElement !== denomInput) {
      denomInput.value = roundedDisplayN;
    }
    this.el.querySelectorAll('[data-fp-scale-n]').forEach(btn => {
      const nVal = Number(btn.dataset.fpScaleN);
      btn.classList.toggle('is-active', Math.abs(this.scaleDenom - nVal) < 0.05);
    });

    const dpiInput = q('#fpDpiInput');
    if (document.activeElement !== dpiInput) {
      dpiInput.value = String(Math.round(this.dpi));
    }
    this.el.querySelectorAll('[data-fp-dpi]').forEach(btn => {
      btn.classList.toggle('is-active', Math.round(this.dpi) === Number(btn.dataset.fpDpi));
    });
    q('#fpDpiMetaInfo').textContent = this.detectedDpi
      ? `Из файла: ${this.detectedDpi} DPI (${this.detectedDpiSource})`
      : (this.image
        ? `Метаданные DPI не найдены — используется ${Math.round(this.dpi)} DPI`
        : `DPI по умолчанию: ${Math.round(this.dpi)} (при загрузке PNG/JPG читается авто)`);

    this.el.querySelectorAll('[data-fp-sheet]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.fpSheet === this.sheetPreset);
    });
    const sheetWidthInput = q('#fpSheetWidthInput');
    if (document.activeElement !== sheetWidthInput) {
      sheetWidthInput.value = String(Math.round(this.sheetWidthMm));
    }
    q('#fpSheetOrientBtn').textContent = this.sheetOrientation === 'landscape' ? 'Альбом.' : 'Книжн.';
    q('#fpSheetMetaInfo').textContent = this.image
      ? `${this.sheetPreset === 'custom' ? 'Свой размер' : 'Лист ' + this.sheetPreset} (${Math.round(this.sheetWidthMm)} мм) • фото ${this.image.width}×${this.image.height} px`
      : `${this.sheetPreset === 'custom' ? 'Свой размер' : 'Лист ' + this.sheetPreset} (${Math.round(this.sheetWidthMm)} мм) • ориентир 1600 px`;

    const roundedTarget = roundArchitecturalScale(this.scaleDenom);
    const applyRoundBtn = q('#fpApplyRoundedScaleBtn');
    applyRoundBtn.textContent = `Применить 1 : ${roundedTarget}`;
    applyRoundBtn.disabled = this.scaleMode !== 'ruler';
    q('#fpRulerSummaryInfo').textContent = this.scaleMode === 'ruler'
      ? `Калибровка линейкой: эквивалент ≈ 1 : ${roundedDisplayN} (можно округлить до стандартного 1 : ${roundedTarget}).`
      : 'Укажите 2 точки инструментом «Линейка» на чертеже для вычисления масштаба.';

    const mmPerPx = this.metersPerPixel * 1000;
    q('#fpPxPerMmText').textContent = `1 px = ${mmPerPx >= 10 ? mmPerPx.toFixed(1) : mmPerPx.toFixed(2)} мм`;

    if (this.vertices.length >= 3) {
      const minX = Math.min(...this.vertices.map(v => v.x));
      const maxX = Math.max(...this.vertices.map(v => v.x));
      const minZ = Math.min(...this.vertices.map(v => v.z));
      const maxZ = Math.max(...this.vertices.map(v => v.z));
      const spanZ = maxZ - minZ;
      const spanX = maxX - minX;
      q('#fpRoomDimsText').textContent = `Зал: ${spanZ.toFixed(2)} × ${spanX.toFixed(2)} м`;

      const warnEl = q('#fpScaleWarn');
      if (Math.min(spanZ, spanX) < 1.5 || Math.max(spanZ, spanX) > 60) {
        warnEl.textContent = `⚠ Габариты (${spanZ.toFixed(1)} × ${spanX.toFixed(1)} м) выходят за обычные пределы (1.5–60 м). Проверьте DPI или масштаб 1 : ${roundedDisplayN}.`;
        warnEl.classList.add('is-visible');
      } else {
        warnEl.classList.remove('is-visible');
      }
    }
  }

  /* ------------------------------------------------------------------------
     Загрузка изображения и чтение бинарных метаданных DPI
     ------------------------------------------------------------------------ */
  loadImageFile(file) {
    const bufferPromise = typeof file.arrayBuffer === 'function'
      ? file.arrayBuffer().then(buf => parseImageDpiFromArrayBuffer(buf)).catch(() => null)
      : Promise.resolve(null);

    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = async () => {
        const dpiMeta = await bufferPromise;
        this.image = img;
        this.imageName = file.name || 'floorplan';

        if (dpiMeta && dpiMeta.dpi) {
          this.detectedDpi = dpiMeta.dpi;
          this.detectedDpiSource = dpiMeta.source;
          this.dpi = dpiMeta.dpi;
        } else {
          this.detectedDpi = null;
          this.detectedDpiSource = '';
        }

        // Автоопределение альбомной / книжной ориентации листа по пропорциям картинки
        this.sheetOrientation = img.width >= img.height ? 'landscape' : 'portrait';
        if (this.sheetPreset !== 'custom' && SHEET_FORMATS_MM[this.sheetPreset]) {
          const fmt = SHEET_FORMATS_MM[this.sheetPreset];
          this.sheetWidthMm = this.sheetOrientation === 'landscape' ? fmt.long : fmt.short;
        }

        if (this.scaleMode === 'ruler') {
          this.scaleMode = this.lastPhysicalScaleMode;
        }

        this._prepareImageAnalysis(img);
        this.metersPerPixel = this._getBaseMetersPerPixel1to1() * Math.max(1, this.scaleDenom);
        this._updateScaleUI();
        this.fitView();
        this.autoDetectContour();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  _prepareImageAnalysis(img) {
    const maxSide = 860;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const aw = Math.max(32, Math.round(img.width * scale));
    const ah = Math.max(32, Math.round(img.height * scale));
    const off = document.createElement('canvas');
    off.width = aw;
    off.height = ah;
    const octx = off.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, aw, ah);
    octx.drawImage(img, 0, 0, aw, ah);
    const data = octx.getImageData(0, 0, aw, ah).data;
    const gray = new Uint8Array(aw * ah);

    let borderSum = 0;
    let borderCnt = 0;
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const i = (y * aw + x) * 4;
        const g = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        gray[y * aw + x] = g;
        if (x < 4 || x >= aw - 4 || y < 4 || y >= ah - 4) {
          borderSum += g;
          borderCnt++;
        }
      }
    }
    const autoInvert = (borderSum / Math.max(1, borderCnt)) < 110;
    this.invertWalls = autoInvert;
    this.el.querySelector('#fpInvertCheck').checked = autoInvert;
    const otsu = computeOtsuThreshold(gray);
    this.imgAnalysis = { w: aw, h: ah, scale, gray, otsu };
  }

  _buildWallMask() {
    if (!this.imgAnalysis) return null;
    const { w, h, gray, otsu } = this.imgAnalysis;
    const thresh = Math.max(10, Math.min(245, otsu + this.thresholdOffset));
    const rawWalls = new Uint8Array(w * h);
    if (this.invertWalls) {
      for (let i = 0; i < gray.length; i++) rawWalls[i] = gray[i] >= thresh ? 1 : 0;
    } else {
      for (let i = 0; i < gray.length; i++) rawWalls[i] = gray[i] <= thresh ? 1 : 0;
    }
    const closed = dilateBinaryMask(rawWalls, w, h, this.closeRadius);
    return { rawWalls, closed, w, h };
  }

  autoDetectContour() {
    if (!this.imgAnalysis) return;
    const masks = this._buildWallMask();
    if (!masks) return;
    const { w, h, closed } = masks;

    // Перебор сетки точек внутри схемы: ищем самый крупный замкнутый регион (не вытекающий на края)
    let best = null;
    let bestScore = -1;
    const steps = 6;
    for (let gy = 1; gy < steps; gy++) {
      for (let gx = 1; gx < steps; gx++) {
        const sx = Math.round((w * gx) / steps);
        const sy = Math.round((h * gy) / steps);
        if (closed[sy * w + sx]) continue;
        const res = floodFillInterior(closed, w, h, sx, sy);
        if (!res || res.touchesBorder || res.area < 250) continue;
        const distCenter = Math.hypot(sx - w * 0.5, sy - h * 0.5);
        const score = res.area - distCenter * 2.5;
        if (score > bestScore) {
          bestScore = score;
          best = { ...res, sx, sy };
        }
      }
    }

    if (best) {
      this.seedPointImg = { x: best.sx, y: best.sy };
      this._extractPolygonFromFill(best.mask, masks);
    } else {
      this.setTool('seed');
    }
  }

  _rerunIfSeeded() {
    if (!this.imgAnalysis || !this.seedPointImg) return;
    const masks = this._buildWallMask();
    if (!masks) return;
    const res = floodFillInterior(masks.closed, masks.w, masks.h, this.seedPointImg.x, this.seedPointImg.y);
    if (res && !res.touchesBorder && res.area > 120) {
      this._extractPolygonFromFill(res.mask, masks);
    }
  }

  _extractPolygonFromFill(filledMask, masks) {
    const { rawWalls, w, h } = masks;
    const restoreR = Math.max(0, this.closeRadius - 1);
    const restored = restoreR > 0 ? dilateBinaryMask(filledMask, w, h, restoreR) : filledMask;
    for (let i = 0; i < restored.length; i++) {
      if (rawWalls[i]) restored[i] = 0;
    }

    const contour = mooreNeighborTrace(restored, w, h);
    if (contour.length < 8) return;

    const eps = Math.max(1.5, this.rdpEpsilon * this.imgAnalysis.scale);
    let simplified = rdpClosed(contour, eps);
    if (this.orthoSnap && simplified.length >= 3) {
      simplified = orthogonalizePolygon2D(simplified, 9);
    }
    if (simplified.length < 3) return;

    if (this.vertices.length >= 3) {
      this._pushUndo();
    }

    // Перевод из координат analysis canvas в мировые метры относительно центра изображения
    const invScale = 1 / this.imgAnalysis.scale;
    const imgCx = this.image.width * 0.5;
    const imgCz = this.image.height * 0.5;

    const ptsM = simplified.map(p => {
      const origX = p.x * invScale;
      const origY = p.y * invScale;
      return {
        z: Number(((origX - imgCx) * this.metersPerPixel).toFixed(4)),
        x: Number(((origY - imgCz) * this.metersPerPixel).toFixed(4))
      };
    });

    this.vertices = ptsM;
    this.screenWallIndex = 0;
    this.selectedIndices.clear();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this.render();
  }

  /* ------------------------------------------------------------------------
     Координатные преобразования 2D Canvas <-> Мировые метры (z -> screenX, x -> screenY)
     ------------------------------------------------------------------------ */


  _worldToScreen(wx, wz) {
    const cw = this.canvas.width / (window.devicePixelRatio || 1);
    const ch = this.canvas.height / (window.devicePixelRatio || 1);
    return {
      sx: cw * 0.5 + (wz - this.cam.x) * this.cam.pxPerMeter,
      sy: ch * 0.5 + (wx - this.cam.y) * this.cam.pxPerMeter
    };
  }

  _screenToWorld(sx, sy) {
    const cw = this.canvas.width / (window.devicePixelRatio || 1);
    const ch = this.canvas.height / (window.devicePixelRatio || 1);
    return {
      z: this.cam.x + (sx - cw * 0.5) / this.cam.pxPerMeter,
      x: this.cam.y + (sy - ch * 0.5) / this.cam.pxPerMeter
    };
  }

  _resizeCanvas() {
    const rect = this.stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(300, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(240, Math.round(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
  }

  fitView() {
    const cw = this.canvas.width / (window.devicePixelRatio || 1);
    const ch = this.canvas.height / (window.devicePixelRatio || 1);
    let minZ = -4, maxZ = 4, minX = -4, maxX = 4;
    if (this.vertices.length >= 3) {
      minZ = Math.min(...this.vertices.map(v => v.z));
      maxZ = Math.max(...this.vertices.map(v => v.z));
      minX = Math.min(...this.vertices.map(v => v.x));
      maxX = Math.max(...this.vertices.map(v => v.x));
    }
    if (this.image) {
      const hw = this.image.width * this.metersPerPixel * 0.5;
      const hh = this.image.height * this.metersPerPixel * 0.5;
      minZ = Math.min(minZ, -hw); maxZ = Math.max(maxZ, hw);
      minX = Math.min(minX, -hh); maxX = Math.max(maxX, hh);
    }
    const spanZ = Math.max(2.0, maxZ - minZ);
    const spanX = Math.max(2.0, maxX - minX);
    this.cam.x = (minZ + maxZ) * 0.5;
    this.cam.y = (minX + maxX) * 0.5;
    this.cam.pxPerMeter = Math.max(8, Math.min(220, Math.min((cw * 0.78) / spanZ, (ch * 0.76) / spanX)));
    this.render();
  }

  _zoomBy(factor, clientX = null, clientY = null) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX !== null ? clientX - rect.left : rect.width * 0.5;
    const sy = clientY !== null ? clientY - rect.top : rect.height * 0.5;
    const before = this._screenToWorld(sx, sy);
    this.cam.pxPerMeter = Math.max(4, Math.min(800, this.cam.pxPerMeter * factor));
    const after = this._screenToWorld(sx, sy);
    this.cam.x += before.z - after.z;
    this.cam.y += before.x - after.x;
    this.render();
  }

  _onWheel(e) {
    e.preventDefault();
    this._zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY);
  }

  _onContextMenu(e) {
    e.preventDefault();
    if (this.mode === 'edit' && this.hoverVertex >= 0) {
      if (this.selectedIndices.has(this.hoverVertex) && this.selectedIndices.size > 1) {
        this.deleteSelectedVertices();
      } else {
        this._deleteVertex(this.hoverVertex);
      }
    }
  }

  _onPointerDown(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Средняя кнопка, Пробел+ЛКМ или Alt+ЛКМ -> панорама
    if (e.button === 1 || (e.button === 0 && (e.altKey || this.spaceDown))) {
      this.panning = true;
      this.panStart = { x: sx, y: sy, camX: this.cam.x, camY: this.cam.y };
      this._syncCursor();
      return;
    }
    if (e.button !== 0) return;

    const wPt = this._screenToWorld(sx, sy);

    if (this.mode === 'seed' && this.image && this.imgAnalysis) {
      const imgW = this.image.width;
      const imgH = this.image.height;
      const ox = imgW * 0.5 + wPt.z / this.metersPerPixel;
      const oy = imgH * 0.5 + wPt.x / this.metersPerPixel;
      this.seedPointImg = {
        x: Math.round(ox * this.imgAnalysis.scale),
        y: Math.round(oy * this.imgAnalysis.scale)
      };
      this._rerunIfSeeded();
      this.setTool('edit');
      return;
    }

    if (this.mode === 'ruler') {
      if (this.rulerPoints.length >= 2) this.rulerPoints = [];
      this.rulerPoints.push({ x: wPt.x, z: wPt.z });
      if (this.rulerPoints.length === 2) {
        const a = this.rulerPoints[0];
        const b = this.rulerPoints[1];
        const distM = Math.hypot(b.z - a.z, b.x - a.x);
        this.rulerPixelDist = distM / this.metersPerPixel;
        const pop = this.el.querySelector('#fpRulerPopover');
        const input = this.el.querySelector('#fpRulerMetersInput');
        input.value = this.rulerUnit === 'mm' ? String(Math.round(distM * 1000)) : distM.toFixed(2);
        this._updateRulerPopoverEquiv();
        pop.classList.add('is-open');
      }
      this.render();
      return;
    }

    if (this.mode === 'screen') {
      const edgeIdx = this._hitTestEdge(sx, sy, 14);
      if (edgeIdx >= 0) {
        this._pushUndo();
        this.screenWallIndex = edgeIdx;
        this._updateStats();
        this.render();
      }
      return;
    }

    // Режим edit: попадание в вершину
    const vIdx = this._hitTestVertex(sx, sy, 12);
    if (vIdx >= 0) {
      const isToggleMod = e.shiftKey || e.ctrlKey || e.metaKey;
      if (isToggleMod) {
        if (this.selectedIndices.has(vIdx)) {
          this.selectedIndices.delete(vIdx);
          this.selectedVertex = this.selectedIndices.size > 0
            ? Array.from(this.selectedIndices)[this.selectedIndices.size - 1]
            : -1;
        } else {
          this.selectedIndices.add(vIdx);
          this.selectedVertex = vIdx;
        }
        this._updateSelectionUI();
        this.render();
        return;
      }

      if (!this.selectedIndices.has(vIdx)) {
        this.selectedIndices.clear();
        this.selectedIndices.add(vIdx);
      }
      this.selectedVertex = vIdx;
      this.draggingVertex = vIdx;
      this.dragStartWorld = { x: wPt.x, z: wPt.z };
      this.dragStartVertices = this.vertices.map(v => ({ x: v.x, z: v.z }));
      this._dragUndoPending = this._createSnapshot();
      this._dragDidMove = false;
      this._updateSelectionUI();
      this.render();
      return;
    }

    // Попадание в "+" середины ребра
    const midIdx = this._hitTestEdgeMidpoint(sx, sy, 13);
    if (midIdx >= 0) {
      this._pushUndo();
      const a = this.vertices[midIdx];
      const b = this.vertices[(midIdx + 1) % this.vertices.length];
      const newPt = {
        x: Number(((a.x + b.x) * 0.5).toFixed(3)),
        z: Number(((a.z + b.z) * 0.5).toFixed(3))
      };
      this.vertices.splice(midIdx + 1, 0, newPt);
      if (this.screenWallIndex > midIdx) this.screenWallIndex++;
      this.selectedIndices.clear();
      this.selectedIndices.add(midIdx + 1);
      this.selectedVertex = midIdx + 1;
      this.draggingVertex = midIdx + 1;
      this.dragStartWorld = { x: newPt.x, z: newPt.z };
      this.dragStartVertices = this.vertices.map(v => ({ x: v.x, z: v.z }));
      this._dragUndoPending = null; // undo уже записан перед вставкой вершины
      this._dragDidMove = false;
      this._updateStats();
      this._updateScaleUI();
      this._updateSelectionUI();
      this.render();
      return;
    }

    // Клик на свободном месте в режиме edit -> рамка выделения (Marquee / Box Selection)
    this.marquee = {
      startX: sx,
      startY: sy,
      curX: sx,
      curY: sy,
      additive: Boolean(e.shiftKey || e.ctrlKey || e.metaKey)
    };
    this.render();
  }

  _onPointerMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (this.panning) {
      this.cam.x = this.panStart.camX - (sx - this.panStart.x) / this.cam.pxPerMeter;
      this.cam.y = this.panStart.camY - (sy - this.panStart.y) / this.cam.pxPerMeter;
      this.render();
      return;
    }

    if (this.marquee) {
      this.marquee.curX = sx;
      this.marquee.curY = sy;
      this.render();
      return;
    }

    if (this.draggingVertex >= 0 && this.dragStartVertices) {
      const wPt = this._screenToWorld(sx, sy);

      if (this.selectedIndices.size > 1 && this.selectedIndices.has(this.draggingVertex)) {
        // Групповое перетаскивание всех выделенных вершин
        const anchorOrig = this.dragStartVertices[this.draggingVertex];
        let targetX = anchorOrig.x + (wPt.x - this.dragStartWorld.x);
        let targetZ = anchorOrig.z + (wPt.z - this.dragStartWorld.z);
        if (this.gridSnap) {
          targetX = Math.round(targetX * 20) / 20;
          targetZ = Math.round(targetZ * 20) / 20;
        }
        const dx = targetX - anchorOrig.x;
        const dz = targetZ - anchorOrig.z;
        if (Math.hypot(dx, dz) > 1e-4) this._dragDidMove = true;

        this.selectedIndices.forEach(idx => {
          const orig = this.dragStartVertices[idx];
          if (!orig) return;
          this.vertices[idx] = {
            x: Number((orig.x + dx).toFixed(3)),
            z: Number((orig.z + dz).toFixed(3))
          };
        });
      } else {
        // Одиночное перетаскивание с ортогональной привязкой к соседям
        let nx = wPt.x;
        let nz = wPt.z;
        if (this.gridSnap) {
          nx = Math.round(nx * 20) / 20;
          nz = Math.round(nz * 20) / 20;
        }
        const n = this.vertices.length;
        const prev = this.vertices[(this.draggingVertex - 1 + n) % n];
        const next = this.vertices[(this.draggingVertex + 1) % n];
        if (Math.abs(nx - prev.x) < 0.10) nx = prev.x;
        else if (Math.abs(nx - next.x) < 0.10) nx = next.x;
        if (Math.abs(nz - prev.z) < 0.10) nz = prev.z;
        else if (Math.abs(nz - next.z) < 0.10) nz = next.z;

        const orig = this.dragStartVertices[this.draggingVertex];
        if (orig && Math.hypot(nx - orig.x, nz - orig.z) > 1e-4) {
          this._dragDidMove = true;
        }
        this.vertices[this.draggingVertex] = { x: Number(nx.toFixed(3)), z: Number(nz.toFixed(3)) };
      }

      this._updateStats();
      this._updateScaleUI();
      this.render();
      return;
    }

    if (!this.el.classList.contains('is-open')) return;
    if (this.mode === 'edit') {
      const hv = this._hitTestVertex(sx, sy, 12);
      const he = hv >= 0 ? -1 : this._hitTestEdgeMidpoint(sx, sy, 13);
      if (hv !== this.hoverVertex || he !== this.hoverEdge) {
        this.hoverVertex = hv;
        this.hoverEdge = he;
        this._syncCursor();
        this.render();
      }
    } else if (this.mode === 'screen') {
      const he = this._hitTestEdge(sx, sy, 14);
      if (he !== this.hoverEdge) {
        this.hoverEdge = he;
        this._syncCursor();
        this.render();
      }
    }
  }

  _onPointerUp() {
    if (this.marquee) {
      const { startX, startY, curX, curY, additive } = this.marquee;
      const boxW = Math.abs(curX - startX);
      const boxH = Math.abs(curY - startY);
      if (boxW >= 4 || boxH >= 4) {
        const minX = Math.min(startX, curX);
        const maxX = Math.max(startX, curX);
        const minY = Math.min(startY, curY);
        const maxY = Math.max(startY, curY);
        if (!additive) {
          this.selectedIndices.clear();
        }
        for (let i = 0; i < this.vertices.length; i++) {
          const sp = this._worldToScreen(this.vertices[i].x, this.vertices[i].z);
          if (sp.sx >= minX && sp.sx <= maxX && sp.sy >= minY && sp.sy <= maxY) {
            this.selectedIndices.add(i);
          }
        }
      } else if (!additive) {
        this.selectedIndices.clear();
      }
      this.selectedVertex = this.selectedIndices.size > 0
        ? Array.from(this.selectedIndices)[this.selectedIndices.size - 1]
        : -1;
      this.marquee = null;
      this._updateSelectionUI();
      this.render();
    }

    if (this.draggingVertex >= 0 && this._dragDidMove && this._dragUndoPending) {
      this._pushUndoSnapshot(this._dragUndoPending);
    }

    this.panning = false;
    this.draggingVertex = -1;
    this.dragStartWorld = null;
    this.dragStartVertices = null;
    this._dragUndoPending = null;
    this._dragDidMove = false;
    this._syncCursor();
  }

  _hitTestVertex(sx, sy, tolPx) {
    for (let i = 0; i < this.vertices.length; i++) {
      const p = this._worldToScreen(this.vertices[i].x, this.vertices[i].z);
      if (Math.hypot(p.sx - sx, p.sy - sy) <= tolPx) return i;
    }
    return -1;
  }

  _hitTestEdgeMidpoint(sx, sy, tolPx) {
    const n = this.vertices.length;
    for (let i = 0; i < n; i++) {
      const a = this.vertices[i];
      const b = this.vertices[(i + 1) % n];
      const p = this._worldToScreen((a.x + b.x) * 0.5, (a.z + b.z) * 0.5);
      if (Math.hypot(p.sx - sx, p.sy - sy) <= tolPx) return i;
    }
    return -1;
  }

  _hitTestEdge(sx, sy, tolPx) {
    const n = this.vertices.length;
    let bestIdx = -1;
    let bestD2 = tolPx * tolPx;
    for (let i = 0; i < n; i++) {
      const a = this._worldToScreen(this.vertices[i].x, this.vertices[i].z);
      const b = this._worldToScreen(this.vertices[(i + 1) % n].x, this.vertices[(i + 1) % n].z);
      const hit = distToSegmentSq(sx, sy, a.sx, a.sy, b.sx, b.sy);
      if (hit.d2 < bestD2) {
        bestD2 = hit.d2;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  _updateStats() {
    const val = validatePoly2D(this.vertices);
    const q = sel => this.el.querySelector(sel);
    q('#fpWallCountBadge').textContent = `${this.vertices.length} стен`;
    q('#fpStatArea').textContent = `${val.area.toFixed(1)} м²`;
    q('#fpStatPerim').textContent = `${val.perimeter.toFixed(1)} м`;
    q('#fpStatVol').textContent = `${(val.area * this.roomHeight).toFixed(1)} м³`;
    const badge = q('#fpValidBadge');
    const applyBtn = q('#fpApplyBtn');
    if (val.valid) {
      badge.className = 'fp-status-pill is-ok';
      badge.textContent = `Контур валиден • Экран: Стена #${this.screenWallIndex + 1}`;
      applyBtn.disabled = false;
    } else {
      badge.className = 'fp-status-pill is-err';
      badge.textContent = val.reason;
      applyBtn.disabled = true;
    }
    return val;
  }

  render() {
    const ctx = this.ctx;
    const cw = this.canvas.width / (window.devicePixelRatio || 1);
    const ch = this.canvas.height / (window.devicePixelRatio || 1);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const cs = getComputedStyle(this.el);
    const marqueeFill = cs.getPropertyValue('--fp-marquee-fill').trim() || 'rgba(34, 211, 238, 0.14)';
    const marqueeStroke = cs.getPropertyValue('--fp-marquee-stroke').trim() || '#22d3ee';
    const selFill = cs.getPropertyValue('--fp-sel-fill').trim() || '#f59e0b';
    const selStroke = cs.getPropertyValue('--fp-sel-stroke').trim() || '#fef3c7';
    const selHalo = cs.getPropertyValue('--fp-sel-halo').trim() || 'rgba(245, 158, 11, 0.34)';

    ctx.clearRect(0, 0, cw, ch);

    // 1. Метрическая сетка
    const stepM = this.cam.pxPerMeter > 90 ? 0.5 : (this.cam.pxPerMeter < 22 ? 2.0 : 1.0);
    const topLeft = this._screenToWorld(0, 0);
    const botRight = this._screenToWorld(cw, ch);
    const zStart = Math.floor(topLeft.z / stepM) * stepM;
    const xStart = Math.floor(topLeft.x / stepM) * stepM;

    ctx.lineWidth = 1;
    for (let z = zStart; z <= botRight.z; z += stepM) {
      const p = this._worldToScreen(0, z);
      const isMajor = Math.abs(Math.round(z) - z) < 1e-4;
      ctx.strokeStyle = isLight
        ? (isMajor ? 'rgba(15, 23, 42, 0.10)' : 'rgba(15, 23, 42, 0.04)')
        : (isMajor ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.05)');
      ctx.beginPath();
      ctx.moveTo(p.sx, 0);
      ctx.lineTo(p.sx, ch);
      ctx.stroke();
    }
    for (let x = xStart; x <= botRight.x; x += stepM) {
      const p = this._worldToScreen(x, 0);
      const isMajor = Math.abs(Math.round(x) - x) < 1e-4;
      ctx.strokeStyle = isLight
        ? (isMajor ? 'rgba(15, 23, 42, 0.10)' : 'rgba(15, 23, 42, 0.04)')
        : (isMajor ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.05)');
      ctx.beginPath();
      ctx.moveTo(0, p.sy);
      ctx.lineTo(cw, p.sy);
      ctx.stroke();
    }

    // 2. Подложка изображения плана
    if (this.image && this.bgOpacity > 0.01) {
      const wM = this.image.width * this.metersPerPixel;
      const hM = this.image.height * this.metersPerPixel;
      const tl = this._worldToScreen(-hM * 0.5, -wM * 0.5);
      const br = this._worldToScreen(hM * 0.5, wM * 0.5);
      ctx.save();
      ctx.globalAlpha = this.bgOpacity;
      ctx.drawImage(this.image, tl.sx, tl.sy, br.sx - tl.sx, br.sy - tl.sy);
      ctx.restore();
    }

    // 3. Полигон помещения
    const pts = this.vertices;
    const n = pts.length;
    if (n >= 3) {
      const scrPts = pts.map(p => this._worldToScreen(p.x, p.z));
      ctx.beginPath();
      ctx.moveTo(scrPts[0].sx, scrPts[0].sy);
      for (let i = 1; i < n; i++) ctx.lineTo(scrPts[i].sx, scrPts[i].sy);
      ctx.closePath();
      ctx.fillStyle = isLight ? 'rgba(2, 132, 199, 0.10)' : 'rgba(34, 211, 238, 0.10)';
      ctx.fill();

      // Ориентация для внутренней нормали (экранной стрелки)
      const areaS = signedAreaXZ(pts);
      const orientSign = areaS >= 0 ? 1 : -1;

      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % n];
        const sa = scrPts[i];
        const sb = scrPts[(i + 1) % n];
        const isScreen = i === this.screenWallIndex;
        const isHoverWall = this.mode === 'screen' && i === this.hoverEdge;

        ctx.strokeStyle = isScreen
          ? (isLight ? '#059669' : '#10b981')
          : (isHoverWall ? '#f59e0b' : (isLight ? '#0284c7' : '#22d3ee'));
        ctx.lineWidth = isScreen ? 4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(sa.sx, sa.sy);
        ctx.lineTo(sb.sx, sb.sy);
        ctx.stroke();

        // Подпись длины стены и + ручка
        const midX = (sa.sx + sb.sx) * 0.5;
        const midY = (sa.sy + sb.sy) * 0.5;
        const lenM = Math.hypot(b.x - a.x, b.z - a.z);
        const label = this.unitMode === 'mm' ? `${Math.round(lenM * 1000)} мм` : `${lenM.toFixed(2)} м`;

        if (isScreen) {
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const l = Math.max(1e-5, Math.hypot(dx, dz));
          const nx = (dz / l) * orientSign;
          const nz = (-dx / l) * orientSign;
          const tipX = midX + nz * 26;
          const tipY = midY + nx * 26;
          ctx.strokeStyle = isLight ? '#059669' : '#10b981';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(midX, midY);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          ctx.fillStyle = isLight ? '#059669' : '#10b981';
          ctx.beginPath();
          ctx.arc(tipX, tipY, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = '600 11px Manrope, sans-serif';
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = isLight ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.88)';
        ctx.fillRect(midX - tw * 0.5, midY - 9, tw, 18);
        ctx.fillStyle = isScreen ? (isLight ? '#047857' : '#34d399') : (isLight ? '#0f172a' : '#e2e8f0');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, midX, midY);

        if (this.mode === 'edit' && this.hoverEdge === i) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(midX, midY - 16, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#090d16';
          ctx.fillText('+', midX, midY - 16);
        }
      }

      // Углы и вершины (с подсветкой группового выделения)
      const hasMarquee = Boolean(this.marquee);
      const mMinX = hasMarquee ? Math.min(this.marquee.startX, this.marquee.curX) : 0;
      const mMaxX = hasMarquee ? Math.max(this.marquee.startX, this.marquee.curX) : 0;
      const mMinY = hasMarquee ? Math.min(this.marquee.startY, this.marquee.curY) : 0;
      const mMaxY = hasMarquee ? Math.max(this.marquee.startY, this.marquee.curY) : 0;

      for (let i = 0; i < n; i++) {
        const prev = pts[(i - 1 + n) % n];
        const curr = pts[i];
        const next = pts[(i + 1) % n];
        const v1x = prev.x - curr.x, v1z = prev.z - curr.z;
        const v2x = next.x - curr.x, v2z = next.z - curr.z;
        const dotP = v1x * v2x + v1z * v2z;
        const l1 = Math.hypot(v1x, v1z) || 1;
        const l2 = Math.hypot(v2x, v2z) || 1;
        const ang = Math.round(Math.acos(Math.max(-1, Math.min(1, dotP / (l1 * l2)))) * 180 / Math.PI);

        const sp = scrPts[i];
        const inMarquee = hasMarquee && sp.sx >= mMinX && sp.sx <= mMaxX && sp.sy >= mMinY && sp.sy <= mMaxY;
        const isSel = this.selectedIndices.has(i) || i === this.selectedVertex || inMarquee;
        const isHover = i === this.hoverVertex;

        if (isSel) {
          ctx.fillStyle = selHalo;
          ctx.beginPath();
          ctx.arc(sp.sx, sp.sy, 12.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isSel ? selFill : (isHover ? '#fbbf24' : (isLight ? '#ffffff' : '#0f172a'));
        ctx.strokeStyle = isSel ? selStroke : (isHover ? '#f59e0b' : (isLight ? '#0284c7' : '#22d3ee'));
        ctx.lineWidth = isSel ? 2.5 : 2.2;
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, isSel ? 7.5 : (isHover ? 6.8 : 5.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 10px Manrope, sans-serif';
        ctx.fillStyle = isLight ? 'rgba(15,23,42,0.72)' : 'rgba(226,232,240,0.72)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${ang}°`, sp.sx + 15, sp.sy - 13);
      }
    }

    // 4. Линейка масштаба
    if (this.rulerPoints.length > 0) {
      const rScr = this.rulerPoints.map(p => this._worldToScreen(p.x, p.z));
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      if (rScr.length === 2) {
        ctx.beginPath();
        ctx.moveTo(rScr[0].sx, rScr[0].sy);
        ctx.lineTo(rScr[1].sx, rScr[1].sy);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      rScr.forEach(p => {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 5. Рамка выделения (Marquee / Box Selection)
    if (this.marquee) {
      const x = Math.min(this.marquee.startX, this.marquee.curX);
      const y = Math.min(this.marquee.startY, this.marquee.curY);
      const w = Math.abs(this.marquee.curX - this.marquee.startX);
      const h = Math.abs(this.marquee.curY - this.marquee.startY);
      ctx.save();
      ctx.fillStyle = marqueeFill;
      ctx.strokeStyle = marqueeStroke;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
      ctx.restore();
    }
  }

  applyToSimulator() {
    const val = this._updateStats();
    if (!val.valid) return;

    // Центрируем полигон по центру габаритов и нормализуем ориентацию
    const minX = Math.min(...this.vertices.map(v => v.x));
    const maxX = Math.max(...this.vertices.map(v => v.x));
    const minZ = Math.min(...this.vertices.map(v => v.z));
    const maxZ = Math.max(...this.vertices.map(v => v.z));
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    let centered = this.vertices.map(v => ({
      x: Number((v.x - cx).toFixed(3)),
      z: Number((v.z - cz).toFixed(3))
    }));

    let screenIdx = this.screenWallIndex;
    if (signedAreaXZ(centered) < 0) {
      const n = centered.length;
      const reversed = [];
      for (let i = n - 1; i >= 0; i--) reversed.push(centered[i]);
      const newA = n - 1 - ((screenIdx + 1) % n);
      centered = reversed;
      screenIdx = newA;
    }

    const payload = {
      roomShapeMode: 'polygon',
      polygon: centered,
      screenWallIndex: screenIdx,
      H: Number(this.roomHeight.toFixed(2)),
      L: Number((maxX - minX).toFixed(2)),
      W: Number((maxZ - minZ).toFixed(2))
    };

    this.onApply(payload);
    this.close();
  }
}

let sharedImporter = null;
export function openFloorplanImporter(initialState, onApply) {
  if (!sharedImporter) {
    sharedImporter = new FloorplanImporterModal({ onApply });
  } else if (typeof onApply === 'function') {
    sharedImporter.onApply = onApply;
  }
  sharedImporter.open(initialState);
  return sharedImporter;
}

if (typeof window !== 'undefined') {
  window.RoomFloorplanImporter = {
    FloorplanImporterModal,
    openFloorplanImporter,
    COMPLEX_ROOM_TEMPLATES
  };
  window.dispatchEvent(new CustomEvent('room-floorplan-importer:ready'));
}

