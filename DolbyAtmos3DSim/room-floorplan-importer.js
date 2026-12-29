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
    /* --- Блок фото-текстур стен --- */
    .fp-wall-list {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.3rem;
      max-height: 128px;
      overflow-y: auto;
      padding-right: 2px;
    }
    .fp-wall-pill {
      appearance: none;
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.22));
      background: rgba(148, 163, 184, 0.06);
      color: inherit;
      font: inherit;
      font-size: 0.71rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      padding: 0.32rem 0.45rem;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.3rem;
      text-align: left;
      transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
    }
    .fp-wall-pill:hover {
      background: rgba(148, 163, 184, 0.14);
    }
    .fp-wall-pill.is-selected {
      background: rgba(34, 211, 238, 0.16);
      border-color: var(--accent-primary, #22d3ee);
      color: var(--accent-primary, #22d3ee);
    }
    html[data-theme="light"] .fp-wall-pill.is-selected {
      background: rgba(2, 132, 199, 0.12);
      border-color: #0284c7;
      color: #0284c7;
    }
    .fp-wall-pill-badge {
      font-size: 0.65rem;
      padding: 0.08rem 0.32rem;
      border-radius: 5px;
      background: rgba(148, 163, 184, 0.16);
      color: var(--text-muted, #94a3b8);
      flex-shrink: 0;
    }
    .fp-wall-pill-badge.has-photo {
      background: rgba(16, 185, 129, 0.18);
      color: #34d399;
    }
    html[data-theme="light"] .fp-wall-pill-badge.has-photo {
      color: #047857;
    }
    .fp-wall-pill-badge.is-missing {
      background: var(--fp-warn-bg);
      color: var(--fp-warn-fg);
    }
    .fp-photo-dropzone {
      position: relative;
      border: 1px dashed var(--border-subtle, rgba(148, 163, 184, 0.32));
      border-radius: 10px;
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      background: rgba(15, 23, 42, 0.28);
      transition: border-color 140ms ease, background 140ms ease;
    }
    html[data-theme="light"] .fp-photo-dropzone {
      background: #f8fafc;
    }
    .fp-photo-dropzone.is-dragover {
      border-color: var(--accent-primary, #22d3ee);
      background: rgba(34, 211, 238, 0.12);
    }
    .fp-photo-preview-wrap {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 7px;
      overflow: hidden;
      background: rgba(2, 6, 23, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
    }
    html[data-theme="light"] .fp-photo-preview-wrap {
      background: #e2e8f0;
    }
    .fp-photo-preview-wrap img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
    .fp-photo-empty {
      font-size: 0.72rem;
      color: var(--text-muted, #94a3b8);
      text-align: center;
      padding: 0.5rem;
      line-height: 1.35;
    }
    .fp-photo-empty.is-missing {
      color: var(--fp-warn-fg);
      font-weight: 600;
    }
    .fp-photo-actions {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.3rem;
    }
    .fp-photo-actions .fp-btn {
      font-size: 0.7rem;
      padding: 0.34rem 0.35rem;
    }

    /* --- Встроенный редактор обрезки и перспективной коррекции фото --- */
    .fp-crop-backdrop {
      position: fixed;
      inset: 0;
      z-index: 10020;
      display: none;
      align-items: center;
      justify-content: center;
      padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
      background: rgba(3, 6, 14, 0.84);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      font-family: var(--font-sans, 'Manrope', system-ui, sans-serif);
      color: var(--text-primary, #f1f5f9);
    }
    html[data-theme="light"] .fp-crop-backdrop {
      background: rgba(15, 23, 42, 0.58);
      color: #0f172a;
    }
    .fp-crop-backdrop.is-open {
      display: flex;
    }
    .fp-crop-shell {
      width: min(1120px, 100%);
      height: min(88dvh, 820px);
      display: grid;
      grid-template-rows: auto 1fr auto;
      background: var(--bg-surface, #0f172a);
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.24));
      border-radius: 18px;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.62);
      overflow: hidden;
    }
    html[data-theme="light"] .fp-crop-shell {
      background: #ffffff;
    }
    .fp-crop-body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 310px;
      min-height: 0;
      overflow: hidden;
    }
    @media (max-width: 900px) {
      .fp-crop-body {
        grid-template-columns: 1fr;
        grid-template-rows: minmax(240px, 44dvh) auto;
        overflow-y: auto;
      }
    }
    .fp-crop-stage {
      position: relative;
      background: var(--bg-canvas, #090d16);
      overflow: hidden;
      min-height: 0;
    }
    html[data-theme="light"] .fp-crop-stage {
      background: #e2e8f0;
    }
    .fp-crop-canvas {
      width: 100%;
      height: 100%;
      display: block;
      touch-action: none;
      cursor: crosshair;
    }
    .fp-crop-sidebar {
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
      padding: 0.85rem;
      border-left: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.18));
      background: var(--bg-elevated, rgba(255, 255, 255, 0.02));
      overflow-y: auto;
    }
    .fp-crop-preview-box {
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 9px;
      border: 1px solid var(--border-subtle, rgba(148, 163, 184, 0.22));
      background: rgba(2, 6, 23, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    html[data-theme="light"] .fp-crop-preview-box {
      background: #f1f5f9;
    }
    .fp-crop-preview-canvas {
      max-width: 100%;
      max-height: 100%;
      display: block;
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-tool-btn, .fp-btn, .fp-seg-btn, .fp-mini-pill, .fp-wall-pill, .fp-photo-dropzone { transition: none; }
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
   Сессионный менеджер текстур стен (строго RAM: Blob + ObjectURL, без IndexedDB/localStorage)
   -------------------------------------------------------------------------- */
function createWallTextureStore() {
  const entries = new Map(); // id -> { id, blob, objectUrl, width, height, meta, rev }
  const listeners = new Set();

  const notify = (action, id) => {
    listeners.forEach(cb => {
      try { cb({ action, id }); } catch (_) {}
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wall-texture:changed', { detail: { action, id } }));
    }
  };

  return {
    saveTexture(id, blob, meta = {}, extra = {}) {
      if (!id || !blob) return null;
      const prev = entries.get(id);
      if (prev && prev.objectUrl) {
        try { URL.revokeObjectURL(prev.objectUrl); } catch (_) {}
      }
      const objectUrl = URL.createObjectURL(blob);
      const rev = (prev ? prev.rev : 0) + 1;
      const next = {
        id: String(id),
        blob,
        objectUrl,
        width: Number(meta.width) || 0,
        height: Number(meta.height) || 0,
        meta: { ...meta },
        rev
      };
      entries.set(next.id, next);
      if (!extra?.silent) notify('save', next.id);
      return next;
    },
    notifyBatch() {
      notify('batch', null);
    },
    getTexture(id) {
      if (!id) return null;
      return entries.get(String(id)) || null;
    },
    getObjectUrl(id) {
      const entry = entries.get(String(id));
      return entry ? entry.objectUrl : null;
    },
    deleteTexture(id) {
      if (!id) return false;
      const key = String(id);
      const prev = entries.get(key);
      if (!prev) return false;
      if (prev.objectUrl) {
        try { URL.revokeObjectURL(prev.objectUrl); } catch (_) {}
      }
      entries.delete(key);
      notify('delete', key);
      return true;
    },
    clearAll() {
      entries.forEach(entry => {
        if (entry.objectUrl) {
          try { URL.revokeObjectURL(entry.objectUrl); } catch (_) {}
        }
      });
      entries.clear();
      notify('clear', null);
    },
    listIds() {
      return Array.from(entries.keys());
    },
    onChange(cb) {
      if (typeof cb !== 'function') return () => {};
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    blobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('FileReader error'));
        reader.readAsDataURL(blob);
      });
    },
    async dataUrlToBlob(dataUrl) {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:') && dataUrl.includes(';base64,')) {
        const commaIdx = dataUrl.indexOf(',');
        const header = dataUrl.slice(5, commaIdx);
        const mime = header.split(';')[0] || 'image/webp';
        const bin = atob(dataUrl.slice(commaIdx + 1));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: mime });
      }
      const res = await fetch(dataUrl);
      return await res.blob();
    }
  };
}

export const WallTextureStore = (typeof window !== 'undefined' && window.WallTextureStore)
  ? window.WallTextureStore
  : (() => {
      const store = createWallTextureStore();
      if (typeof window !== 'undefined') window.WallTextureStore = store;
      return store;
    })();

/* --------------------------------------------------------------------------
   Самодостаточный кэш сжатых текстур стен, потолка и принтов в IndexedDB
   (без привязок к исходным файлам на ПК и FileSystemFileHandle)
   -------------------------------------------------------------------------- */
function createWallPhotoDiskStore() {
  const DB_NAME = 'acoustic_lab_wall_photos_v1';
  const DB_VERSION = 2;
  const TEX_STORE = 'textures';
  const LEGACY_STORE = 'surface_photos';
  let dbPromise = null;

  const openDb = () => {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(TEX_STORE)) {
            db.createObjectStore(TEX_STORE, { keyPath: 'texId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  };

  const withStore = async (storeName, mode, fn) => {
    const db = await openDb();
    if (!db || !db.objectStoreNames.contains(storeName)) return null;
    return await new Promise(resolve => {
      try {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        let resultVal = null;
        if (req && typeof req === 'object' && 'onsuccess' in req) {
          req.onsuccess = () => { resultVal = req.result; };
          req.onerror = () => resolve(null);
        }
        tx.oncomplete = () => resolve(resultVal);
        tx.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  };

  const saveTextureRecord = async (texId, blobOrDataUrl, meta = {}) => {
    if (!texId || !blobOrDataUrl) return false;
    let dataUrl = '';
    if (typeof blobOrDataUrl === 'string' && blobOrDataUrl.startsWith('data:image/')) {
      dataUrl = blobOrDataUrl;
    } else if (blobOrDataUrl instanceof Blob) {
      dataUrl = await WallTextureStore.blobToDataUrl(blobOrDataUrl);
    } else {
      return false;
    }
    const clean = {
      texId: String(texId),
      dataUrl,
      meta: { ...(meta && typeof meta === 'object' ? meta : {}) },
      updatedAt: Date.now()
    };
    await withStore(TEX_STORE, 'readwrite', s => s.put(clean));
    return true;
  };

  const getTextureRecord = async texId => {
    if (!texId) return null;
    return await withStore(TEX_STORE, 'readonly', s => s.get(String(texId)));
  };

  const getAllTextureRecords = async () => {
    const res = await withStore(TEX_STORE, 'readonly', s => s.getAll());
    return Array.isArray(res) ? res : [];
  };

  const deleteTextureRecord = async texId => {
    if (!texId) return false;
    await withStore(TEX_STORE, 'readwrite', s => s.delete(String(texId)));
    return true;
  };

  const clearAll = async () => {
    await withStore(TEX_STORE, 'readwrite', s => s.clear());
    await withStore(LEGACY_STORE, 'readwrite', s => s.clear());
    return true;
  };

  const collectReferencedTexIds = appState => {
    const ids = new Set();
    if (!appState) return ids;
    if (appState.ceilingPhotoTextureId) ids.add(String(appState.ceilingPhotoTextureId));
    (appState.walls || []).forEach(w => {
      if (w && w.photoTextureId) ids.add(String(w.photoTextureId));
    });
    Object.values(appState.panelOverrides || {}).forEach(ov => {
      if (ov && ov.printTextureId) ids.add(String(ov.printTextureId));
    });
    (appState.manualPanels || []).forEach(mp => {
      if (mp && mp.printTextureId) ids.add(String(mp.printTextureId));
    });
    return ids;
  };

  const restoreAllOnStartup = async appState => {
    let restoredCount = 0;
    const neededIds = collectReferencedTexIds(appState);
    if (neededIds.size === 0) {
      return { restoredCount: 0, pendingPromptRecords: [], missingFiles: [] };
    }

    const records = await getAllTextureRecords();
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      if (!rec || !rec.texId || !neededIds.has(rec.texId)) continue;
      if (WallTextureStore.getTexture(rec.texId)) continue;
      try {
        let blob = null;
        if (typeof rec.dataUrl === 'string' && rec.dataUrl.startsWith('data:image/')) {
          blob = await WallTextureStore.dataUrlToBlob(rec.dataUrl);
        } else if (rec.blob instanceof Blob) {
          blob = rec.blob;
        }
        if (blob) {
          WallTextureStore.saveTexture(rec.texId, blob, rec.meta || {}, { silent: true });
          restoredCount++;
        }
      } catch (_) {}
    }

    // Однократная миграция сохранённых fallbackBlob из v1 без чтения fileHandle
    const legacy = await withStore(LEGACY_STORE, 'readonly', s => s.getAll());
    if (Array.isArray(legacy) && legacy.length > 0) {
      for (let i = 0; i < legacy.length; i++) {
        const rec = legacy[i];
        if (!rec || !rec.fallbackBlob) continue;
        let texId = rec.texId;
        if (!texId && rec.surfaceKey === 'ceiling') texId = appState.ceilingPhotoTextureId;
        if (!texId && rec.wallIndex >= 0) texId = appState.walls?.[rec.wallIndex]?.photoTextureId;
        if (!texId || !neededIds.has(texId) || WallTextureStore.getTexture(texId)) continue;
        const meta = {
          brightness: rec.brightness,
          rotationDeg: rec.rotationDeg,
          flipX: rec.flipX,
          aspect: rec.aspect,
          fileName: rec.fileName || ''
        };
        WallTextureStore.saveTexture(texId, rec.fallbackBlob, meta, { silent: true });
        await saveTextureRecord(texId, rec.fallbackBlob, meta);
        restoredCount++;
      }
      await withStore(LEGACY_STORE, 'readwrite', s => s.clear());
    }

    if (restoredCount > 0) {
      WallTextureStore.notifyBatch();
    }

    return {
      restoredCount,
      pendingPromptRecords: [],
      missingFiles: []
    };
  };

  return {
    saveTextureRecord,
    getTextureRecord,
    getAllTextureRecords,
    deleteTextureRecord,
    clearAll,
    restoreAllOnStartup,
    saveRecord: async rec => saveTextureRecord(rec?.texId, rec?.dataUrl || rec?.fallbackBlob, rec?.meta || rec),
    getRecord: async key => getTextureRecord(key),
    getAllRecords: getAllTextureRecords,
    deleteRecord: deleteTextureRecord,
    restorePendingWithPermission: async () => ({ restoredCount: 0, pendingCount: 0, missingFiles: [] }),
    remapWallKeys: async () => {},
    getPendingCount: () => 0,
    getMissingInfo: () => null,
    getAllMissing: () => []
  };
}

export const WallPhotoDiskStore = (typeof window !== 'undefined' && window.WallPhotoDiskStore)
  ? window.WallPhotoDiskStore
  : (() => {
      const store = createWallPhotoDiskStore();
      if (typeof window !== 'undefined') window.WallPhotoDiskStore = store;
      if (typeof window !== 'undefined') window.WallPhotoCache = store;
      return store;
    })();

/* --------------------------------------------------------------------------
   Проективная гомография (Perspective Warp) и сжатие текстуры стены
   -------------------------------------------------------------------------- */
function computeHomographyMatrix(quadPts) {
  const [p0, p1, p2, p3] = quadPts; // TL, TR, BR, BL
  const x0 = p0.x, y0 = p0.y;
  const x1 = p1.x, y1 = p1.y;
  const x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y;

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;

  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1e-8) return null;

  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;

  return [
    x1 - x0 + g * x1, x3 - x0 + h * x3, x0,
    y1 - y0 + g * y1, y3 - y0 + h * y3, y0,
    g,                h,                1
  ];
}

function isConvexQuad(pts) {
  if (!Array.isArray(pts) || pts.length !== 4) return false;
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    const c = pts[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

function buildTransformedSourceCanvas(img, rotationDeg = 0, flipX = false, maxSide = 1800) {
  const rot = ((rotationDeg % 360) + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const rawW = swap ? img.height : img.width;
  const rawH = swap ? img.width : img.height;
  const scale = Math.min(1, maxSide / Math.max(1, rawW, rawH));
  const outW = Math.max(16, Math.round(rawW * scale));
  const outH = Math.max(16, Math.round(rawH * scale));

  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(outW * 0.5, outH * 0.5);
  if (flipX) ctx.scale(-1, 1);
  ctx.rotate((rot * Math.PI) / 180);
  const drawW = swap ? outH : outW;
  const drawH = swap ? outW : outH;
  ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();
  return c;
}

function warpWallPhotoToCanvas(srcCanvas, quadNorm, wallAspect = 1.5, brightness = 1.0, maxSide = 1024) {
  const safeAspect = Math.max(0.25, Math.min(6.0, Number(wallAspect) || 1.5));
  let dw, dh;
  if (safeAspect >= 1) {
    dw = maxSide;
    dh = Math.max(64, Math.round(maxSide / safeAspect));
  } else {
    dh = maxSide;
    dw = Math.max(64, Math.round(maxSide * safeAspect));
  }

  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const srcImgData = sCtx.getImageData(0, 0, sw, sh).data;

  const quadPx = quadNorm.map(p => ({ x: p.x * (sw - 1), y: p.y * (sh - 1) }));
  const H = computeHomographyMatrix(quadPx);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = dw;
  outCanvas.height = dh;
  const oCtx = outCanvas.getContext('2d');
  if (!H) {
    oCtx.drawImage(srcCanvas, 0, 0, dw, dh);
    return outCanvas;
  }

  const outImg = oCtx.createImageData(dw, dh);
  const dst = outImg.data;
  const gain = Math.max(0.4, Math.min(2.0, Number(brightness) || 1.0));
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = H;
  const swMax = sw - 1;
  const shMax = sh - 1;

  for (let y = 0; y < dh; y++) {
    const v = (y + 0.5) / dh;
    const rowX = m1 * v + m2;
    const rowY = m4 * v + m5;
    const rowW = m7 * v + m8;
    const rowOff = y * dw * 4;

    for (let x = 0; x < dw; x++) {
      const u = (x + 0.5) / dw;
      const denom = m6 * u + rowW;
      if (Math.abs(denom) < 1e-8) continue;
      let sx = (m0 * u + rowX) / denom;
      let sy = (m3 * u + rowY) / denom;
      if (sx < 0) sx = 0; else if (sx > swMax) sx = swMax;
      if (sy < 0) sy = 0; else if (sy > shMax) sy = shMax;

      const x0 = sx | 0;
      const y0 = sy | 0;
      const x1 = x0 < swMax ? x0 + 1 : swMax;
      const y1 = y0 < shMax ? y0 + 1 : shMax;
      const fx = sx - x0;
      const fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;

      const r = (srcImgData[i00] * w00 + srcImgData[i10] * w10 + srcImgData[i01] * w01 + srcImgData[i11] * w11) * gain;
      const g = (srcImgData[i00 + 1] * w00 + srcImgData[i10 + 1] * w10 + srcImgData[i01 + 1] * w01 + srcImgData[i11 + 1] * w11) * gain;
      const b = (srcImgData[i00 + 2] * w00 + srcImgData[i10 + 2] * w10 + srcImgData[i01 + 2] * w01 + srcImgData[i11 + 2] * w11) * gain;

      const di = rowOff + x * 4;
      dst[di] = r > 255 ? 255 : (r < 0 ? 0 : r | 0);
      dst[di + 1] = g > 255 ? 255 : (g < 0 ? 0 : g | 0);
      dst[di + 2] = b > 255 ? 255 : (b < 0 ? 0 : b | 0);
      dst[di + 3] = 255;
    }
  }

  oCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function canvasToOptimizedBlob(canvas) {
  return new Promise(resolve => {
    canvas.toBlob(webpBlob => {
      if (webpBlob && webpBlob.type === 'image/webp') {
        resolve(webpBlob);
        return;
      }
      canvas.toBlob(jpegBlob => {
        resolve(jpegBlob || webpBlob);
      }, 'image/jpeg', 0.82);
    }, 'image/webp', 0.80);
  });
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
    this.selectedWallIndex = 0;
    this.selectedPhotoTarget = 'wall'; // 'wall' | 'ceiling'
    this.wallMeta = []; // [{ materialId, photoTextureId, photoMeta }, ...]
    this.ceilingPhotoTextureId = null;
    this.ceilingPhotoMeta = null;
    this.ceilingPhotoSeeThrough = true;

    // Вершины в экранных мировых метрах (x = глубина/вертикаль, z = ширина/горизонталь)
    this.vertices = [];
    this.selectedIndices = new Set();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1; // индекс середины ребра '+'
    this.hoverWallEdge = -1; // индекс сегмента стены под курсором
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

    // Состояние встроенного редактора обрезки и перспективного выпрямления
    this._crop = {
      open: false,
      targetType: 'wall', // 'wall' | 'ceiling'
      wallIndex: 0,
      mode: 'quad', // 'rect' | 'quad'
      rawImg: null,
      rawObjectUrl: null,
      srcCanvas: null,
      fileHandle: null,
      fileName: '',
      initialParams: null,
      rotationDeg: 0,
      flipX: false,
      brightness: 1.0,
      quad: [
        { x: 0.08, y: 0.08 },
        { x: 0.92, y: 0.08 },
        { x: 0.92, y: 0.92 },
        { x: 0.08, y: 0.92 }
      ],
      draggingCorner: -1,
      hoverCorner: -1,
      drawRect: { x: 0, y: 0, w: 1, h: 1 }
    };
    this._cropAbortController = null;
    this._previewTimer = null;

    // История Undo (минимум 20, используем 30 состояний)
    this.undoStack = [];
    this._noticeTimer = null;
    this._openAbortController = null;
    this._themeObserver = null;

    // Камера 2D canvas: (z_m, x_m) -> screen pixel
    this.cam = { x: 0, y: 0, pxPerMeter: 72 };

    this._buildDOM();
    this._buildCropDOM();
    this._bindStaticEvents();
    this._bindCropEvents();
    this.loadTemplate('lShape', { recordUndo: false });
    this._updateScaleUI();
    this._updateSelectionUI();
    this._updateWallPhotoUI();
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
            <p>Загрузите чертёж (PNG/JPG/WebP или Ctrl+V), задайте масштаб 1:N, кликните по стене для загрузки её фото</p>
          </div>
          <div class="fp-header-tools">
            <label class="fp-btn fp-btn--accent" for="fpFileInput">
              <input type="file" id="fpFileInput" accept="image/*" hidden>
              Загрузить схему
            </label>
            <button type="button" class="fp-btn" id="fpExportJsonBtn" title="Сохранить проект и вырезанные фото стен в .json на ПК">💾 Проект (.json)</button>
            <button type="button" class="fp-btn" id="fpImportJsonBtn" title="Загрузить проект с фото (.json) с ПК">📂 Загрузить (.json)</button>
            <input type="file" id="fpImportJsonInput" accept=".json,application/json" hidden>
            <button type="button" class="fp-btn" id="fpFitViewBtn">По центру</button>
            <button type="button" class="fp-btn" id="fpCloseBtn" aria-label="Закрыть редактор">✕ Закрыть</button>
          </div>
        </header>

        <div class="fp-body">
          <div class="fp-canvas-stage" id="fpCanvasStage">
            <div class="fp-canvas-toolbar">
              <div class="fp-toolbar-left">
                <div class="fp-tool-group" role="toolbar" aria-label="Инструменты 2D-редактора">
                  <button type="button" class="fp-tool-btn is-active" data-fp-tool="edit" title="Рамка выделения, клик по стене выбирает её для фото, + добавляет угол">✦ Редактор углов</button>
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

            <div class="fp-card" id="fpWallPhotoCard">
              <div class="fp-card-title">
                <span>5. Фото-текстуры стен и потолка</span>
                <span id="fpSelectedWallBadge" style="color: var(--accent-primary, #22d3ee);">Стена #1</span>
              </div>
              <button type="button" class="fp-wall-pill" id="fpSelectCeilingBtn" style="width:100%;" aria-pressed="false">
                <span>💡 Потолок (люстры и светильники)</span>
                <span class="fp-wall-pill-badge" id="fpCeilingPhotoBadge">—</span>
              </button>
              <div class="fp-wall-list" id="fpWallSelectorList" role="listbox" aria-label="Выбор стены для фото-текстуры"></div>
              <div class="fp-photo-dropzone" id="fpWallPhotoDropzone">
                <div class="fp-meta-note" id="fpWallPhotoDims">Длина × Высота: 0.00 × 3.10 м</div>
                <div class="fp-photo-preview-wrap" id="fpWallPhotoPreviewWrap">
                  <div class="fp-photo-empty" id="fpWallPhotoEmpty">Фото не загружено — выберите файл с ПК или перетащите сюда</div>
                  <img id="fpWallPhotoPreviewImg" alt="Превью текстуры поверхности" hidden>
                </div>
                <div class="fp-photo-actions">
                  <input type="file" id="fpWallPhotoInput" accept="image/*" hidden>
                  <button type="button" class="fp-btn fp-btn--accent" id="fpWallPhotoPickBtn">📷 Загрузить</button>
                  <button type="button" class="fp-btn" id="fpEditWallPhotoBtn" disabled>✂ Обрезать</button>
                  <button type="button" class="fp-btn fp-tool-btn--danger" id="fpDeleteWallPhotoBtn" disabled>✕ Удалить</button>
                </div>
                <label class="fp-check-row" id="fpCeilingSeeThroughRow" style="display:none;">
                  <span>Просвечивать потолок сверху (ориентир по люстрам)</span>
                  <input type="checkbox" id="fpCeilingSeeThroughCheck" checked>
                </label>
                <div class="fp-meta-note">Вырезанные текстуры автоматически сохраняются в кэше браузера (IndexedDB) и вшиваются при экспорте в .json.</div>
              </div>
            </div>
          </aside>
        </div>

        <footer class="fp-modal-footer">
          <div class="fp-help-hint">
            Совет: клик по линии стены — выбор стены для фото; ЛКМ на пустом месте — рамка выделения; Del — удалить вершины; Ctrl+Z — отмена; СКМ/Пробел — панорама.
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

  _buildCropDOM() {
    const crop = document.createElement('div');
    crop.className = 'fp-crop-backdrop';
    crop.setAttribute('role', 'dialog');
    crop.setAttribute('aria-modal', 'true');
    crop.setAttribute('aria-labelledby', 'fpCropTitle');
    crop.innerHTML = `
      <div class="fp-crop-shell">
        <header class="fp-modal-header">
          <div class="fp-modal-title-wrap">
            <h2 id="fpCropTitle">Обрезка и выпрямление фото стены</h2>
            <p id="fpCropSubTitle">Подтяните 4 угла к границам стены — перспектива выпрямится под точные пропорции в 3D</p>
          </div>
          <div class="fp-header-tools">
            <input type="file" id="fpCropFileInput" accept="image/*" hidden>
            <button type="button" class="fp-btn fp-btn--accent" id="fpCropReplaceBtn">Заменить фото</button>
            <button type="button" class="fp-btn" id="fpCropCloseBtn" aria-label="Закрыть редактор фото">✕ Закрыть</button>
          </div>
        </header>

        <div class="fp-crop-body">
          <div class="fp-crop-stage" id="fpCropStage">
            <canvas class="fp-crop-canvas" id="fpCropCanvas"></canvas>
          </div>

          <aside class="fp-crop-sidebar">
            <div class="fp-card">
              <div class="fp-card-title"><span>Режим рамки</span></div>
              <div class="fp-seg-group" style="grid-template-columns: repeat(2, minmax(0, 1fr));" role="tablist">
                <button type="button" class="fp-seg-btn" data-fp-crop-mode="rect" role="tab">Прямоугольник</button>
                <button type="button" class="fp-seg-btn is-active" data-fp-crop-mode="quad" role="tab">Перспектива (4 угла)</button>
              </div>
              <div class="fp-row">
                <button type="button" class="fp-btn" id="fpCropRot90Btn">↻ Поворот 90°</button>
                <button type="button" class="fp-btn" id="fpCropFlipXBtn">⇄ Отразить X</button>
              </div>
              <button type="button" class="fp-btn" id="fpCropResetQuadBtn">Сбросить углы</button>
            </div>

            <div class="fp-card">
              <div class="fp-card-title"><span>Яркость / Экспозиция</span><span id="fpCropBrightVal">100%</span></div>
              <div class="fp-slider-row">
                <input type="range" id="fpCropBrightRange" min="45" max="185" step="5" value="100">
              </div>
            </div>

            <div class="fp-card">
              <div class="fp-card-title">
                <span>Превью для 3D-стены</span>
                <span id="fpCropAspectBadge" style="color: var(--accent-primary, #22d3ee);">1.00×</span>
              </div>
              <div class="fp-crop-preview-box">
                <canvas class="fp-crop-preview-canvas" id="fpCropPreviewCanvas"></canvas>
              </div>
              <div class="fp-meta-note" id="fpCropOutSizeNote">Итоговый размер: до 1024 px (WebP / JPEG)</div>
            </div>
          </aside>
        </div>

        <footer class="fp-modal-footer">
          <div class="fp-help-hint">Поддерживается перетаскивание фото (Drag&Drop) и вставка Ctrl+V.</div>
          <div style="display:flex;gap:0.5rem;">
            <button type="button" class="fp-btn" id="fpCropCancelBtn">Отмена</button>
            <button type="button" class="fp-btn fp-btn--primary" id="fpCropApplyBtn">Применить текстуру к стене</button>
          </div>
        </footer>
      </div>
    `;
    document.body.appendChild(crop);
    this.cropEl = crop;
    this.cropCanvas = crop.querySelector('#fpCropCanvas');
    this.cropCtx = this.cropCanvas.getContext('2d');
    this.cropPreviewCanvas = crop.querySelector('#fpCropPreviewCanvas');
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
      this._updateWallPhotoUI();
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

    // События блока «5. Фото-текстуры стен и потолка»
    q('#fpSelectCeilingBtn').addEventListener('click', () => {
      this.selectedPhotoTarget = 'ceiling';
      this._updateWallPhotoUI();
      this.render();
    });
    q('#fpCeilingSeeThroughCheck').addEventListener('change', e => {
      this.ceilingPhotoSeeThrough = e.target.checked;
    });
    q('#fpWallPhotoPickBtn').addEventListener('click', () => {
      q('#fpWallPhotoInput').click();
    });
    q('#fpWallPhotoInput').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      const target = this.selectedPhotoTarget === 'ceiling' ? 'ceiling' : this.selectedWallIndex;
      if (f) this.openWallPhotoCropper(target, f, { fileName: f.name || '' });
      e.target.value = '';
    });
    q('#fpEditWallPhotoBtn').addEventListener('click', () => {
      this._reopenCurrentWallCropper();
    });
    q('#fpDeleteWallPhotoBtn').addEventListener('click', () => {
      if (this.selectedPhotoTarget === 'ceiling') this._deleteCeilingPhoto();
      else this._deleteWallPhoto(this.selectedWallIndex);
    });

    const dz = q('#fpWallPhotoDropzone');
    dz.addEventListener('dragover', e => {
      e.preventDefault();
      dz.classList.add('is-dragover');
    });
    dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz.addEventListener('drop', e => {
      e.preventDefault();
      dz.classList.remove('is-dragover');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && f.type.startsWith('image/')) {
        const target = this.selectedPhotoTarget === 'ceiling' ? 'ceiling' : this.selectedWallIndex;
        this.openWallPhotoCropper(target, f, { fileHandle: null, fileName: f.name || '' });
      }
    });

    // Экспорт / Импорт проекта с фото (.json)
    q('#fpExportJsonBtn').addEventListener('click', () => this._exportProjectJson());
    q('#fpImportJsonBtn').addEventListener('click', () => q('#fpImportJsonInput').click());
    q('#fpImportJsonInput').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) this._importProjectJsonFile(f);
      e.target.value = '';
    });
  }

  _bindCropEvents() {
    const q = sel => this.cropEl.querySelector(sel);
    const stage = q('#fpCropStage');

    q('#fpCropCloseBtn').addEventListener('click', () => this.closeWallPhotoCropper());
    q('#fpCropCancelBtn').addEventListener('click', () => this.closeWallPhotoCropper());
    q('#fpCropApplyBtn').addEventListener('click', () => this._applyWallPhotoCrop());

    q('#fpCropReplaceBtn').addEventListener('click', () => {
      q('#fpCropFileInput').click();
    });
    q('#fpCropFileInput').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) this._loadImageIntoCropper(f, { fileName: f.name || '' });
      e.target.value = '';
    });

    stage.addEventListener('dragover', e => e.preventDefault());
    stage.addEventListener('drop', e => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && f.type.startsWith('image/')) {
        this._loadImageIntoCropper(f, { fileHandle: null, fileName: f.name || '' });
      }
    });

    this.cropEl.querySelectorAll('[data-fp-crop-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        this._crop.mode = btn.dataset.fpCropMode === 'rect' ? 'rect' : 'quad';
        if (this._crop.mode === 'rect') {
          const xs = this._crop.quad.map(p => p.x);
          const ys = this._crop.quad.map(p => p.y);
          const x0 = Math.min(...xs), x1 = Math.max(...xs);
          const y0 = Math.min(...ys), y1 = Math.max(...ys);
          this._crop.quad = [
            { x: x0, y: y0 },
            { x: x1, y: y0 },
            { x: x1, y: y1 },
            { x: x0, y: y1 }
          ];
        }
        this._syncCropModeUI();
        this._renderCropCanvas();
        this._scheduleCropPreview();
      });
    });

    q('#fpCropRot90Btn').addEventListener('click', () => {
      if (!this._crop.rawImg) return;
      this._crop.rotationDeg = (this._crop.rotationDeg + 90) % 360;
      this._crop.srcCanvas = buildTransformedSourceCanvas(this._crop.rawImg, this._crop.rotationDeg, this._crop.flipX);
      this._renderCropCanvas();
      this._scheduleCropPreview();
    });

    q('#fpCropFlipXBtn').addEventListener('click', () => {
      if (!this._crop.rawImg) return;
      this._crop.flipX = !this._crop.flipX;
      this._crop.srcCanvas = buildTransformedSourceCanvas(this._crop.rawImg, this._crop.rotationDeg, this._crop.flipX);
      this._renderCropCanvas();
      this._scheduleCropPreview();
    });

    q('#fpCropResetQuadBtn').addEventListener('click', () => {
      this._crop.quad = [
        { x: 0.04, y: 0.04 },
        { x: 0.96, y: 0.04 },
        { x: 0.96, y: 0.96 },
        { x: 0.04, y: 0.96 }
      ];
      this._renderCropCanvas();
      this._scheduleCropPreview();
    });

    q('#fpCropBrightRange').addEventListener('input', e => {
      const pct = Number(e.target.value) || 100;
      this._crop.brightness = pct / 100;
      q('#fpCropBrightVal').textContent = `${pct}%`;
      this._renderCropCanvas();
      this._scheduleCropPreview();
    });

    this.cropCanvas.addEventListener('pointerdown', e => this._onCropPointerDown(e));
  }

  _attachOpenListeners() {
    this._detachOpenListeners();
    const ac = new AbortController();
    this._openAbortController = ac;
    const { signal } = ac;

    window.addEventListener('paste', e => {
      if (!this.el.classList.contains('is-open') || this._crop.open) return;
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
      if (!this.el.classList.contains('is-open') || this._crop.open) return;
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


  _normalizeWallMetaList(sourceWalls, count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const w = Array.isArray(sourceWalls) ? sourceWalls[i] : null;
      out.push({
        materialId: w && w.materialId ? String(w.materialId) : null,
        photoTextureId: w && w.photoTextureId ? String(w.photoTextureId) : null,
        photoMeta: w && w.photoMeta && typeof w.photoMeta === 'object' ? { ...w.photoMeta } : null
      });
    }
    return out;
  }

  _getWallLengthM(idx) {
    const n = this.vertices.length;
    if (n < 2 || idx < 0 || idx >= n) return 1.0;
    const a = this.vertices[idx];
    const b = this.vertices[(idx + 1) % n];
    return Math.max(0.25, Math.hypot(b.x - a.x, b.z - a.z));
  }

  _getCeilingSpanM() {
    if (!Array.isArray(this.vertices) || this.vertices.length < 3) {
      return { wM: 4.8, lM: 6.8, aspect: 4.8 / 6.8 };
    }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < this.vertices.length; i++) {
      const v = this.vertices[i];
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
    const wM = Math.max(0.5, maxZ - minZ);
    const lM = Math.max(0.5, maxX - minX);
    return { wM, lM, aspect: wM / lM };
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
        this.wallMeta = this._normalizeWallMetaList(initialState.walls, this.vertices.length);
        const focusWall = Number.isInteger(initialState.focusWallIndex) ? initialState.focusWallIndex : 0;
        this.selectedWallIndex = Math.max(0, Math.min(this.vertices.length - 1, focusWall));
        this.selectedPhotoTarget = initialState.focusTarget === 'ceiling' ? 'ceiling' : 'wall';
        this.ceilingPhotoTextureId = initialState.ceilingPhotoTextureId ? String(initialState.ceilingPhotoTextureId) : null;
        this.ceilingPhotoMeta = initialState.ceilingPhotoMeta && typeof initialState.ceilingPhotoMeta === 'object' ? { ...initialState.ceilingPhotoMeta } : null;
        this.ceilingPhotoSeeThrough = initialState.ceilingPhotoSeeThrough !== false;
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
      this._updateWallPhotoUI();
      this.render();
      if (initialState && initialState.focusTarget === 'ceiling' && initialState.openCropForCeiling) {
        this.selectedPhotoTarget = 'ceiling';
        this._updateWallPhotoUI();
        if (initialState.cropFile) this.openWallPhotoCropper('ceiling', initialState.cropFile);
        else this._reopenCurrentWallCropper();
      } else if (initialState && Number.isInteger(initialState.openCropForWall)) {
        const wIdx = Math.max(0, Math.min(this.vertices.length - 1, initialState.openCropForWall));
        this.selectedPhotoTarget = 'wall';
        this.selectedWallIndex = wIdx;
        this._updateWallPhotoUI();
        if (initialState.cropFile) {
          this.openWallPhotoCropper(wIdx, initialState.cropFile);
        } else {
          this._reopenCurrentWallCropper();
        }
      }
    });
  }

  close() {
    this.closeWallPhotoCropper();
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
    if (this.cropEl && this.cropEl.parentNode) {
      this.cropEl.parentNode.removeChild(this.cropEl);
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
      this.canvas.style.cursor = this.hoverVertex >= 0
        ? 'grab'
        : (this.hoverEdge >= 0 ? 'copy' : (this.hoverWallEdge >= 0 ? 'pointer' : 'default'));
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
    this.selectedWallIndex = 0;
    this.wallMeta = this._normalizeWallMetaList([], this.vertices.length);
    this.selectedIndices.clear();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this.hoverWallEdge = -1;
    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this._updateWallPhotoUI();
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
      selectedWallIndex: this.selectedWallIndex,
      wallMeta: this.wallMeta.map(m => ({ ...m, photoMeta: m.photoMeta ? { ...m.photoMeta } : null })),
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
    this.selectedWallIndex = Math.max(0, Math.min(this.vertices.length - 1, prev.selectedWallIndex || 0));
    this.wallMeta = this._normalizeWallMetaList(prev.wallMeta, this.vertices.length);
    this.selectedIndices = new Set(
      (prev.selectedIndices || []).filter(i => i >= 0 && i < this.vertices.length)
    );
    this.selectedVertex = this.selectedIndices.size > 0
      ? Array.from(this.selectedIndices)[this.selectedIndices.size - 1]
      : -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this.hoverWallEdge = -1;
    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this._updateWallPhotoUI();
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
    const nextMeta = [];
    for (let i = 0; i < oldLen; i++) {
      if (!this.selectedIndices.has(i)) {
        oldToNew[i] = nextVertices.length;
        nextVertices.push(this.vertices[i]);
        nextMeta.push(this.wallMeta[i] || { materialId: null, photoTextureId: null, photoMeta: null });
      }
    }

    this.screenWallIndex = this._remapScreenWallIndexAfterDeletion(
      oldLen,
      this.screenWallIndex,
      this.selectedIndices,
      oldToNew
    );
    this.selectedWallIndex = this._remapScreenWallIndexAfterDeletion(
      oldLen,
      this.selectedWallIndex,
      this.selectedIndices,
      oldToNew
    );
    this.vertices = nextVertices;
    this.wallMeta = nextMeta;
    this.selectedIndices.clear();
    this.selectedVertex = -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this.hoverWallEdge = -1;

    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this._updateWallPhotoUI();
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
    const nextMeta = [];
    for (let i = 0; i < oldLen; i++) {
      if (i !== idx) {
        oldToNew[i] = nextVertices.length;
        nextVertices.push(this.vertices[i]);
        nextMeta.push(this.wallMeta[i] || { materialId: null, photoTextureId: null, photoMeta: null });
      }
    }
    this.screenWallIndex = this._remapScreenWallIndexAfterDeletion(oldLen, this.screenWallIndex, delSet, oldToNew);
    this.selectedWallIndex = this._remapScreenWallIndexAfterDeletion(oldLen, this.selectedWallIndex, delSet, oldToNew);
    this.vertices = nextVertices;
    this.wallMeta = nextMeta;

    const nextSelected = new Set();
    this.selectedIndices.forEach(s => {
      if (s !== idx && oldToNew[s] !== undefined) nextSelected.add(oldToNew[s]);
    });
    this.selectedIndices = nextSelected;
    this.selectedVertex = nextSelected.size > 0 ? Array.from(nextSelected)[nextSelected.size - 1] : -1;
    this.hoverVertex = -1;
    this.hoverEdge = -1;
    this.hoverWallEdge = -1;

    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this._updateWallPhotoUI();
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
      const hasImage = Boolean(this.image);
      this._applyMetersPerPixel(newMpp, { rescaleVertices: hasImage, preserveView: hasImage });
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
    this.wallMeta = this._normalizeWallMetaList([], this.vertices.length);
    this.selectedWallIndex = 0;
    this._updateStats();
    this._updateScaleUI();
    this._updateSelectionUI();
    this._updateWallPhotoUI();
    this.render();
  }

  /* ------------------------------------------------------------------------
     Фото-текстуры стен + редактор перспективной коррекции (Canvas 2D)
     ------------------------------------------------------------------------ */
  _updateWallPhotoUI() {
    const n = this.vertices.length;
    if (n === 0) return;
    if (this.wallMeta.length !== n) {
      this.wallMeta = this._normalizeWallMetaList(this.wallMeta, n);
    }
    this.selectedWallIndex = Math.max(0, Math.min(n - 1, this.selectedWallIndex));

    const q = sel => this.el.querySelector(sel);
    const listEl = q('#fpWallSelectorList');
    const ceilBtn = q('#fpSelectCeilingBtn');
    const ceilBadge = q('#fpCeilingPhotoBadge');
    const ceilSeeRow = q('#fpCeilingSeeThroughRow');
    const ceilSeeChk = q('#fpCeilingSeeThroughCheck');
    const badgeEl = q('#fpSelectedWallBadge');
    const dimsEl = q('#fpWallPhotoDims');
    const emptyEl = q('#fpWallPhotoEmpty');
    const imgEl = q('#fpWallPhotoPreviewImg');
    const editBtn = q('#fpEditWallPhotoBtn');
    const delBtn = q('#fpDeleteWallPhotoBtn');

    const isCeilingSel = this.selectedPhotoTarget === 'ceiling';
    const hasCeilId = Boolean(this.ceilingPhotoTextureId);
    const ceilEntry = hasCeilId ? WallTextureStore.getTexture(this.ceilingPhotoTextureId) : null;

    if (ceilBtn && ceilBadge) {
      ceilBtn.classList.toggle('is-selected', isCeilingSel);
      ceilBtn.setAttribute('aria-pressed', String(isCeilingSel));
      ceilBadge.className = `fp-wall-pill-badge ${ceilEntry ? 'has-photo' : (hasCeilId ? 'is-missing' : '')}`;
      ceilBadge.textContent = ceilEntry ? '📷 Фото' : (hasCeilId ? 'Нет в файле' : '—');
    }
    if (ceilSeeRow) ceilSeeRow.style.display = (isCeilingSel || Boolean(ceilEntry)) ? 'flex' : 'none';
    if (ceilSeeChk) ceilSeeChk.checked = this.ceilingPhotoSeeThrough !== false;

    if (listEl) {
      listEl.innerHTML = this.vertices.map((_, wi) => {
        const lenM = this._getWallLengthM(wi);
        const wm = this.wallMeta[wi];
        const hasId = Boolean(wm && wm.photoTextureId);
        const loaded = hasId ? WallTextureStore.getTexture(wm.photoTextureId) : null;
        const badgeCls = loaded ? 'has-photo' : (hasId ? 'is-missing' : '');
        const badgeTxt = loaded ? '📷 Фото' : (hasId ? 'Нет в файле' : '—');
        const selCls = !isCeilingSel && wi === this.selectedWallIndex ? 'is-selected' : '';
        return `
          <button type="button" class="fp-wall-pill ${selCls}" data-fp-select-wall="${wi}" role="option" aria-selected="${!isCeilingSel && wi === this.selectedWallIndex}">
            <span>#${wi + 1}${wi === this.screenWallIndex ? ' ★' : ''} · ${lenM.toFixed(2)}м</span>
            <span class="fp-wall-pill-badge ${badgeCls}">${badgeTxt}</span>
          </button>`;
      }).join('');

      listEl.querySelectorAll('[data-fp-select-wall]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.selectedPhotoTarget = 'wall';
          this.selectedWallIndex = Number(btn.dataset.fpSelectWall) || 0;
          this._updateWallPhotoUI();
          this.render();
        });
      });
    }

    let hasId = false;
    let entry = null;

    if (isCeilingSel) {
      const span = this._getCeilingSpanM();
      hasId = hasCeilId;
      entry = ceilEntry;
      if (badgeEl) badgeEl.textContent = 'Потолок (люстры)';
      if (dimsEl) dimsEl.textContent = `Габариты потолка: ${span.wM.toFixed(2)} × ${span.lM.toFixed(2)} м (верх = экран)`;
    } else {
      const curIdx = this.selectedWallIndex;
      const curLen = this._getWallLengthM(curIdx);
      const curMeta = this.wallMeta[curIdx];
      hasId = Boolean(curMeta && curMeta.photoTextureId);
      entry = hasId ? WallTextureStore.getTexture(curMeta.photoTextureId) : null;
      if (badgeEl) badgeEl.textContent = `Стена #${curIdx + 1}${curIdx === this.screenWallIndex ? ' (Экран)' : ''}`;
      if (dimsEl) dimsEl.textContent = `Габариты стены: ${curLen.toFixed(2)} м × ${this.roomHeight.toFixed(2)} м`;
    }

    const hintFileName = entry?.meta?.fileName
      || (isCeilingSel ? this.ceilingPhotoMeta?.fileName : this.wallMeta[this.selectedWallIndex]?.photoMeta?.fileName)
      || '';

    if (entry && entry.objectUrl) {
      if (imgEl) {
        imgEl.src = entry.objectUrl;
        imgEl.hidden = false;
      }
      if (emptyEl) emptyEl.hidden = true;
      if (editBtn) editBtn.disabled = false;
      if (delBtn) delBtn.disabled = false;
      if (dimsEl && hintFileName) {
        dimsEl.textContent += ` • ${hintFileName}`;
      }
    } else {
      if (imgEl) {
        imgEl.removeAttribute('src');
        imgEl.hidden = true;
      }
      if (emptyEl) {
        emptyEl.hidden = false;
        emptyEl.classList.toggle('is-missing', hasId);
        if (hasId) {
          emptyEl.textContent = 'Фото не вшито в сохранённый файл — загрузите изображение или перетащите сюда';
        } else {
          emptyEl.textContent = isCeilingSel
            ? 'Загрузите фото или план потолка с люстрами/светильниками (верх фото = стена экрана)'
            : 'Фото не загружено — выберите файл или перетащите сюда';
        }
      }
      if (editBtn) editBtn.disabled = true;
      if (delBtn) delBtn.disabled = !hasId;
    }
  }

  _deleteCeilingPhoto() {
    if (this.ceilingPhotoTextureId) {
      WallTextureStore.deleteTexture(this.ceilingPhotoTextureId);
      WallPhotoDiskStore.deleteTextureRecord(this.ceilingPhotoTextureId);
    }
    this.ceilingPhotoTextureId = null;
    this.ceilingPhotoMeta = null;
    this._updateWallPhotoUI();
    this.render();
    this._showNotice('Фото потолка удалено');
  }

  _deleteWallPhoto(wallIdx) {
    const wm = this.wallMeta[wallIdx];
    if (!wm) return;
    if (wm.photoTextureId) {
      WallTextureStore.deleteTexture(wm.photoTextureId);
      WallPhotoDiskStore.deleteTextureRecord(wm.photoTextureId);
    }
    wm.photoTextureId = null;
    wm.photoMeta = null;
    this._updateWallPhotoUI();
    this.render();
    this._showNotice(`Фото стены #${wallIdx + 1} удалено`);
  }

  async _reopenCurrentWallCropper() {
    const isCeiling = this.selectedPhotoTarget === 'ceiling';
    const target = isCeiling ? 'ceiling' : this.selectedWallIndex;
    const texId = isCeiling ? this.ceilingPhotoTextureId : this.wallMeta[this.selectedWallIndex]?.photoTextureId;
    let entry = texId ? WallTextureStore.getTexture(texId) : null;

    if ((!entry || !entry.blob) && texId) {
      const rec = await WallPhotoDiskStore.getTextureRecord(texId);
      if (rec && rec.dataUrl) {
        const blob = await WallTextureStore.dataUrlToBlob(rec.dataUrl);
        entry = WallTextureStore.saveTexture(texId, blob, rec.meta || {});
      }
    }

    if (!entry || !entry.blob) {
      this.el.querySelector('#fpWallPhotoPickBtn')?.click();
      return;
    }
    this.openWallPhotoCropper(target, entry.blob, {
      fileName: entry.meta?.fileName || ''
    });
  }

  openWallPhotoCropper(target, fileOrBlob = null, opts = {}) {
    const isCeiling = target === 'ceiling';
    const init = opts?.initialParams || null;
    this._crop.targetType = isCeiling ? 'ceiling' : 'wall';
    this._crop.wallIndex = isCeiling ? 0 : Math.max(0, Math.min(this.vertices.length - 1, Number(target) || 0));
    this._crop.open = true;
    this._crop.mode = init?.mode === 'rect' ? 'rect' : 'quad';
    this._crop.fileHandle = opts?.fileHandle || null;
    this._crop.fileName = opts?.fileName || (fileOrBlob && fileOrBlob.name) || '';
    this._crop.initialParams = init;
    this._crop.rotationDeg = Number(init?.rotationDeg) || 0;
    this._crop.flipX = Boolean(init?.flipX);
    this._crop.brightness = Number.isFinite(Number(init?.brightness)) ? Number(init.brightness) : 1.0;
    this._crop.quad = (Array.isArray(init?.quad) && init.quad.length === 4)
      ? init.quad.map(p => ({ x: Number(p.x), y: Number(p.y) }))
      : [
          { x: 0.06, y: 0.06 },
          { x: 0.94, y: 0.06 },
          { x: 0.94, y: 0.94 },
          { x: 0.06, y: 0.94 }
        ];
    this._crop.draggingCorner = -1;
    this._crop.hoverCorner = -1;

    const q = sel => this.cropEl.querySelector(sel);
    if (isCeiling) {
      const span = this._getCeilingSpanM();
      q('#fpCropTitle').textContent = 'Обрезка фото потолка (люстры и светильники)';
      q('#fpCropSubTitle').textContent = `Пропорции потолка: ${span.wM.toFixed(2)} × ${span.lM.toFixed(2)} м (верх фото = фронт/экран, аспект ${span.aspect.toFixed(2)}:1)`;
      q('#fpCropAspectBadge').textContent = `${span.aspect.toFixed(2)} : 1`;
      q('#fpCropApplyBtn').textContent = 'Применить текстуру к потолку';
    } else {
      const lenM = this._getWallLengthM(this._crop.wallIndex);
      const aspect = lenM / Math.max(1.5, this.roomHeight);
      q('#fpCropTitle').textContent = `Обрезка фото для Стены #${this._crop.wallIndex + 1}`;
      q('#fpCropSubTitle').textContent = `Пропорции стены: ${lenM.toFixed(2)} × ${this.roomHeight.toFixed(2)} м (аспект ${aspect.toFixed(2)}:1)`;
      q('#fpCropAspectBadge').textContent = `${aspect.toFixed(2)} : 1`;
      q('#fpCropApplyBtn').textContent = 'Применить текстуру к стене';
    }
    q('#fpCropBrightRange').value = '100';
    q('#fpCropBrightVal').textContent = '100%';
    this._syncCropModeUI();

    this.cropEl.classList.add('is-open');
    this._attachCropListeners();
    const brightPct = Math.round(this._crop.brightness * 100);
    q('#fpCropBrightRange').value = String(brightPct);
    q('#fpCropBrightVal').textContent = `${brightPct}%`;
    this._syncCropModeUI();

    this.cropEl.classList.add('is-open');
    this._attachCropListeners();
    requestAnimationFrame(() => {
      this._resizeCropCanvas();
      if (fileOrBlob) {
        this._loadImageIntoCropper(fileOrBlob, opts);
      } else {
        this._renderCropCanvas();
      }
    });
  }

  closeWallPhotoCropper() {
    this._crop.open = false;
    this._crop.draggingCorner = -1;
    clearTimeout(this._previewTimer);
    if (this._cropAbortController) {
      this._cropAbortController.abort();
      this._cropAbortController = null;
    }
    if (this._crop.rawObjectUrl) {
      try { URL.revokeObjectURL(this._crop.rawObjectUrl); } catch (_) {}
      this._crop.rawObjectUrl = null;
    }
    this._crop.rawImg = null;
    this._crop.srcCanvas = null;
    if (this.cropEl) this.cropEl.classList.remove('is-open');
  }

  _attachCropListeners() {
    if (this._cropAbortController) this._cropAbortController.abort();
    const ac = new AbortController();
    this._cropAbortController = ac;
    const { signal } = ac;

    window.addEventListener('pointermove', e => this._onCropPointerMove(e), { signal });
    window.addEventListener('pointerup', () => this._onCropPointerUp(), { signal });
    window.addEventListener('resize', () => {
      if (this._crop.open) this._resizeCropCanvas();
    }, { signal });
    window.addEventListener('paste', e => {
      if (!this._crop.open) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) this._loadImageIntoCropper(blob, { fileHandle: null, fileName: blob.name || 'clipboard-image.png' });
          break;
        }
      }
    }, { signal });
    window.addEventListener('keydown', e => {
      if (this._crop.open && e.key === 'Escape') {
        e.stopPropagation();
        this.closeWallPhotoCropper();
      }
    }, { signal, capture: true });
  }

  _syncCropModeUI() {
    this.cropEl.querySelectorAll('[data-fp-crop-mode]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.fpCropMode === this._crop.mode);
    });
  }

  _loadImageIntoCropper(fileOrBlob, opts = {}) {
    if (!fileOrBlob) return;
    if (Object.prototype.hasOwnProperty.call(opts, 'fileHandle')) {
      this._crop.fileHandle = opts.fileHandle || null;
    }
    if (opts.fileName !== undefined) {
      this._crop.fileName = String(opts.fileName || '');
    } else if (fileOrBlob.name) {
      this._crop.fileName = fileOrBlob.name;
    }
    const init = opts.initialParams || null;

    if (this._crop.rawObjectUrl) {
      try { URL.revokeObjectURL(this._crop.rawObjectUrl); } catch (_) {}
    }
    const objUrl = URL.createObjectURL(fileOrBlob);
    this._crop.rawObjectUrl = objUrl;
    const img = new Image();
    img.onload = () => {
      this._crop.rawImg = img;
      this._crop.rotationDeg = Number(init?.rotationDeg) || 0;
      this._crop.flipX = Boolean(init?.flipX);
      this._crop.srcCanvas = buildTransformedSourceCanvas(img, this._crop.rotationDeg, this._crop.flipX, 1800);
      this._crop.quad = (Array.isArray(init?.quad) && init.quad.length === 4)
        ? init.quad.map(p => ({ x: Number(p.x), y: Number(p.y) }))
        : [
            { x: 0.05, y: 0.05 },
            { x: 0.95, y: 0.05 },
            { x: 0.95, y: 0.95 },
            { x: 0.05, y: 0.95 }
          ];
      this._crop.initialParams = null;
      // Освобождаем временный ObjectURL исходника, изображение уже отрисовано в srcCanvas
      if (this._crop.rawObjectUrl === objUrl) {
        try { URL.revokeObjectURL(objUrl); } catch (_) {}
        this._crop.rawObjectUrl = null;
      }
      this._renderCropCanvas();
      this._scheduleCropPreview();
    };
    img.onerror = () => {
      if (this._crop.rawObjectUrl === objUrl) {
        try { URL.revokeObjectURL(objUrl); } catch (_) {}
        this._crop.rawObjectUrl = null;
      }
      this._showNotice('Не удалось загрузить изображение стены', 'danger');
    };
    img.src = objUrl;
  }

  _resizeCropCanvas() {
    const stage = this.cropEl.querySelector('#fpCropStage');
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cropCanvas.width = Math.max(260, Math.round(rect.width * dpr));
    this.cropCanvas.height = Math.max(220, Math.round(rect.height * dpr));
    this.cropCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._renderCropCanvas();
  }

  _renderCropCanvas() {
    const ctx = this.cropCtx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = this.cropCanvas.width / dpr;
    const ch = this.cropCanvas.height / dpr;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    ctx.clearRect(0, 0, cw, ch);
    const src = this._crop.srcCanvas;
    if (!src) {
      ctx.font = '600 14px Manrope, sans-serif';
      ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Загрузите фото стены или перетащите сюда', cw * 0.5, ch * 0.5);
      return;
    }

    const pad = 26;
    const availW = Math.max(60, cw - pad * 2);
    const availH = Math.max(60, ch - pad * 2);
    const sc = Math.min(availW / src.width, availH / src.height);
    const dw = src.width * sc;
    const dh = src.height * sc;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;
    this._crop.drawRect = { x: dx, y: dy, w: dw, h: dh };

    ctx.save();
    ctx.filter = `brightness(${this._crop.brightness.toFixed(2)})`;
    ctx.drawImage(src, dx, dy, dw, dh);
    ctx.restore();

    const pts = this._crop.quad.map(p => ({ x: dx + p.x * dw, y: dy + p.y * dh }));

    // Затемнение области вне выбранного четырёхугольника
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 18, 0.58)';
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 3; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill('evenodd');
    ctx.restore();

    // Вспомогательная проективная сетка 3×3 внутри четырёхугольника
    const H = computeHomographyMatrix(pts);
    if (H) {
      const evalH = (u, v) => {
        const w = H[6] * u + H[7] * v + H[8];
        return { x: (H[0] * u + H[1] * v + H[2]) / w, y: (H[3] * u + H[4] * v + H[5]) / w };
      };
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1;
      [1 / 3, 2 / 3].forEach(t => {
        const h0 = evalH(0, t), h1 = evalH(1, t);
        ctx.beginPath(); ctx.moveTo(h0.x, h0.y); ctx.lineTo(h1.x, h1.y); ctx.stroke();
        const v0 = evalH(t, 0), v1 = evalH(t, 1);
        ctx.beginPath(); ctx.moveTo(v0.x, v0.y); ctx.lineTo(v1.x, v1.y); ctx.stroke();
      });
      ctx.restore();
    }

    // Контур 4-угольника
    ctx.strokeStyle = isLight ? '#0284c7' : '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();

    // Угловые маркеры TL, TR, BR, BL
    const labels = ['TL', 'TR', 'BR', 'BL'];
    pts.forEach((p, idx) => {
      const isActive = idx === this._crop.draggingCorner || idx === this._crop.hoverCorner;
      ctx.fillStyle = isActive ? '#f59e0b' : (isLight ? '#0284c7' : '#22d3ee');
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isActive ? 9 : 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 10px Manrope, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[idx], p.x, p.y - 16);
    });
  }

  _onCropPointerDown(e) {
    if (!this._crop.srcCanvas || e.button !== 0) return;
    const rect = this.cropCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const dr = this._crop.drawRect;
    let best = -1;
    let bestD = 22;
    this._crop.quad.forEach((p, idx) => {
      const px = dr.x + p.x * dr.w;
      const py = dr.y + p.y * dr.h;
      const d = Math.hypot(px - sx, py - sy);
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    });
    if (best >= 0) {
      this._crop.draggingCorner = best;
      this._renderCropCanvas();
    }
  }

  _onCropPointerMove(e) {
    if (!this._crop.open || !this._crop.srcCanvas) return;
    const rect = this.cropCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const dr = this._crop.drawRect;

    if (this._crop.draggingCorner < 0) {
      let hv = -1;
      this._crop.quad.forEach((p, idx) => {
        const px = dr.x + p.x * dr.w;
        const py = dr.y + p.y * dr.h;
        if (Math.hypot(px - sx, py - sy) < 20) hv = idx;
      });
      if (hv !== this._crop.hoverCorner) {
        this._crop.hoverCorner = hv;
        this.cropCanvas.style.cursor = hv >= 0 ? 'grab' : 'crosshair';
        this._renderCropCanvas();
      }
      return;
    }

    const nx = Math.max(0, Math.min(1, (sx - dr.x) / Math.max(1, dr.w)));
    const ny = Math.max(0, Math.min(1, (sy - dr.y) / Math.max(1, dr.h)));
    const idx = this._crop.draggingCorner;
    const q = this._crop.quad.map(p => ({ ...p }));

    if (this._crop.mode === 'rect') {
      const opp = (idx + 2) % 4;
      const minGap = 0.04;
      let cx = nx, cy = ny;
      if (idx === 0 || idx === 3) cx = Math.min(cx, q[opp].x - minGap);
      else cx = Math.max(cx, q[opp].x + minGap);
      if (idx === 0 || idx === 1) cy = Math.min(cy, q[opp].y - minGap);
      else cy = Math.max(cy, q[opp].y + minGap);

      q[idx].x = cx; q[idx].y = cy;
      if (idx === 0) { q[3].x = cx; q[1].y = cy; }
      else if (idx === 1) { q[2].x = cx; q[0].y = cy; }
      else if (idx === 2) { q[1].x = cx; q[3].y = cy; }
      else { q[0].x = cx; q[2].y = cy; }
      this._crop.quad = q;
    } else {
      q[idx] = { x: nx, y: ny };
      if (isConvexQuad(q)) {
        this._crop.quad = q;
      }
    }

    this._renderCropCanvas();
    this._scheduleCropPreview();
  }

  _onCropPointerUp() {
    if (this._crop.draggingCorner >= 0) {
      this._crop.draggingCorner = -1;
      this._renderCropCanvas();
      this._scheduleCropPreview(true);
    }
  }

  _getActiveCropAspect() {
    if (this._crop.targetType === 'ceiling') {
      return this._getCeilingSpanM().aspect;
    }
    const lenM = this._getWallLengthM(this._crop.wallIndex);
    return lenM / Math.max(1.5, this.roomHeight);
  }

  _scheduleCropPreview(immediate = false) {
    clearTimeout(this._previewTimer);
    if (!this._crop.srcCanvas) return;
    const run = () => {
      if (!this._crop.srcCanvas) return;
      const aspect = this._getActiveCropAspect();
      const prevCanvas = warpWallPhotoToCanvas(this._crop.srcCanvas, this._crop.quad, aspect, this._crop.brightness, 280);
      const pCtx = this.cropPreviewCanvas.getContext('2d');
      this.cropPreviewCanvas.width = prevCanvas.width;
      this.cropPreviewCanvas.height = prevCanvas.height;
      pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
      pCtx.drawImage(prevCanvas, 0, 0);

      const safeAspect = Math.max(0.25, Math.min(6.0, aspect));
      const outW = safeAspect >= 1 ? 1024 : Math.max(64, Math.round(1024 * safeAspect));
      const outH = safeAspect >= 1 ? Math.max(64, Math.round(1024 / safeAspect)) : 1024;
      const noteEl = this.cropEl.querySelector('#fpCropOutSizeNote');
      if (noteEl) noteEl.textContent = `Итоговый размер: ${outW} × ${outH} px (WebP / JPEG)`;
    };
    if (immediate) run();
    else this._previewTimer = setTimeout(run, 45);
  }

  async _applyWallPhotoCrop() {
    if (!this._crop.srcCanvas) {
      this.closeWallPhotoCropper();
      return;
    }
    const isCeiling = this._crop.targetType === 'ceiling';
    const wallIdx = this._crop.wallIndex;
    const aspect = this._getActiveCropAspect();
    const finalCanvas = warpWallPhotoToCanvas(this._crop.srcCanvas, this._crop.quad, aspect, this._crop.brightness, 1024);
    const blob = await canvasToOptimizedBlob(finalCanvas);
    if (!blob) {
      this._showNotice('Не удалось сжать текстуру', 'danger');
      return;
    }

    const fileName = this._crop.fileName || '';
    const perspectiveMode = this._crop.mode === 'rect' ? 'rect' : 'quad';

    const meta = {
      width: finalCanvas.width,
      height: finalCanvas.height,
      brightness: Number(this._crop.brightness.toFixed(2)),
      rotationDeg: this._crop.rotationDeg,
      flipX: this._crop.flipX,
      aspect: Number(aspect.toFixed(3)),
      fileName,
      perspectiveMode
    };

    if (isCeiling) {
      const texId = this.ceilingPhotoTextureId || `ctex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      WallTextureStore.saveTexture(texId, blob, meta);
      await WallPhotoDiskStore.saveTextureRecord(texId, blob, meta);
      this.ceilingPhotoTextureId = texId;
      this.ceilingPhotoMeta = meta;
      this.selectedPhotoTarget = 'ceiling';
      this.closeWallPhotoCropper();
      this._updateWallPhotoUI();
      this.render();
      this._showNotice(`Фото потолка (${Math.round(blob.size / 1024)} КБ) применено`);
      return;
    }

    if (this.wallMeta.length !== this.vertices.length) {
      this.wallMeta = this._normalizeWallMetaList(this.wallMeta, this.vertices.length);
    }
    const wm = this.wallMeta[wallIdx] || { materialId: null, photoTextureId: null, photoMeta: null };
    const texId = wm.photoTextureId || `wtex_${Date.now()}_${wallIdx}_${Math.random().toString(36).slice(2, 6)}`;

    WallTextureStore.saveTexture(texId, blob, meta);
    await WallPhotoDiskStore.saveTextureRecord(texId, blob, meta);
    wm.photoTextureId = texId;
    wm.photoMeta = meta;
    this.wallMeta[wallIdx] = wm;
    this.selectedPhotoTarget = 'wall';

    this.closeWallPhotoCropper();
    this._updateWallPhotoUI();
    this.render();
    this._showNotice(`Фото-текстура для Стены #${wallIdx + 1} (${Math.round(blob.size / 1024)} КБ) применена`);
  }

  async _exportProjectJson() {
    try {
      const val = this._updateStats();
      if (!val.valid) {
        this._showNotice('Нельзя сохранить: контур помещения невалиден', 'danger');
        return;
      }
      const wallTextures = {};
      const packTex = async texId => {
        if (!texId || wallTextures[texId]) return;
        const entry = WallTextureStore.getTexture(texId);
        if (entry && entry.blob) {
          wallTextures[texId] = {
            dataUrl: await WallTextureStore.blobToDataUrl(entry.blob),
            meta: entry.meta || {}
          };
          return;
        }
        const rec = await WallPhotoDiskStore.getTextureRecord(texId);
        if (rec && typeof rec.dataUrl === 'string' && rec.dataUrl.startsWith('data:image/')) {
          wallTextures[texId] = { dataUrl: rec.dataUrl, meta: rec.meta || {} };
        }
      };

      for (let i = 0; i < this.wallMeta.length; i++) {
        await packTex(this.wallMeta[i]?.photoTextureId);
      }
      await packTex(this.ceilingPhotoTextureId);

      const projectName = typeof window !== 'undefined' && typeof window.getAcousticProjectName === 'function'
        ? window.getAcousticProjectName()
        : `Проект ${this.vertices.length} стен`;
      const bundle = {
        format: 'ACOUSTIC_LAB_PROJECT_PHOTOS_V1',
        projectName,
        exportedAt: new Date().toISOString(),
        floorplan: {
          polygon: this.vertices.map(v => ({ x: v.x, z: v.z })),
          screenWallIndex: this.screenWallIndex,
          H: Number(this.roomHeight.toFixed(2)),
          walls: this.wallMeta.map(m => ({ ...m })),
          ceilingPhotoTextureId: this.ceilingPhotoTextureId || null,
          ceilingPhotoMeta: this.ceilingPhotoMeta ? { ...this.ceilingPhotoMeta } : null,
          ceilingPhotoSeeThrough: this.ceilingPhotoSeeThrough !== false
        },
        wallTextures
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (typeof window !== 'undefined' && typeof window.getAcousticProjectFilename === 'function')
        ? window.getAcousticProjectFilename('json')
        : `acoustic-room-photos-${this.vertices.length}walls.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this._showNotice(`Проект с фото сохранён в ${a.download}`);
    } catch (err) {
      console.error('Ошибка экспорта .json:', err);
      this._showNotice('Не удалось сохранить проект (.json)', 'danger');
    }
  }

  async _importProjectJsonFile(file) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const fp = parsed.floorplan || (parsed.atmosState ? parsed.atmosState : null);
      if (!fp || !Array.isArray(fp.polygon) || fp.polygon.length < 3) {
        throw new Error('В файле не найден контур помещения');
      }

      this._pushUndo();
      WallTextureStore.clearAll();
      await WallPhotoDiskStore.clearAll();

      const nextWalls = this._normalizeWallMetaList(fp.walls, fp.polygon.length);
      let nextCeilId = fp.ceilingPhotoTextureId ? String(fp.ceilingPhotoTextureId) : null;

      const saveTexBoth = async (texId, dataUrl, meta = {}) => {
        if (!texId || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return;
        const blob = await WallTextureStore.dataUrlToBlob(dataUrl);
        WallTextureStore.saveTexture(texId, blob, meta, { silent: true });
        await WallPhotoDiskStore.saveTextureRecord(texId, dataUrl, meta);
      };

      const texMap = {
        ...(parsed.textures && typeof parsed.textures === 'object' ? parsed.textures : {}),
        ...(parsed.wallTextures && typeof parsed.wallTextures === 'object' ? parsed.wallTextures : {})
      };
      for (const [rawKey, rawVal] of Object.entries(texMap)) {
        const dataUrl = typeof rawVal === 'string' ? rawVal : (rawVal?.dataUrl || rawVal?.dataURL || rawVal?.url);
        if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) continue;
        const meta = (rawVal && typeof rawVal === 'object' && rawVal.meta) ? rawVal.meta : {};
        let targetId = rawKey;
        if (rawKey === 'ceiling') {
          if (!nextCeilId) nextCeilId = `ctex_${Date.now()}`;
          targetId = nextCeilId;
        } else {
          const m = /^wall_(\d+)$|^(\d+)$/.exec(rawKey);
          if (m) {
            const wi = Number(m[1] ?? m[2]);
            if (nextWalls[wi]) {
              if (!nextWalls[wi].photoTextureId) nextWalls[wi].photoTextureId = `wtex_${Date.now()}_${wi}`;
              targetId = nextWalls[wi].photoTextureId;
            }
          }
        }
        await saveTexBoth(targetId, dataUrl, meta);
      }

      if (Array.isArray(fp.walls)) {
        for (let i = 0; i < nextWalls.length; i++) {
          const sw = fp.walls[i];
          const inlineUrl = sw?.photoTextureDataUrl || sw?.textureDataUrl || sw?.photoDataUrl || sw?.dataUrl;
          if (typeof inlineUrl === 'string' && inlineUrl.startsWith('data:image/')) {
            if (!nextWalls[i].photoTextureId) nextWalls[i].photoTextureId = `wtex_${Date.now()}_${i}`;
            await saveTexBoth(nextWalls[i].photoTextureId, inlineUrl, sw.photoMeta || {});
          }
        }
      }
      const inlineCeil = fp.ceilingPhotoDataUrl || parsed.ceilingPhotoDataUrl;
      if (typeof inlineCeil === 'string' && inlineCeil.startsWith('data:image/')) {
        if (!nextCeilId) nextCeilId = `ctex_${Date.now()}`;
        await saveTexBoth(nextCeilId, inlineCeil, fp.ceilingPhotoMeta || {});
      }

      this.vertices = fp.polygon.map(p => ({ x: Number(p.x), z: Number(p.z) }));
      this.screenWallIndex = Math.max(0, Math.min(this.vertices.length - 1, fp.screenWallIndex || 0));
      if (Number.isFinite(Number(fp.H))) {
        this.roomHeight = Number(fp.H);
        const hr = this.el.querySelector('#fpHeightRange');
        if (hr) hr.value = String(this.roomHeight);
        const hv = this.el.querySelector('#fpHeightVal');
        if (hv) hv.textContent = `${this.roomHeight.toFixed(2)} м`;
      }
      this.wallMeta = nextWalls;
      this.ceilingPhotoTextureId = nextCeilId;
      this.ceilingPhotoMeta = fp.ceilingPhotoMeta && typeof fp.ceilingPhotoMeta === 'object' ? { ...fp.ceilingPhotoMeta } : null;
      this.ceilingPhotoSeeThrough = fp.ceilingPhotoSeeThrough !== false;
      this.selectedPhotoTarget = 'wall';
      this.selectedWallIndex = 0;
      this.selectedIndices.clear();
      this.selectedVertex = -1;
      WallTextureStore.notifyBatch();
      this._updateStats();
      this._updateScaleUI();
      this._updateSelectionUI();
      this._updateWallPhotoUI();
      this.fitView();
      this.render();
      this._showNotice(`Загружен проект из ${file.name}`);
    } catch (err) {
      console.error('Ошибка импорта .json:', err);
      this._showNotice('Не удалось загрузить файл проекта (.json)', 'danger');
    }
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
      this.wallMeta.splice(midIdx + 1, 0, { materialId: null, photoTextureId: null, photoMeta: null });
      if (this.screenWallIndex > midIdx) this.screenWallIndex++;
      if (this.selectedWallIndex > midIdx) this.selectedWallIndex++;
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
      this._updateWallPhotoUI();
      this.render();
      return;
    }

    // Клик по сегменту стены -> выбор стены для фото-текстуры
    const edgeHit = this._hitTestEdge(sx, sy, 11);
    if (edgeHit >= 0) {
      this.selectedPhotoTarget = 'wall';
      this.selectedWallIndex = edgeHit;
      this._updateWallPhotoUI();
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
      this._updateWallPhotoUI();
      this.render();
      return;
    }

    if (!this.el.classList.contains('is-open')) return;
    if (this.mode === 'edit') {
      const hv = this._hitTestVertex(sx, sy, 12);
      const he = hv >= 0 ? -1 : this._hitTestEdgeMidpoint(sx, sy, 13);
      const hw = (hv >= 0 || he >= 0) ? -1 : this._hitTestEdge(sx, sy, 11);
      if (hv !== this.hoverVertex || he !== this.hoverEdge || hw !== this.hoverWallEdge) {
        this.hoverVertex = hv;
        this.hoverEdge = he;
        this.hoverWallEdge = hw;
        this._syncCursor();
        this.render();
      }
    } else if (this.mode === 'screen') {
      const he = this._hitTestEdge(sx, sy, 14);
      if (he !== this.hoverEdge) {
        this.hoverEdge = he;
        this.hoverWallEdge = -1;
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
        const isSelectedWall = i === this.selectedWallIndex;
        const isHoverWall = (this.mode === 'screen' && i === this.hoverEdge) || (this.mode === 'edit' && i === this.hoverWallEdge);
        const wm = this.wallMeta[i];
        const hasLoadedPhoto = Boolean(wm && wm.photoTextureId && WallTextureStore.getTexture(wm.photoTextureId));

        if (isSelectedWall) {
          ctx.save();
          ctx.strokeStyle = isLight ? 'rgba(217, 119, 6, 0.34)' : 'rgba(245, 158, 11, 0.38)';
          ctx.lineWidth = 9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sa.sx, sa.sy);
          ctx.lineTo(sb.sx, sb.sy);
          ctx.stroke();
          ctx.restore();
        }

        ctx.strokeStyle = isSelectedWall
          ? '#f59e0b'
          : (isScreen
            ? (isLight ? '#059669' : '#10b981')
            : (isHoverWall ? '#fbbf24' : (isLight ? '#0284c7' : '#22d3ee')));
        ctx.lineWidth = (isScreen || isSelectedWall) ? 4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(sa.sx, sa.sy);
        ctx.lineTo(sb.sx, sb.sy);
        ctx.stroke();

        // Подпись длины стены и + ручка
        const midX = (sa.sx + sb.sx) * 0.5;
        const midY = (sa.sy + sb.sy) * 0.5;
        const lenM = Math.hypot(b.x - a.x, b.z - a.z);
        const baseLenTxt = this.unitMode === 'mm' ? `${Math.round(lenM * 1000)} мм` : `${lenM.toFixed(2)} м`;
        const label = `#${i + 1}: ${baseLenTxt}${hasLoadedPhoto ? ' 📷' : ''}`;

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
    let outMeta = this._normalizeWallMetaList(this.wallMeta, centered.length);
    if (signedAreaXZ(centered) < 0) {
      const n = centered.length;
      const reversed = [];
      const reversedMeta = [];
      const oldToNew = new Map();
      for (let i = n - 1; i >= 0; i--) reversed.push(centered[i]);
      for (let i = 0; i < n; i++) {
        const oldIdx = n - 1 - ((i + 1) % n);
        oldToNew.set(oldIdx, i);
        reversedMeta.push(outMeta[oldIdx] || { materialId: null, photoTextureId: null, photoMeta: null });
      }
      WallPhotoDiskStore.remapWallKeys(oldToNew);
      screenIdx = n - 1 - ((screenIdx + 1) % n);
      centered = reversed;
      outMeta = reversedMeta;
    }

    const payload = {
      roomShapeMode: 'polygon',
      polygon: centered,
      screenWallIndex: screenIdx,
      walls: outMeta,
      ceilingPhotoTextureId: this.ceilingPhotoTextureId || null,
      ceilingPhotoMeta: this.ceilingPhotoMeta ? { ...this.ceilingPhotoMeta } : null,
      ceilingPhotoSeeThrough: this.ceilingPhotoSeeThrough !== false,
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
    COMPLEX_ROOM_TEMPLATES,
    WallTextureStore,
    WallPhotoDiskStore
  };
  window.dispatchEvent(new CustomEvent('room-floorplan-importer:ready'));
}

