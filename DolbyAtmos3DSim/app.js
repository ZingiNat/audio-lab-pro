    /* ==========================================================================
       1. THREE-MODE THEME MANAGER (Dark default | Light | System)
       ========================================================================== */
    const ThemeManager = (() => {
      const STORAGE_KEY = 'acoustic_atmos_theme_mode';
      const buttons = document.querySelectorAll('[data-theme-choice]');
      const themeSelect = document.getElementById('themeSelect');
      const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
      let listeners = [];

      function resolveTheme(mode) {
        if (mode === 'system') {
          return mediaQuery && mediaQuery.matches ? 'dark' : 'light';
        }
        return mode === 'light' ? 'light' : 'dark';
      }

      function apply(mode, persist = true) {
        const resolved = resolveTheme(mode);
        document.documentElement.setAttribute('data-theme-mode', mode);
        document.documentElement.setAttribute('data-theme', resolved);
        if (persist) {
          try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) {}
        }
        buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.themeChoice === mode)));
        if (themeSelect) themeSelect.value = mode;
        listeners.forEach(fn => fn(resolved, mode));
      }

      function init() {
        let initial = 'dark';
        try { initial = localStorage.getItem(STORAGE_KEY) || 'dark'; } catch (e) {}
        apply(initial, false);
        buttons.forEach(btn => btn.addEventListener('click', () => apply(btn.dataset.themeChoice, true)));
        if (themeSelect) themeSelect.addEventListener('change', e => apply(e.target.value, true));
        if (mediaQuery) {
          const onSystemChange = () => {
            if (document.documentElement.getAttribute('data-theme-mode') === 'system') apply('system', false);
          };
          if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', onSystemChange);
          else if (mediaQuery.addListener) mediaQuery.addListener(onSystemChange);
        }
      }

      return {
        init,
        onChange: cb => listeners.push(cb),
        getCurrentTheme: () => document.documentElement.getAttribute('data-theme') || 'dark'
      };
    })();

/* ==========================================================================
       5. INTERACTIVE 3D DOLBY ATMOS VIEWPORT -> вынесен в viewport-3d.js (Three.js)
       ========================================================================== */

    /* ==========================================================================
       6. CHART.JS ANALYTICS CONTROLLER
       ========================================================================== */
    const ChartsController = (() => {
      let rt60Chart = null, miniRt60Chart = null, modalChart = null, etcChart = null;

      function getPal() {
        const dark = ThemeManager.getCurrentTheme() === 'dark';
        return dark ? {
          text: '#9CA3AF', title: '#F3F4F6', grid: 'rgba(255, 255, 255, 0.06)',
          primary: '#00F0FF', primaryTop: 'rgba(0, 240, 255, 0.34)', primaryBot: 'rgba(0, 240, 255, 0)',
          danger: '#FF4D6D', dangerFill: 'rgba(255, 77, 109, 0.25)',
          violet: '#7000FF', violetFill: 'rgba(112, 0, 255, 0.38)',
          targetFill: 'rgba(16, 185, 129, 0.12)', targetBorder: 'rgba(16, 185, 129, 0.55)',
          good: '#10B981', warn: '#F59E0B',
          tooltipBg: 'rgba(9, 11, 20, 0.94)',
          tooltipBorder: 'rgba(255, 255, 255, 0.14)'
        } : {
          text: '#4B5563', title: '#111827', grid: 'rgba(17, 24, 39, 0.06)',
          primary: '#2563EB', primaryTop: 'rgba(37, 99, 235, 0.24)', primaryBot: 'rgba(37, 99, 235, 0)',
          danger: '#FF7162', dangerFill: 'rgba(255, 113, 98, 0.25)',
          violet: '#7C3AED', violetFill: 'rgba(124, 58, 237, 0.24)',
          targetFill: 'rgba(16, 185, 129, 0.14)', targetBorder: 'rgba(16, 185, 129, 0.65)',
          good: '#10B981', warn: '#D97706',
          tooltipBg: 'rgba(255, 255, 255, 0.96)', tooltipBorder: 'rgba(17, 24, 39, 0.12)'
        };
      }

      function makeGrad(ctx, area, topColor, botColor) {
        if (!area) return topColor;
        const g = ctx.createLinearGradient(0, area.top, 0, area.bottom);
        g.addColorStop(0, topColor);
        g.addColorStop(1, botColor);
        return g;
      }

      function initCharts() {
        if (typeof Chart === 'undefined') return;
        Chart.defaults.font.family = "'Manrope', system-ui, sans-serif";
        Chart.defaults.font.size = 12;

        const pal = getPal();
        const tooltipCfg = () => {
          const p = getPal();
          return { backgroundColor: p.tooltipBg, titleColor: p.title, bodyColor: p.text, borderColor: p.tooltipBorder, borderWidth: 1, padding: 11, cornerRadius: 12 };
        };

        rt60Chart = new Chart(document.getElementById('rt60Chart').getContext('2d'), {
          type: 'line',
          data: {
            labels: BAND_LABELS,
            datasets: [
              { label: 'Верхний допуск Dolby', data: [], borderColor: pal.targetBorder, borderWidth: 1, borderDash: [4, 4], pointRadius: 0, tension: 0.35, fill: '+1', backgroundColor: pal.targetFill },
              { label: 'Нижний допуск Dolby', data: [], borderColor: pal.targetBorder, borderWidth: 1, borderDash: [4, 4], pointRadius: 0, tension: 0.35, fill: false },
              { label: 'До отделки (голый зал)', data: [], borderColor: pal.danger, borderWidth: 2, borderDash: [6, 5], pointRadius: 3.5, pointBackgroundColor: pal.danger, tension: 0.35, fill: false },
              {
                label: 'После отделки (проект)',
                data: [],
                borderColor: pal.primary,
                borderWidth: 3.2,
                pointRadius: 4.5,
                pointBackgroundColor: pal.primary,
                tension: 0.35,
                fill: true,
                backgroundColor: ctx => makeGrad(ctx.chart.ctx, ctx.chart.chartArea, getPal().primaryTop, getPal().primaryBot)
              }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'bottom', labels: { color: pal.text, usePointStyle: true, boxWidth: 8, filter: i => i.text !== 'Нижний допуск Dolby' } },
              tooltip: { ...tooltipCfg(), callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(2)} с` } }
            },
            scales: {
              x: { grid: { display: false }, ticks: { color: pal.text } },
              y: { min: 0, suggestedMax: 1.4, grid: { color: pal.grid, drawBorder: false }, ticks: { color: pal.text, callback: v => `${v.toFixed(1)} с` } }
            }
          }
        });

        modalChart = new Chart(document.getElementById('modalChart').getContext('2d'), {
          type: 'bar',
          data: {
            labels: ['31.5', '40', '50', '63', '80', '100', '125', '160', '200', '250 Гц'],
            datasets: [
              { label: 'Без НЧ-коррекции', data: [], backgroundColor: pal.violetFill, borderColor: pal.violet, borderWidth: 1, borderRadius: 6, barPercentage: 0.72 },
              { label: 'С сабвуферами и ловушками (в MLP)', data: [], backgroundColor: pal.primaryTop, borderColor: pal.primary, borderWidth: 1.5, borderRadius: 6, barPercentage: 0.72 }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'bottom', labels: { color: pal.text, usePointStyle: true, boxWidth: 8 } },
              tooltip: { ...tooltipCfg(), callbacks: { label: c => `${c.dataset.label}: +${c.parsed.y.toFixed(1)} дБ` } }
            },
            scales: {
              x: { grid: { display: false }, ticks: { color: pal.text } },
              y: { min: 0, max: 28, grid: { color: pal.grid, drawBorder: false }, ticks: { color: pal.text, callback: v => `+${v} дБ` } }
            }
          }
        });

        etcChart = new Chart(document.getElementById('etcChart').getContext('2d'), {
          type: 'bar',
          data: {
            labels: [],
            datasets: [
              { label: 'Без отделки', data: [], backgroundColor: pal.dangerFill, borderColor: pal.danger, borderWidth: 1, borderRadius: 5, barPercentage: 0.72 },
              { label: 'С проектом', data: [], backgroundColor: [], borderColor: [], borderWidth: 1.5, borderRadius: 5, barPercentage: 0.72 }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { position: 'bottom', labels: { color: pal.text, usePointStyle: true, boxWidth: 8 } },
              tooltip: {
                ...tooltipCfg(),
                callbacks: {
                  label: c => {
                    const v = Array.isArray(c.raw) ? c.raw[1] : c.parsed.y;
                    return `${c.dataset.label}: ${v.toFixed(1)} дБ`;
                  }
                }
              }
            },
            scales: {
              x: { grid: { display: false }, ticks: { color: pal.text, maxRotation: 24 } },
              y: { min: -36, max: 2, grid: { color: pal.grid, drawBorder: false }, ticks: { color: pal.text, callback: v => `${v} дБ` } }
            }
          }
        });

        const miniCanvas = document.getElementById('miniRt60Chart');
        if (miniCanvas) {
          miniRt60Chart = new Chart(miniCanvas.getContext('2d'), {
            type: 'line',
            data: {
              labels: ['63', '125', '250', '500', '1k', '2k', '4k', '8k'],
              datasets: [
                { label: 'Верхний допуск Dolby', data: [], borderColor: pal.targetBorder, borderWidth: 1, borderDash: [3, 3], pointRadius: 0, tension: 0.35, fill: '+1', backgroundColor: pal.targetFill },
                { label: 'Нижний допуск Dolby', data: [], borderColor: pal.targetBorder, borderWidth: 1, borderDash: [3, 3], pointRadius: 0, tension: 0.35, fill: false },
                { label: 'До отделки', data: [], borderColor: pal.danger, borderWidth: 1.6, borderDash: [5, 4], pointRadius: 2.2, pointBackgroundColor: pal.danger, tension: 0.35, fill: false },
                {
                  label: 'С проектом',
                  data: [],
                  borderColor: pal.primary,
                  borderWidth: 2.6,
                  pointRadius: 3.2,
                  pointBackgroundColor: pal.primary,
                  tension: 0.35,
                  fill: true,
                  backgroundColor: ctx => makeGrad(ctx.chart.ctx, ctx.chart.chartArea, getPal().primaryTop, getPal().primaryBot)
                }
              ]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: {
                  position: 'bottom',
                  labels: { color: pal.text, usePointStyle: true, boxWidth: 6, padding: 8, font: { size: 10 }, filter: i => i.text !== 'Нижний допуск Dolby' }
                },
                tooltip: { ...tooltipCfg(), callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(2)} с` } }
              },
              scales: {
                x: { grid: { display: false }, ticks: { color: pal.text, font: { size: 10 } } },
                y: { min: 0, suggestedMax: 1.2, grid: { color: pal.grid, drawBorder: false }, ticks: { color: pal.text, font: { size: 10 }, maxTicksLimit: 5, callback: v => `${v.toFixed(1)} с` } }
              }
            }
          });
        }
      }

  function updateData(sim) {
    if (!rt60Chart || !modalChart || !etcChart) return;
    const pal = getPal();

    rt60Chart.data.datasets[0].data = sim.targetMax;
    rt60Chart.data.datasets[1].data = sim.targetMin;
    rt60Chart.data.datasets[2].data = sim.rt60Raw;
    rt60Chart.data.datasets[3].data = state.compareRaw ? sim.rt60Raw : sim.rt60Treated;
    rt60Chart.update('none');

    const tabMat = document.getElementById('tabMaterials');
    if (miniRt60Chart && tabMat && tabMat.classList.contains('is-active')) {
      miniRt60Chart.data.datasets[0].data = sim.targetMax;
      miniRt60Chart.data.datasets[1].data = sim.targetMin;
      miniRt60Chart.data.datasets[2].data = sim.rt60Raw;
      miniRt60Chart.data.datasets[3].data = state.compareRaw ? sim.rt60Raw : sim.rt60Treated;
      miniRt60Chart.update('none');
    }

    modalChart.data.datasets[0].data = sim.modalRawCurve;
    modalChart.data.datasets[1].data = state.compareRaw ? sim.modalRawCurve : sim.modalTreatedCurve;
    modalChart.update('none');

    etcChart.data.labels = sim.etcPoints.map(p => p.label);
    etcChart.data.datasets[0].data = sim.etcPoints.map(p => [-36, p.rawDb]);
    etcChart.data.datasets[1].data = sim.etcPoints.map(p => [-36, state.compareRaw ? p.rawDb : p.trtDb]);
    etcChart.data.datasets[1].backgroundColor = sim.etcPoints.map(p => {
      if (p.isDirect) return pal.primaryTop;
      const v = state.compareRaw ? p.rawDb : p.trtDb;
      return v > -12 ? pal.dangerFill : (v > -17 ? 'rgba(245, 158, 11, 0.30)' : 'rgba(16, 185, 129, 0.35)');
    });
    etcChart.data.datasets[1].borderColor = sim.etcPoints.map(p => {
      if (p.isDirect) return pal.primary;
      const v = state.compareRaw ? p.rawDb : p.trtDb;
      return v > -12 ? pal.danger : (v > -17 ? pal.warn : pal.good);
    });
    etcChart.update('none');
  }

  function refreshMiniRt60() {
    if (!miniRt60Chart) return;
    miniRt60Chart.resize();
    if (state.simResult) {
      miniRt60Chart.data.datasets[0].data = state.simResult.targetMax;
      miniRt60Chart.data.datasets[1].data = state.simResult.targetMin;
      miniRt60Chart.data.datasets[2].data = state.simResult.rt60Raw;
      miniRt60Chart.data.datasets[3].data = state.compareRaw ? state.simResult.rt60Raw : state.simResult.rt60Treated;
    }
    miniRt60Chart.update('none');
  }

  function updateTheme() {
    if (!rt60Chart || !modalChart || !etcChart) return;
    const pal = getPal();
    const list = [rt60Chart, modalChart, etcChart];
    if (miniRt60Chart) list.push(miniRt60Chart);
    list.forEach(ch => {
      ch.options.plugins.legend.labels.color = pal.text;
      ch.options.plugins.tooltip.backgroundColor = pal.tooltipBg;
      ch.options.plugins.tooltip.titleColor = pal.title;
      ch.options.plugins.tooltip.bodyColor = pal.text;
      ch.options.plugins.tooltip.borderColor = pal.tooltipBorder;
      ch.options.scales.x.ticks.color = pal.text;
      ch.options.scales.y.ticks.color = pal.text;
      ch.options.scales.y.grid.color = pal.grid;
    });
    [rt60Chart, miniRt60Chart].filter(Boolean).forEach(ch => {
      ch.data.datasets[0].borderColor = pal.targetBorder;
      ch.data.datasets[0].backgroundColor = pal.targetFill;
      ch.data.datasets[1].borderColor = pal.targetBorder;
      ch.data.datasets[2].borderColor = pal.danger;
      ch.data.datasets[2].pointBackgroundColor = pal.danger;
      ch.data.datasets[3].borderColor = pal.primary;
      ch.data.datasets[3].pointBackgroundColor = pal.primary;
    });
    modalChart.data.datasets[0].backgroundColor = pal.violetFill;
    modalChart.data.datasets[0].borderColor = pal.violet;
    modalChart.data.datasets[1].backgroundColor = pal.primaryTop;
    modalChart.data.datasets[1].borderColor = pal.primary;
    etcChart.data.datasets[0].backgroundColor = pal.dangerFill;
    etcChart.data.datasets[0].borderColor = pal.danger;
    if (state.simResult) updateData(state.simResult);
    rt60Chart.update(); modalChart.update(); etcChart.update();
    if (miniRt60Chart) miniRt60Chart.update('none');
  }

  return { initCharts, updateData, updateTheme, refreshMiniRt60 };
})();

/* ==========================================================================
   6B. LOCALSTORAGE STATE PERSISTENCE
   ========================================================================== */
const StateStorage = (() => {
  const STORAGE_KEY = 'acoustic_atmos_project_state_v1';
  const BOOKMARK_KEY = 'acoustic_atmos_user_saved_v1';
  const USER_PRESETS_KEY = 'acoustic_atmos_user_presets_v1';
  const MAX_USER_PRESETS = 7;

  function buildDefaultPresetName(src = state) {
    const layout = src.atmosLayout || 'Atmos';
    const l = Number(src.L || 6.8).toFixed(1);
    const w = Number(src.W || 4.8).toFixed(1);
    return `${layout} • ${l}×${w} м`;
  }

  function serializeState() {
    return {
      version: 1,
      activePreset: state.activePreset,
      atmosLayout: state.atmosLayout,
      subCount: state.subCount,
      seatingRows: state.seatingRows,
      screenDiag: state.screenDiag,
      atScreen: state.atScreen,
      baffleWall: state.baffleWall,
      L: state.L,
      W: state.W,
      H: state.H,
      wallBase: state.wallBase,
      floorBase: state.floorBase,
      wallType: state.wallType,
      allowedPanelSizes: { ...state.allowedPanelSizes },
      panelPriority: state.panelPriority || 'walls',
      wallPanels: state.wallPanels,
      lateDiffusers: state.lateDiffusers,
      clouds: state.clouds,
      traps: state.traps,
      diffusers: state.diffusers,
      openings: JSON.parse(JSON.stringify(state.openings || [])),
      selectedNodeId: state.selectedNodeId,
      layers: { ...state.layers },
      mlp: { ...state.mlp },
      speakers: JSON.parse(JSON.stringify(state.speakers))
    };
  }

  function applySavedObject(saved) {
    if (!saved || typeof saved !== 'object') return false;

    if (saved.atmosLayout && LAYOUT_CHANNELS[saved.atmosLayout]) state.atmosLayout = saved.atmosLayout;
    if ([1, 2].includes(Number(saved.subCount))) state.subCount = Number(saved.subCount);
    if (saved.seatingRows === 'solo' || [1, 2].includes(Number(saved.seatingRows))) {
      state.seatingRows = saved.seatingRows === 'solo' ? 'solo' : Number(saved.seatingRows);
    }
    enforceSeatingConstraints(state);
    if ([65, 85, 100, 110, 135, 160].includes(Number(saved.screenDiag))) state.screenDiag = Number(saved.screenDiag);
    if (typeof saved.atScreen === 'boolean') state.atScreen = saved.atScreen;
    if (typeof saved.baffleWall === 'boolean') state.baffleWall = saved.baffleWall;

    if (typeof saved.L === 'number') state.L = Math.max(2, Math.min(14, saved.L));
    if (typeof saved.W === 'number') state.W = Math.max(3, Math.min(11, saved.W));
    if (typeof saved.H === 'number') state.H = Math.max(2.5, Math.min(5, saved.H));

    if (WALL_MATERIALS[saved.wallBase]) state.wallBase = saved.wallBase;
    if (FLOOR_MATERIALS[saved.floorBase]) state.floorBase = saved.floorBase;
    if (ACOUSTIC_PRODUCTS[saved.wallType]) state.wallType = saved.wallType;
    state.panelPriority = saved.panelPriority === 'ceiling' ? 'ceiling' : 'walls';
    if (saved.allowedPanelSizes && typeof saved.allowedPanelSizes === 'object') {
      state.allowedPanelSizes = {
        wallHoriz: saved.allowedPanelSizes.wallHoriz !== false,
        wallMini: saved.allowedPanelSizes.wallMini !== false,
        cloudCompact: saved.allowedPanelSizes.cloudCompact !== false,
        trapMini: saved.allowedPanelSizes.trapMini !== false,
        diffuserPixels: saved.allowedPanelSizes.diffuserPixels !== false
      };
    } else {
      state.allowedPanelSizes = {
        wallHoriz: typeof saved.forbidHorizontalPanels === 'boolean' ? !saved.forbidHorizontalPanels : true,
        wallMini: true,
        cloudCompact: true,
        trapMini: true,
        diffuserPixels: true
      };
    }

    if (typeof saved.wallPanels === 'number') state.wallPanels = Math.max(0, Math.min(44, Math.round(saved.wallPanels)));
    if (typeof saved.lateDiffusers === 'number') state.lateDiffusers = Math.max(0, Math.min(28, Math.round(saved.lateDiffusers)));
    if (typeof saved.clouds === 'number') state.clouds = Math.max(0, Math.min(12, Math.round(saved.clouds)));
    if (typeof saved.traps === 'number') state.traps = Math.max(0, Math.min(8, Math.round(saved.traps)));
    if (typeof saved.diffusers === 'number') state.diffusers = Math.max(0, Math.min(16, Math.round(saved.diffusers)));

    if (Array.isArray(saved.openings)) {
      state.openings = saved.openings.map((op, i) => ({
        id: String(op.id || `op_${i + 1}`),
        kind: op.kind === 'door' ? 'door' : 'window',
        subtype: OPENING_TYPES[op.subtype] ? op.subtype : (op.kind === 'door' ? 'door_hollow' : 'window_std'),
        wall: ['left', 'right', 'front', 'rear'].includes(op.wall) ? op.wall : 'left',
        offset: Number(op.offset) || 1.5,
        width: Number(op.width) || (op.kind === 'door' ? 0.9 : 1.5),
        height: Number(op.height) || (op.kind === 'door' ? 2.1 : 1.5),
        sill: op.kind === 'door' ? 0 : (Number.isFinite(Number(op.sill)) ? Number(op.sill) : 0.85),
        swing: op.swing === 'in' ? 'in' : 'out'
      }));
    } else {
      state.openings = [];
    }

    if (typeof saved.activePreset === 'string') state.activePreset = saved.activePreset;
    else state.activePreset = '';

    if (saved.layers && typeof saved.layers === 'object') {
      state.layers = {
        rays: Boolean(saved.layers.rays),
        allRays: Boolean(saved.layers.allRays),
        cones: Boolean(saved.layers.cones),
        modes: Boolean(saved.layers.modes),
        panels: Boolean(saved.layers.panels)
      };
    }

    const toFinite = (val, fallback) => (Number.isFinite(Number(val)) ? Number(val) : fallback);

    if (saved.mlp && typeof saved.mlp === 'object') {
      state.mlp = clampNodeToRoom(
        {
          x: toFinite(saved.mlp.x, 0),
          y: toFinite(saved.mlp.y, -state.H / 2 + 1.12),
          z: toFinite(saved.mlp.z, 0)
        },
        'mlp',
        state.L,
        state.W,
        state.H
      );
    }

    if (saved.speakers && typeof saved.speakers === 'object') {
      const restored = {};
      Object.keys(saved.speakers).forEach(id => {
        const sp = saved.speakers[id];
        if (DOLBY_SPECS[id] && sp && typeof sp === 'object') {
          restored[id] = {
            id,
            ...clampNodeToRoom(
              {
                x: toFinite(sp.x, 0),
                y: toFinite(sp.y, 0),
                z: toFinite(sp.z, 0)
              },
              DOLBY_SPECS[id].role,
              state.L,
              state.W,
              state.H
            )
          };
        }
      });
      state.speakers = restored;
    }

    ensureActiveSpeakersMatchConfig();
    if (saved.selectedNodeId === 'MLP' || state.speakers[saved.selectedNodeId]) {
      state.selectedNodeId = saved.selectedNodeId;
    } else {
      state.selectedNodeId = 'MLP';
    }

    return true;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()));
    } catch (e) {}
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      return applySavedObject(JSON.parse(raw));
    } catch (e) {
      return false;
    }
  }

  function writeUserPresets(list) {
    try {
      localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(list.slice(0, MAX_USER_PRESETS)));
      return true;
    } catch (e) {
      return false;
    }
  }

  function migrateLegacyBookmark() {
    try {
      const legacyRaw = localStorage.getItem(BOOKMARK_KEY);
      if (!legacyRaw) return null;
      const legacyData = JSON.parse(legacyRaw);
      if (!legacyData || typeof legacyData !== 'object') return null;

      const migrated = [{
        id: `up_migrated_${Date.now()}`,
        name: `Сохранённый (${buildDefaultPresetName(legacyData)})`,
        savedAt: Date.now(),
        data: legacyData
      }];
      if (writeUserPresets(migrated)) {
        localStorage.removeItem(BOOKMARK_KEY);
      }
      return migrated;
    } catch (e) {
      return null;
    }
  }

  function getUserPresets() {
    try {
      const raw = localStorage.getItem(USER_PRESETS_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(item => item && typeof item === 'object' && item.id && item.data)
            .slice(0, MAX_USER_PRESETS);
        }
      }
      const migrated = migrateLegacyBookmark();
      return migrated || [];
    } catch (e) {
      return [];
    }
  }

  function saveUserPreset(customName) {
    const presets = getUserPresets();
    if (presets.length >= MAX_USER_PRESETS) {
      return { ok: false, reason: 'limit', max: MAX_USER_PRESETS, count: presets.length };
    }
    const cleanName = String(customName || '').trim() || buildDefaultPresetName(state);
    const entry = {
      id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName.slice(0, 42),
      savedAt: Date.now(),
      data: serializeState()
    };
    const next = [...presets, entry];
    if (!writeUserPresets(next)) {
      return { ok: false, reason: 'storage' };
    }
    return { ok: true, preset: entry, count: next.length, max: MAX_USER_PRESETS };
  }

  function loadUserPreset(id) {
    if (!id) return null;
    const presets = getUserPresets();
    const target = presets.find(p => p.id === id);
    if (!target || !target.data) return null;
    const applied = applySavedObject(target.data);
    return applied ? target : null;
  }

  function deleteUserPreset(id) {
    if (!id) return { ok: false };
    const presets = getUserPresets();
    const target = presets.find(p => p.id === id);
    if (!target) return { ok: false };
    const next = presets.filter(p => p.id !== id);
    if (!writeUserPresets(next)) return { ok: false };
    return { ok: true, deleted: target, remainingCount: next.length, max: MAX_USER_PRESETS };
  }

  function clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  return {
    MAX_USER_PRESETS,
    buildDefaultPresetName,
    serializeState,
    applySavedObject,
    save,
    load,
    getUserPresets,
    saveUserPreset,
    loadUserPreset,
    deleteUserPreset,
    clear
  };
})();


/* ==========================================================================
   7. UI CONTROLLER (TABS, INSPECTOR, DOLBY CALIBRATION TABLE, BOM)
   ========================================================================== */
const UIController = (() => {
  const el = id => document.getElementById(id);

  function syncSliderFill(input) {
    if (!input) return;
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const val = parseFloat(input.value);
    const span = max - min;
    const pct = span > 0 ? Math.max(0, Math.min(100, ((val - min) / span) * 100)) : 0;
    input.style.setProperty('--val-pct', `${pct}%`);
  }

  function showToast(msg) {
    const toast = el('toastNotify');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('is-visible'), 3000);
  }

  function buildNodePicker() {
    const grid = el('nodePickerGrid');
    if (!grid) return;
    const ids = ['MLP', ...Object.keys(state.speakers)];
    grid.innerHTML = ids.map(id => {
      const isMlp = id === 'MLP';
      const active = state.selectedNodeId === id ? 'is-active' : '';
      const cls = isMlp ? 'node-chip node-chip--mlp' : 'node-chip';
      return `<button type="button" class="${cls} ${active}" data-select-node="${id}">${id}</button>`;
    }).join('');

    grid.querySelectorAll('[data-select-node]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedNodeId = btn.dataset.selectNode;
        syncInspector();
        recalculate();
      });
    });
  }

  function syncInspector() {
    const id = state.selectedNodeId;
    const isMlp = id === 'MLP';
    const node = isMlp ? state.mlp : state.speakers[id];
    if (!node) return;

    document.querySelectorAll('[data-select-node]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.selectNode === id);
    });

    const { L, W, H } = state;
    const xSlider = el('ctrlNodeX');
    const zSlider = el('ctrlNodeZ');
    const ySlider = el('ctrlNodeY');

    xSlider.min = (-L / 2 + 0.16).toFixed(2);
    xSlider.max = ( L / 2 - 0.16).toFixed(2);
    zSlider.min = (-W / 2 + 0.16).toFixed(2);
    zSlider.max = ( W / 2 - 0.16).toFixed(2);
    ySlider.min = (0.28).toFixed(2);
    ySlider.max = (H - 0.08).toFixed(2);

    const floorHeight = node.y + H / 2;
    xSlider.value = node.x.toFixed(2);
    zSlider.value = node.z.toFixed(2);
    ySlider.value = floorHeight.toFixed(2);
    syncSliderFill(xSlider);
    syncSliderFill(zSlider);
    syncSliderFill(ySlider);

    el('valNodeX').textContent = `${node.x >= 0 ? '+' : ''}${node.x.toFixed(2)} м`;
    el('valNodeZ').textContent = `${node.z >= 0 ? '+' : ''}${node.z.toFixed(2)} м`;
    el('valNodeY').textContent = `${floorHeight.toFixed(2)} м от пола`;

    const sim = state.simResult;
    const statusBadge = el('inspStatusBadge');

    if (isMlp) {
      el('inspNodeTitle').textContent = 'MLP — Место прослушивания';
      const allRaysInfo = (state.layers.allRays && sim && sim.allRaysTreatableTotal)
        ? ` • Все лучи: ${sim.allRaysCovered}/${sim.allRaysTreatableTotal}`
        : '';
      el('hudSelectedText').textContent = `Выбрано: MLP • X: ${node.x.toFixed(1)} м, Z: ${node.z.toFixed(1)} м${allRaysInfo}`;
      statusBadge.className = 'badge-pill badge-pill--ok';
      statusBadge.textContent = 'Sweet Spot';
      const pctFromRear = Math.round(((L / 2 - node.x) / L) * 100);
      el('inspAzim').textContent = '0° (ось экрана)';
      el('inspElev').textContent = `${floorHeight.toFixed(2)} м (уши)`;
      el('inspDistDelay').textContent = `${pctFromRear}% от тыла`;
      el('inspTargetSpec').textContent = 'Норма: ~38% от тыла';
    } else {
      const spec = DOLBY_SPECS[id];
      const ev = sim ? sim.channelEvaluations.find(e => e.id === id) : null;
      el('inspNodeTitle').textContent = spec ? spec.label : id;
      if (ev && spec) {
        el('hudSelectedText').textContent = `Выбрано: ${id} • Азимут ${ev.azim.toFixed(0)}° • Возв. ${ev.elev.toFixed(0)}° • ${ev.dist.toFixed(2)} м`;
        el('inspAzim').textContent = `${ev.azim >= 0 ? '+' : ''}${ev.azim.toFixed(1)}°`;
        el('inspElev').textContent = `${ev.elev >= 0 ? '+' : ''}${ev.elev.toFixed(1)}°`;
        el('inspDistDelay').textContent = `${ev.dist.toFixed(2)} м / ${ev.delayMs.toFixed(1)} мс`;
        el('inspTargetSpec').textContent = spec.targetTxt;
        statusBadge.className = 'badge-pill ' + (ev.status === 'ok' ? 'badge-pill--ok' : (ev.status === 'warn' ? 'badge-pill--warn' : 'badge-pill--danger'));
        statusBadge.textContent = ev.statusText;
      }
    }
  }

  let selectedOpeningId = null;

  function renderOpeningsList() {
    const listEl = el('openingsList');
    if (!listEl) return;
    const openings = Array.isArray(state.openings) ? state.openings : [];
    if (openings.length === 0) {
      selectedOpeningId = null;
      listEl.innerHTML = `<div class="opening-empty">Проёмы не добавлены — зал рассчитывается как герметичный контур. Нажмите «+ Окно» или «+ Дверь».</div>`;
      return;
    }

    let activeIdx = openings.findIndex(o => o.id === selectedOpeningId);
    if (activeIdx === -1) {
      activeIdx = 0;
      selectedOpeningId = openings[0].id;
    }

    const wallLabels = { left: 'Левая стена', right: 'Правая стена', front: 'Передняя (экран)', rear: 'Задняя (тыл)' };
    const wallShort = { left: 'Лев', right: 'Прав', front: 'Фронт', rear: 'Тыл' };

    const getChipKindClass = item => (
      item.kind === 'door'
        ? 'opening-chip--door'
        : (item.subtype === 'window_curtain' ? 'opening-chip--curtain' : 'opening-chip--window')
    );

    const formatChipLabel = (item, idx) =>
      `${item.kind === 'door' ? 'Дверь' : 'Окно'} #${idx + 1} · ${wallShort[item.wall] || item.wall} · ${item.width.toFixed(1)}×${item.height.toFixed(1)}`;

    const chipsHtml = openings.map((item, idx) => {
      const isSelected = item.id === selectedOpeningId;
      return `
        <button
          type="button"
          class="opening-chip ${getChipKindClass(item)} ${isSelected ? 'is-active' : ''}"
          data-op-select="${item.id}"
          aria-pressed="${isSelected}"
        >
          <span class="opening-chip-dot" aria-hidden="true"></span>
          <span class="opening-chip-label tabular-nums">${formatChipLabel(item, idx)}</span>
        </button>`;
    }).join('');

    const op = openings[activeIdx];
    const isDoor = op.kind === 'door';
    const span = (op.wall === 'left' || op.wall === 'right') ? state.L : state.W;
    const offsetLabel = (op.wall === 'left' || op.wall === 'right') ? 'От фронта (м)' : 'От левой (м)';
    const spec = OPENING_TYPES[op.subtype] || OPENING_TYPES[isDoor ? 'door_hollow' : 'window_std'];
    const subtypeOptions = Object.entries(OPENING_TYPES)
      .filter(([, v]) => v.kind === op.kind)
      .map(([k, v]) => `<option value="${k}" ${op.subtype === k ? 'selected' : ''}>${v.name}</option>`)
      .join('');

    listEl.innerHTML = `
      <div class="opening-card" data-op-id="${op.id}">
        <div class="opening-card-head">
          <span class="opening-card-title">
            <span>${isDoor ? 'Дверь' : 'Окно'} #${activeIdx + 1}</span>
            <span class="opening-card-meta tabular-nums">${op.width.toFixed(1)}×${op.height.toFixed(1)} м • Rw ${spec.rw} дБ</span>
          </span>
          <button type="button" class="opening-remove-btn" data-op-remove="${op.id}" title="Удалить проём" aria-label="Удалить проём">×</button>
        </div>
        <div class="opening-grid">
          <div class="opening-field">
            <label>Конструкция</label>
            <select class="styled-select opening-select" data-op-field="subtype">${subtypeOptions}</select>
          </div>
          <div class="opening-field">
            <label>Стена</label>
            <select class="styled-select opening-select" data-op-field="wall">
              ${Object.entries(wallLabels).map(([wk, wl]) => `<option value="${wk}" ${op.wall === wk ? 'selected' : ''}>${wl}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="opening-grid-4">
          <div class="opening-field">
            <label>Ширина (м)</label>
            <input type="number" class="opening-input tabular-nums" data-op-field="width" min="0.5" max="${(span - 0.16).toFixed(1)}" step="0.1" value="${op.width.toFixed(1)}">
          </div>
          <div class="opening-field">
            <label>Высота (м)</label>
            <input type="number" class="opening-input tabular-nums" data-op-field="height" min="0.5" max="${(state.H - 0.12).toFixed(1)}" step="0.1" value="${op.height.toFixed(1)}">
          </div>
          <div class="opening-field">
            <label>${offsetLabel}</label>
            <input type="number" class="opening-input tabular-nums" data-op-field="offset" min="0.3" max="${(span - 0.3).toFixed(1)}" step="0.1" value="${op.offset.toFixed(1)}">
          </div>
          ${isDoor ? `
            <div class="opening-field">
              <label>Открывание</label>
              <select class="styled-select opening-select" data-op-field="swing">
                <option value="out" ${op.swing !== 'in' ? 'selected' : ''}>Наружу</option>
                <option value="in" ${op.swing === 'in' ? 'selected' : ''}>Внутрь</option>
              </select>
            </div>
          ` : `
            <div class="opening-field">
              <label>От пола (м)</label>
              <input type="number" class="opening-input tabular-nums" data-op-field="sill" min="0" max="${Math.max(0, state.H - op.height - 0.05).toFixed(1)}" step="0.05" value="${op.sill.toFixed(2)}">
            </div>
          `}
        </div>
      </div>
      <div class="openings-chip-bar" role="group" aria-label="Выбор проёма (${openings.length})">
        ${chipsHtml}
      </div>`;

    const chipBar = listEl.querySelector('.openings-chip-bar');
    const activeChipBtn = listEl.querySelector(`.opening-chip[data-op-select="${op.id}"]`);
    if (chipBar && activeChipBtn && chipBar.scrollHeight > chipBar.clientHeight) {
      const btnTop = activeChipBtn.offsetTop;
      const btnBot = btnTop + activeChipBtn.offsetHeight;
      if (btnTop < chipBar.scrollTop) chipBar.scrollTop = btnTop;
      else if (btnBot > chipBar.scrollTop + chipBar.clientHeight) chipBar.scrollTop = btnBot - chipBar.clientHeight;
    }

    listEl.querySelectorAll('[data-op-select]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.opSelect;
        if (id === selectedOpeningId) return;
        selectedOpeningId = id;
        renderOpeningsList();
      });
    });

    const removeBtn = listEl.querySelector('[data-op-remove]');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        const id = removeBtn.dataset.opRemove;
        const rmIdx = state.openings.findIndex(o => o.id === id);
        state.openings = state.openings.filter(o => o.id !== id);
        if (selectedOpeningId === id) {
          if (state.openings.length > 0) {
            const nextIdx = Math.min(Math.max(0, rmIdx), state.openings.length - 1);
            selectedOpeningId = state.openings[nextIdx].id;
          } else {
            selectedOpeningId = null;
          }
        }
        renderOpeningsList();
        recalculate();
      });
    }

    const card = listEl.querySelector('.opening-card');
    if (card) {
      const syncActiveMetaAndChip = () => {
        const curSpec = OPENING_TYPES[op.subtype] || OPENING_TYPES[isDoor ? 'door_hollow' : 'window_std'];
        const metaEl = card.querySelector('.opening-card-meta');
        if (metaEl && curSpec) {
          metaEl.textContent = `${op.width.toFixed(1)}×${op.height.toFixed(1)} м • Rw ${curSpec.rw} дБ`;
        }
        const chipEl = listEl.querySelector(`.opening-chip[data-op-select="${op.id}"]`);
        if (chipEl) {
          chipEl.classList.remove('opening-chip--window', 'opening-chip--curtain', 'opening-chip--door');
          chipEl.classList.add(getChipKindClass(op));
          const chipLbl = chipEl.querySelector('.opening-chip-label');
          if (chipLbl) chipLbl.textContent = formatChipLabel(op, activeIdx);
        }
      };

      card.querySelectorAll('[data-op-field]').forEach(ctrl => {
        const evtName = ctrl.tagName === 'SELECT' ? 'change' : 'input';
        ctrl.addEventListener(evtName, () => {
          const field = ctrl.dataset.opField;
          if (field === 'subtype' || field === 'wall' || field === 'swing') {
            op[field] = ctrl.value;
            if (field === 'wall') {
              const curSpan = (op.wall === 'left' || op.wall === 'right') ? state.L : state.W;
              op.offset = Math.max(op.width * 0.5 + 0.05, Math.min(curSpan - op.width * 0.5 - 0.05, op.offset));
              renderOpeningsList();
            } else {
              syncActiveMetaAndChip();
            }
          } else {
            const num = parseFloat(ctrl.value);
            if (!Number.isFinite(num)) return;
            op[field] = num;
            if (field === 'height' && !isDoor) {
              const sillInput = card.querySelector('[data-op-field="sill"]');
              if (sillInput) sillInput.max = Math.max(0, state.H - op.height - 0.05).toFixed(1);
            }
            syncActiveMetaAndChip();
          }
          document.querySelectorAll('.preset-btn[data-preset]').forEach(b => b.classList.remove('is-active'));
          recalculate();
        });
      });
    }
  }

  function syncControlsFromState() {
    enforceSeatingConstraints(state);
    const can2Rows = canFitSecondRow(state);
    const seatSelect = el('ctrlSeatingRows');
    const opt2 = seatSelect.querySelector('option[value="2"]');
    if (opt2) {
      opt2.disabled = !can2Rows;
      opt2.textContent = can2Rows
        ? '2 ряда (6 кресел + подиум)'
        : '2 ряда (мал зал: нужно L ≥ 4.6 м)';
    }

    el('ctrlAtmosLayout').value = state.atmosLayout;
    el('ctrlSubCount').value = String(state.subCount);
    seatSelect.value = String(state.seatingRows);
    const isTv = state.screenDiag < 100;
    el('ctrlScreenDiag').value = String(state.screenDiag);
    el('ctrlATScreen').setAttribute('aria-checked', String(state.atScreen && !isTv));
    el('ctrlATScreen').disabled = isTv;
    el('ctrlATScreen').style.opacity = isTv ? '0.45' : '1';
    if (el('ctrlBaffleWall')) el('ctrlBaffleWall').setAttribute('aria-checked', String(Boolean(state.baffleWall)));

    el('ctrlWallBase').value = state.wallBase;
    el('ctrlFloorBase').value = state.floorBase;
    el('ctrlLength').value = state.L;
    el('ctrlWidth').value = state.W;
    el('ctrlHeight').value = state.H;
    el('ctrlWallPanels').value = state.wallPanels;
    el('ctrlLateDiffusers').value = state.lateDiffusers;
    el('ctrlClouds').value = state.clouds;
    el('ctrlTraps').value = state.traps;
    el('ctrlDiffusers').value = state.diffusers;

    document.querySelectorAll('#wallPanelTypeGroup .mat-pill').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.mat === state.wallType);
    });
    document.querySelectorAll('[data-panel-size]').forEach(chk => {
      const key = chk.dataset.panelSize;
      const enabled = Boolean(state.allowedPanelSizes && state.allowedPanelSizes[key]);
      chk.checked = enabled;
      const chip = chk.closest('.panel-size-chip');
      if (chip) chip.classList.toggle('is-checked', enabled);
    });

    ['ctrlLength', 'ctrlWidth', 'ctrlHeight', 'ctrlWallPanels', 'ctrlLateDiffusers', 'ctrlClouds', 'ctrlTraps', 'ctrlDiffusers'].forEach(id => {
      syncSliderFill(el(id));
    });

    document.querySelectorAll('[data-layer]').forEach(btn => {
      const k = btn.dataset.layer;
      if (k in state.layers) {
        const on = Boolean(state.layers[k]);
        btn.classList.toggle('is-active', on);
        if (btn.hasAttribute('aria-pressed')) btn.setAttribute('aria-pressed', String(on));
      }
    });

    document.querySelectorAll('.preset-btn[data-preset]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.preset === state.activePreset);
    });

    renderOpeningsList();
    buildNodePicker();
  }

  function updateTelemetryAndTables(sim) {
    el('valLength').textContent = `${state.L.toFixed(1)} м`;
    el('valWidth').textContent = `${state.W.toFixed(1)} м`;
    el('valHeight').textContent = `${state.H.toFixed(1)} м`;
    el('areaSummaryBadge').textContent = `S = ${sim.S_total.toFixed(0)} м²`;
    el('coverageBadge').textContent = `Покрытие: ${sim.coveragePct}%`;

    const placedWalls = (sim.panels3D || []).filter(p => p.kind === 'wall');
    const placedClouds = (sim.panels3D || []).filter(p => p.kind === 'cloud');
    const placedTraps = (sim.panels3D || []).filter(p => p.kind === 'basstrap');
    const placedLateDiff = (sim.panels3D || []).filter(p => p.kind === 'diffuser' && p.lateRole);
    const placedRearDiff = (sim.panels3D || []).filter(p => p.kind === 'diffuser' && !p.lateRole);
    const wallCntLbl = placedWalls.length < state.wallPanels ? `${placedWalls.length}/${state.wallPanels}` : `${state.wallPanels}`;
    const lateDiffLbl = placedLateDiff.length < state.lateDiffusers ? `${placedLateDiff.length}/${state.lateDiffusers}` : `${state.lateDiffusers}`;
    const cloudCntLbl = placedClouds.length < state.clouds ? `${placedClouds.length}/${state.clouds}` : `${state.clouds}`;
    const trapCntLbl = placedTraps.length < state.traps ? `${placedTraps.length}/${state.traps}` : `${state.traps}`;
    const rearDiffLbl = placedRearDiff.length < state.diffusers ? `${placedRearDiff.length}/${state.diffusers}` : `${state.diffusers}`;
    el('valWallPanels').textContent = `${wallCntLbl} шт. (${sim.effWallPanelArea.toFixed(1)} м²)`;
    el('valLateDiffusers').textContent = `${lateDiffLbl} шт. (${(placedLateDiff.length * 0.36).toFixed(1)} м²)`;
    el('valClouds').textContent = `${cloudCntLbl} шт. (${sim.effCloudArea.toFixed(1)} м²)`;
    el('valTraps').textContent = `${trapCntLbl} шт.`;
    el('valDiffusers').textContent = `${rearDiffLbl} шт. (${(placedRearDiff.length * 0.36).toFixed(1)} м²)`;

    const scrKindShort = state.screenDiag < 100 ? 'ТВ' : 'Экран';
    el('teleChannels').textContent = `${state.atmosLayout} • ${sim.V.toFixed(0)} м³`;
    el('teleSchroeder').textContent = `fₛ = ${sim.schroeder} Гц • ${scrKindShort} ${state.screenDiag}"`;

    const activeRT = state.compareRaw ? sim.rtMidRaw : sim.rtMidTreated;
    const rtEl = el('teleRT60');
    rtEl.textContent = `${activeRT.toFixed(2)} с`;
    const rtOk = activeRT >= sim.targetMin[4] - 0.04 && activeRT <= sim.targetMax[4] + 0.04;
    const rtClose = Math.abs(activeRT - (sim.targetMidMin + sim.targetMidMax) * 0.5) < 0.16;
    rtEl.className = 'tele-val tabular-nums ' + (rtOk ? 'status-ok' : (rtClose ? 'status-warn' : 'status-bad'));
    el('teleRT60Target').textContent = `Допуск: ${sim.targetMidMin.toFixed(2)}–${sim.targetMidMax.toFixed(2)} с`;

    const atmosEl = el('teleAtmosScore');
    atmosEl.textContent = `${sim.atmosCompliancePct}% в допуске`;
    atmosEl.className = 'tele-val tabular-nums ' + (sim.atmosCompliancePct === 100 ? 'status-ok' : (sim.atmosCompliancePct >= 75 ? 'status-warn' : 'status-bad'));
    el('teleAtmosDetail').textContent = `${sim.okCount} из ${sim.totalBedHeight} каналов OK`;

    const bassEl = el('teleBassUniform');
    bassEl.textContent = `${sim.bassUniformity}% ровность`;
    bassEl.className = 'tele-val tabular-nums ' + (sim.bassUniformity >= 82 ? 'status-ok' : (sim.bassUniformity >= 65 ? 'status-warn' : 'status-bad'));
    el('teleRatioStatus').textContent = sim.hasDimMatch ? 'Критичные размеры!' : (sim.inBolt ? 'Зона Болта: Норма' : 'Допустимые пропорции');

    el('diagList').innerHTML = sim.diagnostics.map(d => `
      <div class="diag-item">
        <span class="diag-dot diag-dot--${d.level}"></span>
        <span>${d.text}</span>
      </div>
    `).join('');

    const hasBad = sim.diagnostics.some(d => d.level === 'bad');
    const hasWarn = sim.diagnostics.some(d => d.level === 'warn');
    const scoreBadge = el('diagScoreBadge');
    scoreBadge.textContent = hasBad ? 'Требуется настройка' : (hasWarn ? 'Есть замечания' : 'Эталон Dolby + RT60');
    scoreBadge.style.color = hasBad ? 'var(--accent-danger)' : (hasWarn ? 'var(--accent-warning)' : 'var(--accent-success)');

    const rtPill = el('rt60StatusPill');
    const rtStatusCls = 'badge-pill tabular-nums ' + (rtOk ? 'badge-pill--ok' : (rtClose ? 'badge-pill--warn' : 'badge-pill--danger'));
    rtPill.className = rtStatusCls;
    rtPill.textContent = rtOk ? 'В коридоре Dolby' : (activeRT > sim.targetMidMax ? 'Гулко (выше нормы)' : 'Переглушено');

    const miniPill = el('miniRt60Pill');
    if (miniPill) {
      miniPill.className = rtStatusCls;
      miniPill.textContent = `${activeRT.toFixed(2)} с • ${rtOk ? 'Норма' : (activeRT > sim.targetMidMax ? 'Гулко' : 'Переглушено')}`;
    }
    el('modalPeakPill').textContent = `Равномерность в MLP: ${sim.bassUniformity}%`;

    const etcPill = el('etcPeakPill');
    etcPill.textContent = `Макс. пик: ${sim.maxEtcPeak.toFixed(1)} дБ`;
    etcPill.className = 'badge-pill tabular-nums ' + (sim.maxEtcPeak <= -15 ? 'badge-pill--ok' : (sim.maxEtcPeak <= -11 ? 'badge-pill--warn' : 'badge-pill--danger'));

    const dolbyBody = el('dolbyTableBody');
    dolbyBody.innerHTML = sim.channelEvaluations.map(ev => {
      const badgeCls = ev.status === 'ok' ? 'badge-pill--ok' : (ev.status === 'warn' ? 'badge-pill--warn' : 'badge-pill--danger');
      const selCls = state.selectedNodeId === ev.id ? 'is-row-selected' : '';
      return `
        <tr class="${selCls}" data-row-node="${ev.id}" style="cursor:pointer;">
          <td><strong>${ev.id}</strong></td>
          <td>${ev.role === 'sub' ? 'LFE' : `${ev.azim >= 0 ? '+' : ''}${ev.azim.toFixed(0)}°`}</td>
          <td>${ev.role === 'sub' ? 'Пол' : `${ev.elev >= 0 ? '+' : ''}${ev.elev.toFixed(0)}°`}</td>
          <td>${ev.dist.toFixed(2)} м</td>
          <td>+${ev.delayMs.toFixed(1)} мс</td>
          <td><span class="badge-pill ${badgeCls}">${ev.statusText}</span></td>
        </tr>
      `;
    }).join('');

    dolbyBody.querySelectorAll('[data-row-node]').forEach(tr => {
      tr.addEventListener('click', () => {
        state.selectedNodeId = tr.dataset.rowNode;
        syncInspector();
        recalculate();
      });
    });

    el('modesTableBody').innerHTML = sim.modes.slice(0, 7).map(m => {
      const isHigh = m.nonZero === 1 || m.cluster >= 3;
      const badgeCls = isHigh ? 'badge-pill--danger' : (m.nonZero === 2 ? 'badge-pill--warn' : 'badge-pill--info');
      const riskTxt = m.cluster >= 3 ? `Кластер (×${m.cluster})` : (m.nonZero === 1 ? 'Высокий (Аксиал.)' : 'Средний');
      return `
        <tr>
          <td><strong>${m.freq.toFixed(1)} Гц</strong></td>
          <td>(${m.nx}, ${m.ny}, ${m.nz})</td>
          <td>${m.typeName}</td>
          <td><span class="badge-pill ${badgeCls}">${riskTxt}</span></td>
        </tr>
      `;
    }).join('');

    const chTotal = LAYOUT_CHANNELS[state.atmosLayout].length + state.subCount;
    el('bomProjectTitle').textContent = `Кинотеатр Dolby Atmos ${state.atmosLayout} (${state.L.toFixed(1)} × ${state.W.toFixed(1)} × ${state.H.toFixed(1)} м)`;
    const scrFullLbl = state.screenDiag < 100 ? `ТВ ${state.screenDiag}"` : `${state.atScreen ? 'AT-экран' : 'Экран'} ${state.screenDiag}"`;
    const seatsLbl = state.seatingRows === 'solo' ? '1 кресло (Solo)' : `${state.seatingRows} ряд(а) кресел`;
    el('bomSubtitle').textContent = `${scrFullLbl}${state.baffleWall ? ' • Baffle Wall' : ''} • ${seatsLbl} • Стены: ${WALL_MATERIALS[state.wallBase].name} • Пол: ${FLOOR_MATERIALS[state.floorBase].name}`;
    el('bomAtmosSummary').textContent = `${state.atmosLayout} (${chTotal} каналов)`;

    const rows = [];
    if (placedWalls.length > 0) {
      const base = ACOUSTIC_PRODUCTS[state.wallType];
      const thickness = base.dims.split('×').pop().trim();
      const wallGroups = { std: 0, horiz: 0, mini: 0 };
      placedWalls.forEach(w => {
        if (w.w > 0.9 && w.h < 0.9) wallGroups.horiz++;
        else if (w.w < 0.9 && w.h < 0.9) wallGroups.mini++;
        else wallGroups.std++;
      });
      if (wallGroups.std > 0) {
        rows.push({ name: base.name, zone: 'Стены: ранние отражения и тыл', dims: base.dims, qty: wallGroups.std, area: wallGroups.std * base.area, weight: wallGroups.std * base.weight, mount: base.mount });
      }
      if (wallGroups.horiz > 0) {
        rows.push({ name: `${base.name} (горизонт.)`, zone: 'Стены: проёмы над экраном/ТВ и АС', dims: `1200 × 600 × ${thickness} (гориз.)`, qty: wallGroups.horiz, area: wallGroups.horiz * base.area, weight: wallGroups.horiz * base.weight, mount: base.mount });
      }
      if (wallGroups.mini > 0) {
        rows.push({ name: `${base.name.split(' ')[0]} мини-модуль 600×600`, zone: 'Узкие простенки и точки Atmos', dims: `600 × 600 × ${thickness}`, qty: wallGroups.mini, area: wallGroups.mini * 0.36, weight: wallGroups.mini * base.weight * 0.5, mount: base.mount });
      }
    }
    if (placedLateDiff.length > 0) {
      const p = ACOUSTIC_PRODUCTS.diffuser;
      rows.push({ name: 'Рассеиватель QRD-7 (поздние отражения)', zone: 'Незанятые зоны стен и потолка (по лучам)', dims: p.dims, qty: placedLateDiff.length, area: placedLateDiff.length * p.area, weight: placedLateDiff.length * p.weight, mount: 'Силовая рейка / потолочный подвес' });
    }
    if (placedClouds.length > 0) {
      const p = ACOUSTIC_PRODUCTS.cloud;
      const cloudGroups = { full: 0, compact: 0, mini: 0 };
      placedClouds.forEach(c => {
        const a = c.w * c.h;
        if (a >= 1.2) cloudGroups.full++;
        else if (a >= 0.6) cloudGroups.compact++;
        else cloudGroups.mini++;
      });
      if (cloudGroups.full > 0) {
        rows.push({ name: p.name, zone: 'Потолок над MLP и LCR', dims: p.dims, qty: cloudGroups.full, area: cloudGroups.full * 1.44, weight: cloudGroups.full * p.weight, mount: p.mount });
      }
      if (cloudGroups.compact > 0) {
        rows.push({ name: `${p.name} (компактное)`, zone: 'Потолок (между АС Atmos)', dims: '1200 × 600 × 60 мм', qty: cloudGroups.compact, area: cloudGroups.compact * 0.72, weight: cloudGroups.compact * p.weight * 0.5, mount: p.mount });
      }
      if (cloudGroups.mini > 0) {
        rows.push({ name: `${p.name} (мини)`, zone: 'Потолок (тесные зоны Atmos)', dims: '600 × 600 × 60 мм', qty: cloudGroups.mini, area: cloudGroups.mini * 0.36, weight: cloudGroups.mini * p.weight * 0.25, mount: p.mount });
      }
    }
    if (placedTraps.length > 0) {
      const p = ACOUSTIC_PRODUCTS.basstrap;
      const fullTraps = placedTraps.filter(t => t.h >= 0.9).length;
      const miniTraps = placedTraps.length - fullTraps;
      if (fullTraps > 0) {
        rows.push({ name: p.name, zone: 'Углы зала (LFE коррекция)', dims: p.dims, qty: fullTraps, area: fullTraps * p.area, weight: fullTraps * p.weight, mount: p.mount });
      }
      if (miniTraps > 0) {
        rows.push({ name: `${p.name} (половинка)`, zone: 'Углы: 2-й ярус под потолок / над плинтусом', dims: '600 × 450 × 450 мм', qty: miniTraps, area: miniTraps * p.area * 0.5, weight: miniTraps * p.weight * 0.5, mount: p.mount });
      }
    }
    if (placedRearDiff.length > 0) {
      const p = ACOUSTIC_PRODUCTS.diffuser;
      rows.push({ name: p.name, zone: 'Тыльная стена за креслами', dims: p.dims, qty: placedRearDiff.length, area: placedRearDiff.length * p.area, weight: placedRearDiff.length * p.weight, mount: p.mount });
    }

    const totalArea = rows.reduce((s, r) => s + r.area, 0);
    const totalWeight = rows.reduce((s, r) => s + r.weight, 0);
    el('bomTotalArea').textContent = `${totalArea.toFixed(1)} м² (${sim.coveragePct}%)`;
    el('bomTotalWeight').textContent = `${Math.round(totalWeight)} кг`;

    const bomSt = el('bomStatus');
    const allOk = rtOk && sim.atmosCompliancePct >= 90;
    bomSt.textContent = allOk ? 'Dolby + RT60 OK' : 'Требует калибровки';
    bomSt.style.color = allOk ? 'var(--accent-success)' : 'var(--accent-warning)';

    el('bomTableBody').innerHTML = rows.length === 0
      ? `<tr><td colspan="7" style="text-align:center; color: var(--text-muted); padding: 1.4rem;">Материалы не выбраны — используйте вкладку «Материалы» или «Авто-подбор».</td></tr>`
      : rows.map(r => `
        <tr>
          <td><strong>${r.name}</strong></td>
          <td>${r.zone}</td>
          <td>${r.dims}</td>
          <td><strong>${r.qty} шт.</strong></td>
          <td>${r.area.toFixed(2)} м²</td>
          <td>${r.weight.toFixed(1)} кг</td>
          <td>${r.mount}</td>
        </tr>
      `).join('');

    const schedule = buildPanelSchedule(sim, state);
    state._panelSchedule = schedule;
    renderPanelScheduleTable(schedule);
    renderBlueprints2D(sim, state, schedule);
  }

  let activeSurfaceFilter = 'all';
  let blueprintPrintMode = 'auto'; // 'auto' | 'full' | 'compact'

  function isDensePanelLayout(schedule) {
    if (!schedule || schedule.length === 0) return false;
    if (schedule.length > 10) return true;
    const perSurface = { left: 0, right: 0, front: 0, rear: 0, ceiling: 0 };
    schedule.forEach(item => {
      if (perSurface[item.surface] !== undefined) perSurface[item.surface]++;
    });
    return Object.values(perSurface).some(cnt => cnt >= 4);
  }

  function updateBlueprintPrintLayout(schedule) {
    const grid = el('blueprintsGrid');
    const btn = el('bpPrintModeBtn');
    if (!grid) return;

    const autoFull = isDensePanelLayout(schedule);
    const useFullSheets = blueprintPrintMode === 'full' || (blueprintPrintMode === 'auto' && autoFull);
    grid.classList.toggle('blueprints-grid--full-sheets', useFullSheets);

    if (btn) {
      if (blueprintPrintMode === 'auto') {
        btn.textContent = useFullSheets
          ? 'Печать PDF: Авто → 1 стена = 1 лист A4'
          : 'Печать PDF: Авто → компактно (2×2)';
        btn.classList.toggle('is-active', useFullSheets);
      } else if (blueprintPrintMode === 'full') {
        btn.textContent = 'Печать PDF: 1 стена = 1 лист A4 (вручную)';
        btn.classList.add('is-active');
      } else {
        btn.textContent = 'Печать PDF: Компактно 2×2 (вручную)';
        btn.classList.remove('is-active');
      }
    }
  }

  function buildPanelSchedule(sim, cfg) {
    const Lmm = Math.round(cfg.L * 1000);
    const Wmm = Math.round(cfg.W * 1000);
    const Hmm = Math.round(cfg.H * 1000);
    const hx = cfg.L / 2, hy = cfg.H / 2, hz = cfg.W / 2;

    const counters = { left: 0, right: 0, front: 0, rear: 0, ceiling: 0, corner: 0 };
    const wallOrder = { ceiling: 1, front: 2, left: 3, right: 4, rear: 5, corner: 6 };

    const raw = (sim.panels3D || []).map(p => {
      const fromFront = Math.round((p.center[0] + hx) * 1000);
      const fromLeft = Math.round((p.center[2] + hz) * 1000);
      const fromFloor = Math.round((p.center[1] + hy) * 1000);
      const wMm = Math.round(p.w * 1000);
      const hMm = Math.round(p.h * 1000);

      if (p.wall === 'left' || p.wall === 'right') {
        const isDiffuser = p.kind === 'diffuser';
        const halfW = wMm / 2, halfH = hMm / 2;
        const bot = fromFloor - halfH, top = fromFloor + halfH;
        const ax = Math.max(100, Math.round(wMm * 0.30));
        const ay = hMm >= 1000 ? 150 : 100;
        const anchors = isDiffuser
          ? [{ h: fromFront - 200, v: top - 100 }, { h: fromFront + 200, v: top - 100 }]
          : [
              { h: fromFront - ax, v: top - ay },
              { h: fromFront + ax, v: top - ay },
              { h: fromFront - ax, v: bot + ay },
              { h: fromFront + ax, v: bot + ay }
            ];
        return {
          surface: p.wall,
          surfaceName: p.wall === 'left' ? 'Левая стена' : 'Правая стена',
          sortA: fromFront,
          sortB: fromFloor,
          kind: p.kind,
          productName: isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`,
          wMm, hMm,
          hCenter: fromFront,
          hMin: fromFront - halfW,
          hMax: fromFront + halfW,
          hRefLabel: 'от фронта',
          vCenter: fromFloor,
          vMin: bot,
          vMax: top,
          horizText: `От фронта: ${fromFront} мм (края ${fromFront - halfW}–${fromFront + halfW})`,
          vertText: `От пола: низ ${bot} / центр ${fromFloor} / верх ${top}`,
          mountText: isDiffuser
            ? `Силовая рейка (2 дюбеля): X = ${fromFront - 200} / ${fromFront + 200} мм; H = ${top - 100} мм`
            : `4 анкера (Z-планки): X = ${fromFront - ax} / ${fromFront + ax} мм; H = ${bot + ay} / ${top - ay} мм`,
          anchors
        };
      }

      if (p.wall === 'front') {
        const isDiffuser = p.kind === 'diffuser';
        const halfW = wMm / 2, halfH = hMm / 2;
        const bot = fromFloor - halfH, top = fromFloor + halfH;
        const ax = Math.max(100, Math.round(wMm * 0.30));
        const ay = hMm >= 1000 ? 150 : 100;
        const anchors = isDiffuser
          ? [{ h: fromLeft - 200, v: top - 100 }, { h: fromLeft + 200, v: top - 100 }]
          : [
              { h: fromLeft - ax, v: top - ay },
              { h: fromLeft + ax, v: top - ay },
              { h: fromLeft - ax, v: bot + ay },
              { h: fromLeft + ax, v: bot + ay }
            ];
        return {
          surface: 'front',
          surfaceName: 'Передняя стена',
          sortA: fromLeft,
          sortB: fromFloor,
          kind: p.kind,
          productName: isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`,
          wMm, hMm,
          hCenter: fromLeft,
          hMin: fromLeft - halfW,
          hMax: fromLeft + halfW,
          hRefLabel: 'от лев. стены',
          vCenter: fromFloor,
          vMin: bot,
          vMax: top,
          horizText: `От лев. стены: ${fromLeft} мм (края ${fromLeft - halfW}–${fromLeft + halfW})`,
          vertText: `От пола: низ ${bot} / центр ${fromFloor} / верх ${top}`,
          mountText: isDiffuser
            ? `Силовая рейка (2 дюбеля): Z = ${fromLeft - 200} / ${fromLeft + 200} мм; H = ${top - 100} мм`
            : `4 анкера (Z-планки): Z = ${fromLeft - ax} / ${fromLeft + ax} мм; H = ${bot + ay} / ${top - ay} мм`,
          anchors
        };
      }

      if (p.wall === 'rear') {
        const isDiffuser = p.kind === 'diffuser';
        const halfW = wMm / 2, halfH = hMm / 2;
        const bot = fromFloor - halfH, top = fromFloor + halfH;
        const ax = Math.max(100, Math.round(wMm * 0.30));
        const ay = hMm >= 1000 ? 150 : 100;
        const anchors = isDiffuser
          ? [{ h: fromLeft - 200, v: top - 100 }, { h: fromLeft + 200, v: top - 100 }]
          : [
              { h: fromLeft - ax, v: top - ay },
              { h: fromLeft + ax, v: top - ay },
              { h: fromLeft - ax, v: bot + ay },
              { h: fromLeft + ax, v: bot + ay }
            ];
        return {
          surface: 'rear',
          surfaceName: 'Задняя стена',
          sortA: fromLeft,
          sortB: fromFloor,
          kind: p.kind,
          productName: isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`,
          wMm, hMm,
          hCenter: fromLeft,
          hMin: fromLeft - halfW,
          hMax: fromLeft + halfW,
          hRefLabel: 'от лев. стены',
          vCenter: fromFloor,
          vMin: bot,
          vMax: top,
          horizText: `От лев. стены: ${fromLeft} мм (края ${fromLeft - halfW}–${fromLeft + halfW})`,
          vertText: `От пола: низ ${bot} / центр ${fromFloor} / верх ${top}`,
          mountText: isDiffuser
            ? `Силовая рейка (2 дюбеля): Z = ${fromLeft - 200} / ${fromLeft + 200} мм; H = ${top - 100} мм`
            : `4 анкера (Z-планки): Z = ${fromLeft - ax} / ${fromLeft + ax} мм; H = ${bot + ay} / ${top - ay} мм`,
          anchors
        };
      }

      if (p.wall === 'ceiling') {
        const isDiffuser = p.kind === 'diffuser';
        const halfW = wMm / 2, halfH = hMm / 2;
        const dropMm = Math.round((hy - p.center[1]) * 1000);
        const offX = isDiffuser ? 200 : Math.max(120, halfW - 120);
        const offZ = isDiffuser ? 200 : Math.max(120, halfH - 120);
        const anchors = [
          { h: fromLeft - offZ, v: fromFront - offX },
          { h: fromLeft + offZ, v: fromFront - offX },
          { h: fromLeft - offZ, v: fromFront + offX },
          { h: fromLeft + offZ, v: fromFront + offX }
        ];
        return {
          surface: 'ceiling',
          surfaceName: 'Потолок',
          sortA: fromFront,
          sortB: fromLeft,
          kind: p.kind,
          productName: isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `Облако ${wMm}×${hMm}`,
          wMm, hMm,
          xCenter: fromFront,
          xMin: fromFront - halfW,
          xMax: fromFront + halfW,
          zCenter: fromLeft,
          zMin: fromLeft - halfH,
          zMax: fromLeft + halfH,
          dropMm,
          horizText: `От фронта: ${fromFront} мм | От лев. стены: ${fromLeft} мм`,
          vertText: isDiffuser
            ? `В перекрытие потолка (H = ${Hmm - 80} мм)`
            : `Подвес: −${dropMm} мм от потолка (H = ${Hmm - dropMm} мм)`,
          mountText: isDiffuser
            ? `4 анкера в потолок: X = ${fromFront - offX}/${fromFront + offX} мм; Z = ${fromLeft - offZ}/${fromLeft + offZ} мм`
            : `4 троса M6 в перекрытие: X = ${fromFront - offX}/${fromFront + offX} мм; Z = ${fromLeft - offZ}/${fromLeft + offZ} мм`,
          anchors
        };
      }

      const isFront = p.center[0] < 0;
      const isLeft = p.center[2] < 0;
      const cornerName = `${isFront ? 'Передний' : 'Тыльный'} ${isLeft ? 'левый' : 'правый'} угол`;
      const bot = Math.max(0, fromFloor - Math.round(hMm / 2));
      const top = Math.min(Hmm, fromFloor + Math.round(hMm / 2));
      return {
        surface: 'corner',
        surfaceName: cornerName,
        sortA: (isFront ? 0 : 100000) + (isLeft ? 0 : 10000),
        sortB: fromFloor,
        kind: 'basstrap',
        productName: `НЧ-ловушка 450×450×${hMm}`,
        wMm: 450,
        hMm,
        isFront,
        isLeft,
        vMin: bot,
        vMax: top,
        horizText: `В угол (0–450 мм по обеим стенам); X = ${isFront ? '0–450' : `${Lmm - 450}–${Lmm}`}, Z = ${isLeft ? '0–450' : `${Wmm - 450}–${Wmm}`}`,
        vertText: `От пола: низ ${bot} / верх ${top} мм`,
        mountText: `4 угловых зажима в стык стен на H = ${bot + (hMm < 900 ? 120 : 160)} мм и ${top - (hMm < 900 ? 120 : 160)} мм`,
        anchors: []
      };
    });

    raw.sort((a, b) => (wallOrder[a.surface] - wallOrder[b.surface]) || (a.sortA - b.sortA) || (a.sortB - b.sortB));

    const prefixCounters = {};
    const prefixMap = { left: 'W-L', right: 'W-R', front: 'W-F', rear: 'W-B', ceiling: 'C-', corner: 'BT-' };
    const diffPrefixMap = { left: 'D-L', right: 'D-R', front: 'D-F', rear: 'D-B', ceiling: 'D-C' };
    raw.forEach(item => {
      const prefix = item.kind === 'diffuser' ? (diffPrefixMap[item.surface] || 'D-') : prefixMap[item.surface];
      prefixCounters[prefix] = (prefixCounters[prefix] || 0) + 1;
      item.id = `${prefix}${prefixCounters[prefix]}`;
    });

    return raw;
  }

  function renderPanelScheduleTable(schedule) {
    const tbody = el('panelScheduleBody');
    if (!tbody) return;
    const filtered = activeSurfaceFilter === 'all'
      ? schedule
      : schedule.filter(item => item.surface === activeSurfaceFilter);

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-muted); padding: 1.1rem;">На выбранной поверхности панели не размещены.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(item => `
      <tr>
        <td><strong>${item.id}</strong></td>
        <td>${item.surfaceName}</td>
        <td>${item.productName}</td>
        <td>${item.horizText}</td>
        <td>${item.vertText}</td>
        <td>${item.mountText}</td>
      </tr>
    `).join('');
  }

  function renderBlueprints2D(sim, cfg, schedule) {
    const grid = el('blueprintsGrid');
    if (!grid) return;

    const Lmm = Math.round(cfg.L * 1000);
    const Wmm = Math.round(cfg.W * 1000);
    const Hmm = Math.round(cfg.H * 1000);
    const hx = cfg.L / 2, hy = cfg.H / 2, hz = cfg.W / 2;

    const { scrW: _scrWm, scrH: _scrHm, scrY: _scrYm, isTv: _isTvBp } = getScreenDimensions(cfg);
    const scrWmm = Math.round(_scrWm * 1000);
    const scrHmm = Math.round(_scrHm * 1000);
    const spkC = state.speakers.C;
    const desiredScrZ = spkC ? (state.mlp.z * 0.65 + spkC.z * 0.35) : state.mlp.z;
    const maxScrOff = Math.max(0, hz - 0.25 - scrWmm / 2000);
    const scrCenterZmm = Math.round((Math.max(-maxScrOff, Math.min(maxScrOff, desiredScrZ)) + hz) * 1000);
    const scrBottomMm = Math.round((_scrYm + hy) * 1000 - scrHmm / 2);
    const bpScrName = _isTvBp ? `ТВ ${cfg.screenDiag}"` : `ЭКРАН ${cfg.screenDiag}"`;

    const spkMarkers = Object.values(state.speakers).map(s => ({
      id: s.id,
      role: DOLBY_SPECS[s.id].role,
      xMm: Math.round((s.x + hx) * 1000),
      zMm: Math.round((s.z + hz) * 1000),
      yMm: Math.round((s.y + hy) * 1000)
    }));
    const mlpMm = {
      xMm: Math.round((state.mlp.x + hx) * 1000),
      zMm: Math.round((state.mlp.z + hz) * 1000),
      yMm: Math.round((state.mlp.y + hy) * 1000)
    };

    const makeAnchorCross = (cx, cy, r = 3.2) => `
      <g stroke="var(--bp-anchor)" stroke-width="${r < 2.5 ? '1.0' : '1.3'}">
        <line x1="${(cx - r).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + r).toFixed(1)}" y2="${cy.toFixed(1)}"/>
        <line x1="${cx.toFixed(1)}" y1="${(cy - r).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r).toFixed(1)}"/>
      </g>`;

    const makeDimLine = (x1, y1, x2, y2, label, tx, ty, rotateDeg = 0) => `
      <g stroke="var(--bp-dim)" stroke-width="0.9">
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>
        <line x1="${(x1 - 3).toFixed(1)}" y1="${(y1 + 3).toFixed(1)}" x2="${(x1 + 3).toFixed(1)}" y2="${(y1 - 3).toFixed(1)}" stroke-width="1.3"/>
        <line x1="${(x2 - 3).toFixed(1)}" y1="${(y2 + 3).toFixed(1)}" x2="${(x2 + 3).toFixed(1)}" y2="${(y2 - 3).toFixed(1)}" stroke-width="1.3"/>
      </g>
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="var(--bp-dim)" font-size="9.5" font-weight="700" text-anchor="middle" ${rotateDeg ? `transform="rotate(${rotateDeg} ${tx.toFixed(1)} ${ty.toFixed(1)})"` : ''}>${label}</text>`;

    // Раскладка выносных размеров по эшелонам без наложения текста
    const allocateTicks = (entries, toPx, tierOffsets, minGapPx, clusterTolMm = 20) => {
      const sorted = [...entries].sort((a, b) => a.val - b.val);
      const deduped = [];
      for (const item of sorted) {
        const prev = deduped[deduped.length - 1];
        if (!prev || Math.abs(item.val - prev.val) > clusterTolMm) {
          deduped.push(item);
        }
      }
      const tierLastPx = tierOffsets.map(() => -Infinity);
      const placed = [];
      for (const item of deduped) {
        const px = toPx(item.val);
        for (let t = 0; t < tierOffsets.length; t++) {
          if (px - tierLastPx[t] >= minGapPx) {
            tierLastPx[t] = px;
            placed.push({ ...item, px, offset: tierOffsets[t] });
            break;
          }
        }
      }
      return placed;
    };

    const drawRectBoxLabels = (x, y, w, h, idText, coordText) => {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const minSide = Math.min(w, h);
      if (w >= 48 && h >= 28) {
        return `
          <text x="${cx.toFixed(1)}" y="${(cy - 2).toFixed(1)}" fill="var(--bp-text)" font-size="10" font-weight="800" text-anchor="middle">${idText}</text>
          <text x="${cx.toFixed(1)}" y="${(cy + 10).toFixed(1)}" fill="var(--bp-dim)" font-size="7.5" font-weight="600" text-anchor="middle">${coordText}</text>`;
      }
      if (minSide >= 14 && w >= 18) {
        const fs = minSide >= 24 ? 9 : (minSide >= 18 ? 7.5 : 6.5);
        return `<text x="${cx.toFixed(1)}" y="${(cy + fs * 0.35).toFixed(1)}" fill="var(--bp-text)" font-size="${fs}" font-weight="800" text-anchor="middle">${idText}</text>`;
      }
      return `<text x="${cx.toFixed(1)}" y="${(cy + 2).toFixed(1)}" fill="var(--bp-text)" font-size="5.5" font-weight="800" text-anchor="middle">${idText}</text>`;
    };

    // 1. ПЛАН ПОТОЛКА (Экран сверху, Тыл снизу)
    const buildCeilingSvg = () => {
      const VW = 820, VH = 480, padL = 134, padR = 70, padT = 96, padB = 48;
      const sc = Math.min((VW - padL - padR) / Wmm, (VH - padT - padB) / Lmm);
      const bw = Wmm * sc, bh = Lmm * sc;
      const ox = padL + (VW - padL - padR - bw) / 2;
      const oy = padT + (VH - padT - padB - bh) / 2;
      const tx = zMm => ox + zMm * sc;
      const ty = xMm => oy + xMm * sc;

      const clouds = schedule.filter(i => i.surface === 'ceiling');
      const traps = schedule.filter(i => i.surface === 'corner');

      let inner = '';
      // Сетка 1000 мм
      for (let m = 1000; m < Wmm; m += 1000) inner += `<line x1="${tx(m).toFixed(1)}" y1="${oy.toFixed(1)}" x2="${tx(m).toFixed(1)}" y2="${(oy + bh).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;
      for (let m = 1000; m < Lmm; m += 1000) inner += `<line x1="${ox.toFixed(1)}" y1="${ty(m).toFixed(1)}" x2="${(ox + bw).toFixed(1)}" y2="${ty(m).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;

      // Контур комнаты
      inner += `<rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="none" stroke="var(--bp-wall)" stroke-width="2"/>`;
      // Полоса экрана / ТВ наверху
      const sx1 = tx(scrCenterZmm - scrWmm / 2), sw = scrWmm * sc;
      const bpScrStrokeTop = _isTvBp ? '#64748B' : 'var(--bp-screen-stroke)';
      inner += `<rect x="${sx1.toFixed(1)}" y="${(oy + 2).toFixed(1)}" width="${sw.toFixed(1)}" height="6" fill="${bpScrStrokeTop}" rx="2"/>`;
      inner += `<text x="${(sx1 + sw / 2).toFixed(1)}" y="${(oy + 19).toFixed(1)}" fill="${bpScrStrokeTop}" font-size="9.5" font-weight="700" text-anchor="middle">${bpScrName} (ФРОНТ = 0 мм)</text>`;
      inner += `<text x="${(ox + bw / 2).toFixed(1)}" y="${(oy + bh + 15).toFixed(1)}" fill="var(--bp-dim)" font-size="9.5" font-weight="700" text-anchor="middle">ТЫЛ (X = ${Lmm} мм)</text>`;

      // Угловые ловушки в плане
      traps.forEach(tr => {
        const leg = 450 * sc;
        const cx = tr.isLeft ? ox : ox + bw;
        const cy = tr.isFront ? oy : oy + bh;
        const dx = tr.isLeft ? leg : -leg;
        const dy = tr.isFront ? leg : -leg;
        inner += `<polygon points="${cx},${cy} ${cx + dx},${cy} ${cx},${cy + dy}" fill="var(--bp-trap-fill)" stroke="var(--bp-trap-stroke)" stroke-width="1.3"/>`;
      });

      // Потолочные облака и потолочные QRD + точки крепежа
      const zTickMap = new Map();
      const xTickMap = new Map();

      clouds.forEach(c => {
        const isDiff = c.kind === 'diffuser';
        const fillVar = isDiff ? 'var(--bp-diff-fill)' : 'var(--bp-cloud-fill)';
        const strokeVar = isDiff ? 'var(--bp-diff-stroke)' : 'var(--bp-cloud-stroke)';
        if (!zTickMap.has(c.zCenter)) zTickMap.set(c.zCenter, strokeVar);
        if (!xTickMap.has(c.xCenter)) xTickMap.set(c.xCenter, strokeVar);

        const x = tx(c.zMin), y = ty(c.xMin), w = c.hMm * sc, h = c.wMm * sc;
        inner += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fillVar}" stroke="${strokeVar}" stroke-width="1.4"/>`;
        inner += drawRectBoxLabels(x, y, w, h, c.id, `${c.zCenter}×${c.xCenter}`);
        if (Math.min(w, h) >= 22) {
          const crossR = Math.min(3.2, Math.max(2.0, Math.min(w, h) * 0.11));
          c.anchors.forEach(a => { inner += makeAnchorCross(tx(a.h), ty(a.v), crossR); });
        }
      });

      // Размерные цепочки по X (слева) и Z (сверху) с достаточным отступом от эшелонов
      inner += makeDimLine(ox, oy - 68, ox + bw, oy - 68, `Ширина зала W = ${Wmm} мм (ось Z, мм)`, ox + bw / 2, oy - 74);
      inner += makeDimLine(ox - 104, oy, ox - 104, oy + bh, `Длина зала L = ${Lmm} мм (ось X, мм)`, ox - 112, oy + bh / 2, -90);

      const zEntries = Array.from(zTickMap, ([val, color]) => ({ val, color }));
      allocateTicks(zEntries, tx, [13, 29, 45], 28, 25).forEach(t => {
        const yTier = oy - t.offset;
        inner += `<line x1="${t.px.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${t.px.toFixed(1)}" y2="${yTier.toFixed(1)}" stroke="${t.color}" stroke-width="0.85" stroke-dasharray="2,2"/>`;
        inner += `<text x="${t.px.toFixed(1)}" y="${(yTier - 2.5).toFixed(1)}" fill="${t.color}" font-size="8.2" font-weight="700" text-anchor="middle">${t.val}</text>`;
      });

      const xEntries = Array.from(xTickMap, ([val, color]) => ({ val, color }));
      allocateTicks(xEntries, ty, [10, 42, 74], 12, 25).forEach(t => {
        const xTier = ox - t.offset;
        inner += `<line x1="${ox.toFixed(1)}" y1="${t.px.toFixed(1)}" x2="${xTier.toFixed(1)}" y2="${t.px.toFixed(1)}" stroke="${t.color}" stroke-width="0.85" stroke-dasharray="2,2"/>`;
        inner += `<text x="${(xTier - 2).toFixed(1)}" y="${(t.px + 3).toFixed(1)}" fill="${t.color}" font-size="8.2" font-weight="700" text-anchor="end">${t.val}</text>`;
      });

      // Проёмы на плане (окна со шторами и двери с дугой открывания)
      (sim.openings || []).forEach(op => {
        const halfW = op.width * 500 * sc;
        const isCurtain = op.subtype === 'window_curtain';
        if (op.wall === 'left' || op.wall === 'right') {
          const xWall = op.wall === 'left' ? ox : (ox + bw);
          const cy = ty(op.offset * 1000);
          if (op.kind === 'window') {
            inner += `<rect x="${(xWall - 3).toFixed(1)}" y="${(cy - halfW).toFixed(1)}" width="6" height="${(halfW * 2).toFixed(1)}" fill="var(--bp-win-fill)" stroke="${isCurtain ? 'var(--bp-curtain-stroke)' : 'var(--bp-win-stroke)'}" stroke-width="1.5"/>`;
            inner += `<line x1="${xWall.toFixed(1)}" y1="${(cy - halfW).toFixed(1)}" x2="${xWall.toFixed(1)}" y2="${(cy + halfW).toFixed(1)}" stroke="var(--bp-win-stroke)" stroke-width="1"/>`;
          } else {
            const dLen = halfW * 2;
            const inDir = op.wall === 'left' ? 1 : -1;
            const swDir = op.swing === 'in' ? inDir : -inDir;
            const yHinge = cy - halfW;
            inner += `<line x1="${xWall.toFixed(1)}" y1="${(cy - halfW).toFixed(1)}" x2="${xWall.toFixed(1)}" y2="${(cy + halfW).toFixed(1)}" stroke="var(--bp-bg)" stroke-width="3.5"/>`;
            inner += `<line x1="${xWall.toFixed(1)}" y1="${yHinge.toFixed(1)}" x2="${(xWall + swDir * dLen).toFixed(1)}" y2="${yHinge.toFixed(1)}" stroke="var(--bp-door-stroke)" stroke-width="1.8"/>`;
            const sweepFlag = swDir > 0 ? 1 : 0;
            inner += `<path d="M ${(xWall + swDir * dLen).toFixed(1)} ${yHinge.toFixed(1)} A ${dLen.toFixed(1)} ${dLen.toFixed(1)} 0 0 ${sweepFlag} ${xWall.toFixed(1)} ${(yHinge + dLen).toFixed(1)}" fill="none" stroke="var(--bp-door-stroke)" stroke-width="1" stroke-dasharray="3,2"/>`;
          }
        } else {
          const yWall = op.wall === 'front' ? oy : (oy + bh);
          const cx = tx(op.offset * 1000);
          if (op.kind === 'window') {
            inner += `<rect x="${(cx - halfW).toFixed(1)}" y="${(yWall - 3).toFixed(1)}" width="${(halfW * 2).toFixed(1)}" height="6" fill="var(--bp-win-fill)" stroke="${isCurtain ? 'var(--bp-curtain-stroke)' : 'var(--bp-win-stroke)'}" stroke-width="1.5"/>`;
            inner += `<line x1="${(cx - halfW).toFixed(1)}" y1="${yWall.toFixed(1)}" x2="${(cx + halfW).toFixed(1)}" y2="${yWall.toFixed(1)}" stroke="var(--bp-win-stroke)" stroke-width="1"/>`;
          } else {
            const dLen = halfW * 2;
            const inDir = op.wall === 'front' ? 1 : -1;
            const swDir = op.swing === 'in' ? inDir : -inDir;
            const xHinge = cx - halfW;
            inner += `<line x1="${(cx - halfW).toFixed(1)}" y1="${yWall.toFixed(1)}" x2="${(cx + halfW).toFixed(1)}" y2="${yWall.toFixed(1)}" stroke="var(--bp-bg)" stroke-width="3.5"/>`;
            inner += `<line x1="${xHinge.toFixed(1)}" y1="${yWall.toFixed(1)}" x2="${xHinge.toFixed(1)}" y2="${(yWall + swDir * dLen).toFixed(1)}" stroke="var(--bp-door-stroke)" stroke-width="1.8"/>`;
            const sweepFlag = swDir > 0 ? 0 : 1;
            inner += `<path d="M ${xHinge.toFixed(1)} ${(yWall + swDir * dLen).toFixed(1)} A ${dLen.toFixed(1)} ${dLen.toFixed(1)} 0 0 ${sweepFlag} ${(xHinge + dLen).toFixed(1)} ${yWall.toFixed(1)}" fill="none" stroke="var(--bp-door-stroke)" stroke-width="1" stroke-dasharray="3,2"/>`;
          }
        }
      });

      // Проекция потолочных колонок Atmos + MLP
      spkMarkers.filter(s => s.role === 'height').forEach(s => {
        const sx = tx(s.zMm), sy = ty(s.xMm);
        inner += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5" fill="none" stroke="var(--bp-trap-stroke)" stroke-width="1.5"/>`;
        inner += `<text x="${sx.toFixed(1)}" y="${(sy - 8).toFixed(1)}" fill="var(--bp-trap-stroke)" font-size="8.5" font-weight="700" text-anchor="middle">${s.id}</text>`;
      });
      inner += `<circle cx="${tx(mlpMm.zMm).toFixed(1)}" cy="${ty(mlpMm.xMm).toFixed(1)}" r="6" fill="none" stroke="var(--bp-cloud-stroke)" stroke-width="1.6" stroke-dasharray="2,2"/>`;
      inner += `<text x="${tx(mlpMm.zMm).toFixed(1)}" y="${(ty(mlpMm.xMm) + 16).toFixed(1)}" fill="var(--bp-cloud-stroke)" font-size="8.5" font-weight="800" text-anchor="middle">MLP</text>`;

      const cloudItems = clouds.filter(c => c.kind === 'cloud');
      const cloudCount = cloudItems.length;
      const hasCompactClouds = cloudItems.some(c => c.wMm !== c.hMm || c.wMm < 1200);
      const ceilQrdCount = clouds.filter(c => c.kind === 'diffuser').length;
      return `
        <article class="blueprint-card blueprint-card--wide">
          <div class="blueprint-title-row">
            <strong>Лист 1. План потолка (вид сверху) — облака, QRD и каналы Atmos</strong>
            <span>${cloudCount} облак(а) ${hasCompactClouds ? '(адапт. размеры)' : '1200×1200 мм'}${ceilQrdCount ? ` + ${ceilQrdCount} QRD 600×600 мм` : ''} • Отступ облаков −180 мм • X от экрана, Z от левой стены</span>
          </div>
          <svg class="blueprint-svg" viewBox="0 0 ${VW} ${VH}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>
        </article>`;
    };

    // 2. УНИВЕРСАЛЬНАЯ РАЗВЁРТКА СТЕНЫ
    const buildWallElevationSvg = ({ sheetTitle, sheetSub, surfaceKey, spanMm, flipX, leftEdgeLbl, rightEdgeLbl, drawExtras }) => {
      const VW = 760, VH = 370, padL = 88, padR = 52, padT = 76, padB = 52;
      const sc = Math.min((VW - padL - padR) / spanMm, (VH - padT - padB) / Hmm);
      const bw = spanMm * sc, bh = Hmm * sc;
      const ox = padL + (VW - padL - padR - bw) / 2;
      const oy = padT + (VH - padT - padB - bh) / 2;

      const tx = hMm => ox + (flipX ? (spanMm - hMm) : hMm) * sc;
      const ty = vMm => oy + bh - vMm * sc;

      const items = schedule.filter(i => i.surface === surfaceKey);
      let inner = '';

      // Сетка 1000 мм
      for (let m = 1000; m < spanMm; m += 1000) inner += `<line x1="${tx(m).toFixed(1)}" y1="${oy.toFixed(1)}" x2="${tx(m).toFixed(1)}" y2="${(oy + bh).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;
      for (let m = 1000; m < Hmm; m += 1000) inner += `<line x1="${ox.toFixed(1)}" y1="${ty(m).toFixed(1)}" x2="${(ox + bw).toFixed(1)}" y2="${ty(m).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;

      // Контур стены
      inner += `<rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="none" stroke="var(--bp-wall)" stroke-width="2"/>`;
      inner += `<text x="${ox.toFixed(1)}" y="${(oy + bh + 16).toFixed(1)}" fill="var(--bp-dim)" font-size="9" font-weight="700" text-anchor="start">${leftEdgeLbl}</text>`;
      inner += `<text x="${(ox + bw).toFixed(1)}" y="${(oy + bh + 16).toFixed(1)}" fill="var(--bp-dim)" font-size="9" font-weight="700" text-anchor="end">${rightEdgeLbl}</text>`;
      inner += `<text x="${(ox + bw / 2).toFixed(1)}" y="${(oy + bh + 30).toFixed(1)}" fill="var(--bp-dim)" font-size="9" font-weight="600" text-anchor="middle">Уровень чистого пола (0 мм)</text>`;

      if (drawExtras) inner += drawExtras({ tx, ty, ox, oy, bw, bh, sc });

      // Панели + крестики крепежа (индивидуально по типу: поглотитель или QRD-диффузор)
      const hColorMap = new Map();
      const vColorMap = new Map();

      items.forEach(p => {
        const isDiff = p.kind === 'diffuser';
        const fillVar = isDiff ? 'var(--bp-diff-fill)' : 'var(--bp-panel-fill)';
        const strokeVar = isDiff ? 'var(--bp-diff-stroke)' : 'var(--bp-panel-stroke)';
        hColorMap.set(p.hCenter, strokeVar);
        vColorMap.set(p.vMin, strokeVar);
        vColorMap.set(p.vMax, strokeVar);

        const xLeft = Math.min(tx(p.hMin), tx(p.hMax));
        const yTop = ty(p.vMax);
        const w = p.wMm * sc, h = p.hMm * sc;
        inner += `<rect x="${xLeft.toFixed(1)}" y="${yTop.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fillVar}" stroke="${strokeVar}" stroke-width="1.5"/>`;
        inner += `<text x="${(xLeft + w / 2).toFixed(1)}" y="${(yTop + h / 2 - 2).toFixed(1)}" fill="var(--bp-text)" font-size="10" font-weight="800" text-anchor="middle">${p.id}</text>`;
        inner += `<text x="${(xLeft + w / 2).toFixed(1)}" y="${(yTop + h / 2 + 10).toFixed(1)}" fill="var(--bp-dim)" font-size="8" font-weight="600" text-anchor="middle">${p.hCenter}</text>`;
        p.anchors.forEach(a => { inner += makeAnchorCross(tx(a.h), ty(a.v)); });
      });

      // Главные габаритные размеры стены
      inner += makeDimLine(ox, oy - 48, ox + bw, oy - 48, `${spanMm} мм`, ox + bw / 2, oy - 54);
      inner += makeDimLine(ox - 54, oy, ox - 54, oy + bh, `H = ${Hmm} мм`, ox - 62, oy + bh / 2, -90);

      // Горизонтальные привязки центров (2 эшелона чтобы подписи не наезжали друг на друга)
      const uniqH = [...hColorMap.keys()].sort((a, b) => a - b);
      uniqH.forEach((hc, idx) => {
        const px = tx(hc), yTier = oy - (idx % 2 === 0 ? 12 : 28);
        const scColor = hColorMap.get(hc) || 'var(--bp-panel-stroke)';
        inner += `<line x1="${px.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${px.toFixed(1)}" y2="${yTier.toFixed(1)}" stroke="${scColor}" stroke-width="0.9" stroke-dasharray="2,2"/>`;
        inner += `<text x="${px.toFixed(1)}" y="${(yTier - 3).toFixed(1)}" fill="${scColor}" font-size="8.5" font-weight="700" text-anchor="middle">${hc}</text>`;
      });

      // Уникальные высотные отметки от пола слева с защитой от наложения
      const uniqV = [...vColorMap.keys()].sort((a, b) => a - b);
      const lastTierY = [-999, -999];
      uniqV.forEach(vm => {
        const py = ty(vm);
        const tier = Math.abs(py - lastTierY[0]) >= 12 ? 0 : 1;
        lastTierY[tier] = py;
        const xTier = ox - (tier === 0 ? 10 : 34);
        const scColor = vColorMap.get(vm) || 'var(--bp-panel-stroke)';
        inner += `<line x1="${ox.toFixed(1)}" y1="${py.toFixed(1)}" x2="${xTier.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${scColor}" stroke-width="0.9" stroke-dasharray="2,2"/>`;
        inner += `<text x="${(xTier - 2).toFixed(1)}" y="${(py + 3).toFixed(1)}" fill="${scColor}" font-size="8.5" font-weight="700" text-anchor="end">${vm}</text>`;
      });

      return `
        <article class="blueprint-card">
          <div class="blueprint-title-row">
            <strong>${sheetTitle}</strong>
            <span>${items.length} шт. • ${sheetSub}</span>
          </div>
          <svg class="blueprint-svg" viewBox="0 0 ${VW} ${VH}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>
        </article>`;
    };

    const drawOpeningsOnWall = surfaceKey => ({ tx, ty, sc }) => {
      let out = '';
      (sim.openings || []).filter(op => op.wall === surfaceKey).forEach(op => {
        const h1 = (op.offset - op.width * 0.5) * 1000;
        const h2 = (op.offset + op.width * 0.5) * 1000;
        const xLeft = Math.min(tx(h1), tx(h2));
        const yTop = ty((op.sill + op.height) * 1000);
        const w = op.width * 1000 * sc;
        const h = op.height * 1000 * sc;
        const isDoor = op.kind === 'door';
        const isCurtain = op.subtype === 'window_curtain';
        const fill = isDoor ? 'var(--bp-door-fill)' : 'var(--bp-win-fill)';
        const stroke = isDoor ? 'var(--bp-door-stroke)' : (isCurtain ? 'var(--bp-curtain-stroke)' : 'var(--bp-win-stroke)');

        out += `<rect x="${xLeft.toFixed(1)}" y="${yTop.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-dasharray="${isCurtain ? '4,2' : 'none'}"/>`;
        if (isDoor) {
          out += `<circle cx="${(xLeft + w * 0.85).toFixed(1)}" cy="${(yTop + h * 0.52).toFixed(1)}" r="2.2" fill="${stroke}"/>`;
          out += `<text x="${(xLeft + w / 2).toFixed(1)}" y="${(yTop + h / 2 - 2).toFixed(1)}" fill="${stroke}" font-size="8.5" font-weight="800" text-anchor="middle">ДВЕРЬ (${op.swing === 'in' ? 'внутрь' : 'наружу'})</text>`;
        } else {
          if (w >= 24) out += `<line x1="${(xLeft + w / 2).toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${(xLeft + w / 2).toFixed(1)}" y2="${(yTop + h).toFixed(1)}" stroke="${stroke}" stroke-width="0.9" stroke-opacity="0.6"/>`;
          out += `<text x="${(xLeft + w / 2).toFixed(1)}" y="${(yTop + h / 2 - 2).toFixed(1)}" fill="${stroke}" font-size="8.5" font-weight="800" text-anchor="middle">ОКНО${isCurtain ? ' + ШТОРА' : ''}</text>`;
        }
        out += `<text x="${(xLeft + w / 2).toFixed(1)}" y="${(yTop + h / 2 + 10).toFixed(1)}" fill="var(--bp-dim)" font-size="7.5" font-weight="600" text-anchor="middle">${Math.round(op.width * 1000)}×${Math.round(op.height * 1000)} (H₀=${Math.round(op.sill * 1000)})</text>`;
      });
      return out;
    };


    const drawCornerTrapsOnWall = (isFrontWall, isRearWall, isLeftWall, isRightWall) => ({ tx, ty, sc }) => {
      let out = '';
      schedule.filter(i => i.surface === 'corner').forEach(tr => {
        const show =
          (isFrontWall && tr.isFront) ||
          (isRearWall && !tr.isFront) ||
          (isLeftWall && tr.isLeft) ||
          (isRightWall && !tr.isLeft);
        if (!show) return;

        let h1 = 0, h2 = 450;
        if (isFrontWall || isRearWall) {
          h1 = tr.isLeft ? 0 : Wmm - 450;
          h2 = tr.isLeft ? 450 : Wmm;
        } else {
          h1 = tr.isFront ? 0 : Lmm - 450;
          h2 = tr.isFront ? 450 : Lmm;
        }
        const xLeft = Math.min(tx(h1), tx(h2));
        const yTop = ty(tr.vMax);
        const w = 450 * sc;
        const h = Math.max(2, (tr.vMax - tr.vMin) * sc);
        out += `<rect x="${xLeft.toFixed(1)}" y="${yTop.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="var(--bp-trap-fill)" stroke="var(--bp-trap-stroke)" stroke-width="1.2" stroke-dasharray="3,2"/>`;
        out += `<text x="${(xLeft + w / 2).toFixed(1)}" y="${(yTop + h / 2 + 3).toFixed(1)}" fill="var(--bp-trap-stroke)" font-size="8" font-weight="800" text-anchor="middle">${tr.id}</text>`;
      });
      return out;
    };

    const leftWallSvg = buildWallElevationSvg({
      sheetTitle: 'Лист 2. Левая стена (вид из зала)',
      sheetSub: 'Отсчёт X от передней стены (справа налево)',
      surfaceKey: 'left',
      spanMm: Lmm,
      flipX: true,
      leftEdgeLbl: `ТЫЛ (X=${Lmm} мм)`,
      rightEdgeLbl: 'ФРОНТ / ЭКРАН (X=0 мм)',
      drawExtras: ctx => {
        let s = drawCornerTrapsOnWall(false, false, true, false)(ctx);
        s += drawOpeningsOnWall('left')(ctx);
        spkMarkers.filter(m => m.zMm < Wmm * 0.35 && m.role !== 'height').forEach(m => {
          s += `<circle cx="${ctx.tx(m.xMm).toFixed(1)}" cy="${ctx.ty(m.yMm).toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/><text x="${ctx.tx(m.xMm).toFixed(1)}" y="${(ctx.ty(m.yMm) - 7).toFixed(1)}" fill="var(--bp-dim)" font-size="8" font-weight="700" text-anchor="middle">${m.id}</text>`;
        });
        return s;
      }
    });

    const rightWallSvg = buildWallElevationSvg({
      sheetTitle: 'Лист 3. Правая стена (вид из зала)',
      sheetSub: 'Отсчёт X от передней стены (слева направо)',
      surfaceKey: 'right',
      spanMm: Lmm,
      flipX: false,
      leftEdgeLbl: 'ФРОНТ / ЭКРАН (X=0 мм)',
      rightEdgeLbl: `ТЫЛ (X=${Lmm} мм)`,
      drawExtras: ctx => {
        let s = drawCornerTrapsOnWall(false, false, false, true)(ctx);
        s += drawOpeningsOnWall('right')(ctx);
        spkMarkers.filter(m => m.zMm > Wmm * 0.65 && m.role !== 'height').forEach(m => {
          s += `<circle cx="${ctx.tx(m.xMm).toFixed(1)}" cy="${ctx.ty(m.yMm).toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/><text x="${ctx.tx(m.xMm).toFixed(1)}" y="${(ctx.ty(m.yMm) - 7).toFixed(1)}" fill="var(--bp-dim)" font-size="8" font-weight="700" text-anchor="middle">${m.id}</text>`;
        });
        return s;
      }
    });

    const frontWallSvg = buildWallElevationSvg({
      sheetTitle: 'Лист 4. Передняя стена (экранная)',
      sheetSub: 'Вид от MLP • Отсчёт Z от левой стены',
      surfaceKey: 'front',
      spanMm: Wmm,
      flipX: false,
      leftEdgeLbl: 'ЛЕВ. СТЕНА (Z=0 мм)',
      rightEdgeLbl: `ПРАВ. СТЕНА (Z=${Wmm} мм)`,
      drawExtras: ctx => {
        let s = drawCornerTrapsOnWall(true, false, false, false)(ctx);
        s += drawOpeningsOnWall('front')(ctx);
        const sx = ctx.tx(scrCenterZmm - scrWmm / 2), sy = ctx.ty(scrBottomMm + scrHmm);
        const sw = scrWmm * ctx.sc, sh = scrHmm * ctx.sc;
        const bpScrFillFront = _isTvBp ? 'rgba(100, 116, 139, 0.22)' : 'var(--bp-screen-fill)';
        const bpScrStrokeFront = _isTvBp ? '#64748B' : 'var(--bp-screen-stroke)';
        s += `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" fill="${bpScrFillFront}" stroke="${bpScrStrokeFront}" stroke-width="${_isTvBp ? '2.0' : '1.4'}" stroke-dasharray="${_isTvBp ? 'none' : '5,3'}"/>`;
        s += `<text x="${(sx + sw / 2).toFixed(1)}" y="${(sy + 14).toFixed(1)}" fill="${bpScrStrokeFront}" font-size="8.5" font-weight="700" text-anchor="middle">${bpScrName} (${scrWmm}×${scrHmm} мм, низ ${scrBottomMm})</text>`;
        spkMarkers.filter(m => ['L', 'C', 'R', 'Sub1'].includes(m.id)).forEach(m => {
          s += `<circle cx="${ctx.tx(m.zMm).toFixed(1)}" cy="${ctx.ty(m.yMm).toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/><text x="${ctx.tx(m.zMm).toFixed(1)}" y="${(ctx.ty(m.yMm) - 7).toFixed(1)}" fill="var(--bp-dim)" font-size="8" font-weight="700" text-anchor="middle">${m.id}</text>`;
        });
        return s;
      }
    });

    const rearWallSvg = buildWallElevationSvg({
      sheetTitle: 'Лист 5. Задняя стена (тыльная, QRD)',
      sheetSub: 'Вид из зала на тыл • Отсчёт Z от левой стены (справа налево)',
      surfaceKey: 'rear',
      spanMm: Wmm,
      flipX: true,
      leftEdgeLbl: `ПРАВ. СТЕНА (Z=${Wmm} мм)`,
      rightEdgeLbl: 'ЛЕВ. СТЕНА (Z=0 мм)',
      drawExtras: ctx => {
        let s = drawCornerTrapsOnWall(false, true, false, false)(ctx);
        s += drawOpeningsOnWall('rear')(ctx);
        spkMarkers.filter(m => ['Lrs', 'Rrs', 'Sub2'].includes(m.id)).forEach(m => {
          s += `<circle cx="${ctx.tx(m.zMm).toFixed(1)}" cy="${ctx.ty(m.yMm).toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/><text x="${ctx.tx(m.zMm).toFixed(1)}" y="${(ctx.ty(m.yMm) - 7).toFixed(1)}" fill="var(--bp-dim)" font-size="8" font-weight="700" text-anchor="middle">${m.id}</text>`;
        });
        return s;
      }
    });

    grid.innerHTML = buildCeilingSvg() + leftWallSvg + rightWallSvg + frontWallSvg + rearWallSvg;
    updateBlueprintPrintLayout(schedule);
  }

  function renderUserPresetsSelect(selectedId = '') {
    const select = el('userPresetSelect');
    const nameInput = el('userPresetNameInput');
    const delBtn = el('deleteUserPresetBtn');
    const presets = StateStorage.getUserPresets();
    const max = StateStorage.MAX_USER_PRESETS;

    if (nameInput) {
      nameInput.placeholder = StateStorage.buildDefaultPresetName(state);
    }

    if (!select) return;
    const currentVal = selectedId !== null && selectedId !== undefined ? selectedId : select.value;
    const escapeHtml = str => String(str).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

    select.innerHTML = [
      `<option value="">Сохранённые пресеты (${presets.length}/${max})</option>`,
      ...presets.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`)
    ].join('');

    const hasMatch = presets.some(p => p.id === currentVal);
    select.value = hasMatch ? currentVal : '';
    if (delBtn) delBtn.disabled = !select.value;
  }

  function recalculate() {
    try {
      const sim = runAcousticSimulation(state);
      state.simResult = sim;
      updateTelemetryAndTables(sim);
      syncInspector();
      ChartsController.updateData(sim);
      window.Viewport3D?.syncScene?.();
      const nameInput = el('userPresetNameInput');
      if (nameInput) nameInput.placeholder = StateStorage.buildDefaultPresetName(state);
      StateStorage.save();
    } catch (err) {
      console.error('Ошибка пересчёта акустической сцены:', err);
    }
  }

  function autoOptimize() {
    const baseSim = runAcousticSimulation({ ...state, wallPanels: 0, lateDiffusers: 0, clouds: 0, traps: 0, diffusers: 0 });
    const V = state.L * state.W * state.H;
    const targetMid = (baseSim.targetMidMin + baseSim.targetMidMax) * 0.5;

    const optTraps = (baseSim.hasDimMatch || V > 110 || Math.abs(state.mlp.z) > state.W * 0.22) ? 6 : 4;
    const optClouds = Math.max(2, Math.min(8, Math.round((state.L * state.W) / 10)));
    const optDiffusers = state.L >= 4.5 ? (state.W >= 4.6 ? 6 : 4) : 0;
    const optLateDiffusers = V > 110 ? 6 : (V > 65 ? 4 : 2);

    let bestWP = 10, bestErr = 999;
    for (let wp = 4; wp <= 44; wp += 2) {
      const test = runAcousticSimulation({ ...state, wallPanels: wp, lateDiffusers: optLateDiffusers, clouds: optClouds, traps: optTraps, diffusers: optDiffusers, compareRaw: false });
      const err = Math.abs(test.rtMidTreated - targetMid);
      if (err < bestErr) { bestErr = err; bestWP = wp; }
    }

    state.wallPanels = bestWP;
    state.lateDiffusers = optLateDiffusers;
    state.clouds = optClouds;
    state.traps = optTraps;
    state.diffusers = optDiffusers;
    state.compareRaw = false;
    el('compareRawBtn').classList.remove('is-raw');
    el('compareRawLabel').textContent = 'С отделкой';
    syncControlsFromState();
    recalculate();
    window.Viewport3D?.triggerPulse?.();
    showToast(`Оптимизировано под Dolby Atmos: ${bestWP} панелей, ${optLateDiffusers} QRD поздних, ${optClouds} облака, ${optTraps} НЧ-ловушки`);
  }

  function copySpecification() {
    const sim = state.simResult;
    if (!sim) return;
    const chLines = sim.channelEvaluations.map(ev =>
      `  • ${ev.id.padEnd(4)} | Азимут: ${ev.azim.toFixed(0)}° | Возвышение: ${ev.elev.toFixed(0)}° | Дист: ${ev.dist.toFixed(2)} м | Задержка AVR: +${ev.delayMs.toFixed(1)} мс [${ev.statusText}]`
    );
    const panelLines = (state._panelSchedule || []).map(p =>
      `  • ${p.id.padEnd(6)} | ${p.surfaceName.padEnd(14)} | ${p.horizText} | ${p.vertText} | Крепёж: ${p.mountText}`
    );
    const lines = [
      `ТЕХНИЧЕСКОЕ ЗАДАНИЕ — DOLBY ATMOS 3D ПРОЕКТ (ACOUSTIC.LAB)`,
      `Формат: ${state.atmosLayout} (${state.subCount} LFE) | Зал: ${state.L.toFixed(1)} × ${state.W.toFixed(1)} × ${state.H.toFixed(1)} м (V = ${sim.V.toFixed(1)} м³)`,
      `Позиция слушателя MLP: X = ${state.mlp.x.toFixed(2)} м, Z = ${state.mlp.z.toFixed(2)} м, Высота ушей = ${(state.mlp.y + state.H / 2).toFixed(2)} м`,
      `RT60 (500–2k Гц): ${sim.rtMidRaw.toFixed(2)} с -> ${sim.rtMidTreated.toFixed(2)} с (Допуск: ${sim.targetMidMin.toFixed(2)}–${sim.targetMidMax.toFixed(2)} с)`,
      sim.openings && sim.openings.length > 0 ? `Звукоизоляция стен (с учётом проёмов): ~${sim.rwEff.toFixed(1)} дБ (−${sim.rwDrop.toFixed(1)} дБ)` : null,
      ...(sim.openings && sim.openings.length > 0 ? [
        `--------------------------------------------------`,
        `ОКНА И ДВЕРИ ЗАЛА:`,
        ...sim.openings.map((op, i) => `  • #${i + 1} ${op.spec.name} | Стена: ${op.wall} | ${op.width.toFixed(2)}×${op.height.toFixed(2)} м | Отступ: ${op.offset.toFixed(2)} м | Низ: ${op.sill.toFixed(2)} м${op.kind === 'door' ? ` | Откр.: ${op.swing}` : ''}`)
      ] : []),
      `--------------------------------------------------`,
      `КАЛИБРОВКА КАНАЛОВ DOLBY ATMOS:`,
      ...chLines,
      `--------------------------------------------------`,
      `ВЕДОМОСТЬ МАТЕРИАЛОВ:`,
      state.wallPanels > 0 ? `  • ${ACOUSTIC_PRODUCTS[state.wallType].name}: ${sim.panels3D.filter(p => p.kind === 'wall').length} шт. (${sim.effWallPanelArea.toFixed(2)} м² — в т.ч. адаптивные модули по таблице ниже)` : null,
      state.lateDiffusers > 0 ? `  • Рассеиватель QRD-7 (поздние отражения): ${state.lateDiffusers} шт. (${(state.lateDiffusers * 0.36).toFixed(2)} м²)` : null,
      state.clouds > 0 ? `  • ${ACOUSTIC_PRODUCTS.cloud.name}: ${sim.panels3D.filter(p => p.kind === 'cloud').length} шт. (${sim.effCloudArea.toFixed(2)} м²)` : null,
      state.traps > 0 ? `  • ${ACOUSTIC_PRODUCTS.basstrap.name}: ${sim.panels3D.filter(p => p.kind === 'basstrap').length} шт. (${sim.effTrapArea.toFixed(2)} м² — в т.ч. половинки по таблице)` : null,
      state.diffusers > 0 ? `  • ${ACOUSTIC_PRODUCTS.diffuser.name}: ${state.diffusers} шт. (${(state.diffusers * 0.36).toFixed(2)} м²)` : null,
      `--------------------------------------------------`,
      `КООРДИНАТЫ МОНТАЖА ПАНЕЛЕЙ И ТОЧКИ КРЕПЛЕНИЯ (мм):`,
      ...(panelLines.length ? panelLines : ['  • Панели не установлены'])
    ].filter(Boolean).join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines)
        .then(() => showToast('ТЗ с координатами колонок скопировано в буфер'))
        .catch(() => showToast('Используйте кнопку Печать / PDF'));
    } else {
      showToast('Используйте кнопку Печать / PDF');
    }
  }

  function initRevealObserver() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-visible')); return; }
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); obs.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach(e => obs.observe(e));
  }

  function initBindings() {
    document.querySelectorAll('.deck-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.deck-tab-btn').forEach(b => {
          const act = b.dataset.tab === tab;
          b.classList.toggle('is-active', act);
          b.setAttribute('aria-selected', String(act));
        });
        el('tabRoom').classList.toggle('is-active', tab === 'room');
        el('tabSpeakers').classList.toggle('is-active', tab === 'speakers');
        el('tabMaterials').classList.toggle('is-active', tab === 'materials');
        if (tab === 'materials') {
          requestAnimationFrame(() => ChartsController.refreshMiniRt60());
        }
      });
    });

    el('ctrlAtmosLayout').addEventListener('change', e => {
      state.atmosLayout = e.target.value;
      ensureActiveSpeakersMatchConfig();
      buildNodePicker();
      recalculate();
    });
    el('ctrlSubCount').addEventListener('change', e => {
      state.subCount = parseInt(e.target.value, 10);
      ensureActiveSpeakersMatchConfig();
      buildNodePicker();
      recalculate();
    });
    el('ctrlSeatingRows').addEventListener('change', e => {
      const val = e.target.value;
      if (val === '2' && !canFitSecondRow(state)) {
        state.seatingRows = 1;
        e.target.value = '1';
        showToast('Зал слишком мал (нужно L ≥ 4.6 м) — 2-й ряд недоступен');
      } else {
        state.seatingRows = val === 'solo' ? 'solo' : parseInt(val, 10);
      }
      recalculate();
    });
    const syncFrontLcrToScreen = () => {
      const coords = computeDolbyCoordsFromMlp({ ...state, badPositions: false }, state.mlp);
      ['L', 'C', 'R'].forEach(id => {
        if (state.speakers[id] && coords[id]) {
          state.speakers[id] = { id, ...clampNodeToRoom(coords[id], DOLBY_SPECS[id].role, state.L, state.W, state.H) };
        }
      });
    };

    el('ctrlScreenDiag').addEventListener('change', e => {
      state.screenDiag = parseInt(e.target.value, 10);
      if (state.screenDiag < 100) state.atScreen = false;
      syncFrontLcrToScreen();
      syncControlsFromState();
      recalculate();
    });
    el('ctrlATScreen').addEventListener('click', () => {
      if (state.screenDiag < 100) {
        showToast('Телевизоры 65"/85" не бывают акустически прозрачными');
        return;
      }
      state.atScreen = !state.atScreen;
      el('ctrlATScreen').setAttribute('aria-checked', String(state.atScreen));
      syncFrontLcrToScreen();
      recalculate();
    });
    if (el('ctrlBaffleWall')) {
      el('ctrlBaffleWall').addEventListener('click', () => {
        state.baffleWall = !state.baffleWall;
        if (state.baffleWall && state.screenDiag >= 100) state.atScreen = true;
        syncFrontLcrToScreen();
        syncControlsFromState();
        recalculate();
        showToast(state.baffleWall
          ? 'Baffle Wall включена: LCR встроены заподлицо, SBIR фронта убран'
          : 'Baffle Wall отключена: активирована защита от SBIR на передней стене');
      });
    }
    el('ctrlWallBase').addEventListener('change', e => { state.wallBase = e.target.value; recalculate(); });
    el('ctrlFloorBase').addEventListener('change', e => { state.floorBase = e.target.value; recalculate(); });

    const addOpening = kind => {
      const isDoor = kind === 'door';
      const defaultWall = isDoor ? 'rear' : 'left';
      const span = (defaultWall === 'left' || defaultWall === 'right') ? state.L : state.W;
      const newOp = {
        id: `op_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        kind,
        subtype: isDoor ? 'door_hollow' : 'window_std',
        wall: defaultWall,
        offset: Number((span * 0.5).toFixed(1)),
        width: isDoor ? 0.9 : 1.5,
        height: isDoor ? Math.min(2.1, Number((state.H - 0.15).toFixed(1))) : Math.min(1.5, Number((state.H - 0.95).toFixed(1))),
        sill: isDoor ? 0 : 0.85,
        swing: 'out'
      };
      state.openings = [...(state.openings || []), newOp];
      selectedOpeningId = newOp.id;
      renderOpeningsList();
      recalculate();
      showToast(isDoor ? 'Добавлена дверь — проверены углы, АС и зона открывания' : 'Добавлено окно — учтено в Эйринге и раскладке панелей');
    };
    if (el('addWindowBtn')) el('addWindowBtn').addEventListener('click', () => addOpening('window'));
    if (el('addDoorBtn')) el('addDoorBtn').addEventListener('click', () => addOpening('door'));

    ['ctrlLength', 'ctrlWidth', 'ctrlHeight'].forEach((id, idx) => {
      const key = idx === 0 ? 'L' : (idx === 1 ? 'W' : 'H');
      el(id).addEventListener('input', e => {
        state[key] = parseFloat(e.target.value);
        syncSliderFill(e.target);
        if (enforceSeatingConstraints(state)) {
          syncControlsFromState();
          showToast('Зал слишком мал (L < 4.6 м) — 2-й ряд кресел удалён');
        } else {
          syncControlsFromState();
        }
        ensureActiveSpeakersMatchConfig();
        document.querySelectorAll('.preset-btn[data-preset]').forEach(b => b.classList.remove('is-active'));
        recalculate();
      });
    });

    const bindMatRange = (id, key) => {
      el(id).addEventListener('input', e => {
        state[key] = parseInt(e.target.value, 10);
        syncSliderFill(e.target);
        recalculate();
      });
    };
    bindMatRange('ctrlWallPanels', 'wallPanels');
    bindMatRange('ctrlLateDiffusers', 'lateDiffusers');
    bindMatRange('ctrlClouds', 'clouds');
    bindMatRange('ctrlTraps', 'traps');
    bindMatRange('ctrlDiffusers', 'diffusers');

    document.querySelectorAll('#wallPanelTypeGroup .mat-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.wallType = btn.dataset.mat;
        document.querySelectorAll('#wallPanelTypeGroup .mat-pill').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        recalculate();
      });
    });

    document.querySelectorAll('[data-panel-size]').forEach(chk => {
      chk.addEventListener('change', () => {
        const key = chk.dataset.panelSize;
        state.allowedPanelSizes[key] = chk.checked;
        const chip = chk.closest('.panel-size-chip');
        if (chip) chip.classList.toggle('is-checked', chk.checked);
        if (key === 'wallHoriz') {
          showToast(chk.checked ? 'Разрешён горизонтальный разворот панелей 1200×600 мм' : 'Строго вертикальный монтаж 600×1200 мм');
        }
        recalculate();
      });
    });

    const bindNodeAxis = (id, axis) => {
      el(id).addEventListener('input', e => {
        const val = parseFloat(e.target.value);
        const target = state.selectedNodeId === 'MLP' ? state.mlp : state.speakers[state.selectedNodeId];
        if (!target) return;
        if (axis === 'y') target.y = val - state.H / 2;
        else target[axis] = val;
        syncSliderFill(e.target);
        recalculate();
      });
    };
    bindNodeAxis('ctrlNodeX', 'x');
    bindNodeAxis('ctrlNodeZ', 'z');
    bindNodeAxis('ctrlNodeY', 'y');

    document.querySelectorAll('[data-mlp-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.mlpPreset;
        const { L, H } = state;
        if (p === 'rule38') {
          state.mlp = { x: L * 0.12, y: -H / 2 + 1.12, z: 0 };
          showToast('MLP: золотое правило 38% длины от тыла');
        } else if (p === 'thx45') {
          const { scrW } = getScreenDimensions(state);
          const targetDist = scrW / (2 * Math.tan(22.5 * Math.PI / 180));
          state.mlp = { x: Math.min(L / 2 - 0.8, -L / 2 + targetDist), y: -H / 2 + 1.12, z: 0 };
          showToast('MLP: угол просмотра THX 45° от экрана');
        } else if (p === 'row2') {
          if (!canFitSecondRow(state)) {
            showToast('Зал слишком мал (L < 4.6 м) — 2-й ряд недоступен');
            return;
          }
          state.seatingRows = 2;
          el('ctrlSeatingRows').value = '2';
          state.mlp = { x: Math.min(L / 2 - 0.65, L * 0.12 + 1.25), y: -H / 2 + 1.44, z: 0 };
          showToast('MLP переключён на 2-й ряд на подиуме (+0.32 м)');
        } else if (p === 'centerBad') {
          state.mlp = { x: 0, y: -H / 2 + 1.12, z: 0 };
          showToast('Тест: центр комнаты — максимальный провал баса!');
        }
        state.selectedNodeId = 'MLP';
        recalculate();
      });
    });

    el('resetDolbyLayoutBtn').addEventListener('click', () => {
      state.mlp = clampNodeToRoom(state.mlp, 'mlp', state.L, state.W, state.H);
      state.screenDiag = getOptimalScreenDiagForMlp(state.mlp.x, state.L, state.W, state.H);
      if (state.screenDiag < 100) state.atScreen = false;
      alignSpeakersToCurrentMlp(state);

      const baseSim = runAcousticSimulation({ ...state, wallPanels: 0, lateDiffusers: 0, clouds: 0, traps: 0, diffusers: 0 });
      const V = state.L * state.W * state.H;
      const targetMid = (baseSim.targetMidMin + baseSim.targetMidMax) * 0.5;
      const optTraps = (baseSim.hasDimMatch || V > 110 || Math.abs(state.mlp.z) > state.W * 0.22) ? 6 : 4;
      const optClouds = Math.max(2, Math.min(8, Math.round((state.L * state.W) / 10)));
      const optDiffusers = state.L >= 4.5 ? (state.W >= 4.6 ? 6 : 4) : 0;
      const optLateDiffusers = V > 110 ? 6 : (V > 65 ? 4 : 2);

      let bestWP = 10, bestErr = Infinity;
      for (let wp = 4; wp <= 44; wp += 2) {
        const test = runAcousticSimulation({ ...state, wallPanels: wp, lateDiffusers: optLateDiffusers, clouds: optClouds, traps: optTraps, diffusers: optDiffusers, compareRaw: false });
        const err = Math.abs(test.rtMidTreated - targetMid);
        if (err < bestErr) { bestErr = err; bestWP = wp; }
      }

      state.wallPanels = bestWP;
      state.lateDiffusers = optLateDiffusers;
      state.clouds = optClouds;
      state.traps = optTraps;
      state.diffusers = optDiffusers;
      state.compareRaw = false;
      el('compareRawBtn').classList.remove('is-raw');
      el('compareRawLabel').textContent = 'С отделкой';

      syncControlsFromState();
      recalculate();
      Viewport3D.triggerPulse();
      showToast(`Выровнено по MLP: экран ${state.screenDiag}", каналы ${state.atmosLayout} и ${bestWP} панелей`);
    });

    document.querySelectorAll('.preset-btn[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pKey = btn.dataset.preset;
        const cfg = PRESETS[pKey];
        if (!cfg) return;
        const cfgClone = JSON.parse(JSON.stringify(cfg));
        Object.assign(state, cfgClone, {
          openings: cfgClone.openings || [],
          activePreset: pKey,
          compareRaw: false
        });
        generateStandardDolbyPositions(cfgClone);
        el('compareRawBtn').classList.remove('is-raw');
        el('compareRawLabel').textContent = 'С отделкой';
        renderUserPresetsSelect('');
        syncControlsFromState();
        recalculate();
        Viewport3D.triggerPulse();
      });
    });

    el('showDolbyTableBtn').addEventListener('click', () => {
      el('showDolbyTableBtn').classList.add('is-active');
      el('showModesTableBtn').classList.remove('is-active');
      el('dolbyTableWrap').style.display = 'block';
      el('modesTableWrap').style.display = 'none';
      el('tableCardTitle').textContent = 'Калибровка каналов Dolby Atmos относительно MLP';
      el('tableCardSub').textContent = 'Фактические углы, дистанции и задержки AV-ресивера (клик по строке выбирает колонку в 3D)';
    });
    el('showModesTableBtn').addEventListener('click', () => {
      el('showModesTableBtn').classList.add('is-active');
      el('showDolbyTableBtn').classList.remove('is-active');
      el('dolbyTableWrap').style.display = 'none';
      el('modesTableWrap').style.display = 'block';
      el('tableCardTitle').textContent = 'Реестр доминирующих комнатных мод (f < fₛ)';
      el('tableCardSub').textContent = 'Точные резонансные стоячие волны по длине, ширине и высоте зала';
    });

    el('autoOptimizeBtn').addEventListener('click', autoOptimize);
    el('resetBareBtn').addEventListener('click', () => {
      state.wallPanels = 0; state.lateDiffusers = 0; state.clouds = 0; state.traps = 0; state.diffusers = 0;
      syncControlsFromState();
      recalculate();
      Viewport3D.triggerPulse();
      showToast('Отделка сброшена: режим анализа голых стен');
    });
    el('copySpecBtn').addEventListener('click', copySpecification);

    const printSpecBtn = el('printSpecPdfBtn');
    if (printSpecBtn) {
      printSpecBtn.addEventListener('click', () => {
        const prevFilter = activeSurfaceFilter;
        activeSurfaceFilter = 'all';
        if (state._panelSchedule) renderPanelScheduleTable(state._panelSchedule);
        document.body.classList.add('print-spec-only');
        const cleanup = () => {
          document.body.classList.remove('print-spec-only');
          activeSurfaceFilter = prevFilter;
          if (state._panelSchedule) renderPanelScheduleTable(state._panelSchedule);
          window.removeEventListener('afterprint', cleanup);
        };
        window.addEventListener('afterprint', cleanup);
        window.print();
        setTimeout(cleanup, 1200);
      });
    }

    document.querySelectorAll('[data-surf-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSurfaceFilter = btn.dataset.surfFilter;
        document.querySelectorAll('[data-surf-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
        if (state._panelSchedule) renderPanelScheduleTable(state._panelSchedule);
      });
    });

    const bpPrintModeBtn = el('bpPrintModeBtn');
    if (bpPrintModeBtn) {
      bpPrintModeBtn.addEventListener('click', () => {
        blueprintPrintMode = blueprintPrintMode === 'auto' ? 'full' : (blueprintPrintMode === 'full' ? 'compact' : 'auto');
        updateBlueprintPrintLayout(state._panelSchedule || []);
      });
    }

    const userPresetSelect = el('userPresetSelect');
    const userPresetNameInput = el('userPresetNameInput');
    const savePresetStateBtn = el('savePresetStateBtn');
    const deleteUserPresetBtn = el('deleteUserPresetBtn');

    if (userPresetSelect) {
      userPresetSelect.addEventListener('change', () => {
        const id = userPresetSelect.value;
        if (deleteUserPresetBtn) deleteUserPresetBtn.disabled = !id;
        if (!id) return;

        const loaded = StateStorage.loadUserPreset(id);
        if (loaded) {
          state.compareRaw = false;
          el('compareRawBtn').classList.remove('is-raw');
          el('compareRawLabel').textContent = 'С отделкой';
          document.querySelectorAll('.preset-btn[data-preset]').forEach(b => {
            b.classList.toggle('is-active', b.dataset.preset === state.activePreset);
          });
          syncControlsFromState();
          recalculate();
          renderUserPresetsSelect(loaded.id);
          Viewport3D.triggerPulse();
          showToast(`Загружен пресет: ${loaded.name}`);
        } else {
          renderUserPresetsSelect('');
          showToast('Не удалось загрузить выбранный пресет');
        }
      });
    }

    const handleSaveUserPreset = () => {
      const rawName = userPresetNameInput ? userPresetNameInput.value : '';
      const res = StateStorage.saveUserPreset(rawName);
      if (!res.ok) {
        if (res.reason === 'limit') {
          showToast(`Лимит ${res.max} пресетов — удалите один из списка`);
        } else {
          showToast('Не удалось сохранить пресет в localStorage');
        }
        return;
      }
      if (userPresetNameInput) userPresetNameInput.value = '';
      renderUserPresetsSelect(res.preset.id);
      showToast(`Пресет сохранён (${res.count}/${res.max}): ${res.preset.name}`);
    };

    if (savePresetStateBtn) {
      savePresetStateBtn.addEventListener('click', handleSaveUserPreset);
    }
    if (userPresetNameInput) {
      userPresetNameInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSaveUserPreset();
        }
      });
    }

    if (deleteUserPresetBtn && userPresetSelect) {
      deleteUserPresetBtn.addEventListener('click', () => {
        const id = userPresetSelect.value;
        if (!id) return;
        const res = StateStorage.deleteUserPreset(id);
        if (res.ok) {
          renderUserPresetsSelect('');
          showToast(`Пресет «${res.deleted.name}» удалён (${res.remainingCount}/${res.max})`);
        } else {
          showToast('Не удалось удалить пресет');
        }
      });
    }

    const exportRoomTxtBtn = el('exportRoomTxtBtn');
    const importRoomTxtBtn = el('importRoomTxtBtn');
    const importRoomTxtInput = el('importRoomTxtInput');

    if (exportRoomTxtBtn) {
      const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));
      const mapToRoomSim = (node, L, W, H) => ({
        x: Number(clampNum((Number(node?.z) || 0) + W / 2, 0.05, W - 0.05).toFixed(3)),
        y: Number(clampNum((Number(node?.x) || 0) + L / 2, 0.05, L - 0.05).toFixed(3)),
        z: Number(clampNum((Number(node?.y) || 0) + H / 2, 0.05, H - 0.05).toFixed(3))
      });
      const aimToMlpDeg = (spk, mlp) =>
        Math.round(Math.atan2(mlp.x - spk.x, mlp.y - spk.y) * (180 / Math.PI));
      const pickSpk = (...ids) => {
        for (const id of ids) {
          if (state.speakers && state.speakers[id]) return state.speakers[id];
        }
        return null;
      };

      exportRoomTxtBtn.addEventListener('click', () => {
        const L = Number(state.L) || 6.8;
        const W = Number(state.W) || 4.8;
        const H = Number(state.H) || 3.1;
        const mlpPos = mapToRoomSim(state.mlp, L, W, H);

        const buildSpk = (...ids) => {
          const n = pickSpk(...ids);
          if (!n) return { on: false };
          const p = mapToRoomSim(n, L, W, H);
          return { on: true, ...p, rot: aimToMlpDeg(p, mlpPos) };
        };

        const subKeys = Object.keys(state.speakers || {}).filter(k => /^sub/i.test(k)).sort();
        const subs = subKeys.map(k => {
          const p = mapToRoomSim(state.speakers[k], L, W, H);
          return { ...p, rot: aimToMlpDeg(p, mlpPos) };
        });

        const baseWallA = ({ concrete: 0.04, brick: 0.06, drywall: 0.14, glass: 0.18 })[state.wallBase] || 0.10;
        const baseFloorA = ({ hardwood: 0.06, carpet: 0.14 })[state.floorBase] || 0.08;
        const trapBonus = Math.min(0.28, (state.traps || 0) * 0.035);
        const wallBonus = Math.min(0.22, ((state.wallPanels || 0) * 0.72) / Math.max(10, 2 * (L + W) * H) * 0.6);
        const cloudBonus = Math.min(0.25, ((state.clouds || 0) * 1.44) / Math.max(4, L * W) * 0.65);
        const wallAlpha = Number(clampNum(baseWallA + wallBonus + trapBonus * 0.6, 0.03, 0.85).toFixed(2));

        const roomSim = {
          version: 1,
          source: 'DolbyAtmos3DSim',
          name: StateStorage.buildDefaultPresetName(state),
          room: {
            L, W, H,
            abs: {
              front: wallAlpha,
              back: Number(clampNum(wallAlpha + (state.diffusers || 0) * 0.008, 0.03, 0.85).toFixed(2)),
              left: wallAlpha,
              right: wallAlpha,
              floor: Number(clampNum(baseFloorA + trapBonus * 0.25, 0.03, 0.85).toFixed(2)),
              ceil: Number(clampNum(0.08 + cloudBonus + trapBonus * 0.35, 0.03, 0.85).toFixed(2))
            }
          },
          mlp: mlpPos,
          speakers: {
            L: buildSpk('L'),
            R: buildSpk('R'),
            C: buildSpk('C'),
            LS: buildSpk('Ls', 'Lss', 'SL', 'LS', 'Lrs'),
            RS: buildSpk('Rs', 'Rss', 'SR', 'RS', 'Rrs')
          },
          subs
        };

        const bundle = {
          format: 'ACOUSTIC_LAB_ROOM_TXT_V1',
          exportedAt: new Date().toISOString(),
          source: 'DolbyAtmos3DSim',
          roomSim,
          atmosState: StateStorage.serializeState()
        };

        const spkLines = Object.entries(roomSim.speakers)
          .filter(([, s]) => s.on)
          .map(([id, s]) => `  ${id.padEnd(3)}: слева=${s.x.toFixed(2)}м, от_фронта=${s.y.toFixed(2)}м, высота=${s.z.toFixed(2)}м, поворот=${s.rot}°`);
        const subLines = subs.map((s, i) =>
          `  Sub${i + 1}: слева=${s.x.toFixed(2)}м, от_фронта=${s.y.toFixed(2)}м, высота=${s.z.toFixed(2)}м`
        );

        const txtContent = [
          '============================================================',
          'ACOUSTIC.LAB — ПАРАМЕТРЫ ЗАЛА ДЛЯ ROOMSIM 3D / DOLBY ATMOS',
          `Проект: ${roomSim.name}`,
          `Дата: ${new Date().toLocaleString('ru-RU')}`,
          `Помещение (Д × Ш × В): ${L.toFixed(2)} × ${W.toFixed(2)} × ${H.toFixed(2)} м`,
          `MLP (слева / от фронта / высота): ${mlpPos.x.toFixed(2)} / ${mlpPos.y.toFixed(2)} / ${mlpPos.z.toFixed(2)} м`,
          'АС основного слоя:',
          ...spkLines,
          ...(subLines.length ? ['Сабвуферы:', ...subLines] : []),
          '============================================================',
          '--- DATA JSON (не удаляйте блок ниже для импорта) ---',
          JSON.stringify(bundle, null, 2)
        ].join('\n');

        const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `acoustic-room-${L.toFixed(1)}x${W.toFixed(1)}x${H.toFixed(1)}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Файл ${a.download} сохранён`);
      });
    }

    if (importRoomTxtBtn && importRoomTxtInput) {
      const extractJsonFromTxt = text => {
        const marker = '--- DATA JSON';
        const mIdx = text.indexOf(marker);
        const slice = mIdx !== -1 ? text.slice(text.indexOf('{', mIdx)) : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
        return JSON.parse(slice);
      };

      const applyRoomSimBackToAtmos = rs => {
        if (!rs || !rs.room) return false;
        const L = Math.max(2, Math.min(14, Number(rs.room.L) || state.L));
        const W = Math.max(3, Math.min(11, Number(rs.room.W) || state.W));
        const H = Math.max(2.5, Math.min(5, Number(rs.room.H) || state.H));
        state.L = L; state.W = W; state.H = H;
        enforceSeatingConstraints(state);
        ensureActiveSpeakersMatchConfig();

        const fromRoomSim = (p, role) => clampNodeToRoom(
          {
            x: (Number(p.y) || L / 2) - L / 2,
            y: (Number(p.z) || 1.12) - H / 2,
            z: (Number(p.x) || W / 2) - W / 2
          },
          role, L, W, H
        );

        if (rs.mlp) state.mlp = fromRoomSim(rs.mlp, 'mlp');

        const setSpk = (id, srcObj) => {
          if (!id || !state.speakers[id] || !srcObj || srcObj.on === false) return;
          state.speakers[id] = { id, ...fromRoomSim(srcObj, DOLBY_SPECS[id].role) };
        };
        if (rs.speakers) {
          setSpk('L', rs.speakers.L);
          setSpk('R', rs.speakers.R);
          setSpk('C', rs.speakers.C);
          const lsId = ['Ls', 'Lss', 'SL', 'LS', 'Lrs'].find(k => state.speakers[k]);
          const rsId = ['Rs', 'Rss', 'SR', 'RS', 'Rrs'].find(k => state.speakers[k]);
          setSpk(lsId, rs.speakers.LS);
          setSpk(rsId, rs.speakers.RS);
        }
        if (Array.isArray(rs.subs)) {
          rs.subs.forEach((sub, i) => setSpk(`Sub${i + 1}`, sub));
        }
        return true;
      };

      importRoomTxtBtn.addEventListener('click', () => importRoomTxtInput.click());
      importRoomTxtInput.addEventListener('change', async () => {
        const file = importRoomTxtInput.files?.[0];
        importRoomTxtInput.value = '';
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = extractJsonFromTxt(text);
          let ok = false;
          if (parsed.atmosState) {
            ok = StateStorage.applySavedObject(parsed.atmosState);
          } else if (parsed.roomSim || parsed.room) {
            ok = applyRoomSimBackToAtmos(parsed.roomSim || parsed);
          }
          if (!ok) throw new Error('Неизвестный формат файла');
          state.compareRaw = false;
          el('compareRawBtn').classList.remove('is-raw');
          el('compareRawLabel').textContent = 'С отделкой';
          syncControlsFromState();
          recalculate();
          Viewport3D.triggerPulse();
          showToast(`Импортировано из ${file.name}`);
        } catch (err) {
          console.error('Ошибка импорта .txt:', err);
          showToast('Не удалось прочитать .txt файл конфигурации');
        }
      });
    }

    const menuBtn = el('mobileMenuBtn');
    const drawer = el('mobileDrawer');
    menuBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      drawer.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    }));
  }

function initSplitResizer() {
    const shell = document.querySelector('.simulator-shell');
    const resizer = el('simSplitResizer');
    const deck = shell ? shell.querySelector('.control-deck') : null;
    if (!shell || !resizer || !deck) return;

    const DECK_WIDTH_KEY = 'acoustic_atmos_deck_width_v1';
    const MIN_DECK = 280;
    const MIN_STAGE = 320;

    const getMaxDeck = () => {
      const shellW = shell.getBoundingClientRect().width || window.innerWidth;
      const maxByPct = Math.round(shellW * 0.62);
      const maxByStage = Math.round(shellW - MIN_STAGE - 22);
      return Math.max(MIN_DECK, Math.min(maxByPct, maxByStage));
    };

    const applyDeckWidth = (px, persist = false) => {
      const maxDeck = getMaxDeck();
      const clamped = Math.round(Math.max(MIN_DECK, Math.min(maxDeck, px)));
      shell.style.setProperty('--deck-width', `${clamped}px`);
      resizer.setAttribute('aria-valuemax', String(maxDeck));
      resizer.setAttribute('aria-valuenow', String(clamped));
      if (persist) {
        try { localStorage.setItem(DECK_WIDTH_KEY, String(clamped)); } catch (_) {}
      }
    };

    const resetDeckWidth = () => {
      shell.style.removeProperty('--deck-width');
      try { localStorage.removeItem(DECK_WIDTH_KEY); } catch (_) {}
      requestAnimationFrame(() => {
        const w = Math.round(deck.getBoundingClientRect().width) || 440;
        resizer.setAttribute('aria-valuemax', String(getMaxDeck()));
        resizer.setAttribute('aria-valuenow', String(w));
      });
    };

    try {
      const savedW = parseFloat(localStorage.getItem(DECK_WIDTH_KEY));
      if (Number.isFinite(savedW) && savedW >= MIN_DECK) {
        applyDeckWidth(savedW, false);
      }
    } catch (_) {}

    window.addEventListener('resize', () => {
      const curVar = shell.style.getPropertyValue('--deck-width');
      if (curVar) applyDeckWidth(parseFloat(curVar), false);
      else resizer.setAttribute('aria-valuemax', String(getMaxDeck()));
    });

    let resizing = false;

    resizer.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      resizing = true;
      resizer.classList.add('is-resizing');
      document.body.classList.add('is-split-resizing');
      try { resizer.setPointerCapture(e.pointerId); } catch (_) {}
    });

    resizer.addEventListener('pointermove', e => {
      if (!resizing) return;
      const shellRect = shell.getBoundingClientRect();
      const nextDeckWidth = shellRect.right - e.clientX - resizer.offsetWidth * 0.5;
      applyDeckWidth(nextDeckWidth, false);
    });

    const stopResize = e => {
      if (!resizing) return;
      resizing = false;
      resizer.classList.remove('is-resizing');
      document.body.classList.remove('is-split-resizing');
      try {
        if (resizer.hasPointerCapture(e.pointerId)) resizer.releasePointerCapture(e.pointerId);
      } catch (_) {}
      const finalW = Math.round(deck.getBoundingClientRect().width);
      if (Number.isFinite(finalW)) applyDeckWidth(finalW, true);
    };

    resizer.addEventListener('pointerup', stopResize);
    resizer.addEventListener('pointercancel', stopResize);

    resizer.addEventListener('dblclick', () => {
      resetDeckWidth();
      showToast('Ширина панели управления сброшена по умолчанию');
    });

    resizer.addEventListener('keydown', e => {
      const curW = Math.round(deck.getBoundingClientRect().width) || 440;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        applyDeckWidth(curW + 18, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        applyDeckWidth(curW - 18, true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        applyDeckWidth(MIN_DECK, true);
      } else if (e.key === 'End') {
        e.preventDefault();
        applyDeckWidth(getMaxDeck(), true);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        resetDeckWidth();
      }
    });
  }

  function init() {
    const restored = StateStorage.load();
    if (!restored) {
      generateStandardDolbyPositions(PRESETS.atmos714);
    }
    syncControlsFromState();
    renderUserPresetsSelect('');
    initBindings();
    initSplitResizer();
    initRevealObserver();
    recalculate();
  }

  return { init, recalculate, syncInspector };
})();


/* ==========================================================================
   8. BOOTSTRAP
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  ChartsController.initCharts();
  UIController.init();
  window.Viewport3D?.init?.();

  ThemeManager.onChange(() => {
    ChartsController.updateTheme();
    window.Viewport3D?.updateTheme?.();
  });
});
