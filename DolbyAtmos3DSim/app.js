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
    if (miniRt60Chart) {
      miniRt60Chart.data.datasets[0].data = sim.targetMax;
      miniRt60Chart.data.datasets[1].data = sim.targetMin;
      miniRt60Chart.data.datasets[2].data = sim.rt60Raw;
      miniRt60Chart.data.datasets[3].data = state.compareRaw ? sim.rt60Raw : sim.rt60Treated;
      if (tabMat && tabMat.classList.contains('is-active')) {
        miniRt60Chart.update('none');
      }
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
  const VIEW_OPTIONS_KEY = 'acoustic_atmos_view_options_v1';
  const BOOKMARK_KEY = 'acoustic_atmos_user_saved_v1';
  const USER_PRESETS_KEY = 'acoustic_atmos_user_presets_v1';
  const MAX_USER_PRESETS = 7;

  function readStoredViewOptions() {
    try {
      const raw = localStorage.getItem(VIEW_OPTIONS_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            showAtmosObject: (parsed.showAtmosObject !== undefined && parsed.showAtmosObject !== null)
              ? Boolean(parsed.showAtmosObject)
              : true,
            showWallTextures: (parsed.showWallTextures !== undefined && parsed.showWallTextures !== null)
              ? Boolean(parsed.showWallTextures)
              : false
          };
        }
      }
    } catch (e) {}
    return null;
  }

  function loadViewOptions() {
    const direct = readStoredViewOptions();
    if (direct) return direct;
    try {
      const rawProj = localStorage.getItem(STORAGE_KEY);
      if (rawProj !== null) {
        const parsedProj = JSON.parse(rawProj);
        const vo = parsedProj?.viewOptions;
        const legacyWallTex = parsedProj?.layers?.wallTextures;
        const hasAtmos = vo && vo.showAtmosObject !== undefined && vo.showAtmosObject !== null;
        const hasWallTex = (vo && vo.showWallTextures !== undefined && vo.showWallTextures !== null) ||
          (legacyWallTex !== undefined && legacyWallTex !== null);
        if (hasAtmos || hasWallTex) {
          return {
            showAtmosObject: hasAtmos ? Boolean(vo.showAtmosObject) : true,
            showWallTextures: (vo && vo.showWallTextures !== undefined && vo.showWallTextures !== null)
              ? Boolean(vo.showWallTextures)
              : Boolean(legacyWallTex)
          };
        }
      }
    } catch (e) {}
    return { showAtmosObject: true, showWallTextures: false };
  }

  function saveViewOptions(partial = {}) {
    const current = loadViewOptions();
    const next = {
      showAtmosObject: (partial.showAtmosObject !== undefined && partial.showAtmosObject !== null)
        ? Boolean(partial.showAtmosObject)
        : current.showAtmosObject,
      showWallTextures: (partial.showWallTextures !== undefined && partial.showWallTextures !== null)
        ? Boolean(partial.showWallTextures)
        : current.showWallTextures
    };
    try {
      localStorage.setItem(VIEW_OPTIONS_KEY, JSON.stringify(next));
    } catch (e) {}
    return next;
  }

  function buildDefaultPresetName(src = state) {
    const layout = src.atmosLayout || 'Atmos';
    const l = Number(src.L || 6.8).toFixed(1);
    const w = Number(src.W || 4.8).toFixed(1);
    return `${layout} • ${l}×${w} м`;
  }

  function serializeState() {
    const geom = getActiveRoomGeometry(state);
    return {
      version: 3,
      activePreset: state.activePreset,
      roomShapeMode: state.roomShapeMode || 'rectangular',
      polygon: geom.poly,
      screenWallIndex: geom.screenWallIndex,
      walls: geom.walls.map(w => ({
        structureId: w.structureId || state.structureMaterial || 'frame',
        finishId: w.finishId || state.finishMaterial || 'paint',
        finishColorRal: w.finishColorRal !== undefined ? w.finishColorRal : undefined,
        materialId: w.materialId,
        photoTextureId: w.photoTextureId || null,
        photoMeta: w.photoMeta || null
      })),
      ceilingPhotoTextureId: state.ceilingPhotoTextureId || null,
      ceilingPhotoMeta: state.ceilingPhotoMeta || null,
      ceilingPhotoSeeThrough: state.ceilingPhotoSeeThrough !== false,
      atmosLayout: state.atmosLayout,
      subCount: state.subCount,
      seatingRows: state.seatingRows,
      screenDiag: state.screenDiag,
      atScreen: state.atScreen,
      baffleWall: state.baffleWall,
      L: state.L,
      W: state.W,
      H: state.H,
      structureMaterial: state.structureMaterial || 'frame',
      finishMaterial: state.finishMaterial || 'paint',
      finishColorRal: state.finishColorRal !== undefined ? state.finishColorRal : null,
      wallBase: state.wallBase,
      floorBase: state.floorBase,
      wallType: state.wallType,
      allowedPanelSizes: { ...state.allowedPanelSizes },
      panelPriority: state.panelPriority || 'walls',
      autoThickness: state.autoThickness !== false,
      panelColorDefaults: JSON.parse(JSON.stringify(state.panelColorDefaults || { wall: null, cloud: null, basstrap: null, diffuser: null })),
      panelOverrides: JSON.parse(JSON.stringify(state.panelOverrides || {})),
      manualPanels: JSON.parse(JSON.stringify(state.manualPanels || [])),
      catalogSelections: { ...(state.catalogSelections || {}) },
      includeBaseInEstimate: state.includeBaseInEstimate !== false,
      wallPanels: state.wallPanels,
      lateDiffusers: state.lateDiffusers,
      clouds: state.clouds,
      traps: state.traps,
      diffusers: state.diffusers,
      openings: JSON.parse(JSON.stringify(state.openings || [])),
      selectedNodeId: state.selectedNodeId,
      layers: {
        ...state.layers,
        wallTextures: Boolean(state.layers?.wallTextures)
      },
      viewOptions: {
        showAtmosObject: state.atmosObjectActive !== false,
        showWallTextures: Boolean(state.layers?.wallTextures)
      },
      mlp: { ...state.mlp },
      speakers: JSON.parse(JSON.stringify(state.speakers))
    };
  }

  function applySavedObject(rawSaved, options = {}) {
    if (!rawSaved || typeof rawSaved !== 'object') return false;
    const preserveViewOptions = options.preserveViewOptions !== false;
    const prevAtmosActive = state.atmosObjectActive !== false;
    const prevWallTextures = Boolean(state.layers?.wallTextures);
    const saved = migrateRoomState(rawSaved);
    state.roomShapeMode = saved.roomShapeMode === 'polygon' ? 'polygon' : 'rectangular';
    state.polygon = saved.polygon;
    state.screenWallIndex = saved.screenWallIndex || 0;
    state.walls = saved.walls;
    state.ceilingPhotoTextureId = saved.ceilingPhotoTextureId || null;
    state.ceilingPhotoMeta = saved.ceilingPhotoMeta || null;
    state.ceilingPhotoSeeThrough = saved.ceilingPhotoSeeThrough !== false;

    if (saved.atmosLayout && LAYOUT_CHANNELS[saved.atmosLayout]) state.atmosLayout = saved.atmosLayout;
    if ([1, 2].includes(Number(saved.subCount))) state.subCount = Number(saved.subCount);
    if (saved.seatingRows === 'solo' || [1, 2].includes(Number(saved.seatingRows))) {
      state.seatingRows = saved.seatingRows === 'solo' ? 'solo' : Number(saved.seatingRows);
    }
    enforceSeatingConstraints(state);
    if ([65, 85, 100, 110, 135, 160].includes(Number(saved.screenDiag))) state.screenDiag = Number(saved.screenDiag);
    if (typeof saved.atScreen === 'boolean') state.atScreen = saved.atScreen;
    if (typeof saved.baffleWall === 'boolean') state.baffleWall = saved.baffleWall;

    if (state.roomShapeMode === 'polygon') {
      if (typeof saved.L === 'number') state.L = Math.max(1, Math.min(100, saved.L));
      if (typeof saved.W === 'number') state.W = Math.max(1, Math.min(100, saved.W));
    } else {
      if (typeof saved.L === 'number') state.L = Math.max(2, Math.min(14, saved.L));
      if (typeof saved.W === 'number') state.W = Math.max(3, Math.min(11, saved.W));
    }
    if (typeof saved.H === 'number') state.H = Math.max(2.5, Math.min(5, saved.H));

    if (WALL_STRUCTURES[saved.structureMaterial]) state.structureMaterial = saved.structureMaterial;
    if (WALL_FINISHES[saved.finishMaterial]) state.finishMaterial = saved.finishMaterial;
    state.finishColorRal = saved.finishColorRal !== undefined ? saved.finishColorRal : null;
    if (WALL_MATERIALS[saved.wallBase]) state.wallBase = saved.wallBase;
    if (FLOOR_MATERIALS[saved.floorBase]) state.floorBase = saved.floorBase;
    if (ACOUSTIC_PRODUCTS[saved.wallType]) state.wallType = saved.wallType;
    state.panelPriority = saved.panelPriority === 'ceiling' ? 'ceiling' : 'walls';
    state.autoThickness = saved.autoThickness !== false;
    const rawColDefs = (saved.panelColorDefaults && typeof saved.panelColorDefaults === 'object') ? saved.panelColorDefaults : {};
    const normColDef = c => {
      if (!c || typeof c !== 'object') return null;
      const hex = c.hex ? String(c.hex) : null;
      const name = c.name ? String(c.name) : null;
      const edgeHex = c.edgeHex ? String(c.edgeHex) : null;
      const edgeName = c.edgeName ? String(c.edgeName) : null;
      return (hex || edgeHex) ? { hex, name, edgeHex, edgeName } : null;
    };
    state.panelColorDefaults = {
      wall: normColDef(rawColDefs.wall),
      cloud: normColDef(rawColDefs.cloud),
      basstrap: normColDef(rawColDefs.basstrap),
      diffuser: normColDef(rawColDefs.diffuser)
    };
    state.panelOverrides = (saved.panelOverrides && typeof saved.panelOverrides === 'object') ? saved.panelOverrides : {};
    state.manualPanels = Array.isArray(saved.manualPanels)
      ? saved.manualPanels
          .filter(mp => mp && typeof mp === 'object' && mp.id && mp.modelId)
          .map(mp => ({
            id: String(mp.id),
            reflectionId: mp.reflectionId ? String(mp.reflectionId) : null,
            channelId: mp.channelId ? String(mp.channelId) : '',
            modelId: String(mp.modelId),
            customColorHex: mp.customColorHex ? String(mp.customColorHex) : null,
            customColorName: mp.customColorName ? String(mp.customColorName) : null,
            edgeColorHex: mp.edgeColorHex ? String(mp.edgeColorHex) : null,
            edgeColorName: mp.edgeColorName ? String(mp.edgeColorName) : null,
            printTextureId: mp.printTextureId ? String(mp.printTextureId) : null,
            printMeta: (mp.printMeta && typeof mp.printMeta === 'object') ? { ...mp.printMeta } : null,
            surfaceType: mp.surfaceType === 'ceiling' ? 'ceiling' : 'wall',
            wall: String(mp.wall || 'left'),
            wallIndex: Number.isInteger(mp.wallIndex) ? mp.wallIndex : -1,
            u: Number(mp.u) || 0,
            v: Number(mp.v) || 0,
            x: Number(mp.x) || 0,
            z: Number(mp.z) || 0,
            w: Number(mp.w) || 0.6,
            h: Number(mp.h) || 1.2
          }))
      : [];
    state.selectedPanelId = null;
    state.selectedReflectionId = null;
    if (typeof window.AcousticCatalog !== 'undefined') {
      state.catalogSelections = window.AcousticCatalog.resolveSelections(saved.catalogSelections || {});
    }
    state.includeBaseInEstimate = saved.includeBaseInEstimate !== false;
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

    if (state.catalogSelections?.diffuser === 'df_echoton_pixels_600') {
      state.catalogSelections.diffuser = 'df_qrd7_wood_600';
      state.allowedPanelSizes.diffuserPixels = true;
    }

    if (typeof saved.wallPanels === 'number') state.wallPanels = Math.max(0, Math.min(44, Math.round(saved.wallPanels)));

    if (typeof saved.lateDiffusers === 'number') state.lateDiffusers = Math.max(0, Math.min(28, Math.round(saved.lateDiffusers)));
    if (typeof saved.clouds === 'number') state.clouds = Math.max(0, Math.min(12, Math.round(saved.clouds)));
    if (typeof saved.traps === 'number') state.traps = Math.max(0, Math.min(8, Math.round(saved.traps)));
    if (typeof saved.diffusers === 'number') state.diffusers = Math.max(0, Math.min(16, Math.round(saved.diffusers)));

    if (Array.isArray(saved.openings)) {
      const maxWallIdx = Math.max(0, (state.walls?.length || 4) - 1);
      state.openings = saved.openings.map((op, i) => ({
        id: String(op.id || `op_${i + 1}`),
        kind: op.kind === 'door' ? 'door' : 'window',
        subtype: OPENING_TYPES[op.subtype] ? op.subtype : (op.kind === 'door' ? 'door_hollow' : 'window_std'),
        wall: ['left', 'right', 'front', 'rear'].includes(op.wall) ? op.wall : `wall_${Math.min(maxWallIdx, Number(op.wallIndex) || 0)}`,
        wallIndex: Number.isInteger(op.wallIndex) ? Math.max(0, Math.min(maxWallIdx, op.wallIndex)) : 0,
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

    let savedWallTex = true;
    try {
      const wt = localStorage.getItem('acoustic_atmos_wall_textures_v1');
      if (wt === '0') savedWallTex = false;
    } catch (_) {}

    if (saved.layers && typeof saved.layers === 'object') {
      state.layers = {
        rays: Boolean(saved.layers.rays),
        allRays: Boolean(saved.layers.allRays),
        cones: Boolean(saved.layers.cones),
        modes: Boolean(saved.layers.modes),
        panels: Boolean(saved.layers.panels),
        wallPhotos: saved.layers.wallPhotos !== false,
        wallTextures: preserveViewOptions
          ? prevWallTextures
          : ((saved.layers.wallTextures !== undefined && saved.layers.wallTextures !== null)
              ? Boolean(saved.layers.wallTextures)
              : false)
      };
    }

    if (!preserveViewOptions && saved.viewOptions && typeof saved.viewOptions === 'object') {
      if (saved.viewOptions.showAtmosObject !== undefined && saved.viewOptions.showAtmosObject !== null) {
        state.atmosObjectActive = Boolean(saved.viewOptions.showAtmosObject);
      }
      if (saved.viewOptions.showWallTextures !== undefined && saved.viewOptions.showWallTextures !== null) {
        state.layers = {
          ...(state.layers || {}),
          wallTextures: Boolean(saved.viewOptions.showWallTextures)
        };
      }
    } else if (preserveViewOptions) {
      state.atmosObjectActive = prevAtmosActive;
      state.layers = {
        ...(state.layers || {}),
        wallTextures: prevWallTextures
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
        state.H,
        state.polygon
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
              state.H,
              state.polygon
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

  const ACTIVE_PRESET_KEY = 'acoustic_atmos_active_user_preset_v1';

  function getActiveUserPresetMeta() {
    try {
      const raw = localStorage.getItem(ACTIVE_PRESET_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return (parsed && parsed.id) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function setActiveUserPresetMeta(meta) {
    try {
      if (meta && meta.id) {
        localStorage.setItem(ACTIVE_PRESET_KEY, JSON.stringify({
          id: String(meta.id),
          snapshot: String(meta.snapshot || '')
        }));
      } else {
        localStorage.removeItem(ACTIVE_PRESET_KEY);
      }
    } catch (e) {}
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

  function saveUserPreset(customName, overwriteId = '') {
    const presets = getUserPresets();
    const cleanRaw = String(customName || '').trim();
    const targetIdx = overwriteId ? presets.findIndex(p => p.id === overwriteId) : -1;

    if (targetIdx !== -1) {
      const existing = presets[targetIdx];
      const nextName = (cleanRaw || existing.name || buildDefaultPresetName(state)).slice(0, 42);
      const updated = {
        ...existing,
        name: nextName,
        savedAt: Date.now(),
        data: serializeState()
      };
      const next = presets.slice();
      next[targetIdx] = updated;
      if (!writeUserPresets(next)) {
        return { ok: false, reason: 'storage' };
      }
      return { ok: true, updated: true, preset: updated, count: next.length, max: MAX_USER_PRESETS };
    }

    if (presets.length >= MAX_USER_PRESETS) {
      return { ok: false, reason: 'limit', max: MAX_USER_PRESETS, count: presets.length };
    }
    const cleanName = cleanRaw || buildDefaultPresetName(state);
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
    return { ok: true, updated: false, preset: entry, count: next.length, max: MAX_USER_PRESETS };
  }

  function loadUserPreset(id) {
    if (!id) return null;
    const presets = getUserPresets();
    const target = presets.find(p => p.id === id);
    if (!target || !target.data) return null;
    const applied = applySavedObject(target.data, { preserveViewOptions: true });
    return applied ? target : null;
  }

  function deleteUserPreset(id) {
    if (!id) return { ok: false };
    const presets = getUserPresets();
    const target = presets.find(p => p.id === id);
    if (!target) return { ok: false };
    const next = presets.filter(p => p.id !== id);
    if (!writeUserPresets(next)) return { ok: false };
    const activeMeta = getActiveUserPresetMeta();
    if (activeMeta && activeMeta.id === id) {
      setActiveUserPresetMeta(null);
    }
    return { ok: true, deleted: target, remainingCount: next.length, max: MAX_USER_PRESETS };
  }

  function clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ACTIVE_PRESET_KEY);
    } catch (e) {}
  }

  const api = {
    MAX_USER_PRESETS,
    buildDefaultPresetName,
    serializeState,
    applySavedObject,
    save,
    load,
    loadViewOptions,
    saveViewOptions,
    getUserPresets,
    getActiveUserPresetMeta,
    setActiveUserPresetMeta,
    saveUserPreset,
    loadUserPreset,
    deleteUserPreset,
    clear
  };
  if (typeof window !== 'undefined') window.StateStorage = api;
  return api;
})();


/* ==========================================================================
   6C. GLOBAL HISTORY MANAGER (UNDO / REDO, DEBOUNCE & 3D/RANGE BATCHING)
   ========================================================================== */
const HistoryManager = (() => {
  const MAX_STEPS = 40;
  const undoStack = [];
  const redoStack = [];
  let currentSnapshotStr = '';
  let isApplyingHistory = false;
  let debounceTimer = null;
  let batchDepth = 0;

  const captureSnapshotObj = () => {
    const base = StateStorage.serializeState();
    delete base.viewOptions;
    if (base.layers) {
      delete base.layers.wallTextures;
    }
    return {
      ...base,
      compareRaw: Boolean(state.compareRaw)
    };
  };

  const syncButtonsUI = () => {
    const btnUndo = document.getElementById('btnUndo');
    const btnRedo = document.getElementById('btnRedo');
    if (btnUndo) {
      const dis = undoStack.length === 0;
      btnUndo.disabled = dis;
      btnUndo.setAttribute('aria-disabled', String(dis));
    }
    if (btnRedo) {
      const dis = redoStack.length === 0;
      btnRedo.disabled = dis;
      btnRedo.setAttribute('aria-disabled', String(dis));
    }
  };

  const commitNow = () => {
    if (isApplyingHistory || batchDepth > 0) return;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    const nextStr = JSON.stringify(captureSnapshotObj());
    if (!currentSnapshotStr) {
      currentSnapshotStr = nextStr;
      syncButtonsUI();
      return;
    }
    if (nextStr === currentSnapshotStr) return;
    undoStack.push(currentSnapshotStr);
    if (undoStack.length > MAX_STEPS) undoStack.shift();
    redoStack.length = 0;
    currentSnapshotStr = nextStr;
    syncButtonsUI();
  };

  const scheduleCommit = (delayMs = 350) => {
    if (isApplyingHistory || batchDepth > 0) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      commitNow();
    }, delayMs);
  };

  const beginBatch = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (batchDepth === 0 && !currentSnapshotStr) {
      currentSnapshotStr = JSON.stringify(captureSnapshotObj());
    }
    batchDepth++;
  };

  const endBatch = () => {
    if (batchDepth > 0) batchDepth--;
    if (batchDepth === 0) commitNow();
  };

  const applySnapshot = snapStr => {
    if (!snapStr) return;
    const parsed = JSON.parse(snapStr);
    isApplyingHistory = true;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    try {
      UIController.closePanel3DInspector?.();
      StateStorage.applySavedObject(parsed, { preserveViewOptions: true });
      state.compareRaw = Boolean(parsed.compareRaw);

      const compareBtn = document.getElementById('compareRawBtn');
      const compareLbl = document.getElementById('compareRawLabel');
      if (compareBtn) {
        compareBtn.classList.toggle('is-raw', state.compareRaw);
        compareBtn.setAttribute('aria-pressed', String(state.compareRaw));
      }
      if (compareLbl) {
        compareLbl.textContent = state.compareRaw ? 'Голые стены' : 'С отделкой';
      }

      StateStorage.save();
      UIController.syncControlsFromState?.();
      UIController.recalculate();
      currentSnapshotStr = JSON.stringify(captureSnapshotObj());
    } finally {
      isApplyingHistory = false;
      syncButtonsUI();
    }
  };

  const undo = () => {
    // Если есть отложенный шаг (debounce ещё не истёк), фиксируем его до отката
    if (debounceTimer) commitNow();
    if (undoStack.length === 0) return false;
    redoStack.push(currentSnapshotStr);
    if (redoStack.length > MAX_STEPS) redoStack.shift();
    const prevStr = undoStack.pop();
    applySnapshot(prevStr);
    return true;
  };

  const redo = () => {
    if (redoStack.length === 0) return false;
    undoStack.push(currentSnapshotStr);
    if (undoStack.length > MAX_STEPS) undoStack.shift();
    const nextStr = redoStack.pop();
    applySnapshot(nextStr);
    return true;
  };

  const isHotkeyBlocked = () => {
    const ae = document.activeElement;
    if (ae) {
      const tag = ae.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable) {
        return true;
      }
    }
    return Boolean(document.querySelector(
      '.fp-modal-backdrop.is-open, .fp-crop-backdrop.is-open, #techCatalogModal.is-open'
    ));
  };

  const init = () => {
    currentSnapshotStr = JSON.stringify(captureSnapshotObj());
    syncButtonsUI();

    document.getElementById('btnUndo')?.addEventListener('click', () => undo());
    document.getElementById('btnRedo')?.addEventListener('click', () => redo());

    // Группировка плавного движения range-слайдеров в один шаг истории
    document.addEventListener('pointerdown', e => {
      if (e.target && e.target.matches('input[type="range"]')) beginBatch();
    }, true);
    window.addEventListener('pointerup', () => {
      if (batchDepth > 0) endBatch();
    }, true);
    window.addEventListener('pointercancel', () => {
      if (batchDepth > 0) endBatch();
    }, true);

    window.addEventListener('keydown', e => {
      if (isHotkeyBlocked()) return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.code === 'KeyZ' && e.shiftKey) || (e.code === 'KeyY' && !e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    });
  };

  return {
    init,
    commitNow,
    scheduleCommit,
    beginBatch,
    endBatch,
    undo,
    redo,
    isApplying: () => isApplyingHistory
  };
})();

if (typeof window !== 'undefined') window.HistoryManager = HistoryManager;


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

  function getActiveProjectName() {
    const typed = el('userPresetNameInput')?.value?.trim();
    if (typed) return typed;
    if (activeUserPresetId) {
      const presetObj = StateStorage.getUserPresets().find(p => p.id === activeUserPresetId);
      if (presetObj?.name) return presetObj.name;
    }
    const presetSel = el('presetSelect');
    if (state.activePreset && presetSel && presetSel.value === state.activePreset) {
      const optText = presetSel.options[presetSel.selectedIndex]?.textContent?.trim();
      if (optText) return optText;
    }
    return StateStorage.buildDefaultPresetName(state);
  }

  function buildProjectFilename(ext, suffix = '') {
    const raw = getActiveProjectName();
    const clean = String(raw || 'acoustic-project')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 80) || 'acoustic-project';
    const suf = suffix ? ` — ${suffix}` : '';
    const dotExt = String(ext || '').replace(/^\./, '');
    return `${clean}${suf}.${dotExt}`;
  }

  if (typeof window !== 'undefined') {
    window.getAcousticProjectName = getActiveProjectName;
    window.getAcousticProjectFilename = buildProjectFilename;
  }

  function alignSpeakerToDolby(speakerId) {
    if (!speakerId || speakerId === 'MLP' || !state.speakers[speakerId]) return false;
    const geom = getActiveRoomGeometry(state);
    state.mlp = clampNodeToRoom(state.mlp, 'mlp', state.L, state.W, state.H, geom.poly);
    const allCoords = computeDolbyCoordsFromMlp({ ...state, badPositions: false }, state.mlp);
    const ideal = allCoords[speakerId];
    if (!ideal) return false;

    state.speakers[speakerId] = {
      id: speakerId,
      ...clampNodeToRoom(ideal, DOLBY_SPECS[speakerId].role, state.L, state.W, state.H, geom.poly)
    };
    state.selectedNodeId = speakerId;
    state.activePreset = '';
    if (el('presetSelect')) el('presetSelect').value = '';
    syncInspector();
    recalculate();
    window.Viewport3D?.triggerPulse?.();
    const lbl = DOLBY_SPECS[speakerId]?.label || speakerId;
    showToast(`${lbl}: выровнено по Dolby относительно MLP`);
    return true;
  }

  function buildNodePicker() {
    const grid = el('nodePickerGrid');
    if (!grid) return;
    const ids = ['MLP', ...Object.keys(state.speakers)];
    grid.innerHTML = ids.map(id => {
      const isMlp = id === 'MLP';
      const active = state.selectedNodeId === id ? 'is-active' : '';
      const cls = isMlp ? 'node-chip node-chip--mlp' : 'node-chip';
      const titleAttr = isMlp ? '' : ' title="Двойной клик — выровнять по Dolby относительно MLP"';
      return `<button type="button" class="${cls} ${active}" data-select-node="${id}"${titleAttr}>${id}</button>`;
    }).join('');

    grid.querySelectorAll('[data-select-node]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedNodeId = btn.dataset.selectNode;
        syncInspector();
        recalculate();
      });
      if (btn.dataset.selectNode !== 'MLP') {
        btn.addEventListener('dblclick', e => {
          e.preventDefault();
          alignSpeakerToDolby(btn.dataset.selectNode);
        });
      }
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

    const { L, H } = state;
    const b = getActiveRoomGeometry(state).bounds;
    const nodeMargin = (!isMlp && DOLBY_SPECS[id]?.role === 'sub') ? 0.24 : 0.16;
    const xSlider = el('ctrlNodeX');
    const zSlider = el('ctrlNodeZ');
    const ySlider = el('ctrlNodeY');

    const isSubNode = !isMlp && DOLBY_SPECS[id]?.role === 'sub';
    xSlider.min = (b.minX + nodeMargin).toFixed(2);
    xSlider.max = (b.maxX - nodeMargin).toFixed(2);
    zSlider.min = (b.minZ + nodeMargin).toFixed(2);
    zSlider.max = (b.maxZ - nodeMargin).toFixed(2);
    ySlider.min = (isSubNode ? 0.24 : 0.45).toFixed(2);
    ySlider.max = (isSubNode ? (H - 0.24) : (H - 0.08)).toFixed(2);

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

  function setDeckGroupCollapsed(groupId, toggleBtnId, collapsed, storageKey) {
    const groupEl = el(groupId);
    const btnEl = el(toggleBtnId);
    if (!groupEl || !btnEl) return;
    groupEl.classList.toggle('is-collapsed', collapsed);
    btnEl.setAttribute('aria-expanded', String(!collapsed));
    if (storageKey) {
      try { localStorage.setItem(storageKey, collapsed ? '1' : '0'); } catch (_) {}
    }
  }

  function updateRoomShapeBadge(geom = getActiveRoomGeometry(state)) {
    const badge = el('roomShapeModeBadge');
    const group = el('roomShapeGroup');
    if (!badge) return;
    const isPoly = state.roomShapeMode === 'polygon';
    const isCollapsed = Boolean(group && group.classList.contains('is-collapsed'));
    if (isPoly) {
      badge.style.display = 'inline-flex';
      badge.textContent = `${geom.walls.length} стен`;
    } else if (isCollapsed) {
      badge.style.display = 'inline-flex';
      badge.textContent = `${state.L.toFixed(1)}×${state.W.toFixed(1)} м`;
    } else {
      badge.style.display = 'none';
    }
  }

  function renderOpeningsList() {
    const listEl = el('openingsList');
    if (!listEl) return;
    const openings = Array.isArray(state.openings) ? state.openings : [];
    const countBadge = el('openingsCountBadge');
    if (countBadge) countBadge.textContent = String(openings.length);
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

    const geom = getActiveRoomGeometry(state);
    const walls = geom.walls;
    const legacyToIdx = { front: 0, right: 1, rear: 2, back: 2, left: 3 };
    const getOpWallIdx = item => {
      const idx = Number.isInteger(item.wallIndex) ? item.wallIndex : (legacyToIdx[item.wall] ?? 0);
      return Math.max(0, Math.min(walls.length - 1, idx));
    };
    const wallNameFull = idx => {
      const wObj = walls[idx];
      const base = `Стена #${idx + 1} (${wObj.length.toFixed(2)}м)`;
      return wObj.isScreenWall ? `${base} • Экран` : base;
    };

    const getChipKindClass = item => (
      item.kind === 'door'
        ? 'opening-chip--door'
        : (item.subtype === 'window_curtain' ? 'opening-chip--curtain' : 'opening-chip--window')
    );

    const formatChipLabel = (item, idx) =>
      `${item.kind === 'door' ? 'Дверь' : 'Окно'} #${idx + 1} · Ст.#${getOpWallIdx(item) + 1} · ${item.width.toFixed(1)}×${item.height.toFixed(1)}`;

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
    const opWallIdx = getOpWallIdx(op);
    op.wallIndex = opWallIdx;
    const isDoor = op.kind === 'door';
    const span = walls[opWallIdx].length;
    const offsetLabel = 'От лев. края (м)';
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
            <select class="styled-select opening-select" data-op-field="wallIndex">
              ${walls.map((wObj, wi) => `<option value="${wi}" ${opWallIdx === wi ? 'selected' : ''}>${wallNameFull(wi)}</option>`).join('')}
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
          if (field === 'subtype' || field === 'wallIndex' || field === 'swing') {
            if (field === 'wallIndex') {
              const wi = Math.max(0, Math.min(walls.length - 1, parseInt(ctrl.value, 10) || 0));
              op.wallIndex = wi;
              op.wall = walls[wi].legacyWall || `wall_${wi}`;
              const curSpan = walls[wi].length;
              op.offset = Math.max(op.width * 0.5 + 0.05, Math.min(curSpan - op.width * 0.5 - 0.05, op.offset));
              renderOpeningsList();
            } else {
              op[field] = ctrl.value;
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
          state.activePreset = '';
          if (el('presetSelect')) el('presetSelect').value = '';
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

    if (el('ctrlWallStructure')) el('ctrlWallStructure').value = normalizeWallStructureId(state.structureMaterial || state.wallBase, 'frame');
    if (el('ctrlWallFinish')) el('ctrlWallFinish').value = normalizeWallFinishId(state.finishMaterial, 'paint');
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
    if (el('ctrlAutoThickness')) {
      el('ctrlAutoThickness').setAttribute('aria-checked', String(state.autoThickness !== false));
    }
    const ovEntries = Object.values(state.panelOverrides || {});
    const ovCount = ovEntries.filter(v => v && (v.modelId || v.hidden || v.customColorHex || v.edgeColorHex || v.printTextureId)).length;
    const hiddenCount = ovEntries.filter(v => v && v.hidden).length;
    const manualCount = Array.isArray(state.manualPanels) ? state.manualPanels.length : 0;
    const ovBar = el('panelOverridesStatusBar');
    if (ovBar) {
      ovBar.style.display = (ovCount > 0 || manualCount > 0) ? 'flex' : 'none';
      const ovTxt = el('panelOverridesCountTxt');
      if (ovTxt) {
        const parts = [];
        if (manualCount > 0) parts.push(`По лучам: ${manualCount}`);
        if (ovCount > 0) parts.push(`Замен: ${ovCount}${hiddenCount ? ` (скрыто: ${hiddenCount})` : ''}`);
        ovTxt.textContent = parts.join(' • ');
      }
    }
    if (el('ctrlIncludeBaseEstimate')) {
      el('ctrlIncludeBaseEstimate').setAttribute('aria-checked', String(state.includeBaseInEstimate !== false));
    }
    renderCatalogQuickList();

    ['ctrlLength', 'ctrlWidth', 'ctrlHeight', 'ctrlWallPanels', 'ctrlLateDiffusers', 'ctrlClouds', 'ctrlTraps', 'ctrlDiffusers'].forEach(id => {
      syncSliderFill(el(id));
    });

    const atmosBtn = el('atmosObjectBtn');
    if (atmosBtn) {
      const atmosOn = state.atmosObjectActive !== false;
      atmosBtn.classList.toggle('is-active', atmosOn);
      atmosBtn.setAttribute('aria-pressed', String(atmosOn));
    }

    document.querySelectorAll('[data-layer]').forEach(btn => {
      const k = btn.dataset.layer;
      if (k in state.layers || k === 'wallTextures') {
        const on = k === 'wallPhotos' ? state.layers.wallPhotos !== false : Boolean(state.layers[k]);
        btn.classList.toggle('is-active', on);
        if (btn.hasAttribute('aria-pressed')) btn.setAttribute('aria-pressed', String(on));
      }
    });

    const presetSel = el('presetSelect');
    if (presetSel) {
      presetSel.value = (state.activePreset && PRESETS[state.activePreset]) ? state.activePreset : '';
    }

    const geom = getActiveRoomGeometry(state);
    const isPoly = state.roomShapeMode === 'polygon';
    const hasWallPhotos = geom.walls.some(w => Boolean(w.photoTextureId)) || Boolean(state.ceilingPhotoTextureId);
    const wallPhotosBtn = el('wallPhotosLayerBtn');
    if (wallPhotosBtn) {
      const texStore = window.WallTextureStore;
      const hasLoadedPhotos = Boolean(
        texStore && (
          geom.walls.some(w => w.photoTextureId && texStore.getTexture?.(w.photoTextureId)) ||
          (state.ceilingPhotoTextureId && texStore.getTexture?.(state.ceilingPhotoTextureId))
        )
      );
      wallPhotosBtn.hidden = !hasLoadedPhotos;
    }
    if (el('ctrlRoomShapeMode')) el('ctrlRoomShapeMode').value = isPoly ? 'polygon' : 'rectangular';
    if (el('ctrlLength')) el('ctrlLength').disabled = isPoly;
    if (el('ctrlWidth')) el('ctrlWidth').disabled = isPoly;
    if (el('polyRoomSummary')) el('polyRoomSummary').style.display = isPoly ? 'block' : 'none';
    if (el('polyWallsPanel')) el('polyWallsPanel').style.display = (isPoly || hasWallPhotos) ? 'block' : 'none';
    if (isPoly) {
      if (el('polyWallsCountLbl')) el('polyWallsCountLbl').textContent = `${geom.walls.length} стен`;
      if (el('polyFloorAreaLbl')) el('polyFloorAreaLbl').textContent = `${geom.areaFloor.toFixed(1)} м²`;
      if (el('polyPerimLbl')) el('polyPerimLbl').textContent = `${geom.perimeter.toFixed(1)} м`;
      if (el('polyVolLbl')) el('polyVolLbl').textContent = `${(geom.areaFloor * state.H).toFixed(1)} м³`;
    }
    if (isPoly || hasWallPhotos) {
      renderPolyWallsList(geom, isPoly);
    }
    syncWallRalUI(geom);
    updateRoomShapeBadge(geom);

    const surfFilterContainer = document.querySelector('[data-surf-filter]')?.parentElement;
    if (surfFilterContainer) {
      const btnCls = surfFilterContainer.querySelector('[data-surf-filter]')?.className.replace(/\bis-active\b/g, '').trim() || 'hud-btn';
      const opts = isPoly
        ? [
            { k: 'all', lbl: 'Все' },
            { k: 'ceiling', lbl: 'Потолок' },
            ...geom.walls.map((wObj, wi) => ({ k: `wall_${wi}`, lbl: `Стена #${wi + 1}${wObj.isScreenWall ? '★' : ''}` })),
            { k: 'corner', lbl: 'Углы' }
          ]
        : [
            { k: 'all', lbl: 'Все' },
            { k: 'ceiling', lbl: 'Потолок' },
            { k: 'front', lbl: 'Фронт' },
            { k: 'left', lbl: 'Левая' },
            { k: 'right', lbl: 'Правая' },
            { k: 'rear', lbl: 'Тыл' },
            { k: 'corner', lbl: 'Углы' }
          ];
      if (!opts.some(o => o.k === activeSurfaceFilter)) activeSurfaceFilter = 'all';
      surfFilterContainer.innerHTML = opts.map(o =>
        `<button type="button" class="${btnCls}${activeSurfaceFilter === o.k ? ' is-active' : ''}" data-surf-filter="${o.k}">${o.lbl}</button>`
      ).join('');
    }

    renderOpeningsList();
    buildNodePicker();
  }

  function isSamePolygon2D(polyA, polyB, eps = 0.015) {
    if (!Array.isArray(polyA) || !Array.isArray(polyB) || polyA.length !== polyB.length) return false;
    for (let i = 0; i < polyA.length; i++) {
      if (Math.hypot(polyA[i].x - polyB[i].x, polyA[i].z - polyB[i].z) > eps) return false;
    }
    return true;
  }

  function applyFloorplanImporterPayload(payload) {
    const prevGeom = getActiveRoomGeometry(state);
    const nextPoly = normalizePolygonOrientation(payload.polygon);
    const nextScreenIdx = Math.max(0, Math.min(nextPoly.length - 1, payload.screenWallIndex || 0));
    const samePoly = isSamePolygon2D(prevGeom.poly, nextPoly);
    const sameScreenWall = nextScreenIdx === (prevGeom.screenWallIndex || 0);
    const nextH = Number(payload.H) || state.H;
    const heightChanged = Math.abs(nextH - state.H) > 0.005;

    state.H = nextH;
    state.ceilingPhotoTextureId = payload.ceilingPhotoTextureId || null;
    state.ceilingPhotoMeta = payload.ceilingPhotoMeta || null;
    state.ceilingPhotoSeeThrough = payload.ceilingPhotoSeeThrough !== false;

    if (samePoly && sameScreenWall) {
      // Геометрия стен и стена экрана не менялись (менялись только фото стен/потолка или высота H):
      // сохраняем текущий режим (rectangular/polygon), MLP, колонки, ручные панели и проёмы.
      state.polygon = nextPoly;
      state.screenWallIndex = nextScreenIdx;
      state.walls = buildWallsFromPolygon(state.polygon, payload.walls || state.walls, state.wallBase, state.screenWallIndex);
      if (heightChanged) {
        state._fdtdModalCache = null;
        enforceSeatingConstraints(state);
        ensureActiveSpeakersMatchConfig();
      }
    } else {
      state.roomShapeMode = 'polygon';
      state.polygon = nextPoly;
      state.screenWallIndex = nextScreenIdx;
      state.L = payload.L;
      state.W = payload.W;
      const prevOpenings = Array.isArray(state.openings) ? state.openings : [];
      state.walls = buildWallsFromPolygon(state.polygon, payload.walls || [], state.wallBase, state.screenWallIndex);
      state.openings = prevOpenings
        .filter(op => Number.isInteger(op.wallIndex) && op.wallIndex >= 0 && op.wallIndex < state.walls.length)
        .filter(op => state.walls[op.wallIndex].length >= 0.45)
        .map(op => {
          const wLen = state.walls[op.wallIndex].length;
          const maxW = Math.max(0.35, wLen - 0.12);
          const width = Math.min(maxW, Number(op.width) || (op.kind === 'door' ? 0.9 : 1.5));
          const height = Math.min(Math.max(0.45, state.H - 0.12), Number(op.height) || (op.kind === 'door' ? 2.1 : 1.5));
          const sill = op.kind === 'door' ? 0 : Math.max(0, Math.min(Math.max(0, state.H - height - 0.05), Number(op.sill) || 0.85));
          const minOff = Math.min(wLen * 0.5, width * 0.5 + 0.04);
          const maxOff = Math.max(minOff, wLen - minOff);
          const offset = Math.max(minOff, Math.min(maxOff, Number(op.offset) || wLen * 0.5));
          return {
            ...op,
            wall: state.walls[op.wallIndex].legacyWall || `wall_${op.wallIndex}`,
            width,
            height,
            sill,
            offset
          };
        });
      if (!samePoly) state.manualPanels = [];
      state.selectedReflectionId = null;
      state._fdtdModalCache = null;
      enforceSeatingConstraints(state);

      // Перестраиваем АС к центру только если сменилась стена экрана или старый MLP оказался вне/за углом от экрана
      const nextGeom = getActiveRoomGeometry(state);
      const mlpStillValid = sameScreenWall &&
        pointInPolygonXZ(state.mlp.x, state.mlp.z, nextGeom.poly) &&
        isScreenVisibleFromPoint(state.mlp, state, nextGeom);

      if (mlpStillValid) {
        ensureActiveSpeakersMatchConfig();
      } else {
        generateStandardDolbyPositions(state);
      }
    }

    syncControlsFromState();
    recalculate();
    window.Viewport3D?.triggerPulse?.();
    const photoCnt = state.walls.filter(w => w.photoTextureId && window.WallTextureStore?.getTexture?.(w.photoTextureId)).length;
    const hasCeilPhoto = Boolean(state.ceilingPhotoTextureId && window.WallTextureStore?.getTexture?.(state.ceilingPhotoTextureId));
    const photoSuffix = (photoCnt > 0 || hasCeilPhoto)
      ? `, фото стен: ${photoCnt}${hasCeilPhoto ? ' + потолок' : ''}`
      : '';
    showToast(samePoly && sameScreenWall
      ? `Изменения применены (позиции АС и MLP сохранены${photoSuffix})`
      : `Применён полигон (${state.walls.length} стен, H = ${state.H.toFixed(2)} м${photoSuffix})`);
  }

  const CINEMA_RAL_PRESETS = ['9005', '7021', '7016', '7024', '7035', '8019', '5004', '9010'];
  let wallRalDropdown = null;

  function applyWallRalSelection(ralCodeOrNull) {
    const scope = el('ctrlWallColorScope')?.value || 'all';
    const nextCode = (ralCodeOrNull && ralCodeOrNull !== 'natural') ? String(ralCodeOrNull) : null;
    const geom = getActiveRoomGeometry(state);

    if (scope === 'all') {
      state.finishColorRal = nextCode;
      state.walls = geom.walls.map(w => {
        const copy = { ...w };
        delete copy.finishColorRal;
        return copy;
      });
    } else {
      const idx = Math.max(0, Math.min(geom.walls.length - 1, parseInt(scope, 10) || 0));
      state.walls = geom.walls.map((w, wi) => (wi === idx ? { ...w, finishColorRal: nextCode } : { ...w }));
    }

    syncControlsFromState();
    recalculate();
  }

  function syncWallRalUI(geom = getActiveRoomGeometry(state)) {
    const scopeSel = el('ctrlWallColorScope');
    const swatchesEl = el('wallRalSwatches');
    const slotEl = el('wallRalDropdownSlot');
    const lrvBadge = el('wallLrvBadge');
    const lrvHint = el('wallLrvHint');
    if (!scopeSel || !swatchesEl) return;

    const prevScope = scopeSel.value || 'all';
    const rectNames = ['Фронт / Экран', 'Правая', 'Тыл', 'Левая'];
    const isPoly = state.roomShapeMode === 'polygon';
    const scopeOpts = [
      `<option value="all">Ко всем стенам зала</option>`,
      ...geom.walls.map((wObj, wi) => {
        const labelBase = isPoly
          ? `Стена #${wi + 1}${wObj.isScreenWall ? ' ★ Экран' : ''} (${wObj.length.toFixed(1)} м)`
          : `Стена #${wi + 1} (${rectNames[wi] || ''})`;
        const customMark = wObj.finishColorRal !== undefined ? ' • свой RAL' : '';
        return `<option value="${wi}">${labelBase}${customMark}</option>`;
      })
    ];
    scopeSel.innerHTML = scopeOpts.join('');
    if (prevScope === 'all' || (Number.isInteger(Number(prevScope)) && Number(prevScope) >= 0 && Number(prevScope) < geom.walls.length)) {
      scopeSel.value = prevScope;
    } else {
      scopeSel.value = 'all';
    }

    const activeWall = scopeSel.value === 'all'
      ? null
      : geom.walls[parseInt(scopeSel.value, 10) || 0];
    const app = resolveWallAppearance(activeWall, state);
    const activeRal = app.ralCode || '';

    const swatchesHtml = [
      `<button type="button" class="wall-ral-swatch wall-ral-swatch--natural${!app.isTinted ? ' is-active' : ''}" data-wall-ral="natural" title="Натуральный оттенок материала (без покраски RAL)">Натурал.</button>`,
      ...CINEMA_RAL_PRESETS.map(code => {
        const info = getRalInfoByCode(code);
        if (!info) return '';
        const isAct = activeRal === info.code;
        return `<button type="button" class="wall-ral-swatch${isAct ? ' is-active' : ''}" data-wall-ral="${info.code}" title="${info.name} — ${info.desc}" style="background:${info.hex};" aria-label="${info.name} ${info.desc}"></button>`;
      })
    ];
    swatchesEl.innerHTML = swatchesHtml.join('');

    if (slotEl && !wallRalDropdown) {
      wallRalDropdown = createRalDropdown({
        id: 'wallFinishRalDropdown',
        placeholder: 'Поиск RAL Classic (код или название)...',
        dropUp: false,
        onSelect: hex => {
          const info = getRalInfoByCode(hex);
          applyWallRalSelection(info ? info.code : hex);
        }
      });
      slotEl.appendChild(wallRalDropdown);
    }
    if (wallRalDropdown) {
      wallRalDropdown.setValue?.(app.isTinted ? app.effectiveHex : '', app.ralInfo ? `${app.ralInfo.name} - ${app.ralInfo.desc}` : 'Натуральная фактура');
    }

    if (lrvBadge && lrvHint) {
      const lrv = app.lrv;
      const colorName = app.ralInfo ? `${app.ralInfo.name} (${app.ralInfo.desc})` : `Натуральный (${app.finish.name})`;
      if (lrv <= 15) {
        lrvBadge.className = 'badge-pill badge-pill--ok tabular-nums';
        lrvBadge.textContent = `LRV ${lrv}% • Идеал ДК`;
        lrvHint.textContent = `${colorName}: LRV ${lrv}% — минимальная засветка экрана и высокий контраст изображения.`;
      } else if (lrv <= 40) {
        lrvBadge.className = 'badge-pill badge-pill--warn tabular-nums';
        lrvBadge.textContent = `LRV ${lrv}% • Умеренно`;
        lrvHint.textContent = `${colorName}: LRV ${lrv}% — допустимо для гостиной с ДК; экранную стену лучше сделать темнее (RAL 9005 / 7021).`;
      } else {
        lrvBadge.className = 'badge-pill badge-pill--danger tabular-nums';
        lrvBadge.textContent = `LRV ${lrv}% • Засветка!`;
        lrvHint.textContent = `${colorName}: LRV ${lrv}% (> 40%) — высокий коэффициент отражения света снизит контраст проектора и ТВ в темноте.`;
      }
    }
  }

  function renderPolyWallsList(geom, isPoly = state.roomShapeMode === 'polygon') {
    const list = el('polyWallsList');
    if (!list) return;
    const texStore = window.WallTextureStore || null;
    const diskStore = window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore || null;
    const hasCeilId = Boolean(state.ceilingPhotoTextureId);
    const isCeilLoaded = Boolean(hasCeilId && texStore?.getTexture?.(state.ceilingPhotoTextureId));
    const ceilBtnLbl = isCeilLoaded ? '📷 Фото ✓' : (hasCeilId ? 'Нет в файле' : '+ Фото');
    const ceilBtnTitle = isCeilLoaded
      ? 'Редактировать/заменить фото потолка'
      : (hasCeilId ? 'Фото не вшито в файл — загрузите заново' : 'Загрузить фото потолка (люстры/светильники)');
    const ceilRowHtml = `
      <div class="poly-wall-row" style="flex-wrap:wrap;gap:0.28rem;">
        <span class="poly-wall-tag">💡 Потолок</span>
        <span style="font-size:0.72rem;color:${(hasCeilId && !isCeilLoaded) ? 'var(--accent-warning)' : 'var(--text-muted)'};flex:1;">${(hasCeilId && !isCeilLoaded) ? 'Фото не вшито в файл' : 'Люстры / светильники'}</span>
        <button type="button" class="preset-btn ${isCeilLoaded ? 'is-active' : ''}" id="polyCeilingPhotoBtn" title="${ceilBtnTitle}" style="padding:0.24rem 0.5rem; font-size:0.7rem;">${ceilBtnLbl}</button>
        ${hasCeilId ? `<button type="button" class="preset-btn" id="polyCeilingDelPhotoBtn" title="Удалить фото потолка" style="padding:0.24rem 0.42rem; font-size:0.7rem;">×</button>` : ''}
      </div>`;

    list.innerHTML = ceilRowHtml + geom.walls.map(wObj => {
      const hasId = Boolean(wObj.photoTextureId);
      const isLoaded = Boolean(hasId && texStore?.getTexture?.(wObj.photoTextureId));
      const photoBtnLabel = isLoaded ? '📷 Фото ✓' : (hasId ? 'Нет в файле' : '+ Фото');
      const photoBtnTitle = isLoaded
        ? 'Редактировать/заменить фото стены'
        : (hasId ? 'Фото не вшито в файл — загрузите заново' : 'Загрузить фото стены');
      const curStruct = normalizeWallStructureId(wObj.structureId || state.structureMaterial, 'frame');
      const curFinish = normalizeWallFinishId(wObj.finishId || state.finishMaterial, 'paint');
      return `
        <div class="poly-wall-row" style="flex-wrap:wrap;gap:0.28rem;">
          <span class="poly-wall-tag tabular-nums">#${wObj.index + 1} (${wObj.length.toFixed(2)}м)</span>
          <select class="styled-select opening-select" data-poly-wall-struct="${wObj.index}" title="Капитальная конструкция стены">
            ${Object.entries(WALL_STRUCTURES).map(([k, v]) => `<option value="${k}" ${curStruct === k ? 'selected' : ''}>${v.name}</option>`).join('')}
          </select>
          <select class="styled-select opening-select" data-poly-wall-finish="${wObj.index}" title="Финишная отделка стены">
            ${Object.entries(WALL_FINISHES).map(([k, v]) => `<option value="${k}" ${curFinish === k ? 'selected' : ''}>${v.name}</option>`).join('')}
          </select>
          ${isPoly ? `<button type="button" class="preset-btn ${wObj.isScreenWall ? 'is-active' : ''}" data-poly-wall-scr="${wObj.index}" style="padding:0.24rem 0.5rem; font-size:0.7rem;">Экран</button>` : ''}
          <button type="button" class="preset-btn ${isLoaded ? 'is-active' : ''}" data-poly-wall-photo="${wObj.index}" title="${photoBtnTitle}" style="padding:0.24rem 0.5rem; font-size:0.7rem;">${photoBtnLabel}</button>
          ${hasId ? `<button type="button" class="preset-btn" data-poly-wall-delphoto="${wObj.index}" title="Удалить фото стены" style="padding:0.24rem 0.42rem; font-size:0.7rem;">×</button>` : ''}
        </div>`;
    }).join('');

    list.querySelector('#polyCeilingPhotoBtn')?.addEventListener('click', () => {
      const mod = window.RoomFloorplanImporter;
      if (!mod || typeof mod.openFloorplanImporter !== 'function') {
        showToast('Модуль редактора стен ещё загружается...');
        return;
      }
      mod.openFloorplanImporter(
        {
          polygon: getActiveRoomGeometry(state).poly,
          screenWallIndex: state.screenWallIndex,
          walls: state.walls,
          ceilingPhotoTextureId: state.ceilingPhotoTextureId,
          ceilingPhotoMeta: state.ceilingPhotoMeta,
          ceilingPhotoSeeThrough: state.ceilingPhotoSeeThrough !== false,
          focusTarget: 'ceiling',
          H: state.H
        },
        payload => applyFloorplanImporterPayload(payload)
      );
    });
    list.querySelector('#polyCeilingDelPhotoBtn')?.addEventListener('click', () => {
      if (state.ceilingPhotoTextureId) {
        window.WallTextureStore?.deleteTexture?.(state.ceilingPhotoTextureId);
        diskStore?.deleteTextureRecord?.(state.ceilingPhotoTextureId);
      }
      state.ceilingPhotoTextureId = null;
      state.ceilingPhotoMeta = null;
      syncControlsFromState();
      recalculate();
      showToast('Фото потолка удалено');
    });

    list.querySelectorAll('[data-poly-wall-struct]').forEach(sel => {
      sel.addEventListener('change', () => {
        const idx = parseInt(sel.dataset.polyWallStruct, 10);
        if (state.walls[idx]) {
          state.walls[idx].structureId = sel.value;
          state.walls[idx].materialId = WALL_STRUCTURES[sel.value]?.catalogKey || 'drywall';
        }
        recalculate();
      });
    });
    list.querySelectorAll('[data-poly-wall-finish]').forEach(sel => {
      sel.addEventListener('change', () => {
        const idx = parseInt(sel.dataset.polyWallFinish, 10);
        if (state.walls[idx]) state.walls[idx].finishId = sel.value;
        recalculate();
      });
    });
    list.querySelectorAll('[data-poly-wall-scr]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.screenWallIndex = parseInt(btn.dataset.polyWallScr, 10) || 0;
        state.walls = buildWallsFromPolygon(state.polygon, state.walls, state.wallBase, state.screenWallIndex);
        generateStandardDolbyPositions(state);
        syncControlsFromState();
        recalculate();
      });
    });
    list.querySelectorAll('[data-poly-wall-photo]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.polyWallPhoto, 10) || 0;
        const mod = window.RoomFloorplanImporter;
        if (!mod || typeof mod.openFloorplanImporter !== 'function') {
          showToast('Модуль редактора стен ещё загружается...');
          return;
        }
        mod.openFloorplanImporter(
          {
            polygon: getActiveRoomGeometry(state).poly,
            screenWallIndex: state.screenWallIndex,
            walls: state.walls,
            ceilingPhotoTextureId: state.ceilingPhotoTextureId,
            ceilingPhotoMeta: state.ceilingPhotoMeta,
            ceilingPhotoSeeThrough: state.ceilingPhotoSeeThrough !== false,
            focusWallIndex: idx,
            H: state.H
          },
          payload => applyFloorplanImporterPayload(payload)
        );
      });
    });
    list.querySelectorAll('[data-poly-wall-delphoto]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.polyWallDelphoto, 10);
        if (state.walls[idx]) {
          if (state.walls[idx].photoTextureId) {
            window.WallTextureStore?.deleteTexture?.(state.walls[idx].photoTextureId);
            diskStore?.deleteTextureRecord?.(state.walls[idx].photoTextureId);
          }
          state.walls[idx].photoTextureId = null;
          state.walls[idx].photoMeta = null;
          syncControlsFromState();
          recalculate();
          showToast(`Фото стены #${idx + 1} удалено`);
        }
      });
    });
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
    const placedRearDiff = (sim.panels3D || []).filter(p => p.kind === 'diffuser' && p.zoneRole === 'rear_qrd');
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
    const modalMethodTxt = sim.modalMethodLabel ? ` • ${sim.modalMethodLabel}` : '';
    el('modalPeakPill').textContent = `Равномерность в MLP: ${sim.bassUniformity}%${modalMethodTxt}`;

    const etcPill = el('etcPeakPill');
    etcPill.textContent = `Макс. пик: ${sim.maxEtcPeak.toFixed(1)} дБ`;
    etcPill.className = 'badge-pill tabular-nums ' + (sim.maxEtcPeak <= -15 ? 'badge-pill--ok' : (sim.maxEtcPeak <= -11 ? 'badge-pill--warn' : 'badge-pill--danger'));

    const dolbyBody = el('dolbyTableBody');
    dolbyBody.innerHTML = sim.channelEvaluations.map(ev => {
      const badgeCls = ev.status === 'ok' ? 'badge-pill--ok' : (ev.status === 'warn' ? 'badge-pill--warn' : 'badge-pill--danger');
      const selCls = state.selectedNodeId === ev.id ? 'is-row-selected' : '';
      const subObj = ev.role === 'sub' ? state.speakers[ev.id] : null;
      const subHeightM = subObj ? (subObj.y + state.H * 0.5) : 0.28;
      const elevCell = ev.role === 'sub'
        ? (subHeightM <= 0.34 ? 'Пол' : `${subHeightM.toFixed(2)} м`)
        : `${ev.elev >= 0 ? '+' : ''}${ev.elev.toFixed(0)}°`;
      return `
        <tr class="${selCls}" data-row-node="${ev.id}" style="cursor:pointer;">
          <td><strong>${ev.id}</strong></td>
          <td>${ev.role === 'sub' ? 'LFE' : `${ev.azim >= 0 ? '+' : ''}${ev.azim.toFixed(0)}°`}</td>
          <td>${elevCell}</td>
          <td>${ev.dist.toFixed(2)} м</td>
          <td>+${ev.delayMs.toFixed(1)} мс</td>
          <td><span class="badge-pill ${badgeCls}">${ev.statusText}</span></td>
        </tr>
      `;
    }).join('');

    dolbyBody.querySelectorAll('[data-row-node]').forEach(tr => {
      tr.title = 'Клик — выбрать • Двойной клик — выровнять по Dolby относительно MLP';
      tr.addEventListener('click', () => {
        state.selectedNodeId = tr.dataset.rowNode;
        syncInspector();
        recalculate();
      });
      if (tr.dataset.rowNode !== 'MLP') {
        tr.addEventListener('dblclick', e => {
          e.preventDefault();
          alignSpeakerToDolby(tr.dataset.rowNode);
        });
      }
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
    const isPolyMode = state.roomShapeMode === 'polygon' && sim.geom;
    el('bomProjectTitle').textContent = isPolyMode
      ? `Кинотеатр Dolby Atmos ${state.atmosLayout} (Полигон ${sim.geom.walls.length} стен • ${sim.geom.areaFloor.toFixed(1)} м² × ${state.H.toFixed(1)} м)`
      : `Кинотеатр Dolby Atmos ${state.atmosLayout} (${state.L.toFixed(1)} × ${state.W.toFixed(1)} × ${state.H.toFixed(1)} м)`;
    const scrFullLbl = state.screenDiag < 100 ? `ТВ ${state.screenDiag}"` : `${state.atScreen ? 'AT-экран' : 'Экран'} ${state.screenDiag}"`;
    const seatsLbl = state.seatingRows === 'solo' ? '1 кресло (Solo)' : `${state.seatingRows} ряд(а) кресел`;
    const wallStructName = WALL_STRUCTURES[normalizeWallStructureId(state.structureMaterial || state.wallBase)]?.name || 'Каркас';
    const wallApp = resolveWallAppearance(null, state);
    const wallRalTxt = wallApp.ralInfo ? ` (${wallApp.ralInfo.name}, LRV ${wallApp.lrv}%)` : ' (натур.)';
    el('bomSubtitle').textContent = `${scrFullLbl}${state.baffleWall ? ' • Baffle Wall' : ''} • ${seatsLbl} • Несущие: ${wallStructName} • Отделка: ${wallApp.finish.name}${wallRalTxt} • Пол: ${FLOOR_MATERIALS[state.floorBase].name}`;
    el('bomAtmosSummary').textContent = `${state.atmosLayout} (${chTotal} каналов)`;

    const catApi = window.AcousticCatalog;
    const estimate = catApi
      ? catApi.calculateProjectEstimate(sim, state)
      : { acousticRows: [], baseRows: [], acousticSubtotalRub: 0, baseSubtotalRub: 0, totalRub: 0, costPerSqmRub: 0, hasCustomPrices: false, hasReferencePrices: true };
    state._lastEstimate = estimate;

    const acRows = estimate.acousticRows;
    const baseRows = estimate.baseRows;
    const totalAcousticArea = acRows.reduce((s, r) => s + r.area, 0);
    const totalWeight = acRows.reduce((s, r) => s + r.weight, 0) + baseRows.reduce((s, r) => s + r.weight, 0);
    el('bomTotalArea').textContent = `${totalAcousticArea.toFixed(1)} м² (${sim.coveragePct}%)`;
    el('bomTotalWeight').textContent = `${Math.round(totalWeight)} кг`;

    const fmtRub = v => catApi ? catApi.formatRub(v) : `${Math.round(v)} ₽`;
    if (el('bomTotalCost')) el('bomTotalCost').textContent = fmtRub(estimate.totalRub);
    if (el('topBudgetTotal')) el('topBudgetTotal').textContent = fmtRub(estimate.totalRub);
    if (el('deckBudgetTotal')) el('deckBudgetTotal').textContent = fmtRub(estimate.totalRub);
    if (el('deckBudgetAcoustic')) el('deckBudgetAcoustic').textContent = fmtRub(estimate.acousticSubtotalRub);
    if (el('deckBudgetBase')) el('deckBudgetBase').textContent = fmtRub(estimate.baseSubtotalRub);
    if (el('deckBudgetPerSqm')) el('deckBudgetPerSqm').textContent = fmtRub(estimate.costPerSqmRub);
    if (el('deckBudgetBadge')) {
      el('deckBudgetBadge').textContent = estimate.hasCustomPrices ? 'Смешанные / свои цены' : 'Справочные цены РФ';
    }
    if (el('bomCostBreakdown')) {
      el('bomCostBreakdown').textContent = `Акустика: ${fmtRub(estimate.acousticSubtotalRub)} • Базовая отделка: ${fmtRub(estimate.baseSubtotalRub)} • ${fmtRub(estimate.costPerSqmRub)}/м² пола`;
    }

    const bomSt = el('bomStatus');
    const allOk = rtOk && sim.atmosCompliancePct >= 90;
    bomSt.textContent = allOk ? 'Dolby + RT60 OK' : 'Требует калибровки';
    bomSt.style.color = allOk ? 'var(--accent-success)' : 'var(--accent-warning)';

    const renderBomRow = r => {
      const qtyTxt = r.unitLabel === 'м²' ? `${r.displayQty.toFixed(1)} м²` : `${r.displayQty} ${r.unitLabel}`;
      const priceTag = r.model && !r.model.isReferencePrice ? ' <span title="Цена задана вручную" style="color:var(--accent-primary);">★</span>' : '';
      return `
        <tr>
          <td><strong>${r.name}</strong>${priceTag}<div style="font-size:0.71rem;color:var(--text-muted);">${r.brand || ''}</div></td>
          <td>${r.zone}</td>
          <td>${r.dims}</td>
          <td><strong>${qtyTxt}</strong></td>
          <td>${r.area.toFixed(2)} м²</td>
          <td>${r.weight.toFixed(1)} кг</td>
          <td>${r.mount}</td>
          <td>${fmtRub(r.unitPriceRub)}</td>
          <td><strong>${fmtRub(r.totalRub)}</strong></td>
        </tr>`;
    };

    const htmlParts = [];
    if (acRows.length > 0) {
      htmlParts.push(`<tr class="bom-section-sep"><td colspan="9">1. Акустическая коррекция зала (${fmtRub(estimate.acousticSubtotalRub)})</td></tr>`);
      acRows.forEach(r => htmlParts.push(renderBomRow(r)));
    }
    if (baseRows.length > 0) {
      htmlParts.push(`<tr class="bom-section-sep"><td colspan="9">2. Базовая отделка и звукоизоляция (${fmtRub(estimate.baseSubtotalRub)})</td></tr>`);
      baseRows.forEach(r => htmlParts.push(renderBomRow(r)));
    }
    if (htmlParts.length > 0) {
      htmlParts.push(`
        <tr class="bom-total-row">
          <td colspan="4">ИТОГО СМЕТА ПРОЕКТА (${estimate.hasCustomPrices ? 'с учётом ваших цен ★' : 'справочно по РФ'})</td>
          <td>${totalAcousticArea.toFixed(1)} м² акус.</td>
          <td>${Math.round(totalWeight)} кг</td>
          <td>${fmtRub(estimate.costPerSqmRub)} / м² пола</td>
          <td>—</td>
          <td style="color:var(--accent-primary);font-size:0.95rem;">${fmtRub(estimate.totalRub)}</td>
        </tr>`);
    }

    el('bomTableBody').innerHTML = htmlParts.length === 0
      ? `<tr><td colspan="9" style="text-align:center; color: var(--text-muted); padding: 1.4rem;">Материалы не выбраны — используйте вкладку «Материалы», «Каталог ₽» или «Авто-подбор».</td></tr>`
      : htmlParts.join('');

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
    const geom = sim.geom || getActiveRoomGeometry(cfg);
    const isPoly = cfg.roomShapeMode === 'polygon' && geom.isPoly;
    const Lmm = Math.round((isPoly ? geom.bounds.L : cfg.L) * 1000);
    const Wmm = Math.round((isPoly ? geom.bounds.W : cfg.W) * 1000);
    const Hmm = Math.round(cfg.H * 1000);
    const hx = isPoly ? -geom.bounds.minX : cfg.L / 2;
    const hz = isPoly ? -geom.bounds.minZ : cfg.W / 2;
    const hy = cfg.H / 2;

    const counters = { left: 0, right: 0, front: 0, rear: 0, ceiling: 0, corner: 0 };
    const wallOrder = { ceiling: 1, front: 2, left: 3, right: 4, rear: 5, corner: 6 };

    const raw = (sim.panels3D || []).map(p => {
      const fromFront = Math.round((p.center[0] + hx) * 1000);
      const fromLeft = Math.round((p.center[2] + hz) * 1000);
      const fromFloor = Math.round((p.center[1] + hy) * 1000);
      const wMm = Math.round(p.w * 1000);
      const hMm = Math.round(p.h * 1000);

      if (isPoly && p.kind !== 'basstrap' && p.wall !== 'ceiling') {
        const wIdx = Number.isInteger(p.wallIndex) ? p.wallIndex : 0;
        const wObj = geom.walls[wIdx] || geom.walls[0];
        const fromEdge = Math.round(((p.center[0] - wObj.p0.x) * wObj.tangent.x + (p.center[2] - wObj.p0.z) * wObj.tangent.z) * 1000);
        const isDiffuser = p.kind === 'diffuser';
        const halfW = wMm / 2, halfH = hMm / 2;
        const bot = fromFloor - halfH, top = fromFloor + halfH;
        const ax = Math.max(100, Math.round(wMm * 0.30));
        const ay = hMm >= 1000 ? 150 : 100;
        const anchors = isDiffuser
          ? [{ h: fromEdge - 200, v: top - 100 }, { h: fromEdge + 200, v: top - 100 }]
          : [
              { h: fromEdge - ax, v: top - ay }, { h: fromEdge + ax, v: top - ay },
              { h: fromEdge - ax, v: bot + ay }, { h: fromEdge + ax, v: bot + ay }
            ];
        return {
          surface: `wall_${wIdx}`,
          wallIndex: wIdx,
          surfaceName: `Стена #${wIdx + 1}${wObj.isScreenWall ? ' (Экран)' : ''}`,
          sortA: 10000 + wIdx * 10000 + fromEdge,
          sortB: fromFloor,
          kind: p.kind,
          productName: p.modelName
            ? `${p.modelName.split('(')[0].trim()} (${wMm}×${hMm}×${p.thicknessMm || 50})`
            : (isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`),
          wMm, hMm,
          hCenter: fromEdge,
          hMin: fromEdge - halfW,
          hMax: fromEdge + halfW,
          hRefLabel: 'от лев. края стены',
          vCenter: fromFloor,
          vMin: bot,
          vMax: top,
          horizText: `От лев. края стены #${wIdx + 1}: ${fromEdge} мм (края ${fromEdge - halfW}–${fromEdge + halfW})`,
          vertText: `От пола: низ ${bot} / центр ${fromFloor} / верх ${top}`,
          mountText: isDiffuser
            ? `Силовая рейка (2 дюбеля): U = ${fromEdge - 200} / ${fromEdge + 200} мм; H = ${top - 100} мм`
            : `4 анкера (Z-планки): U = ${fromEdge - ax} / ${fromEdge + ax} мм; H = ${bot + ay} / ${top - ay} мм`,
          anchors
        };
      }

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
          productName: p.modelName
            ? `${p.modelName.split('(')[0].trim()} (${wMm}×${hMm}×${p.thicknessMm || 50})`
            : (isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`),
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
          productName: p.modelName
            ? `${p.modelName.split('(')[0].trim()} (${wMm}×${hMm}×${p.thicknessMm || 50})`
            : (isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`),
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
          productName: p.modelName
            ? `${p.modelName.split('(')[0].trim()} (${wMm}×${hMm}×${p.thicknessMm || 50})`
            : (isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `${ACOUSTIC_PRODUCTS[cfg.wallType].name.split(' ')[0]} ${wMm}×${hMm}`),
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
          productName: p.modelName
            ? `${p.modelName.split('(')[0].trim()} (${wMm}×${hMm}×${p.thicknessMm || 60})`
            : (isDiffuser ? `Диффузор QRD ${wMm}×${hMm}` : `Облако ${wMm}×${hMm}`),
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

      const bot = Math.max(0, fromFloor - Math.round(hMm / 2));
      const top = Math.min(Hmm, fromFloor + Math.round(hMm / 2));
      if (isPoly) {
        const wPrev = Number.isInteger(p.prevWallIndex) ? p.prevWallIndex + 1 : '?';
        const wNext = Number.isInteger(p.nextWallIndex) ? p.nextWallIndex + 1 : '?';
        return {
          surface: 'corner',
          surfaceName: `Угол (Стены #${wPrev} / #${wNext})`,
          sortA: 50000 + (p.nextWallIndex || 0) * 1000,
          sortB: fromFloor,
          kind: 'basstrap',
          productName: `НЧ-ловушка 450×450×${hMm}`,
          wMm: 450,
          hMm,
          prevWallIndex: p.prevWallIndex,
          nextWallIndex: p.nextWallIndex,
          vMin: bot,
          vMax: top,
          horizText: `Стык стен #${wPrev} и #${wNext} (плечо 450 мм); центр X = ${Math.round(p.center[0] * 1000)} мм, Z = ${Math.round(p.center[2] * 1000)} мм`,
          vertText: `От пола: низ ${bot} / верх ${top} мм`,
          mountText: `4 угловых зажима в стык стен на H = ${bot + (hMm < 900 ? 120 : 160)} мм и ${top - (hMm < 900 ? 120 : 160)} мм`,
          anchors: []
        };
      }
      const isFront = p.center[0] < 0;
      const isLeft = p.center[2] < 0;
      const cornerName = `${isFront ? 'Передний' : 'Тыльный'} ${isLeft ? 'левый' : 'правый'} угол`;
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

    raw.sort((a, b) => ((wallOrder[a.surface] || 3) - (wallOrder[b.surface] || 3)) || (a.sortA - b.sortA) || (a.sortB - b.sortB));

    const prefixCounters = {};
    const prefixMap = { left: 'W-L', right: 'W-R', front: 'W-F', rear: 'W-B', ceiling: 'C-', corner: 'BT-' };
    const diffPrefixMap = { left: 'D-L', right: 'D-R', front: 'D-F', rear: 'D-B', ceiling: 'D-C' };
    raw.forEach(item => {
      const prefix = item.kind === 'diffuser'
        ? (diffPrefixMap[item.surface] || (Number.isInteger(item.wallIndex) ? `D${item.wallIndex + 1}-` : 'D-'))
        : (prefixMap[item.surface] || (Number.isInteger(item.wallIndex) ? `W${item.wallIndex + 1}-` : 'W-'));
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
    if (!grid || !sim) return;

    const geom = sim.geom || getActiveRoomGeometry(cfg);
    const isPoly = cfg.roomShapeMode === 'polygon' && geom.isPoly;
    const Lmm = Math.round((isPoly ? geom.bounds.L : cfg.L) * 1000);
    const Wmm = Math.round((isPoly ? geom.bounds.W : cfg.W) * 1000);
    const Hmm = Math.round(cfg.H * 1000);
    const hx = isPoly ? -geom.bounds.minX : cfg.L / 2;
    const hz = isPoly ? -geom.bounds.minZ : cfg.W / 2;
    const hy = cfg.H / 2;

    const spkSource = cfg.speakers || state.speakers || {};
    const mlpSource = cfg.mlp || state.mlp;

    const { scrW: _scrWm, scrH: _scrHm, scrY: _scrYm, isTv: _isTvBp } = getScreenDimensions(cfg);
    const scrWmm = Math.round(_scrWm * 1000);
    const scrHmm = Math.round(_scrHm * 1000);
    const spkC = spkSource.C;
    const desiredScrZ = spkC ? (mlpSource.z * 0.65 + spkC.z * 0.35) : mlpSource.z;
    const maxScrOff = Math.max(0, hz - 0.25 - scrWmm / 2000);
    const scrCenterZmm = Math.round((Math.max(-maxScrOff, Math.min(maxScrOff, desiredScrZ)) + hz) * 1000);
    const scrBottomMm = Math.round((_scrYm + hy) * 1000 - scrHmm / 2);
    const bpScrName = _isTvBp ? `ТВ ${cfg.screenDiag}"` : `ЭКРАН ${cfg.screenDiag}"`;

    const spkMarkers = Object.values(spkSource).map(s => ({
      id: s.id,
      role: DOLBY_SPECS[s.id]?.role || 'bed',
      xM: s.x,
      zM: s.z,
      xMm: Math.round((s.x + hx) * 1000),
      zMm: Math.round((s.z + hz) * 1000),
      yMm: Math.round((s.y + hy) * 1000)
    }));
    const mlpMm = {
      xM: mlpSource.x,
      zM: mlpSource.z,
      xMm: Math.round((mlpSource.x + hx) * 1000),
      zMm: Math.round((mlpSource.z + hz) * 1000),
      yMm: Math.round((mlpSource.y + hy) * 1000)
    };

    const escXml = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

    const makeAnchorCross = (cx, cy, r = 3.2) => `
      <g stroke="var(--bp-anchor)" stroke-width="${r < 2.5 ? '1.0' : '1.3'}">
        <line x1="${(cx - r).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + r).toFixed(1)}" y2="${cy.toFixed(1)}"/>
        <line x1="${cx.toFixed(1)}" y1="${(cy - r).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r).toFixed(1)}"/>
      </g>`;

    const createSvgLabelPlacer = (baseW, baseH) => {
      const placedBoxes = [];
      const bounds = { minX: 0, minY: 0, maxX: baseW, maxY: baseH };

      const expand = (x0, y0, x1, y1) => {
        if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return;
        const a = Math.min(x0, x1), b = Math.max(x0, x1);
        const c = Math.min(y0, y1), d = Math.max(y0, y1);
        if (a < bounds.minX) bounds.minX = a;
        if (b > bounds.maxX) bounds.maxX = b;
        if (c < bounds.minY) bounds.minY = c;
        if (d > bounds.maxY) bounds.maxY = d;
      };

      const estimateSize = (text, fontSize) => {
        const str = String(text ?? '');
        const upperCount = (str.match(/[А-ЯЁA-Z]/g) || []).length;
        const narrowCount = (str.match(/[0-9.,:;()\-°×\/ ]/g) || []).length;
        const otherCount = Math.max(0, str.length - upperCount - narrowCount);
        const w = Math.max(8, upperCount * fontSize * 0.72 + narrowCount * fontSize * 0.50 + otherCount * fontSize * 0.60 + 4);
        const h = fontSize * 1.25;
        return { w, h };
      };

      const estimateBox = (x, y, text, fontSize, anchor, rotateDeg, dominantBaseline = 'auto') => {
        const { w: rawW, h: rawH } = estimateSize(text, fontSize);
        if (rotateDeg) {
          const rad = (Math.abs(rotateDeg) * Math.PI) / 180;
          const rw = rawW * Math.abs(Math.cos(rad)) + rawH * Math.abs(Math.sin(rad));
          const rh = rawW * Math.abs(Math.sin(rad)) + rawH * Math.abs(Math.cos(rad));
          const cx = anchor === 'start' ? x + rw * 0.5 : (anchor === 'end' ? x - rw * 0.5 : x);
          const cy = dominantBaseline === 'central' ? y : y - rawH * 0.3;
          return { x0: cx - rw * 0.5, y0: cy - rh * 0.5, x1: cx + rw * 0.5, y1: cy + rh * 0.5 };
        }
        const x0 = anchor === 'start' ? x : (anchor === 'end' ? x - rawW : x - rawW * 0.5);
        const x1 = x0 + rawW;
        const y0 = dominantBaseline === 'central' ? y - rawH * 0.5 : y - fontSize * 0.92;
        const y1 = dominantBaseline === 'central' ? y + rawH * 0.5 : y + fontSize * 0.28;
        return { x0, y0, x1, y1 };
      };

      const overlapArea = (b1, b2, pad = 2) => {
        const ox = Math.min(b1.x1 + pad, b2.x1 + pad) - Math.max(b1.x0 - pad, b2.x0 - pad);
        const oy = Math.min(b1.y1 + pad, b2.y1 + pad) - Math.max(b1.y0 - pad, b2.y0 - pad);
        return (ox > 0 && oy > 0) ? ox * oy : 0;
      };

      const reserve = (x0, y0, x1, y1) => {
        const box = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
        placedBoxes.push(box);
        expand(box.x0, box.y0, box.x1, box.y1);
      };

      const place = ({
        x, y, text, fontSize = 8.5, minFontSize = 6.5, fontWeight = '700',
        fill = 'var(--bp-dim)', anchor = 'middle', rotateDeg = 0,
        dominantBaseline = 'auto', stepY = 11, preferDir = -1,
        maxRings = 5, allowSideShift = true, leader = false,
        leaderColor = null, pad = 2
      }) => {
        const cleanText = String(text ?? '');
        if (!cleanText) return { svg: '', x, y, box: { x0: x, y0: y, x1: x, y1: y } };

        const candidates = [{ dx: 0, dy: 0, fs: fontSize }];
        for (let r = 1; r <= maxRings; r++) {
          candidates.push({ dx: 0, dy: preferDir * r * stepY, fs: fontSize });
          candidates.push({ dx: 0, dy: -preferDir * r * stepY, fs: fontSize });
        }
        if (allowSideShift) {
          const sideX = anchor === 'start' ? [18, 34] : (anchor === 'end' ? [-18, -34] : [18, -18, 34, -34]);
          sideX.forEach(sx => {
            candidates.push({ dx: sx, dy: 0, fs: fontSize });
            candidates.push({ dx: sx, dy: preferDir * stepY, fs: fontSize });
            candidates.push({ dx: sx, dy: -preferDir * stepY, fs: fontSize });
          });
        }
        if (minFontSize < fontSize) {
          const smallFs = Math.max(minFontSize, fontSize - 1.5);
          candidates.push({ dx: 0, dy: 0, fs: smallFs });
          for (let r = 1; r <= 3; r++) {
            candidates.push({ dx: 0, dy: preferDir * r * (stepY - 1.5), fs: smallFs });
            candidates.push({ dx: 0, dy: -preferDir * r * (stepY - 1.5), fs: smallFs });
          }
        }

        let best = null;
        let bestPenalty = Infinity;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          const cx = x + c.dx;
          const cy = y + c.dy;
          const box = estimateBox(cx, cy, cleanText, c.fs, anchor, rotateDeg, dominantBaseline);
          let pen = 0;
          for (let j = 0; j < placedBoxes.length; j++) {
            pen += overlapArea(box, placedBoxes[j], pad);
          }
          if (pen === 0) {
            best = { cx, cy, fs: c.fs, box };
            break;
          }
          const weighted = pen * 10 + Math.hypot(c.dx, c.dy) * 0.2;
          if (weighted < bestPenalty) {
            bestPenalty = weighted;
            best = { cx, cy, fs: c.fs, box };
          }
        }

        placedBoxes.push(best.box);
        expand(best.box.x0, best.box.y0, best.box.x1, best.box.y1);

        let svg = '';
        const shiftDist = Math.hypot(best.cx - x, best.cy - y);
        if (leader && shiftDist > 7.5) {
          const lx = best.cx;
          const ly = dominantBaseline === 'central' ? best.cy : (best.cy - best.fs * 0.3);
          svg += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${leaderColor || fill}" stroke-width="0.75" stroke-dasharray="2,2" opacity="0.8"/>`;
        }
        const rotAttr = rotateDeg ? ` transform="rotate(${rotateDeg.toFixed(1)} ${best.cx.toFixed(1)} ${best.cy.toFixed(1)})"` : '';
        const baseAttr = dominantBaseline !== 'auto' ? ` dominant-baseline="${dominantBaseline}"` : '';
        svg += `<text x="${best.cx.toFixed(1)}" y="${best.cy.toFixed(1)}" fill="${fill}" font-size="${best.fs.toFixed(1)}" font-weight="${fontWeight}" text-anchor="${anchor}"${baseAttr}${rotAttr}>${escXml(cleanText)}</text>`;
        return { svg, x: best.cx, y: best.cy, box: best.box };
      };

      const toViewBox = (pad = 16) => {
        const x = bounds.minX - pad;
        const y = bounds.minY - pad;
        const w = (bounds.maxX - bounds.minX) + pad * 2;
        const h = (bounds.maxY - bounds.minY) + pad * 2;
        return `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
      };

      return { estimateSize, estimateBox, reserve, place, expand, toViewBox };
    };

    const makeDimLine = (x1, y1, x2, y2, label, tx, ty, rotateDeg = 0, placer = null, opts = {}) => {
      if (placer) {
        placer.expand(Math.min(x1, x2) - 4, Math.min(y1, y2) - 4, Math.max(x1, x2) + 4, Math.max(y1, y2) + 4);
      }
      const lineSvg = `
      <g stroke="var(--bp-dim)" stroke-width="0.9">
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>
        <line x1="${(x1 - 3).toFixed(1)}" y1="${(y1 + 3).toFixed(1)}" x2="${(x1 + 3).toFixed(1)}" y2="${(y1 - 3).toFixed(1)}" stroke-width="1.3"/>
        <line x1="${(x2 - 3).toFixed(1)}" y1="${(y2 + 3).toFixed(1)}" x2="${(x2 + 3).toFixed(1)}" y2="${(y2 - 3).toFixed(1)}" stroke-width="1.3"/>
      </g>`;
      if (placer) {
        const lblRes = placer.place({
          x: tx, y: ty, text: label,
          fontSize: opts.fontSize || 9.2,
          minFontSize: 7.2,
          fontWeight: '700',
          fill: 'var(--bp-dim)',
          anchor: 'middle',
          rotateDeg,
          dominantBaseline: opts.dominantBaseline || 'auto',
          preferDir: opts.preferDir ?? -1,
          allowSideShift: opts.allowSideShift ?? false,
          maxRings: opts.maxRings ?? 2,
          leader: false
        });
        return lineSvg + lblRes.svg;
      }
      return lineSvg + `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="var(--bp-dim)" font-size="9.5" font-weight="700" text-anchor="middle" ${rotateDeg ? `transform="rotate(${rotateDeg} ${tx.toFixed(1)} ${ty.toFixed(1)})"` : ''}>${escXml(label)}</text>`;
    };

    const allocateTicks = (entries, toPx, tierOffsets, minGapPx, clusterTolMm = 20) => {
      const sortedByVal = [...entries].sort((a, b) => a.val - b.val);
      const deduped = [];
      for (const item of sortedByVal) {
        const prev = deduped[deduped.length - 1];
        if (!prev || Math.abs(item.val - prev.val) > clusterTolMm) {
          deduped.push({ ...item, px: toPx(item.val) });
        }
      }
      deduped.sort((a, b) => a.px - b.px);

      const dynOffsets = [...tierOffsets];
      const tierLastPx = dynOffsets.map(() => -Infinity);
      const tierStep = dynOffsets.length >= 2
        ? Math.max(12, dynOffsets[1] - dynOffsets[0])
        : 14;

      const placed = [];
      for (const item of deduped) {
        let assigned = false;
        for (let t = 0; t < dynOffsets.length; t++) {
          if (item.px - tierLastPx[t] >= minGapPx) {
            tierLastPx[t] = item.px;
            placed.push({ ...item, offset: dynOffsets[t] });
            assigned = true;
            break;
          }
        }
        if (!assigned) {
          const nextOff = (dynOffsets[dynOffsets.length - 1] ?? 12) + tierStep;
          dynOffsets.push(nextOff);
          tierLastPx.push(item.px);
          placed.push({ ...item, offset: nextOff });
        }
      }
      return placed;
    };

    const drawRectBoxLabels = (x, y, w, h, idText, line2Text, placer = null, strokeVar = 'var(--bp-text)', leader = true) => {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const minSide = Math.min(w, h);
      if (w >= 48 && h >= 30) {
        if (placer) {
          const r1 = placer.place({ x: cx, y: cy - 2, text: idText, fontSize: 9.8, minFontSize: 7.5, fontWeight: '800', fill: 'var(--bp-text)', maxRings: 2, allowSideShift: false });
          const r2 = placer.place({ x: cx, y: cy + 10, text: line2Text, fontSize: 7.3, minFontSize: 6.2, fontWeight: '600', fill: 'var(--bp-dim)', maxRings: 2, allowSideShift: false });
          return r1.svg + r2.svg;
        }
        return `
          <text x="${cx.toFixed(1)}" y="${(cy - 2).toFixed(1)}" fill="var(--bp-text)" font-size="10" font-weight="800" text-anchor="middle">${escXml(idText)}</text>
          <text x="${cx.toFixed(1)}" y="${(cy + 10).toFixed(1)}" fill="var(--bp-dim)" font-size="7.5" font-weight="600" text-anchor="middle">${escXml(line2Text)}</text>`;
      }
      if (minSide >= 16 && w >= 22) {
        const fs = minSide >= 24 ? 8.8 : 7.2;
        if (placer) {
          return placer.place({ x: cx, y: cy + fs * 0.34, text: idText, fontSize: fs, minFontSize: 6.0, fontWeight: '800', fill: 'var(--bp-text)', maxRings: 3, leader, leaderColor: strokeVar }).svg;
        }
        return `<text x="${cx.toFixed(1)}" y="${(cy + fs * 0.35).toFixed(1)}" fill="var(--bp-text)" font-size="${fs}" font-weight="800" text-anchor="middle">${escXml(idText)}</text>`;
      }
      if (placer) {
        return placer.place({ x: cx, y: cy - h * 0.5 - 4, text: idText, fontSize: 7.2, minFontSize: 6.0, fontWeight: '800', fill: strokeVar, maxRings: 4, leader: true, leaderColor: strokeVar }).svg;
      }
      return `<text x="${cx.toFixed(1)}" y="${(cy + 2).toFixed(1)}" fill="var(--bp-text)" font-size="5.5" font-weight="800" text-anchor="middle">${escXml(idText)}</text>`;
    };

    const distToNearestWallMm = (xM, zM, wallList) => {
      let best = Infinity;
      for (let i = 0; i < wallList.length; i++) {
        const hit = closestPointOnSegmentXZ(xM, zM, wallList[i].p0, wallList[i].p1);
        if (hit.dist < best) best = hit.dist;
      }
      return Number.isFinite(best) ? Math.round(best * 1000) : 0;
    };

    const drawCloudPlacementsAndDimensions = ({ items, tx, ty, sc, wallList, placer }) => {
      let out = '';
      items.forEach(c => {
        const x = tx(c.zMin), y = ty(c.xMin), w = c.hMm * sc, h = c.wMm * sc;
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const isDiff = c.kind === 'diffuser';
        const fillVar = isDiff ? 'var(--bp-diff-fill)' : 'var(--bp-cloud-fill)';
        const strokeVar = isDiff ? 'var(--bp-diff-stroke)' : 'var(--bp-cloud-stroke)';

        out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fillVar}" stroke="${strokeVar}" stroke-width="1.4"/>`;
        if (Math.min(w, h) >= 22) {
          const crossR = Math.min(3.2, Math.max(2.0, Math.min(w, h) * 0.11));
          c.anchors.forEach(a => { out += makeAnchorCross(tx(a.h), ty(a.v), crossR); });
        }

        const dimTxt = `${c.wMm}×${c.hMm}${!isDiff ? ` (−${c.dropMm})` : ''}`;
        out += drawRectBoxLabels(x, y, w, h, c.id, dimTxt, placer, strokeVar, true);

        const baseMinX = isPoly ? geom.bounds.minX : -cfg.L / 2;
        const baseMinZ = isPoly ? geom.bounds.minZ : -cfg.W / 2;
        const cXM = (c.xCenter / 1000) + baseMinX;
        const cZM = (c.zCenter / 1000) + baseMinZ;
        let bestWallHit = null;
        for (let wi = 0; wi < wallList.length; wi++) {
          const hit = closestPointOnSegmentXZ(cXM, cZM, wallList[wi].p0, wallList[wi].p1);
          if (!bestWallHit || hit.dist < bestWallHit.dist) {
            bestWallHit = { ...hit, wall: wallList[wi] };
          }
        }
        if (bestWallHit) {
          const wxPx = tx((bestWallHit.z - baseMinZ) * 1000);
          const wyPx = ty((bestWallHit.x - baseMinX) * 1000);
          const dx = wxPx - cx, dy = wyPx - cy;
          const tEdgeX = Math.abs(dx) > 1e-4 ? (w * 0.5) / Math.abs(dx) : Infinity;
          const tEdgeY = Math.abs(dy) > 1e-4 ? (h * 0.5) / Math.abs(dy) : Infinity;
          const tEdge = Math.min(1, tEdgeX, tEdgeY);
          const ex = cx + dx * tEdge;
          const ey = cy + dy * tEdge;
          const edgeDistPx = Math.hypot(wxPx - ex, wyPx - ey);
          const gapMm = Math.max(0, Math.round(edgeDistPx / sc));
          if (edgeDistPx >= 12 && gapMm >= 40) {
            out += `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${wxPx.toFixed(1)}" y2="${wyPx.toFixed(1)}" stroke="${strokeVar}" stroke-width="0.8" stroke-dasharray="3,2" opacity="0.72"/>`;
            out += placer.place({
              x: (ex + wxPx) * 0.5, y: (ey + wyPx) * 0.5, text: `${gapMm}`,
              fontSize: 7.4, minFontSize: 6.2, fontWeight: '700',
              fill: strokeVar, dominantBaseline: 'central',
              maxRings: 3, leader: false, allowSideShift: true
            }).svg;
          }
        }
      });

      const cloudOnly = items.filter(c => c.kind === 'cloud');
      for (let i = 0; i < cloudOnly.length; i++) {
        for (let j = i + 1; j < cloudOnly.length; j++) {
          const a = cloudOnly[i], b = cloudOnly[j];
          const sameRow = Math.abs(a.xCenter - b.xCenter) <= 180;
          const sameCol = Math.abs(a.zCenter - b.zCenter) <= 180;
          if (sameRow) {
            const left = a.zCenter < b.zCenter ? a : b;
            const right = a.zCenter < b.zCenter ? b : a;
            const gapMm = Math.round(right.zMin - left.zMax);
            if (gapMm >= 25 && gapMm <= 1600) {
              const gx1 = tx(left.zMax), gx2 = tx(right.zMin);
              const gy = ty((left.xCenter + right.xCenter) * 0.5);
              out += `<line x1="${gx1.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${gx2.toFixed(1)}" y2="${gy.toFixed(1)}" stroke="var(--bp-cloud-stroke)" stroke-width="0.9" stroke-dasharray="2,2"/>`;
              out += placer.place({
                x: (gx1 + gx2) * 0.5, y: gy - 5, text: `↔${gapMm}`,
                fontSize: 7.2, minFontSize: 6.0, fontWeight: '700',
                fill: 'var(--bp-cloud-stroke)', maxRings: 3, leader: true
              }).svg;
            }
          } else if (sameCol) {
            const top = a.xCenter < b.xCenter ? a : b;
            const bot = a.xCenter < b.xCenter ? b : a;
            const gapMm = Math.round(bot.xMin - top.xMax);
            if (gapMm >= 25 && gapMm <= 1600) {
              const gx = tx((top.zCenter + bot.zCenter) * 0.5);
              const gy1 = ty(top.xMax), gy2 = ty(bot.xMin);
              out += `<line x1="${gx.toFixed(1)}" y1="${gy1.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${gy2.toFixed(1)}" stroke="var(--bp-cloud-stroke)" stroke-width="0.9" stroke-dasharray="2,2"/>`;
              out += placer.place({
                x: gx, y: (gy1 + gy2) * 0.5, text: `↕${gapMm}`,
                fontSize: 7.2, minFontSize: 6.0, fontWeight: '700',
                fill: 'var(--bp-cloud-stroke)', dominantBaseline: 'central', maxRings: 3, leader: true
              }).svg;
            }
          }
        }
      }
      return out;
    };

    // 1. ПЛАН ПОТОЛКА ДЛЯ ПРЯМОУГОЛЬНОЙ КОМНАТЫ (Экран сверху, Тыл снизу)
    const buildCeilingSvg = () => {
      const VW = 820, VH = 500, padL = 136, padR = 72, padT = 104, padB = 56;
      const sc = Math.min((VW - padL - padR) / Wmm, (VH - padT - padB) / Lmm);
      const bw = Wmm * sc, bh = Lmm * sc;
      const ox = padL + (VW - padL - padR - bw) / 2;
      const oy = padT + (VH - padT - padB - bh) / 2;
      const tx = zMm => ox + zMm * sc;
      const ty = xMm => oy + xMm * sc;
      const placer = createSvgLabelPlacer(VW, VH);

      const clouds = schedule.filter(i => i.surface === 'ceiling');
      const traps = schedule.filter(i => i.surface === 'corner');

      let inner = '';
      for (let m = 1000; m < Wmm; m += 1000) inner += `<line x1="${tx(m).toFixed(1)}" y1="${oy.toFixed(1)}" x2="${tx(m).toFixed(1)}" y2="${(oy + bh).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;
      for (let m = 1000; m < Lmm; m += 1000) inner += `<line x1="${ox.toFixed(1)}" y1="${ty(m).toFixed(1)}" x2="${(ox + bw).toFixed(1)}" y2="${ty(m).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;

      inner += `<rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="none" stroke="var(--bp-wall)" stroke-width="2"/>`;
      const sx1 = tx(scrCenterZmm - scrWmm / 2), sw = scrWmm * sc;
      const bpScrStrokeTop = _isTvBp ? '#64748B' : 'var(--bp-screen-stroke)';
      inner += `<rect x="${sx1.toFixed(1)}" y="${(oy + 2).toFixed(1)}" width="${sw.toFixed(1)}" height="6" fill="${bpScrStrokeTop}" rx="2"/>`;
      inner += placer.place({ x: sx1 + sw / 2, y: oy + 19, text: `${bpScrName} (ФРОНТ = 0 мм)`, fontSize: 9.2, fontWeight: '700', fill: bpScrStrokeTop, preferDir: 1, maxRings: 2 }).svg;
      inner += placer.place({ x: ox + bw / 2, y: oy + bh + 15, text: `ТЫЛ (X = ${Lmm} мм) • Высота H = ${Hmm} мм`, fontSize: 9.2, fontWeight: '700', fill: 'var(--bp-dim)', preferDir: 1, maxRings: 2 }).svg;

      traps.forEach(tr => {
        const leg = 450 * sc;
        const cx = tr.isLeft ? ox : ox + bw;
        const cy = tr.isFront ? oy : oy + bh;
        const dx = tr.isLeft ? leg : -leg;
        const dy = tr.isFront ? leg : -leg;
        inner += `<polygon points="${cx.toFixed(1)},${cy.toFixed(1)} ${(cx + dx).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + dy).toFixed(1)}" fill="var(--bp-trap-fill)" stroke="var(--bp-trap-stroke)" stroke-width="1.3"/>`;
      });

      const zTickMap = new Map();
      const xTickMap = new Map();
      clouds.forEach(c => {
        const strokeVar = c.kind === 'diffuser' ? 'var(--bp-diff-stroke)' : 'var(--bp-cloud-stroke)';
        if (!zTickMap.has(c.zCenter)) zTickMap.set(c.zCenter, strokeVar);
        if (!xTickMap.has(c.xCenter)) xTickMap.set(c.xCenter, strokeVar);
      });

      inner += drawCloudPlacementsAndDimensions({ items: clouds, tx, ty, sc, wallList: geom.walls, placer });

      const zEntries = Array.from(zTickMap, ([val, color]) => ({ val, color }));
      const placedZTicks = allocateTicks(zEntries, tx, [14, 30, 46], 28, 25);
      let maxZTier = 0;
      placedZTicks.forEach(t => {
        if (t.offset > maxZTier) maxZTier = t.offset;
        const yTier = oy - t.offset;
        inner += `<line x1="${t.px.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${t.px.toFixed(1)}" y2="${yTier.toFixed(1)}" stroke="${t.color}" stroke-width="0.85" stroke-dasharray="2,2"/>`;
        inner += placer.place({ x: t.px, y: yTier - 2.5, text: String(t.val), fontSize: 8.2, fontWeight: '700', fill: t.color, preferDir: -1, allowSideShift: false, maxRings: 2 }).svg;
      });

      const xEntries = Array.from(xTickMap, ([val, color]) => ({ val, color }));
      const placedXTicks = allocateTicks(xEntries, ty, [10, 42, 74], 12, 25);
      let maxXTier = 0;
      placedXTicks.forEach(t => {
        if (t.offset > maxXTier) maxXTier = t.offset;
        const xTier = ox - t.offset;
        inner += `<line x1="${ox.toFixed(1)}" y1="${t.px.toFixed(1)}" x2="${xTier.toFixed(1)}" y2="${t.px.toFixed(1)}" stroke="${t.color}" stroke-width="0.85" stroke-dasharray="2,2"/>`;
        inner += placer.place({ x: xTier - 2, y: t.px + 3, text: String(t.val), fontSize: 8.2, fontWeight: '700', fill: t.color, anchor: 'end', allowSideShift: false, maxRings: 2 }).svg;
      });

      const dimTopY = oy - Math.max(66, maxZTier + 22);
      const dimLeftX = ox - Math.max(98, maxXTier + 32);
      inner += makeDimLine(ox, dimTopY, ox + bw, dimTopY, `Ширина зала W = ${Wmm} мм (ось Z, мм)`, ox + bw / 2, dimTopY - 6, 0, placer);
      inner += makeDimLine(dimLeftX, oy, dimLeftX, oy + bh, `Длина зала L = ${Lmm} мм (ось X, мм)`, dimLeftX - 8, oy + bh / 2, -90, placer);

      (sim.openings || []).forEach(op => {
        const halfW = op.width * 500 * sc;
        const isCurtain = op.subtype === 'window_curtain';
        if (op.wall === 'left' || op.wall === 'right') {
          const xWall = op.wall === 'left' ? ox : (ox + bw);
          const cy = ty((op.center[0] + hx) * 1000);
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
            placer.expand(Math.min(xWall, xWall + swDir * dLen), yHinge, Math.max(xWall, xWall + swDir * dLen), yHinge + dLen);
          }
        } else {
          const yWall = op.wall === 'front' ? oy : (oy + bh);
          const cx = tx((op.center[2] + hz) * 1000);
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
            placer.expand(xHinge, Math.min(yWall, yWall + swDir * dLen), xHinge + dLen, Math.max(yWall, yWall + swDir * dLen));
          }
        }
      });

      spkMarkers.filter(s => s.role === 'height').forEach(s => {
        const sx = tx(s.zMm), sy = ty(s.xMm);
        inner += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5" fill="none" stroke="var(--bp-trap-stroke)" stroke-width="1.5"/>`;
        inner += placer.place({ x: sx, y: sy - 8, text: `${s.id} (${s.zMm}×${s.xMm})`, fontSize: 8.0, minFontSize: 6.5, fontWeight: '700', fill: 'var(--bp-trap-stroke)', leader: true }).svg;
      });
      const mxPx = tx(mlpMm.zMm), myPx = ty(mlpMm.xMm);
      inner += `<circle cx="${mxPx.toFixed(1)}" cy="${myPx.toFixed(1)}" r="6" fill="none" stroke="var(--bp-cloud-stroke)" stroke-width="1.6" stroke-dasharray="2,2"/>`;
      inner += placer.place({ x: mxPx, y: myPx + 16, text: `MLP (${mlpMm.zMm}×${mlpMm.xMm})`, fontSize: 8.2, minFontSize: 6.8, fontWeight: '800', fill: 'var(--bp-cloud-stroke)', preferDir: 1, leader: true }).svg;

      const cloudItems = clouds.filter(c => c.kind === 'cloud');
      const cloudCount = cloudItems.length;
      const hasCompactClouds = cloudItems.some(c => c.wMm !== c.hMm || c.wMm < 1200);
      const ceilQrdCount = clouds.filter(c => c.kind === 'diffuser').length;
      const vb = placer.toViewBox(18);
      return `
        <article class="blueprint-card blueprint-card--wide">
          <div class="blueprint-title-row">
            <strong>Лист 1. План потолка (вид сверху) — облака, QRD и каналы Atmos</strong>
            <span>${cloudCount} облак(а) ${hasCompactClouds ? '(адапт. размеры)' : '1200×1200 мм'}${ceilQrdCount ? ` + ${ceilQrdCount} QRD 600×600 мм` : ''} • Отступ −180 мм • H = ${Hmm} мм</span>
          </div>
          <svg class="blueprint-svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${inner}</svg>
        </article>`;
    };

    // 2. УНИВЕРСАЛЬНАЯ РАЗВЁРТКА СТЕНЫ (с защитой от наложения на узких стенах и динамическим viewBox)
    const buildWallElevationSvg = ({ sheetTitle, sheetSub, surfaceKey, spanMm, flipX, leftEdgeLbl, rightEdgeLbl, drawExtras }) => {
      const VW = 760, VH = 380, padL = 96, padR = 54, padT = 82, padB = 58;
      const sc = Math.min((VW - padL - padR) / spanMm, (VH - padT - padB) / Hmm);
      const bw = spanMm * sc, bh = Hmm * sc;
      const ox = padL + (VW - padL - padR - bw) / 2;
      const oy = padT + (VH - padT - padB - bh) / 2;

      const tx = hMm => ox + (flipX ? (spanMm - hMm) : hMm) * sc;
      const ty = vMm => oy + bh - vMm * sc;
      const placer = createSvgLabelPlacer(VW, VH);

      const items = schedule.filter(i => i.surface === surfaceKey);
      let inner = '';

      for (let m = 1000; m < spanMm; m += 1000) inner += `<line x1="${tx(m).toFixed(1)}" y1="${oy.toFixed(1)}" x2="${tx(m).toFixed(1)}" y2="${(oy + bh).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;
      for (let m = 1000; m < Hmm; m += 1000) inner += `<line x1="${ox.toFixed(1)}" y1="${ty(m).toFixed(1)}" x2="${(ox + bw).toFixed(1)}" y2="${ty(m).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;

      inner += `<rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="none" stroke="var(--bp-wall)" stroke-width="2"/>`;

      const compactEdgeLbl = lbl => {
        if (lbl.includes('ЛЕВЫЙ КРАЙ') || lbl.includes('ПРАВЫЙ КРАЙ')) {
          const m = lbl.match(/\(([^)]+)\)/);
          return m ? m[1] : lbl;
        }
        return lbl
          .replace('ФРОНТ / ЭКРАН', 'ФРОНТ')
          .replace('. СТЕНА', '.')
          .replace('X=', '')
          .replace('Z=', '')
          .replace(' мм)', ')');
      };

      let useLeftLbl = leftEdgeLbl;
      let useRightLbl = rightEdgeLbl;
      let wL = placer.estimateSize(useLeftLbl, 9).w;
      let wR = placer.estimateSize(useRightLbl, 9).w;
      if (bw < wL + wR + 20) {
        useLeftLbl = compactEdgeLbl(leftEdgeLbl);
        useRightLbl = compactEdgeLbl(rightEdgeLbl);
        wL = placer.estimateSize(useLeftLbl, 8.5).w;
        wR = placer.estimateSize(useRightLbl, 8.5).w;
      }

      if (bw >= wL + wR + 18) {
        inner += placer.place({ x: ox, y: oy + bh + 16, text: useLeftLbl, fontSize: 8.8, fontWeight: '700', fill: 'var(--bp-dim)', anchor: 'start', preferDir: 1, allowSideShift: false }).svg;
        inner += placer.place({ x: ox + bw, y: oy + bh + 16, text: useRightLbl, fontSize: 8.8, fontWeight: '700', fill: 'var(--bp-dim)', anchor: 'end', preferDir: 1, allowSideShift: false }).svg;
        inner += placer.place({ x: ox + bw / 2, y: oy + bh + 31, text: 'Уровень чистого пола (0 мм)', fontSize: 8.8, fontWeight: '600', fill: 'var(--bp-dim)', preferDir: 1, allowSideShift: false }).svg;
      } else {
        inner += `<line x1="${ox.toFixed(1)}" y1="${(oy + bh).toFixed(1)}" x2="${ox.toFixed(1)}" y2="${(oy + bh + 8).toFixed(1)}" stroke="var(--bp-dim)" stroke-width="0.85" stroke-dasharray="2,2"/>`;
        inner += `<line x1="${(ox + bw).toFixed(1)}" y1="${(oy + bh).toFixed(1)}" x2="${(ox + bw).toFixed(1)}" y2="${(oy + bh + 21).toFixed(1)}" stroke="var(--bp-dim)" stroke-width="0.85" stroke-dasharray="2,2"/>`;
        inner += placer.place({ x: ox, y: oy + bh + 15, text: useLeftLbl, fontSize: 8.4, minFontSize: 7.0, fontWeight: '700', fill: 'var(--bp-dim)', anchor: 'start', preferDir: 1, allowSideShift: false }).svg;
        inner += placer.place({ x: ox + bw, y: oy + bh + 28, text: useRightLbl, fontSize: 8.4, minFontSize: 7.0, fontWeight: '700', fill: 'var(--bp-dim)', anchor: 'end', preferDir: 1, allowSideShift: false }).svg;
        inner += placer.place({ x: ox + bw / 2, y: oy + bh + 43, text: 'Уровень чистого пола (0 мм)', fontSize: 8.5, minFontSize: 7.0, fontWeight: '600', fill: 'var(--bp-dim)', preferDir: 1, allowSideShift: true }).svg;
      }

      if (drawExtras) inner += drawExtras({ tx, ty, ox, oy, bw, bh, sc, placer });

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
        inner += drawRectBoxLabels(xLeft, yTop, w, h, p.id, String(p.hCenter), placer, strokeVar, true);
        p.anchors.forEach(a => { inner += makeAnchorCross(tx(a.h), ty(a.v)); });
      });

      const hEntries = Array.from(hColorMap, ([val, color]) => ({ val, color }));
      const placedH = allocateTicks(hEntries, tx, [12, 26, 40], 28, 20);
      let maxHTier = 0;
      placedH.forEach(t => {
        if (t.offset > maxHTier) maxHTier = t.offset;
        const yTier = oy - t.offset;
        inner += `<line x1="${t.px.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${t.px.toFixed(1)}" y2="${yTier.toFixed(1)}" stroke="${t.color}" stroke-width="0.9" stroke-dasharray="2,2"/>`;
        inner += placer.place({ x: t.px, y: yTier - 2.5, text: String(t.val), fontSize: 8.3, fontWeight: '700', fill: t.color, preferDir: -1, allowSideShift: false, maxRings: 2 }).svg;
      });

      const uniqV = [...vColorMap.keys()].sort((a, b) => a - b);
      const lastTierY = [-999, -999, -999];
      let maxVTier = 0;
      uniqV.forEach(vm => {
        const py = ty(vm);
        let tier = 0;
        if (Math.abs(py - lastTierY[0]) < 12) tier = Math.abs(py - lastTierY[1]) >= 12 ? 1 : 2;
        lastTierY[tier] = py;
        const xOff = tier === 0 ? 10 : (tier === 1 ? 34 : 58);
        if (xOff > maxVTier) maxVTier = xOff;
        const xTier = ox - xOff;
        const scColor = vColorMap.get(vm) || 'var(--bp-panel-stroke)';
        inner += `<line x1="${ox.toFixed(1)}" y1="${py.toFixed(1)}" x2="${xTier.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${scColor}" stroke-width="0.9" stroke-dasharray="2,2"/>`;
        inner += placer.place({ x: xTier - 2, y: py + 3, text: String(vm), fontSize: 8.3, fontWeight: '700', fill: scColor, anchor: 'end', allowSideShift: false, maxRings: 2 }).svg;
      });

      const topDimY = oy - Math.max(48, maxHTier + 20);
      const leftDimX = ox - Math.max(54, maxVTier + 26);
      inner += makeDimLine(ox, topDimY, ox + bw, topDimY, `${spanMm} мм`, ox + bw / 2, topDimY - 6, 0, placer);
      inner += makeDimLine(leftDimX, oy, leftDimX, oy + bh, `H = ${Hmm} мм`, leftDimX - 8, oy + bh / 2, -90, placer);

      const vb = placer.toViewBox(16);
      return `
        <article class="blueprint-card">
          <div class="blueprint-title-row">
            <strong>${sheetTitle}</strong>
            <span>${items.length} шт. • ${sheetSub}</span>
          </div>
          <svg class="blueprint-svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${inner}</svg>
        </article>`;
    };

    const drawOpeningsOnWall = surfaceKey => ({ tx, ty, sc, placer }) => {
      let out = '';
      (sim.openings || []).filter(op => op.wall === surfaceKey).forEach(op => {
        const hCenterMm = (surfaceKey === 'left' || surfaceKey === 'right')
          ? (op.center[0] + hx) * 1000
          : (op.center[2] + hz) * 1000;
        const h1 = hCenterMm - op.width * 500;
        const h2 = hCenterMm + op.width * 500;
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
          out += placer.place({ x: xLeft + w / 2, y: yTop + h / 2 - 2, text: `ДВЕРЬ (${op.swing === 'in' ? 'внутрь' : 'наружу'})`, fontSize: 8.4, minFontSize: 6.5, fontWeight: '800', fill: stroke, leader: true }).svg;
        } else {
          if (w >= 24) out += `<line x1="${(xLeft + w / 2).toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${(xLeft + w / 2).toFixed(1)}" y2="${(yTop + h).toFixed(1)}" stroke="${stroke}" stroke-width="0.9" stroke-opacity="0.6"/>`;
          out += placer.place({ x: xLeft + w / 2, y: yTop + h / 2 - 2, text: `ОКНО${isCurtain ? ' + ШТОРА' : ''}`, fontSize: 8.4, minFontSize: 6.5, fontWeight: '800', fill: stroke, leader: true }).svg;
        }
        out += placer.place({ x: xLeft + w / 2, y: yTop + h / 2 + 10, text: `${Math.round(op.width * 1000)}×${Math.round(op.height * 1000)} (H₀=${Math.round(op.sill * 1000)})`, fontSize: 7.4, minFontSize: 6.0, fontWeight: '600', fill: 'var(--bp-dim)', preferDir: 1, leader: true }).svg;
      });
      return out;
    };

    const drawCornerTrapsOnWall = (isFrontWall, isRearWall, isLeftWall, isRightWall) => ({ tx, ty, sc, placer }) => {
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
        out += placer.place({ x: xLeft + w / 2, y: yTop + h / 2 + 3, text: tr.id, fontSize: 8.0, minFontSize: 6.2, fontWeight: '800', fill: 'var(--bp-trap-stroke)', leader: true }).svg;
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
          const cx = ctx.tx(m.xMm), cy = ctx.ty(m.yMm);
          s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/>`;
          s += ctx.placer.place({ x: cx, y: cy - 7, text: m.id, fontSize: 8.0, fontWeight: '700', fill: 'var(--bp-dim)', leader: true }).svg;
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
          const cx = ctx.tx(m.xMm), cy = ctx.ty(m.yMm);
          s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/>`;
          s += ctx.placer.place({ x: cx, y: cy - 7, text: m.id, fontSize: 8.0, fontWeight: '700', fill: 'var(--bp-dim)', leader: true }).svg;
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
        s += ctx.placer.place({ x: sx + sw / 2, y: sy + 14, text: `${bpScrName} (${scrWmm}×${scrHmm} мм, низ ${scrBottomMm})`, fontSize: 8.4, minFontSize: 6.5, fontWeight: '700', fill: bpScrStrokeFront, preferDir: 1, leader: true }).svg;
        spkMarkers.filter(m => ['L', 'C', 'R', 'Sub1'].includes(m.id)).forEach(m => {
          const cx = ctx.tx(m.zMm), cy = ctx.ty(m.yMm);
          s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/>`;
          s += ctx.placer.place({ x: cx, y: cy - 7, text: m.id, fontSize: 8.0, fontWeight: '700', fill: 'var(--bp-dim)', leader: true }).svg;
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
          const cx = ctx.tx(m.zMm), cy = ctx.ty(m.yMm);
          s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/>`;
          s += ctx.placer.place({ x: cx, y: cy - 7, text: m.id, fontSize: 8.0, fontWeight: '700', fill: 'var(--bp-dim)', leader: true }).svg;
        });
        return s;
      }
    });

    if (isPoly) {
      const b = geom.bounds;
      const pLmm = Math.round(b.L * 1000);
      const pWmm = Math.round(b.W * 1000);
      const VW = 860, VH = 520, padL = 132, padR = 96, padT = 104, padB = 82;
      const sc = Math.min((VW - padL - padR) / pWmm, (VH - padT - padB) / pLmm);
      const bw = pWmm * sc, bh = pLmm * sc;
      const ox = padL + (VW - padL - padR - bw) / 2;
      const oy = padT + (VH - padT - padB - bh) / 2;
      const ptx = zM => ox + (zM - b.minZ) * 1000 * sc;
      const pty = xM => oy + (xM - b.minX) * 1000 * sc;
      const txMm = zMm => ox + zMm * sc;
      const tyMm = xMm => oy + xMm * sc;

      const polyScrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
      const polyMlpAlong = (mlpSource.x - polyScrWall.mid.x) * polyScrWall.tangent.x + (mlpSource.z - polyScrWall.mid.z) * polyScrWall.tangent.z;
      const polyCAlong = spkC ? ((spkC.x - polyScrWall.mid.x) * polyScrWall.tangent.x + (spkC.z - polyScrWall.mid.z) * polyScrWall.tangent.z) : polyMlpAlong;
      const polyMaxScrOff = Math.max(0, polyScrWall.length * 0.5 - 0.25 - _scrWm * 0.5);
      const polyScrU = Math.max(-polyMaxScrOff, Math.min(polyMaxScrOff, polyMlpAlong * 0.65 + polyCAlong * 0.35));

      const drawPolyBase = (placer, withWallDims = true, withAngles = true) => {
        let out = '';
        const ptsAttr = geom.poly.map(pt => `${ptx(pt.z).toFixed(1)},${pty(pt.x).toFixed(1)}`).join(' ');
        const clipId = `polyClip_${Math.random().toString(36).slice(2, 8)}`;
        out += `<defs><clipPath id="${clipId}"><polygon points="${ptsAttr}"/></clipPath></defs>`;
        out += `<polygon points="${ptsAttr}" fill="rgba(56,189,248,0.05)" stroke="none"/>`;
        let gridLines = '';
        for (let m = 1000; m < pWmm; m += 1000) gridLines += `<line x1="${txMm(m).toFixed(1)}" y1="${oy.toFixed(1)}" x2="${txMm(m).toFixed(1)}" y2="${(oy + bh).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;
        for (let m = 1000; m < pLmm; m += 1000) gridLines += `<line x1="${ox.toFixed(1)}" y1="${tyMm(m).toFixed(1)}" x2="${(ox + bw).toFixed(1)}" y2="${tyMm(m).toFixed(1)}" stroke="var(--bp-grid)" stroke-width="1"/>`;
        out += `<g clip-path="url(#${clipId})">${gridLines}</g>`;

        let dimMinX = ox, dimMinY = oy, dimMaxX = ox + bw, dimMaxY = oy + bh;

        geom.walls.forEach(w => {
          const x1 = ptx(w.p0.z), y1 = pty(w.p0.x);
          const x2 = ptx(w.p1.z), y2 = pty(w.p1.x);
          const stroke = w.isScreenWall ? 'var(--bp-cloud-stroke)' : 'var(--bp-wall)';
          out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${w.isScreenWall ? '3.2' : '2.0'}"/>`;
          placer.expand(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));

          const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
          const inNx = w.normal.z, inNy = w.normal.x;
          const wallLenPx = Math.hypot(x2 - x1, y2 - y1);
          if (wallLenPx >= 26) {
            out += placer.place({
              x: mx + inNx * 12, y: my + inNy * 12,
              text: `С${w.index + 1}${w.isScreenWall ? ' ★' : ''}`,
              fontSize: 8.2, minFontSize: 6.5, fontWeight: '800',
              fill: w.isScreenWall ? 'var(--bp-cloud-stroke)' : 'var(--bp-dim)',
              dominantBaseline: 'central', maxRings: 3, leader: false
            }).svg;
          }

          if (withWallDims) {
            const onx = -w.normal.z, ony = -w.normal.x;
            let dimOff = 24;
            const testMidX = (w.p0.x + w.p1.x) * 0.5 + (-w.normal.x) * (dimOff / (1000 * sc));
            const testMidZ = (w.p0.z + w.p1.z) * 0.5 + (-w.normal.z) * (dimOff / (1000 * sc));
            if (pointInPolygonXZ(testMidX, testMidZ, geom.poly)) {
              dimOff = 13;
            }
            const dx1 = x1 + onx * dimOff, dy1 = y1 + ony * dimOff;
            const dx2 = x2 + onx * dimOff, dy2 = y2 + ony * dimOff;
            const ext = dimOff + 4;
            out += `<g stroke="var(--bp-dim)" stroke-width="0.75" opacity="0.82">
              <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(x1 + onx * ext).toFixed(1)}" y2="${(y1 + ony * ext).toFixed(1)}" stroke-dasharray="2,2"/>
              <line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${(x2 + onx * ext).toFixed(1)}" y2="${(y2 + ony * ext).toFixed(1)}" stroke-dasharray="2,2"/>
              <line x1="${dx1.toFixed(1)}" y1="${dy1.toFixed(1)}" x2="${dx2.toFixed(1)}" y2="${dy2.toFixed(1)}"/>
              <line x1="${(dx1 - 2.6).toFixed(1)}" y1="${(dy1 + 2.6).toFixed(1)}" x2="${(dx1 + 2.6).toFixed(1)}" y2="${(dy1 - 2.6).toFixed(1)}" stroke-width="1.2"/>
              <line x1="${(dx2 - 2.6).toFixed(1)}" y1="${(dy2 + 2.6).toFixed(1)}" x2="${(dx2 + 2.6).toFixed(1)}" y2="${(dy2 - 2.6).toFixed(1)}" stroke-width="1.2"/>
            </g>`;

            let textDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
            if (textDeg > 90) textDeg -= 180;
            if (textDeg < -90) textDeg += 180;
            const txLbl = (dx1 + dx2) * 0.5 + onx * 8.5;
            const tyLbl = (dy1 + dy2) * 0.5 + ony * 8.5;
            const lenMm = Math.round(w.length * 1000);
            const lblRes = placer.place({
              x: txLbl, y: tyLbl,
              text: `${lenMm} мм`,
              fontSize: wallLenPx < 48 ? 7.6 : 8.5,
              minFontSize: 6.5,
              fontWeight: '700',
              fill: w.isScreenWall ? 'var(--bp-cloud-stroke)' : 'var(--bp-text)',
              rotateDeg: textDeg,
              dominantBaseline: 'central',
              preferDir: ony >= 0 ? 1 : -1,
              maxRings: 3,
              leader: true
            });
            out += lblRes.svg;
            dimMinX = Math.min(dimMinX, dx1, dx2, lblRes.box.x0);
            dimMaxX = Math.max(dimMaxX, dx1, dx2, lblRes.box.x1);
            dimMinY = Math.min(dimMinY, dy1, dy2, lblRes.box.y0);
            dimMaxY = Math.max(dimMaxY, dy1, dy2, lblRes.box.y1);
            placer.expand(dimMinX, dimMinY, dimMaxX, dimMaxY);
          }
        });

        if (withAngles) {
          const nWalls = geom.walls.length;
          for (let i = 0; i < nWalls; i++) {
            const prevW = geom.walls[(i - 1 + nWalls) % nWalls];
            const nextW = geom.walls[i];
            const v = geom.poly[i];
            const u1x = -prevW.tangent.x, u1z = -prevW.tangent.z;
            const u2x = nextW.tangent.x, u2z = nextW.tangent.z;
            const dotU = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
            const rawAng = (Math.acos(dotU) * 180) / Math.PI;
            const bx = u1x + u2x, bz = u1z + u2z;
            const bl = Math.hypot(bx, bz) || 1;
            const isConvex = bl < 1e-4 ? true : pointInPolygonXZ(v.x + (bx / bl) * 0.06, v.z + (bz / bl) * 0.06, geom.poly);
            const interiorDeg = isConvex ? rawAng : (360 - rawAng);
            if (Math.abs(interiorDeg - 90) > 1.0) {
              const vx = ptx(v.z), vy = pty(v.x);
              const u1SvgX = -prevW.tangent.z, u1SvgY = -prevW.tangent.x;
              const u2SvgX = nextW.tangent.z, u2SvgY = nextW.tangent.x;
              const r = Math.min(18, prevW.length * 1000 * sc * 0.28, nextW.length * 1000 * sc * 0.28);
              if (r >= 6) {
                const crossU = u1SvgX * u2SvgY - u1SvgY * u2SvgX;
                const largeArc = isConvex ? 0 : 1;
                const sweep = isConvex ? (crossU > 0 ? 1 : 0) : (crossU > 0 ? 0 : 1);
                const sx = vx + u1SvgX * r, sy = vy + u1SvgY * r;
                const ex = vx + u2SvgX * r, ey = vy + u2SvgY * r;
                out += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 ${largeArc} ${sweep} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="var(--bp-diff-stroke)" stroke-width="1.1"/>`;
              }
              const bisSvgX = (isConvex ? 1 : -1) * (u1SvgX + u2SvgX);
              const bisSvgY = (isConvex ? 1 : -1) * (u1SvgY + u2SvgY);
              const bSvgL = Math.hypot(bisSvgX, bisSvgY) || 1;
              out += placer.place({
                x: vx + (bisSvgX / bSvgL) * 24,
                y: vy + (bisSvgY / bSvgL) * 24,
                text: `${Math.round(interiorDeg)}°`,
                fontSize: 7.8, minFontSize: 6.4, fontWeight: '700',
                fill: 'var(--bp-diff-stroke)', dominantBaseline: 'central', maxRings: 3, leader: true
              }).svg;
            }
          }
        }

        const sxA = ptx(polyScrWall.mid.z + polyScrWall.tangent.z * (polyScrU - _scrWm * 0.5) + polyScrWall.normal.z * 0.06);
        const syA = pty(polyScrWall.mid.x + polyScrWall.tangent.x * (polyScrU - _scrWm * 0.5) + polyScrWall.normal.x * 0.06);
        const sxB = ptx(polyScrWall.mid.z + polyScrWall.tangent.z * (polyScrU + _scrWm * 0.5) + polyScrWall.normal.z * 0.06);
        const syB = pty(polyScrWall.mid.x + polyScrWall.tangent.x * (polyScrU + _scrWm * 0.5) + polyScrWall.normal.x * 0.06);
        out += `<line x1="${sxA.toFixed(1)}" y1="${syA.toFixed(1)}" x2="${sxB.toFixed(1)}" y2="${syB.toFixed(1)}" stroke="${_isTvBp ? '#64748B' : 'var(--bp-screen-stroke)'}" stroke-width="5" stroke-linecap="round"/>`;

        return { out, dimMinX, dimMinY, dimMaxX, dimMaxY };
      };

      // ЛИСТ 1 (Полигон): План помещения (стены, длины, углы, проёмы, ловушки, АС, габариты)
      const buildPolyFloorPlanCard = () => {
        const placer = createSvgLabelPlacer(VW, VH);
        const baseRes = drawPolyBase(placer, true, true);
        let polyInner = baseRes.out;

        const topBoxY = Math.min(oy - 44, baseRes.dimMinY - 20);
        const leftBoxX = Math.min(ox - 54, baseRes.dimMinX - 24);
        polyInner += makeDimLine(ox, topBoxY, ox + bw, topBoxY, `Общая ширина контура W = ${pWmm} мм`, ox + bw * 0.5, topBoxY - 6, 0, placer);
        polyInner += makeDimLine(leftBoxX, oy, leftBoxX, oy + bh, `Общая глубина контура L = ${pLmm} мм`, leftBoxX - 8, oy + bh * 0.5, -90, placer);

        (sim.openings || []).forEach(op => {
          const wObj = geom.walls[op.wallIndex];
          if (!wObj) return;
          const x1 = ptx(op.center[2] - wObj.tangent.z * op.width * 0.5);
          const y1 = pty(op.center[0] - wObj.tangent.x * op.width * 0.5);
          const x2 = ptx(op.center[2] + wObj.tangent.z * op.width * 0.5);
          const y2 = pty(op.center[0] + wObj.tangent.x * op.width * 0.5);
          const isCurtain = op.subtype === 'window_curtain';
          const stroke = op.kind === 'door' ? 'var(--bp-door-stroke)' : (isCurtain ? 'var(--bp-curtain-stroke)' : 'var(--bp-win-stroke)');
          polyInner += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="4.5"/>`;
          if (op.kind === 'door') {
            const dPx = op.width * 1000 * sc;
            const swSign = op.swing === 'in' ? 1 : -1;
            const tipX = x1 + wObj.normal.z * swSign * dPx;
            const tipY = y1 + wObj.normal.x * swSign * dPx;
            polyInner += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="var(--bp-door-stroke)" stroke-width="1.6"/>`;
            polyInner += `<path d="M ${tipX.toFixed(1)} ${tipY.toFixed(1)} A ${dPx.toFixed(1)} ${dPx.toFixed(1)} 0 0 ${swSign > 0 ? 1 : 0} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="var(--bp-door-stroke)" stroke-width="1" stroke-dasharray="3,2"/>`;
            placer.expand(Math.min(x1, x2, tipX), Math.min(y1, y2, tipY), Math.max(x1, x2, tipX), Math.max(y1, y2, tipY));
          }
          const mx = (x1 + x2) * 0.5 + wObj.normal.z * 11;
          const my = (y1 + y2) * 0.5 + wObj.normal.x * 11;
          polyInner += placer.place({
            x: mx, y: my,
            text: `${op.kind === 'door' ? 'Дв' : 'Ок'} ${Math.round(op.width * 1000)}`,
            fontSize: 7.4, minFontSize: 6.2, fontWeight: '700', fill: stroke, dominantBaseline: 'central', maxRings: 3, leader: true
          }).svg;
        });

        (sim.panels3D || []).filter(p => p.kind === 'basstrap').forEach((tr, tIdx) => {
          if (tr.cornerPt && tr.dirPrev && tr.dirNext) {
            const leg = 0.44;
            const c0x = ptx(tr.cornerPt[1]), c0y = pty(tr.cornerPt[0]);
            const c1x = ptx(tr.cornerPt[1] + tr.dirPrev[1] * leg), c1y = pty(tr.cornerPt[0] + tr.dirPrev[0] * leg);
            const c2x = ptx(tr.cornerPt[1] + tr.dirNext[1] * leg), c2y = pty(tr.cornerPt[0] + tr.dirNext[0] * leg);
            polyInner += `<polygon points="${c0x.toFixed(1)},${c0y.toFixed(1)} ${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)}" fill="var(--bp-trap-fill)" stroke="var(--bp-trap-stroke)" stroke-width="1.3"/>`;
          } else {
            polyInner += `<circle cx="${ptx(tr.center[2]).toFixed(1)}" cy="${pty(tr.center[0]).toFixed(1)}" r="${Math.max(4, 210 * sc).toFixed(1)}" fill="var(--bp-trap-fill)" stroke="var(--bp-trap-stroke)" stroke-width="1.4"/>`;
          }
          if (tIdx < 4) {
            polyInner += placer.place({ x: ptx(tr.center[2]), y: pty(tr.center[0]), text: `BT-${tIdx + 1}`, fontSize: 7.0, minFontSize: 6.0, fontWeight: '800', fill: 'var(--bp-trap-stroke)', maxRings: 3, leader: true }).svg;
          }
        });

        spkMarkers.filter(s => s.role !== 'height').forEach(s => {
          const sx = ptx(s.zM), sy = pty(s.xM);
          polyInner += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-panel-stroke)" stroke-width="1.5"/>`;
          polyInner += placer.place({ x: sx, y: sy - 7, text: s.id, fontSize: 8.2, minFontSize: 6.8, fontWeight: '700', fill: 'var(--bp-text)', maxRings: 3, leader: true }).svg;
        });

        const mxPx = ptx(mlpMm.zM), myPx = pty(mlpMm.xM);
        polyInner += `<circle cx="${mxPx.toFixed(1)}" cy="${myPx.toFixed(1)}" r="6" fill="none" stroke="var(--bp-cloud-stroke)" stroke-width="1.8" stroke-dasharray="2,2"/>`;
        polyInner += placer.place({ x: mxPx, y: myPx + 15, text: 'MLP', fontSize: 8.4, fontWeight: '800', fill: 'var(--bp-cloud-stroke)', preferDir: 1, maxRings: 3, leader: true }).svg;

        const stampY = Math.max(oy + bh + 18, baseRes.dimMaxY + 18);
        polyInner += placer.place({
          x: ox + bw * 0.5, y: stampY,
          text: `Высота потолка H = ${Hmm} мм • S = ${geom.areaFloor.toFixed(1)} м² • P = ${geom.perimeter.toFixed(1)} м`,
          fontSize: 8.6, fontWeight: '700', fill: 'var(--bp-dim)', preferDir: 1, allowSideShift: false
        }).svg;

        const vb = placer.toViewBox(18);
        return `
          <article class="blueprint-card blueprint-card--wide">
            <div class="blueprint-title-row">
              <strong>Лист 1. План помещения (${geom.walls.length} стен, углы, проёмы и АС)</strong>
              <span>S<sub>пол</sub> = ${geom.areaFloor.toFixed(1)} м² • Периметр = ${geom.perimeter.toFixed(1)} м • H = ${Hmm} мм</span>
            </div>
            <svg class="blueprint-svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${polyInner}</svg>
          </article>`;
      };

      // ЛИСТ 2 (Полигон): План потолка (облака, QRD, высотные Atmos и привязочные размеры)
      const buildPolyCeilingPlanCard = () => {
        const placer = createSvgLabelPlacer(VW, VH);
        const baseRes = drawPolyBase(placer, false, false);
        let ceilInner = baseRes.out;

        const clouds = schedule.filter(p => p.surface === 'ceiling');
        const zTickMap = new Map();
        const xTickMap = new Map();
        clouds.forEach(c => {
          const strokeVar = c.kind === 'diffuser' ? 'var(--bp-diff-stroke)' : 'var(--bp-cloud-stroke)';
          if (!zTickMap.has(c.zCenter)) zTickMap.set(c.zCenter, strokeVar);
          if (!xTickMap.has(c.xCenter)) xTickMap.set(c.xCenter, strokeVar);
        });

        ceilInner += drawCloudPlacementsAndDimensions({
          items: clouds, tx: txMm, ty: tyMm, sc, wallList: geom.walls, placer
        });

        const zEntries = Array.from(zTickMap, ([val, color]) => ({ val, color }));
        const placedZTicks = allocateTicks(zEntries, txMm, [14, 30, 46], 28, 25);
        let maxZTier = 0;
        placedZTicks.forEach(t => {
          if (t.offset > maxZTier) maxZTier = t.offset;
          const yTier = oy - t.offset;
          ceilInner += `<line x1="${t.px.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${t.px.toFixed(1)}" y2="${yTier.toFixed(1)}" stroke="${t.color}" stroke-width="0.85" stroke-dasharray="2,2"/>`;
          ceilInner += placer.place({ x: t.px, y: yTier - 2.5, text: String(t.val), fontSize: 8.2, fontWeight: '700', fill: t.color, preferDir: -1, allowSideShift: false, maxRings: 2 }).svg;
        });

        const xEntries = Array.from(xTickMap, ([val, color]) => ({ val, color }));
        const placedXTicks = allocateTicks(xEntries, tyMm, [10, 42, 74], 12, 25);
        let maxXTier = 0;
        placedXTicks.forEach(t => {
          if (t.offset > maxXTier) maxXTier = t.offset;
          const xTier = ox - t.offset;
          ceilInner += `<line x1="${ox.toFixed(1)}" y1="${t.px.toFixed(1)}" x2="${xTier.toFixed(1)}" y2="${t.px.toFixed(1)}" stroke="${t.color}" stroke-width="0.85" stroke-dasharray="2,2"/>`;
          ceilInner += placer.place({ x: xTier - 2, y: t.px + 3, text: String(t.val), fontSize: 8.2, fontWeight: '700', fill: t.color, anchor: 'end', allowSideShift: false, maxRings: 2 }).svg;
        });

        const dimTopY = oy - Math.max(66, maxZTier + 22);
        const dimLeftX = ox - Math.max(98, maxXTier + 32);
        ceilInner += makeDimLine(ox, dimTopY, ox + bw, dimTopY, `Ширина потолка W = ${pWmm} мм (ось Z, мм)`, ox + bw * 0.5, dimTopY - 6, 0, placer);
        ceilInner += makeDimLine(dimLeftX, oy, dimLeftX, oy + bh, `Глубина потолка L = ${pLmm} мм (ось X, мм)`, dimLeftX - 8, oy + bh * 0.5, -90, placer);

        spkMarkers.filter(s => s.role === 'height').forEach(s => {
          const sx = ptx(s.zM), sy = pty(s.xM);
          const nearMm = distToNearestWallMm(s.xM, s.zM, geom.walls);
          ceilInner += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5" fill="none" stroke="var(--bp-trap-stroke)" stroke-width="1.5"/>`;
          ceilInner += placer.place({
            x: sx, y: sy - 8,
            text: `${s.id} (ст.${nearMm})`,
            fontSize: 7.8, minFontSize: 6.4, fontWeight: '700',
            fill: 'var(--bp-trap-stroke)', maxRings: 3, leader: true
          }).svg;
        });

        const mxPx = ptx(mlpMm.zM), myPx = pty(mlpMm.xM);
        ceilInner += `<circle cx="${mxPx.toFixed(1)}" cy="${myPx.toFixed(1)}" r="6" fill="none" stroke="var(--bp-cloud-stroke)" stroke-width="1.6" stroke-dasharray="2,2"/>`;
        ceilInner += placer.place({ x: mxPx, y: myPx + 15, text: `MLP (${mlpMm.zMm}×${mlpMm.xMm})`, fontSize: 8.2, fontWeight: '800', fill: 'var(--bp-cloud-stroke)', preferDir: 1, maxRings: 3, leader: true }).svg;

        ceilInner += placer.place({
          x: ox + bw * 0.5, y: oy + bh + 18,
          text: `Высота потолка H = ${Hmm} мм • Отступ облаков от перекрытия: −180 мм • Зазор до стены указан в мм`,
          fontSize: 8.4, fontWeight: '700', fill: 'var(--bp-dim)', preferDir: 1, allowSideShift: false
        }).svg;

        const cloudItems = clouds.filter(c => c.kind === 'cloud');
        const cloudCount = cloudItems.length;
        const hasCompactClouds = cloudItems.some(c => c.wMm !== c.hMm || c.wMm < 1200);
        const ceilQrdCount = clouds.filter(c => c.kind === 'diffuser').length;
        const vb = placer.toViewBox(18);
        return `
          <article class="blueprint-card blueprint-card--wide">
            <div class="blueprint-title-row">
              <strong>Лист 2. План потолка (вид сверху) — облака, QRD и каналы Atmos</strong>
              <span>${cloudCount} облак(а) ${hasCompactClouds ? '(адапт. размеры)' : '1200×1200 мм'}${ceilQrdCount ? ` + ${ceilQrdCount} QRD 600×600 мм` : ''} • Отступ −180 мм • H = ${Hmm} мм</span>
            </div>
            <svg class="blueprint-svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${ceilInner}</svg>
          </article>`;
      };

      const wallCards = geom.walls.map((wObj, wi) => {
        const spanMm = Math.round(wObj.length * 1000);
        const wPhys = getWallPhysicsForWall(wObj, cfg);
        const wApp = resolveWallAppearance(wObj, cfg);
        const ralLbl = wApp.ralInfo ? ` (${wApp.ralInfo.name})` : '';
        return buildWallElevationSvg({
          sheetTitle: `Лист ${wi + 3}. Стена #${wi + 1}${wObj.isScreenWall ? ' (Экранная)' : ''} — вид из зала`,
          sheetSub: `Длина ${spanMm} мм • ${wPhys.structureName} / ${wApp.finish.name}${ralLbl}`,
          surfaceKey: `wall_${wi}`,
          spanMm,
          flipX: false,
          leftEdgeLbl: 'ЛЕВЫЙ КРАЙ (0 мм)',
          rightEdgeLbl: `ПРАВЫЙ КРАЙ (${spanMm} мм)`,
          drawExtras: ctx => {
            let s = '';
            schedule.filter(it => it.surface === 'corner').forEach(tr => {
              let h1 = null, h2 = null;
              if (tr.nextWallIndex === wi) { h1 = 0; h2 = 450; }
              else if (tr.prevWallIndex === wi) { h1 = spanMm - 450; h2 = spanMm; }
              if (h1 === null) return;
              const xL = Math.min(ctx.tx(h1), ctx.tx(h2));
              const yT = ctx.ty(tr.vMax);
              const w = 450 * ctx.sc;
              const h = Math.max(2, (tr.vMax - tr.vMin) * ctx.sc);
              s += `<rect x="${xL.toFixed(1)}" y="${yT.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="var(--bp-trap-fill)" stroke="var(--bp-trap-stroke)" stroke-width="1.2" stroke-dasharray="3,2"/>`;
              s += ctx.placer.place({ x: xL + w * 0.5, y: yT + h * 0.5 + 3, text: tr.id, fontSize: 8.0, minFontSize: 6.2, fontWeight: '800', fill: 'var(--bp-trap-stroke)', leader: true }).svg;
            });
            (sim.openings || []).filter(op => op.wallIndex === wi).forEach(op => {
              const h1 = (op.offset - op.width * 0.5) * 1000;
              const h2 = (op.offset + op.width * 0.5) * 1000;
              const xL = Math.min(ctx.tx(h1), ctx.tx(h2));
              const yT = ctx.ty((op.sill + op.height) * 1000);
              const w = op.width * 1000 * ctx.sc;
              const h = op.height * 1000 * ctx.sc;
              const isCurtain = op.subtype === 'window_curtain';
              const stroke = op.kind === 'door' ? 'var(--bp-door-stroke)' : (isCurtain ? 'var(--bp-curtain-stroke)' : 'var(--bp-win-stroke)');
              s += `<rect x="${xL.toFixed(1)}" y="${yT.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${op.kind === 'door' ? 'var(--bp-door-fill)' : 'var(--bp-win-fill)'}" stroke="${stroke}" stroke-width="1.6"/>`;
              s += ctx.placer.place({ x: xL + w * 0.5, y: yT + h * 0.5 - 2, text: op.kind === 'door' ? 'ДВЕРЬ' : (isCurtain ? 'ОКНО+ШТОРА' : 'ОКНО'), fontSize: 8.4, minFontSize: 6.5, fontWeight: '800', fill: stroke, leader: true }).svg;
              s += ctx.placer.place({ x: xL + w * 0.5, y: yT + h * 0.5 + 10, text: `${Math.round(op.width * 1000)}×${Math.round(op.height * 1000)}`, fontSize: 7.2, minFontSize: 6.0, fontWeight: '600', fill: 'var(--bp-dim)', preferDir: 1, leader: true }).svg;
            });
            if (wObj.isScreenWall) {
              const scrCenterMm = spanMm * 0.5 + polyScrU * 1000;
              const sx = ctx.tx(scrCenterMm - scrWmm * 0.5);
              const sy = ctx.ty(scrBottomMm + scrHmm);
              const sw = scrWmm * ctx.sc;
              const sh = scrHmm * ctx.sc;
              s += `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" fill="var(--bp-screen-fill)" stroke="var(--bp-screen-stroke)" stroke-width="1.6" stroke-dasharray="5,3"/>`;
              s += ctx.placer.place({ x: sx + sw * 0.5, y: sy + 14, text: `${bpScrName} (${scrWmm}×${scrHmm})`, fontSize: 8.4, minFontSize: 6.5, fontWeight: '700', fill: 'var(--bp-screen-stroke)', preferDir: 1, leader: true }).svg;
            }
            Object.values(spkSource).forEach(spk => {
              if (DOLBY_SPECS[spk.id]?.role === 'height') return;
              const dPerp = (spk.x - wObj.p0.x) * wObj.normal.x + (spk.z - wObj.p0.z) * wObj.normal.z;
              const uAlong = (spk.x - wObj.p0.x) * wObj.tangent.x + (spk.z - wObj.p0.z) * wObj.tangent.z;
              if (dPerp >= -0.05 && dPerp < 0.65 && uAlong >= 0.15 && uAlong <= wObj.length - 0.15) {
                const cx = ctx.tx(uAlong * 1000);
                const cy = ctx.ty((spk.y + hy) * 1000);
                s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="none" stroke="var(--bp-dim)" stroke-width="1.3"/>`;
                s += ctx.placer.place({ x: cx, y: cy - 7, text: spk.id, fontSize: 8.0, fontWeight: '700', fill: 'var(--bp-dim)', leader: true }).svg;
              }
            });
            return s;
          }
        });
      }).join('');

      grid.innerHTML = buildPolyFloorPlanCard() + buildPolyCeilingPlanCard() + wallCards;
      updateBlueprintPrintLayout(schedule);
      return;
    }

    grid.innerHTML = buildCeilingSvg() + leftWallSvg + rightWallSvg + frontWallSvg + rearWallSvg;
    updateBlueprintPrintLayout(schedule);
  }

  let activeUserPresetId = '';
  let activeUserPresetSnapshot = '';
  let isUserPresetDirty = false;
  let isApplyingUserPreset = false;

  function getComparablePresetSnapshot() {
    const snap = StateStorage.serializeState();
    delete snap.selectedNodeId;
    delete snap.viewOptions;
    if (snap.layers) delete snap.layers.wallTextures;
    return JSON.stringify(snap);
  }

  function setActiveUserPreset(id, snapshot = null) {
    activeUserPresetId = id || '';
    activeUserPresetSnapshot = activeUserPresetId
      ? (snapshot !== null ? snapshot : getComparablePresetSnapshot())
      : '';
    isUserPresetDirty = false;
    if (activeUserPresetId) {
      StateStorage.setActiveUserPresetMeta({ id: activeUserPresetId, snapshot: activeUserPresetSnapshot });
    } else {
      StateStorage.setActiveUserPresetMeta(null);
    }
  }

  function syncActiveUserPresetDirtyState() {
    if (!activeUserPresetId || isApplyingUserPreset) return;
    const presets = StateStorage.getUserPresets();
    if (!presets.some(p => p.id === activeUserPresetId)) {
      setActiveUserPreset('');
      renderUserPresetsSelect('');
      return;
    }
    const curSnap = getComparablePresetSnapshot();
    const nextDirty = curSnap !== activeUserPresetSnapshot;
    if (nextDirty !== isUserPresetDirty) {
      isUserPresetDirty = nextDirty;
      renderUserPresetsSelect(nextDirty ? '' : activeUserPresetId);
    }
  }

  function renderUserPresetsSelect(selectedId = '') {
    const select = el('userPresetSelect');
    const nameInput = el('userPresetNameInput');
    const delBtn = el('deleteUserPresetBtn');
    const saveBtn = el('savePresetStateBtn');
    const presets = StateStorage.getUserPresets();
    const max = StateStorage.MAX_USER_PRESETS;
    const activeObj = activeUserPresetId ? presets.find(p => p.id === activeUserPresetId) : null;

    if (nameInput) {
      nameInput.placeholder = activeObj
        ? `Обновить: ${activeObj.name}`
        : StateStorage.buildDefaultPresetName(state);
    }
    if (saveBtn) {
      saveBtn.title = activeObj
        ? `Перезаписать пресет «${activeObj.name}» (или введите новое имя для копии)`
        : 'Сохранить пресет';
    }

    if (!select) return;
    const currentVal = selectedId !== null && selectedId !== undefined ? selectedId : select.value;
    const escapeHtml = str => String(str).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

    const placeholderOption = (activeObj && isUserPresetDirty)
      ? `✎ Изменён: ${escapeHtml(activeObj.name)} (${presets.length}/${max})`
      : `Сохранённые пресеты (${presets.length}/${max})`;

    select.innerHTML = [
      `<option value="">${placeholderOption}</option>`,
      ...presets.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`)
    ].join('');

    const hasMatch = presets.some(p => p.id === currentVal);
    select.value = (activeObj && isUserPresetDirty) ? '' : (hasMatch ? currentVal : '');
    if (delBtn) delBtn.disabled = !(select.value || activeObj);
  }

  let activePanelMeta = null;
  let activeReflectionMeta = null;
  let activeFinishTarget = 'face';

  function renderPanel3DInspector(meta) {
    const box = el('panel3DInspector');
    const catApi = window.AcousticCatalog;
    if (!box || !meta || !catApi) return;
    activePanelMeta = meta;
    activeReflectionMeta = null;

    const simPanel = (state.simResult?.panels3D || []).find(p => p.panelId === meta.panelId) || meta;
    const model = catApi.getModelById(simPanel.modelId || meta.modelId);
    const allModels = catApi.getAllModels();
    const isManualPanel = Boolean(simPanel.isManual);

    const targetCats = simPanel.kind === 'basstrap'
      ? ['corner_trap']
      : (simPanel.kind === 'cloud' || simPanel.wall === 'ceiling'
        ? ['ceiling_cloud', 'diffuser']
        : ['wall_absorber', 'diffuser']);
    const candidates = allModels.filter(m => targetCats.includes(m.category));

    el('p3dTitle').textContent = simPanel.zoneLabel || meta.zoneLabel || 'Акустический объект';
    el('p3dIdBadge').textContent = isManualPanel ? 'Ручная установка' : meta.panelId;
    const wMm = Math.round((simPanel.w || meta.w || 0.6) * 1000);
    const hMm = Math.round((simPanel.h || meta.h || 1.2) * 1000);
    const dMm = Math.round(simPanel.thicknessMm || model?.dimensionsMm?.depth || 50);
    const gapTxt = simPanel.airGapMm ? ` + ${simPanel.airGapMm}мм` : '';
    el('p3dDims').textContent = `${hMm}×${wMm}×${dMm}${gapTxt} мм`;
    if (model) {
      const mArea = Math.max(0.1, catApi.getModelAreaSqm(model));
      const pArea = (wMm / 1000) * (hMm / 1000);
      const areaRatio = simPanel.kind === 'basstrap'
        ? Math.max(0.45, Math.min(1.2, (hMm / 1000) / Math.max(0.4, (model.dimensionsMm?.height || 1200) / 1000)))
        : Math.max(0.35, Math.min(1.5, pArea / mArea));
      const effPrice = model.unit === 'м²'
        ? model.priceRub
        : (Math.abs(areaRatio - 1) > 0.08 ? Math.round(model.priceRub * areaRatio) : model.priceRub);
      el('p3dPrice').textContent = `${catApi.formatRub(effPrice)}/${model.unit}`;
    } else {
      el('p3dPrice').textContent = '—';
    }

    const recMm = simPanel.recommendedThicknessMm || meta.recommendedThicknessMm || 50;
    const recoBadge = el('p3dRecoBadge');
    if (isManualPanel) {
      recoBadge.className = 'badge-pill badge-pill--ok';
      recoBadge.textContent = `Установлено вручную • толщ. ${dMm} мм`;
    } else if (simPanel.kind === 'diffuser') {
      recoBadge.className = 'badge-pill badge-pill--info';
      recoBadge.textContent = `Рассеиватель • глубина ${dMm} мм`;
    } else if (simPanel.kind === 'basstrap') {
      recoBadge.className = 'badge-pill badge-pill--info';
      recoBadge.textContent = `Угловая ловушка • глубина ${dMm} мм`;
    } else if (dMm >= recMm) {
      recoBadge.className = 'badge-pill badge-pill--ok';
      recoBadge.textContent = `Рекомендуется ${recMm} мм — сейчас ${dMm} мм`;
    } else {
      recoBadge.className = 'badge-pill badge-pill--warn';
      recoBadge.textContent = `Рекомендуется ${recMm} мм (сейчас ${dMm} мм)`;
    }

    const calcModelPanelDb = m => {
      const aArr = catApi.alphaToArray(m?.alpha);
      const effA = m?.category === 'diffuser' ? Math.max(0.85, aArr[4] ?? 0.88) : (aArr[4] ?? 0.85);
      return 10 * Math.log10(Math.max(0.015, 1 - effA));
    };

    const hintEl = el('p3dReflHint');
    if (hintEl) {
      const curEffA = simPanel.kind === 'diffuser'
        ? Math.max(0.85, simPanel.alpha?.[4] ?? 0.88)
        : (simPanel.alpha?.[4] ?? 0.85);
      const ownAttenDb = 10 * Math.log10(Math.max(0.015, 1 - curEffA));
      const hittingRay = (state.simResult?.allChannelRays || []).find(r => r.hitPanel && r.hitPanel.panelId === simPanel.panelId);
      hintEl.style.display = 'block';
      if (hittingRay) {
        const gainDb = Number(hittingRay.trtDb) - Number(hittingRay.rawDb);
        hintEl.textContent = `Эффективность по лучу ${hittingRay.channelId}: ${gainDb.toFixed(1)} дБ (отражение снижено с ${Number(hittingRay.rawDb).toFixed(1)} до ${Number(hittingRay.trtDb).toFixed(1)} дБ)`;
      } else {
        hintEl.textContent = simPanel.kind === 'diffuser'
          ? `Эффективность рассеивания/поглощения (1 кГц): ${ownAttenDb.toFixed(1)} дБ (α_eff = ${curEffA.toFixed(2)})`
          : `Подавление отражения на 1 кГц: ${ownAttenDb.toFixed(1)} дБ (α = ${curEffA.toFixed(2)})`;
      }
    }
    if (el('p3dModelField')) el('p3dModelField').style.display = 'block';
    if (el('p3dModelSelectLabel')) el('p3dModelSelectLabel').textContent = 'Заменить модель из каталога РФ';

    const selEl = el('p3dModelSelect');
    const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    selEl.innerHTML = candidates.map(m => {
      const dbStr = `${calcModelPanelDb(m).toFixed(1)} дБ`;
      return `<option value="${esc(m.id)}" ${m.id === (simPanel.modelId || meta.modelId) ? 'selected' : ''}>${esc(m.name)} (${m.dimensionsMm.depth} мм • ${dbStr} • ${catApi.formatRub(m.priceRub)})</option>`;
    }).join('');

    ensurePanelFinishControls(box);
    syncPanelFinishControls(simPanel);

    el('p3dInstallReflBtn').hidden = true;
    el('p3dEditPanelBtn').hidden = true;
    el('p3dApplyZoneBtn').hidden = isManualPanel;
    el('p3dResetBtn').hidden = false;
    el('p3dHideBtn').hidden = false;
    el('p3dHideBtn').textContent = isManualPanel ? 'Удалить ручную панель' : 'Убрать';
    box.querySelector('.p3d-actions')?.classList.toggle('is-single-action', false);

    const hasOv = Boolean(
      (state.panelOverrides && state.panelOverrides[meta.panelId]) ||
      (isManualPanel && (simPanel.customColorHex || simPanel.edgeColorHex || simPanel.printTextureId))
    );
    el('p3dResetBtn').disabled = !hasOv;
    el('p3dApplyZoneBtn').textContent = `Ко всем в зоне (${simPanel.zoneRole === 'cloud' ? 'облака' : (simPanel.zoneRole === 'trap' ? 'ловушки' : 'эта зона')})`;
    box.hidden = false;
  }

  function getSessionTexStore() {
    if (window.WallTextureStore) return window.WallTextureStore;
    const map = new Map();
    const listeners = new Set();
    let rev = 1;
    const notify = detail => {
      listeners.forEach(fn => { try { fn(detail); } catch (_) {} });
      window.dispatchEvent(new CustomEvent('wall-texture:changed', { detail }));
    };
    window.WallTextureStore = {
      saveTexture(id, blob, meta = {}, extra = {}) {
        const prev = map.get(id);
        if (prev?.objectUrl) try { URL.revokeObjectURL(prev.objectUrl); } catch (_) {}
        const objectUrl = URL.createObjectURL(blob);
        const srcBlob = extra?.srcBlob || prev?.srcBlob || null;
        const entry = { id, blob, srcBlob, objectUrl, meta: { ...meta }, rev: rev++ };
        map.set(id, entry);
        if (!extra?.silent) notify({ type: 'save', id });
        return entry;
      },
      notifyBatch() {
        notify({ action: 'batch', type: 'batch', id: null });
      },
      getTexture: id => map.get(id) || null,
      getObjectUrl: id => map.get(id)?.objectUrl || null,
      deleteTexture(id) {
        const prev = map.get(id);
        if (prev?.objectUrl) try { URL.revokeObjectURL(prev.objectUrl); } catch (_) {}
        const ok = map.delete(id);
        if (ok) notify({ type: 'delete', id });
        return ok;
      },
      clearAll() {
        map.forEach(v => { if (v?.objectUrl) try { URL.revokeObjectURL(v.objectUrl); } catch (_) {} });
        map.clear();
        notify({ type: 'clear' });
      },
      blobToDataUrl: blob => new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result || ''));
        r.onerror = rej;
        r.readAsDataURL(blob);
      }),
      dataUrlToBlob: async url => {
        if (typeof url === 'string' && url.startsWith('data:') && url.includes(';base64,')) {
          const commaIdx = url.indexOf(',');
          const mime = url.slice(5, commaIdx).split(';')[0] || 'image/webp';
          const bin = atob(url.slice(commaIdx + 1));
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return new Blob([bytes], { type: mime });
        }
        return (await fetch(url)).blob();
      },
      onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); }
    };
    return window.WallTextureStore;
  }

  const panelPrintSources = new Map(); // texId -> сжатый исходник Blob (до 1024 px) для безпотерного поворота и «Вписать/Заполнить»

  async function processPanelPrintFile(fileOrBlob, panelW, panelH, opts = {}) {
    const rotDeg = ((Number(opts.rotationDeg) || 0) % 360 + 360) % 360;
    const fitMode = opts.fit === 'contain' ? 'contain' : 'cover';
    const bgColor = opts.bgColor || '#1e293b';
    const tempUrl = URL.createObjectURL(fileOrBlob);
    try {
      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = tempUrl;
      });

      // Если это новый файл с ПК, сжимаем его исходник до 1024 px без обрезки для дальнейших поворотов
      let srcBlob = opts.existingSrcBlob || null;
      if (!srcBlob) {
        const maxOrig = Math.max(img.naturalWidth, img.naturalHeight);
        if (maxOrig > 1024) {
          const s = 1024 / maxOrig;
          const sc = document.createElement('canvas');
          sc.width = Math.max(1, Math.round(img.naturalWidth * s));
          sc.height = Math.max(1, Math.round(img.naturalHeight * s));
          sc.getContext('2d').drawImage(img, 0, 0, sc.width, sc.height);
          srcBlob = await new Promise(resolve => {
            sc.toBlob(b => {
              if (b && b.type === 'image/webp') resolve(b);
              else sc.toBlob(b2 => resolve(b2), 'image/jpeg', 0.86);
            }, 'image/webp', 0.85);
          });
        } else {
          srcBlob = fileOrBlob;
        }
      }

      const swap = rotDeg === 90 || rotDeg === 270;
      const srcW = swap ? img.naturalHeight : img.naturalWidth;
      const srcH = swap ? img.naturalWidth : img.naturalHeight;
      const aspect = Math.max(0.25, Math.min(4.0, (panelW || 0.6) / Math.max(0.2, panelH || 1.2)));
      const MAX_SIDE = 768;
      const outW = aspect >= 1 ? MAX_SIDE : Math.max(128, Math.round(MAX_SIDE * aspect));
      const outH = aspect >= 1 ? Math.max(128, Math.round(MAX_SIDE / aspect)) : MAX_SIDE;

      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = srcW;
      rotCanvas.height = srcH;
      const rCtx = rotCanvas.getContext('2d');
      rCtx.translate(srcW * 0.5, srcH * 0.5);
      rCtx.rotate((rotDeg * Math.PI) / 180);
      rCtx.drawImage(img, -img.naturalWidth * 0.5, -img.naturalHeight * 0.5);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const oCtx = outCanvas.getContext('2d');
      oCtx.fillStyle = bgColor;
      oCtx.fillRect(0, 0, outW, outH);

      const scale = fitMode === 'contain'
        ? Math.min(outW / srcW, outH / srcH)
        : Math.max(outW / srcW, outH / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;
      oCtx.drawImage(rotCanvas, (outW - dw) * 0.5, (outH - dh) * 0.5, dw, dh);

      const blob = await new Promise(resolve => {
        outCanvas.toBlob(b => {
          if (b && b.type === 'image/webp') resolve(b);
          else outCanvas.toBlob(b2 => resolve(b2), 'image/jpeg', 0.84);
        }, 'image/webp', 0.82);
      });
      return { blob, srcBlob, width: outW, height: outH, rotationDeg: rotDeg, fit: fitMode };
    } finally {
      try { URL.revokeObjectURL(tempUrl); } catch (_) {}
    }
  }

  function applyColorToActivePanel(hex, name, previewOnly = false, target = activeFinishTarget) {
    if (!activePanelMeta) return;
    const isEdge = target === 'edge';
    if (previewOnly) {
      const badge = el('p3dColorBadge');
      if (badge) badge.textContent = name || hex || 'По умолчанию';
      const dotEl = el(isEdge ? 'p3dEdgeTargetDot' : 'p3dFaceTargetDot');
      if (dotEl) {
        dotEl.style.background = hex || '';
        dotEl.classList.toggle('is-empty', !hex);
      }
      return;
    }
    const ids = activePanelMeta.mergedPanelIds?.length ? activePanelMeta.mergedPanelIds : [activePanelMeta.panelId];
    const manualTarget = (state.manualPanels || []).find(mp => mp.id === activePanelMeta.panelId);
    if (manualTarget) {
      if (isEdge) {
        manualTarget.edgeColorHex = hex || null;
        manualTarget.edgeColorName = name || null;
      } else {
        manualTarget.customColorHex = hex || null;
        manualTarget.customColorName = name || null;
      }
    } else {
      if (!state.panelOverrides) state.panelOverrides = {};
      ids.forEach(pid => {
        const cur = state.panelOverrides[pid] || {};
        const next = isEdge
          ? { ...cur, edgeColorHex: hex || null, edgeColorName: name || null, locked: true }
          : { ...cur, customColorHex: hex || null, customColorName: name || null, locked: true };
        if (!next.modelId && !next.customColorHex && !next.edgeColorHex && !next.printTextureId && !next.hidden) {
          delete state.panelOverrides[pid];
        } else {
          state.panelOverrides[pid] = next;
        }
      });
    }
    syncControlsFromState();
    recalculate();
    const updated = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId);
    if (updated) {
      syncPanelFinishControls(updated);
      el('p3dResetBtn').disabled = !(
        (state.panelOverrides && state.panelOverrides[activePanelMeta.panelId]) ||
        (updated.isManual && (updated.customColorHex || updated.edgeColorHex || updated.printTextureId))
      );
    }
  }

  async function applyPrintFileToActivePanel(fileOrBlob, opts = {}) {
    if (!activePanelMeta || !fileOrBlob) return;
    const simPanel = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta;
    const store = getSessionTexStore();
    try {
      const texId = (simPanel.printTextureId && simPanel.printTextureId.startsWith('ptex_'))
        ? simPanel.printTextureId
        : `ptex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const existingSrc = opts.existingSrcBlob || panelPrintSources.get(texId) || null;
      const sourceToRender = existingSrc || fileOrBlob;

      const res = await processPanelPrintFile(sourceToRender, simPanel.w, simPanel.h, {
        ...opts,
        existingSrcBlob: existingSrc,
        bgColor: simPanel.customColorHex || '#1e293b'
      });
      if (!res?.blob) throw new Error('Не удалось обработать фото');
      if (res.srcBlob) panelPrintSources.set(texId, res.srcBlob);

      const meta = { width: res.width, height: res.height, rotationDeg: res.rotationDeg, fit: res.fit };
      store.saveTexture(texId, res.blob, meta);
      const idbStore = window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore;
      await idbStore?.saveTextureRecord?.(texId, res.blob, meta);

      const manualTarget = (state.manualPanels || []).find(mp => mp.id === activePanelMeta.panelId);
      if (manualTarget) {
        manualTarget.printTextureId = texId;
        manualTarget.printMeta = meta;
      } else {
        const ids = activePanelMeta.mergedPanelIds?.length ? activePanelMeta.mergedPanelIds : [activePanelMeta.panelId];
        if (!state.panelOverrides) state.panelOverrides = {};
        ids.forEach(pid => {
          state.panelOverrides[pid] = {
            ...(state.panelOverrides[pid] || {}),
            printTextureId: texId,
            printMeta: meta,
            locked: true
          };
        });
      }
      syncControlsFromState();
      recalculate();
      const updated = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId);
      if (updated) renderPanel3DInspector({ ...activePanelMeta, ...updated });
      showToast(`Принт нанесён на панель (${Math.round(res.blob.size / 1024)} КБ)`);
    } catch (err) {
      console.error('Ошибка загрузки принта панели:', err);
      showToast('Не удалось загрузить фото для принта');
    }
  }

  function removePrintFromActivePanel() {
    if (!activePanelMeta) return;
    const simPanel = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta;
    const oldTexId = simPanel.printTextureId;
    const manualTarget = (state.manualPanels || []).find(mp => mp.id === activePanelMeta.panelId);
    if (manualTarget) {
      manualTarget.printTextureId = null;
      manualTarget.printMeta = null;
    } else if (state.panelOverrides) {
      const ids = activePanelMeta.mergedPanelIds?.length ? activePanelMeta.mergedPanelIds : [activePanelMeta.panelId];
      ids.forEach(pid => {
        if (!state.panelOverrides[pid]) return;
        delete state.panelOverrides[pid].printTextureId;
        delete state.panelOverrides[pid].printMeta;
        const o = state.panelOverrides[pid];
        if (!o.modelId && !o.customColorHex && !o.edgeColorHex && !o.hidden) delete state.panelOverrides[pid];
      });
    }
    if (oldTexId) {
      const stillUsed = Object.values(state.panelOverrides || {}).some(v => v?.printTextureId === oldTexId)
        || (state.manualPanels || []).some(mp => mp.printTextureId === oldTexId);
      if (!stillUsed) {
        panelPrintSources.delete(oldTexId);
        getSessionTexStore().deleteTexture(oldTexId);
        const idbStore = window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore;
        idbStore?.deleteTextureRecord?.(oldTexId);
      }
    }
    syncControlsFromState();
    recalculate();
    const updated = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId);
    if (updated) renderPanel3DInspector({ ...activePanelMeta, ...updated });
    showToast('Принт панели удалён');
  }

  function getRalContrastText(hex) {
    const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (!m) return '#FFFFFF';
    const [r, g, b] = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].map(v => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.36 ? '#111827' : '#FFFFFF';
  }

  function createRalDropdown({ id, placeholder = 'Выбрать цвет RAL (200+)...', dropUp = false, onSelect }) {
    const allRal = Array.isArray(window.ralColors) ? window.ralColors : [];
    const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

    const root = document.createElement('div');
    root.className = `ral-dd${dropUp ? ' ral-dd--up' : ''}`;
    if (id) root.id = id;

    root.innerHTML = `
      <button type="button" class="ral-dd-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span class="ral-dd-dot" aria-hidden="true"></span>
        <span class="ral-dd-label">${esc(placeholder)}</span>
        <svg class="ral-dd-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="ral-dd-menu" role="listbox" hidden>
        <div class="ral-dd-search-wrap">
          <input type="search" class="ral-dd-search" placeholder="Поиск: 7016, 9005, зелёный..." aria-label="Поиск цвета RAL">
        </div>
        <div class="ral-dd-list"></div>
      </div>
    `;

    const trigger = root.querySelector('.ral-dd-trigger');
    const dot = root.querySelector('.ral-dd-dot');
    const labelEl = root.querySelector('.ral-dd-label');
    const menu = root.querySelector('.ral-dd-menu');
    const searchInput = root.querySelector('.ral-dd-search');
    const listEl = root.querySelector('.ral-dd-list');

    let currentHex = '';
    let currentPlaceholder = placeholder;

    const renderList = (query = '') => {
      const q = String(query || '').trim().toLowerCase();
      const filtered = q
        ? allRal.filter(c => `${c.name} ${c.code} ${c.desc}`.toLowerCase().includes(q))
        : allRal;

      if (filtered.length === 0) {
        listEl.innerHTML = '<div class="ral-dd-empty">Оттенок не найден</div>';
        return;
      }

      listEl.innerHTML = filtered.map(c => {
        const fg = getRalContrastText(c.hex);
        const isSel = currentHex && c.hex.toLowerCase() === currentHex.toLowerCase();
        return `
          <button type="button" class="ral-dd-item${isSel ? ' is-selected' : ''}" role="option" aria-selected="${isSel}"
            data-ral-opt-hex="${esc(c.hex)}"
            data-ral-opt-label="${esc(c.name)} - ${esc(c.desc)}"
            style="background-color:${esc(c.hex)};color:${fg};">
            <span>${esc(c.name)} - ${esc(c.desc)}</span>
            ${isSel ? '<span aria-hidden="true">✓</span>' : ''}
          </button>`;
      }).join('');
    };

    const setOpen = open => {
      if (open) {
        document.querySelectorAll('.ral-dd.is-open').forEach(other => {
          if (other !== root) other._ralClose?.();
        });
        if (!dropUp) {
          const rect = trigger.getBoundingClientRect();
          const spaceBelow = window.innerHeight - rect.bottom;
          root.classList.toggle('ral-dd--up', spaceBelow < 290 && rect.top > spaceBelow);
        }
        renderList(searchInput.value);
      }
      menu.hidden = !open;
      root.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        const activeRow = listEl.querySelector('.ral-dd-item.is-selected');
        if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
        requestAnimationFrame(() => searchInput.focus());
      }
    };

    root._ralClose = () => setOpen(false);
    root.setPlaceholder = nextPlaceholder => {
      currentPlaceholder = nextPlaceholder || placeholder;
      if (!currentHex) labelEl.textContent = currentPlaceholder;
    };
    root.setValue = (hex, labelText = '') => {
      currentHex = hex || '';
      const matched = currentHex
        ? allRal.find(c => c.hex.toLowerCase() === currentHex.toLowerCase())
        : null;
      if (matched) {
        dot.style.background = matched.hex;
        dot.classList.remove('is-empty');
        labelEl.textContent = `${matched.name} - ${matched.desc}`;
      } else if (currentHex) {
        dot.style.background = currentHex;
        dot.classList.remove('is-empty');
        labelEl.textContent = labelText || currentHex.toUpperCase();
      } else {
        dot.style.background = '';
        dot.classList.add('is-empty');
        labelEl.textContent = currentPlaceholder;
      }
      if (!menu.hidden) renderList(searchInput.value);
    };

    trigger.addEventListener('click', e => {
      e.stopPropagation();
      setOpen(menu.hidden);
    });

    searchInput.addEventListener('input', () => renderList(searchInput.value));
    searchInput.addEventListener('click', e => e.stopPropagation());

    listEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-ral-opt-hex]');
      if (!btn) return;
      const hex = btn.dataset.ralOptHex;
      const lbl = btn.dataset.ralOptLabel;
      root.setValue(hex, lbl);
      setOpen(false);
      onSelect?.(hex, lbl);
    });

    document.addEventListener('pointerdown', e => {
      if (!menu.hidden && !root.contains(e.target)) setOpen(false);
    });

    root.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !menu.hidden) {
        e.stopPropagation();
        setOpen(false);
        trigger.focus();
      }
    });

    root.setValue('', '');
    return root;
  }

  function ensurePanelFinishControls(box) {
    if (!box || box.querySelector('#p3dFinishWrap')) return;
    const actionsEl = box.querySelector('.p3d-actions');
    const wrap = document.createElement('div');
    wrap.id = 'p3dFinishWrap';
    wrap.className = 'p3d-finish-wrap';

    const quickList = Array.isArray(window.quickRalColors) ? window.quickRalColors : [];
    const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

    wrap.innerHTML = `
      <div class="p3d-finish-head">
        <span>Цвет панели (RAL) и принт</span>
        <span id="p3dColorBadge" class="p3d-color-badge">По умолчанию</span>
      </div>
      <div class="p3d-finish-targets" role="tablist" aria-label="Элемент панели для покраски">
        <button type="button" class="p3d-target-btn is-active" data-p3d-color-target="face" role="tab" aria-selected="true">
          <span class="p3d-target-dot is-empty" id="p3dFaceTargetDot" aria-hidden="true"></span>
          <span>Поверхность</span>
        </button>
        <button type="button" class="p3d-target-btn" data-p3d-color-target="edge" role="tab" aria-selected="false">
          <span class="p3d-target-dot is-empty" id="p3dEdgeTargetDot" aria-hidden="true"></span>
          <span>Торец</span>
        </button>
      </div>
      <div class="p3d-ral-row">
        <div class="p3d-ral-swatches" id="p3dRalSwatches">
          ${quickList.map(c => `
            <button type="button" class="p3d-ral-swatch" data-ral-hex="${esc(c.hex)}" data-ral-name="${esc(c.name)} - ${esc(c.desc)}" title="${esc(c.name)} — ${esc(c.desc)}" style="background:${esc(c.hex)};" aria-label="${esc(c.name)} ${esc(c.desc)}"></button>
          `).join('')}
        </div>
        <input type="color" id="p3dCustomColorPicker" class="p3d-color-picker" value="#3d474a" title="Выбрать произвольный оттенок">
        <button type="button" class="btn btn-ghost btn-sm p3d-mini-btn" id="p3dResetColorBtn" title="Сбросить цвет выбранного элемента">Сброс</button>
      </div>
      <div id="p3dRalDropdownSlot"></div>
      <div class="p3d-print-row" id="p3dPrintDropzone">
        <img id="p3dPrintPreviewImg" class="p3d-print-thumb" alt="Принт панели" hidden>
        <div class="p3d-print-actions">
          <label class="btn btn-ghost btn-sm p3d-mini-btn" for="p3dPrintFileInput" style="cursor:pointer;">
            <input type="file" id="p3dPrintFileInput" accept="image/*" hidden>
            🖼 Фото-принт
          </label>
          <button type="button" class="btn btn-ghost btn-sm p3d-mini-btn" id="p3dPrintRotateBtn" title="Повернуть принт на 90°" hidden>↻ 90°</button>
          <button type="button" class="btn btn-ghost btn-sm p3d-mini-btn" id="p3dPrintFitBtn" title="Переключить: заполнить / вписать целиком" hidden>⤢ Вписать</button>
          <button type="button" class="btn btn-ghost btn-sm p3d-mini-btn" id="p3dPrintDeleteBtn" title="Убрать фото-принт" hidden>✕</button>
        </div>
      </div>`;

    if (actionsEl) box.insertBefore(wrap, actionsEl);
    else box.appendChild(wrap);

    const dd = createRalDropdown({
      id: 'p3dRalDropdown',
      placeholder: 'Цвет поверхности RAL (200+)...',
      dropUp: true,
      onSelect: (hex, name) => applyColorToActivePanel(hex, name, false, activeFinishTarget)
    });
    wrap.querySelector('#p3dRalDropdownSlot')?.appendChild(dd);

    wrap.querySelectorAll('[data-p3d-color-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFinishTarget = btn.dataset.p3dColorTarget === 'edge' ? 'edge' : 'face';
        const simPanel = activePanelMeta && ((state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta);
        syncPanelFinishControls(simPanel);
      });
    });

    wrap.querySelectorAll('[data-ral-hex]').forEach(btn => {
      btn.addEventListener('click', () => {
        applyColorToActivePanel(btn.dataset.ralHex, btn.dataset.ralName);
      });
    });
    let p3dColorTimer = null;
    const customPickerEl = wrap.querySelector('#p3dCustomColorPicker');
    customPickerEl?.addEventListener('input', e => {
      const hex = e.target.value;
      applyColorToActivePanel(hex, hex.toUpperCase(), true);
      clearTimeout(p3dColorTimer);
      p3dColorTimer = setTimeout(() => {
        applyColorToActivePanel(hex, hex.toUpperCase(), false);
      }, 140);
    });
    customPickerEl?.addEventListener('change', e => {
      clearTimeout(p3dColorTimer);
      applyColorToActivePanel(e.target.value, e.target.value.toUpperCase(), false);
    });

    wrap.querySelector('#p3dResetColorBtn')?.addEventListener('click', () => {
      clearTimeout(p3dColorTimer);
      applyColorToActivePanel(null, null);
    });
    wrap.querySelector('#p3dPrintFileInput')?.addEventListener('change', e => {
      const f = e.target.files?.[0];
      if (f) {
        const simPanel = activePanelMeta && ((state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta);
        if (simPanel?.printTextureId) panelPrintSources.delete(simPanel.printTextureId);
        applyPrintFileToActivePanel(f, { fit: 'cover', rotationDeg: 0 });
      }
      e.target.value = '';
    });
    wrap.querySelector('#p3dPrintRotateBtn')?.addEventListener('click', () => {
      if (!activePanelMeta) return;
      const simPanel = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta;
      const texId = simPanel.printTextureId;
      const entry = texId ? getSessionTexStore().getTexture(texId) : null;
      const src = (texId && panelPrintSources.get(texId)) || entry?.blob;
      if (!src) return;
      const nextFit = entry?.meta?.fit || 'cover';
      const nextRot = ((entry?.meta?.rotationDeg || 0) + 90) % 360;
      applyPrintFileToActivePanel(src, { fit: nextFit, rotationDeg: nextRot, existingSrcBlob: src });
    });
    wrap.querySelector('#p3dPrintFitBtn')?.addEventListener('click', () => {
      if (!activePanelMeta) return;
      const simPanel = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta;
      const texId = simPanel.printTextureId;
      const entry = texId ? getSessionTexStore().getTexture(texId) : null;
      const src = (texId && panelPrintSources.get(texId)) || entry?.blob;
      if (!src) return;
      const nextFit = entry?.meta?.fit === 'contain' ? 'cover' : 'contain';
      const curRot = entry?.meta?.rotationDeg || 0;
      applyPrintFileToActivePanel(src, { fit: nextFit, rotationDeg: curRot, existingSrcBlob: src });
    });
    wrap.querySelector('#p3dPrintDeleteBtn')?.addEventListener('click', removePrintFromActivePanel);

    const dz = wrap.querySelector('#p3dPrintDropzone');
    dz?.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz?.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz?.addEventListener('drop', e => {
      e.preventDefault();
      dz.classList.remove('is-dragover');
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith('image/')) applyPrintFileToActivePanel(f, { fit: 'cover', rotationDeg: 0 });
    });
  }

  function syncPanelFinishControls(simPanel) {
    const wrap = el('p3dFinishWrap');
    if (!wrap) return;
    if (!simPanel) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    const isEdge = activeFinishTarget === 'edge';
    wrap.querySelectorAll('[data-p3d-color-target]').forEach(btn => {
      const act = btn.dataset.p3dColorTarget === activeFinishTarget;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', String(act));
    });
    const faceHex = simPanel.customColorHex || '';
    const edgeHex = simPanel.edgeColorHex || '';
    const faceDot = el('p3dFaceTargetDot');
    const edgeDot = el('p3dEdgeTargetDot');
    if (faceDot) {
      faceDot.style.background = faceHex || '';
      faceDot.classList.toggle('is-empty', !faceHex);
    }
    if (edgeDot) {
      edgeDot.style.background = edgeHex || '';
      edgeDot.classList.toggle('is-empty', !edgeHex);
    }

    const hex = isEdge ? edgeHex : faceHex;
    const colorName = isEdge ? (simPanel.edgeColorName || '') : (simPanel.customColorName || '');
    const badge = el('p3dColorBadge');
    if (badge) badge.textContent = colorName || hex || 'По умолчанию';
    const picker = el('p3dCustomColorPicker');
    if (picker) picker.value = /^#[0-9a-f]{6}$/i.test(hex) ? hex : (isEdge ? '#1e2430' : '#3d474a');
    const ralDd = el('p3dRalDropdown');
    if (ralDd) {
      ralDd.setPlaceholder?.(isEdge ? 'Цвет кромки RAL (200+)...' : 'Цвет поверхности RAL (200+)...');
      ralDd.setValue?.(hex, colorName);
    }
    wrap.querySelectorAll('[data-ral-hex]').forEach(btn => {
      btn.classList.toggle('is-active', Boolean(hex && btn.dataset.ralHex.toLowerCase() === hex.toLowerCase()));
    });

    const texId = simPanel.printTextureId;
    const entry = texId ? getSessionTexStore().getTexture(texId) : null;
    const imgEl = el('p3dPrintPreviewImg');
    const rotBtn = el('p3dPrintRotateBtn');
    const fitBtn = el('p3dPrintFitBtn');
    const delBtn = el('p3dPrintDeleteBtn');
    if (entry?.objectUrl) {
      if (imgEl) { imgEl.src = entry.objectUrl; imgEl.hidden = false; }
      if (rotBtn) rotBtn.hidden = false;
      if (fitBtn) {
        fitBtn.hidden = false;
        fitBtn.textContent = entry.meta?.fit === 'contain' ? '⤢ Заполнить' : '⤢ Вписать';
      }
      if (delBtn) delBtn.hidden = false;
    } else {
      if (imgEl) { imgEl.removeAttribute('src'); imgEl.hidden = true; }
      if (rotBtn) rotBtn.hidden = true;
      if (fitBtn) fitBtn.hidden = true;
      if (delBtn) delBtn.hidden = true;
    }
  }

  function recommendModelForReflectionPoint(meta, candidates) {
    const catApi = window.AcousticCatalog;
    const geom = getActiveRoomGeometry(state);
    const V = (geom.isPoly ? geom.areaFloor : (state.L * state.W)) * state.H;
    const { L, W, H, wallBase } = state;
    const structId = normalizeWallStructureId(state.structureMaterial || wallBase, 'frame');
    const isRigidStruct = Boolean(WALL_STRUCTURES[structId]?.isRigid);
    const hasDimMatch =
      Math.abs(L - W) < 0.22 || Math.abs(W - H) < 0.22 || Math.abs(L - H) < 0.22 ||
      Math.abs(L / H - 2.0) < 0.08 || Math.abs(W / H - 2.0) < 0.08 || Math.abs(L / W - 2.0) < 0.08;
    const deepRoomMode = hasDimMatch || V < 75 || isRigidStruct;
    const autoThick = state.autoThickness !== false;

    const pt = Array.isArray(meta.pointEngine) ? meta.pointEngine : [0, 0, 0];
    const mlpPt = state.mlp || { x: 0, y: 0, z: 0 };
    const distFromMlpXZ = Math.hypot(pt[0] - mlpPt.x, pt[2] - mlpPt.z);
    const delayMs = Number(meta.delayMs || 0);
    const isPrimaryFront = ['L', 'C', 'R', 'Lw', 'Rw'].includes(meta.channelId);
    const isLate = delayMs >= 12 && distFromMlpXZ >= 1.50;

    let rankedIds = [];
    let reason = 'Стандартный подбор из каталога';

    if (meta.surfaceType === 'ceiling') {
      const baseCloudId = state.catalogSelections?.ceiling_cloud || 'cc_ecophon_cloud_1200';
      const nearHeightSpk = Object.values(state.speakers || {}).some(s =>
        DOLBY_SPECS[s.id]?.role === 'height' && Math.hypot(s.x - pt[0], s.z - pt[2]) < 0.95
      );
      if (nearHeightSpk) {
        rankedIds = ['cc_echoton_cloud_1200x600', 'cc_ecophon_cloud_50'];
        reason = 'Компактное 1200×600 мм — не перекрывает потолочную АС Atmos';
      } else if (isLate && !isPrimaryFront) {
        rankedIds = ['df_skyline_eps_600', 'cc_ecophon_cloud_50', 'cc_echoton_cloud_1200x600'];
        reason = `Лёгкий 2D-диффузор (позднее отражение +${delayMs.toFixed(1)} мс, ≥ 1.5 м от MLP)`;
      } else if (autoThick && deepRoomMode && isPrimaryFront) {
        rankedIds = ['cc_ecophon_cloud_100', 'cc_diy_cloud_1200', 'cc_ecophon_cloud_1200', 'cc_rockfon_eclipse_1200'];
        reason = 'Глубокое облако 100 мм — 1-е отражение LCR в НЧ-критичном зале';
      } else if (autoThick && !isPrimaryFront) {
        rankedIds = ['cc_ecophon_cloud_50', 'cc_ecophon_cloud_1200', 'cc_echoton_cloud_1200x600', 'cc_rockfon_eclipse_1200'];
        reason = `Облако 50 мм — потолочное отражение канала ${meta.channelId}`;
      } else {
        rankedIds = [baseCloudId, 'cc_ecophon_cloud_1200', 'cc_rockfon_eclipse_1200', 'cc_ecophon_cloud_100', 'cc_echoton_cloud_1200x600', 'cc_ecophon_cloud_50'];
        reason = 'Потолочное облако для ранних отражений (возможна замена глубины)';
      }
    } else {
      const scrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
      const curWall = Number.isInteger(meta.wallIndex) ? geom.walls[meta.wallIndex] : null;
      const isScreenWall = meta.wall === 'front' || meta.wallIndex === geom.screenWallIndex;
      const isRearWall = meta.wall === 'rear' || (curWall && scrWall && (curWall.normal.x * scrWall.normal.x + curWall.normal.z * scrWall.normal.z) < -0.5);
      const nearFrontSpk = ['L', 'C', 'R', 'Lw', 'Rw'].some(id =>
        state.speakers?.[id] && Math.hypot(pt[0] - state.speakers[id].x, pt[2] - state.speakers[id].z) < 1.35
      );
      const baseWallId = state.catalogSelections?.wall_absorber || 'wa_acoustic_fabric_100';
      const baseWallModel = catApi?.getModelById?.(baseWallId);
      const isDiy = Boolean(baseWallModel?.brand?.includes('DIY'));

      if (isScreenWall || nearFrontSpk) {
        if (deepRoomMode || structId === 'concrete') {
          rankedIds = ['wa_acoustic_fabric_150', 'wa_acoustic_fabric_100', 'wa_diy_rockwool_100'];
          reason = 'Усиленная 150 мм — подавление SBIR-провала у фронтальной АС';
        } else {
          rankedIds = isDiy
            ? ['wa_diy_rockwool_100', 'wa_acoustic_fabric_100', 'wa_acoustic_fabric_150']
            : ['wa_acoustic_fabric_100', 'wa_acoustic_fabric_150', 'wa_diy_rockwool_100'];
          reason = '100 мм + отступ 50 мм — фронтальная зона SBIR';
        }
      } else if (isRearWall) {
        if (distFromMlpXZ >= 1.55 && (isLate || meta.channelId !== 'C')) {
          rankedIds = [
            'df_qrd7_large_1200', 'df_qrd7_wood_600', 'df_qrd13_large_1200',
            'df_qrd13_wood_600', 'df_diy_qrd7', 'df_echoton_pixels_600',
            'wa_acoustic_fabric_100', 'wa_slats_felt_45'
          ];
          reason = `Диффузор QRD — тыл на дистанции ${distFromMlpXZ.toFixed(1)} м (≥ 1.5 м от MLP)`;
        } else {
          rankedIds = isDiy
            ? ['wa_diy_rockwool_100', 'wa_acoustic_fabric_100', 'wa_acoustic_fabric_150', 'wa_acoustic_fabric_50']
            : ['wa_acoustic_fabric_100', 'wa_acoustic_fabric_150', 'wa_diy_rockwool_100', 'wa_acoustic_fabric_50'];
          reason = '100 мм — тыловое поглощение ближе 1.5 м к слушателю';
        }
      } else if (isLate && !isPrimaryFront) {
        const firstLate = state.allowedPanelSizes?.diffuserPixels !== false ? 'df_echoton_pixels_600' : 'df_qrd7_wood_600';
        rankedIds = [
          firstLate, 'df_qrd7_large_1200', 'df_qrd7_wood_600',
          'df_qrd13_large_1200', 'df_qrd13_wood_600', 'df_skyline_eps_600',
          'wa_slats_felt_45', 'wa_mdf_perforated_45'
        ];
        reason = `Рассеиватель (позднее отражение +${delayMs.toFixed(1)} мс, ≥ 1.5 м от MLP)`;
      } else if (autoThick) {
        if (deepRoomMode && isPrimaryFront) {
          rankedIds = isDiy
            ? ['wa_diy_rockwool_100', 'wa_acoustic_fabric_100', 'wa_acoustic_fabric_150', 'wa_acoustic_fabric_50', 'wa_mdf_perforated_45']
            : ['wa_acoustic_fabric_100', 'wa_acoustic_fabric_150', 'wa_diy_rockwool_100', 'wa_acoustic_fabric_50', 'wa_mdf_perforated_45'];
          reason = `100 мм — 1-е отражение ${meta.channelId} в проблемном НЧ-зале`;
        } else if (state.wallType === 'perforated') {
          rankedIds = ['wa_mdf_perforated_45', 'wa_acoustic_fabric_50', 'wa_slats_felt_45', 'wa_heradesign_35', 'wa_acoustic_fabric_100'];
          reason = `Перфорированный МДФ 45 мм — 1-е отражение ${meta.channelId}`;
        } else if (state.wallType === 'pet') {
          rankedIds = ['wa_pet_felt_24', 'wa_acoustic_fabric_50', 'wa_mdf_perforated_45', 'wa_slats_felt_45'];
          reason = `PET-войлок 24 мм — раннее СЧ/ВЧ-отражение ${meta.channelId}`;
        } else {
          rankedIds = ['wa_acoustic_fabric_50', 'wa_acoustic_fabric_100', 'wa_diy_rockwool_100', 'wa_mdf_perforated_45', 'wa_slats_felt_45', 'wa_heradesign_35'];
          reason = `50 мм — стандартное 1-е боковое отражение (${meta.channelId})`;
        }
      } else {
        rankedIds = [baseWallId, 'wa_acoustic_fabric_100', 'wa_acoustic_fabric_50', 'wa_acoustic_fabric_150', 'wa_mdf_perforated_45'];
        reason = 'Модель из каталога (допустимые аналоги отмечены ★)';
      }
    }

    const candMap = new Map(candidates.map(m => [m.id, m]));
    const uniqueStarIds = [...new Set(rankedIds)].filter(id => candMap.has(id));
    const bestId = uniqueStarIds[0] || candidates[0]?.id;
    const starSet = new Set(uniqueStarIds);
    const orderedCandidates = [
      ...uniqueStarIds.map(id => candMap.get(id)),
      ...candidates.filter(m => !starSet.has(m.id))
    ];

    return { bestId, starSet, orderedCandidates, reason };
  }

  function estimateReflectionWithModel(meta, model) {
    const catApi = window.AcousticCatalog;
    if (!meta || !model || !catApi) return null;
    let baseAlpha = 0.05;
    if (meta.hitOpening) {
      const opSpec = meta.hitOpening.subtype === 'window_curtain' ? OPENING_TYPES.window_std : meta.hitOpening.spec;
      baseAlpha = opSpec?.alpha?.[4] ?? 0.05;
    } else if (meta.surfaceType === 'ceiling') {
      const cMat = resolveCatalogBaseMaterial(state, 'ceiling', { alpha: [0.02, 0.04, 0.04, 0.04, 0.05, 0.05, 0.06, 0.06] });
      baseAlpha = cMat?.alpha?.[4] ?? 0.05;
    } else {
      const wObj = Number.isInteger(meta.wallIndex) ? state.simResult?.geom?.walls?.[meta.wallIndex] : null;
      const wPhys = getWallPhysicsForWall(wObj, state);
      baseAlpha = wPhys?.alpha?.[4] ?? 0.05;
    }
    const alphaArr = catApi.alphaToArray(model.alpha);
    const effAlpha = model.category === 'diffuser' ? Math.max(0.85, alphaArr[4] ?? 0.88) : (alphaArr[4] ?? 0.85);
    const rawTerm = 10 * Math.log10(Math.max(0.03, 1 - baseAlpha));
    const panelTerm = 10 * Math.log10(Math.max(0.015, 1 - effAlpha));
    const rawDb = Number(meta.rawDb || 0);
    const predDb = Number(Math.max(-34, rawDb - rawTerm + panelTerm).toFixed(1));
    const deltaDb = Number((predDb - rawDb).toFixed(1));
    return { rawDb, predDb, deltaDb, effAlpha };
  }

  function renderReflectionPointInspector(meta) {
    const box = el('panel3DInspector');
    const catApi = window.AcousticCatalog;
    if (!box || !meta || !catApi) return;
    activeReflectionMeta = meta;
    activePanelMeta = null;

    const surfLabel = meta.surfaceType === 'ceiling'
      ? 'Потолок'
      : (meta.surfaceType === 'floor' ? 'Пол' : meta.wallLabel);
    el('p3dTitle').textContent = `Точка отражения: ${meta.channelId} → ${surfLabel}`;
    el('p3dIdBadge').textContent = `Δt = +${Number(meta.delayMs || 0).toFixed(1)} мс`;
    el('p3dDims').textContent = `Путь: ${Number(meta.pathLen || 0).toFixed(2)} м`;
    const activeDb = state.compareRaw ? meta.rawDb : meta.trtDb;
    el('p3dPrice').textContent = `${Number(activeDb || 0).toFixed(1)} дБ`;

    const recoBadge = el('p3dRecoBadge');
    const hintEl = el('p3dReflHint');
    const modelField = el('p3dModelField');
    const selEl = el('p3dModelSelect');
    const installBtn = el('p3dInstallReflBtn');
    const editPanelBtn = el('p3dEditPanelBtn');

    syncPanelFinishControls(null);
    box.querySelector('.p3d-actions')?.classList.remove('is-single-action');
    el('p3dApplyZoneBtn').hidden = true;
    el('p3dResetBtn').hidden = true;
    el('p3dHideBtn').hidden = true;

    const isTreatedByPanel = Boolean(meta.hitPanel && !state.compareRaw);
    if (meta.surfaceType === 'floor') {
      recoBadge.className = 'badge-pill badge-pill--info';
      recoBadge.textContent = 'Отражение от пола';
      if (hintEl) {
        hintEl.style.display = 'block';
        hintEl.textContent = 'На пол панели не крепятся — выберите «Ковролин кинотеатра» в разделе «1. Зал» или постелите ковёр.';
      }
      if (modelField) modelField.style.display = 'none';
      installBtn.hidden = true;
      editPanelBtn.hidden = true;
    } else if (isTreatedByPanel) {
      const gainDb = Number(meta.trtDb) - Number(meta.rawDb);
      recoBadge.className = 'badge-pill badge-pill--ok';
      recoBadge.textContent = `Закрыто: ${meta.hitPanel.modelName || 'Панель'} (${gainDb.toFixed(1)} дБ)`;
      if (hintEl) {
        hintEl.style.display = 'block';
        hintEl.textContent = `Отражение ослаблено на ${gainDb.toFixed(1)} дБ: стало ${Number(meta.trtDb).toFixed(1)} дБ (без отделки ${Number(meta.rawDb).toFixed(1)} дБ).`;
      }
      if (modelField) modelField.style.display = 'none';
      installBtn.hidden = true;
      editPanelBtn.hidden = false;
    } else {
      const isUncovered = meta.status === 'uncovered';
      recoBadge.className = `badge-pill ${isUncovered ? 'badge-pill--danger' : 'badge-pill--warn'}`;
      recoBadge.textContent = isUncovered
        ? 'Свободная точка (панель не установлена)'
        : 'Близко к стене (можно закрыть панелью)';

      const targetCats = meta.surfaceType === 'ceiling'
        ? ['ceiling_cloud', 'diffuser']
        : ['wall_absorber', 'diffuser'];
      const candidates = catApi.getAllModels().filter(m => targetCats.includes(m.category));
      const rec = recommendModelForReflectionPoint(meta, candidates);
      const bestModel = catApi.getModelById(rec.bestId) || rec.orderedCandidates[0];
      const bestEst = estimateReflectionWithModel(meta, bestModel);

      if (hintEl) {
        hintEl.style.display = 'block';
        const effTxt = bestEst
          ? `Прогноз: ${bestEst.deltaDb.toFixed(1)} дБ (станет ${bestEst.predDb.toFixed(1)} дБ, сейчас ${bestEst.rawDb.toFixed(1)} дБ). `
          : '';
        hintEl.textContent = `${effTxt}${rec.reason}`;
      }

      if (el('p3dModelSelectLabel')) {
        el('p3dModelSelectLabel').textContent = meta.surfaceType === 'ceiling'
          ? 'Установить потолочное облако / диффузор'
          : 'Установить стеновую панель / диффузор';
      }
      const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      selEl.innerHTML = rec.orderedCandidates.map(m => {
        const prefix = m.id === rec.bestId ? '★ [Лучший] ' : (rec.starSet.has(m.id) ? '★ ' : '');
        const est = estimateReflectionWithModel(meta, m);
        const dbBadge = est ? ` • ${est.deltaDb.toFixed(1)} дБ` : '';
        return `<option value="${esc(m.id)}" ${m.id === rec.bestId ? 'selected' : ''}>${prefix}${esc(m.name)} (${m.dimensionsMm.depth} мм${dbBadge} • ${catApi.formatRub(m.priceRub)})</option>`;
      }).join('');
      if (modelField) modelField.style.display = 'block';
      installBtn.hidden = false;
      editPanelBtn.hidden = true;
    }

    box.hidden = false;
  }

  function selectPanel3D(meta) {
    if (!meta || !meta.panelId) return;
    state.selectedReflectionId = null;
    state.selectedPanelId = meta.panelId;
    renderPanel3DInspector(meta);
  }

  function selectReflectionPoint3D(meta) {
    if (!meta || !meta.reflectionId) return;
    state.selectedPanelId = null;
    state.selectedReflectionId = meta.reflectionId;
    renderReflectionPointInspector(meta);
  }

  function closePanel3DInspector() {
    state.selectedPanelId = null;
    state.selectedReflectionId = null;
    activePanelMeta = null;
    activeReflectionMeta = null;
    const box = el('panel3DInspector');
    if (box) box.hidden = true;
    window.Viewport3D?.highlightPanel?.(null);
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
      if (nameInput && !activeUserPresetId) {
        nameInput.placeholder = StateStorage.buildDefaultPresetName(state);
      }
      StateStorage.save();
      syncActiveUserPresetDirtyState();
      if (typeof HistoryManager !== 'undefined' && !HistoryManager.isApplying()) {
        HistoryManager.scheduleCommit(350);
      }
    } catch (err) {
      console.error('Ошибка пересчёта акустической сцены:', err);
    }
  }

  function autoOptimize() {
    const baseSim = runAcousticSimulation({ ...state, wallPanels: 0, lateDiffusers: 0, clouds: 0, traps: 0, diffusers: 0 });
    const V = baseSim.V;
    const floorArea = V / Math.max(2.2, state.H);
    const targetMid = (baseSim.targetMidMin + baseSim.targetMidMax) * 0.5;

    // Сброс ручных замен и выбор оптимальных конструкций каталога под физику зала
    const catApi = window.AcousticCatalog;
    if (catApi) {
      const defs = catApi.DEFAULT_SELECTED_MODELS;
      const optTrapModel = (baseSim.hasDimMatch && normalizeWallStructureId(state.structureMaterial || state.wallBase) === 'concrete')
        ? 'ct_vpr_membrane_pro'
        : defs.corner_trap;
      state.catalogSelections = {
        ...(state.catalogSelections || {}),
        corner_trap: optTrapModel,
        wall_absorber: defs.wall_absorber,
        ceiling_cloud: defs.ceiling_cloud,
        diffuser: defs.diffuser
      };
    }
    state.wallType = 'broadband';
    state.autoThickness = true;
    state.panelOverrides = {};
    if (state.allowedPanelSizes) {
      state.allowedPanelSizes.diffuserPixels = true;
    }
    closePanel3DInspector();

    const optTraps = (baseSim.hasDimMatch || V > 110 || Math.abs(state.mlp.z) > state.W * 0.22) ? 6 : 4;
    const optClouds = Math.max(2, Math.min(12, Math.round(floorArea / 10)));
    const optDiffusers = state.L >= 4.5 ? (state.W >= 4.6 ? 6 : 4) : 0;
    const optLateDiffusers = V > 110 ? 6 : (V > 65 ? 4 : 2);

    let bestWP = 10, bestErr = Infinity;
    for (let wp = 0; wp <= 44; wp += 2) {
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
    el('compareRawBtn').setAttribute('aria-pressed', 'false');
    el('compareRawLabel').textContent = 'С отделкой';
    syncControlsFromState();
    recalculate();
    window.Viewport3D?.triggerPulse?.();
    showToast(`Подобраны оптимальные модели и объём: ${bestWP} панелей, ${optLateDiffusers} QRD поздних, ${optClouds} облака, ${optTraps} НЧ-ловушки`);
  }

  let techModalFilterCat = 'all';
  let techModalSearch = '';
  let techModalActiveModelId = null;

  function renderCatalogQuickList() {
    const container = el('catalogQuickList');
    const catApi = window.AcousticCatalog;
    if (!container || !catApi) return;
    state.catalogSelections = catApi.resolveSelections(state.catalogSelections);

    const slots = [
      { slotKey: 'wall_absorber', category: 'wall_absorber', role: null, title: 'Стеновые поглотители' },
      { slotKey: 'corner_trap', category: 'corner_trap', role: null, title: 'Угловые бас-ловушки' },
      { slotKey: 'ceiling_cloud', category: 'ceiling_cloud', role: null, title: 'Потолочные облака' },
      { slotKey: 'diffuser', category: 'diffuser', role: null, title: 'Тыловые диффузоры (Шрёдера QRD)' },
      { slotKey: 'base_wall', category: 'base_material', role: 'wall', title: 'Отделка стен (₽/м²)' },
      { slotKey: 'base_floor', category: 'base_material', role: 'floor', title: 'Напольное покрытие (₽/м²)' },
      { slotKey: 'base_ceiling', category: 'base_material', role: 'ceiling', title: 'Базовый потолок (₽/м²)' }
    ];

    const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

    container.innerHTML = slots.map(sl => {
      let models = catApi.getModelsByCategory(sl.category, sl.role);
      if (sl.slotKey === 'diffuser') {
        const rearModels = models.filter(m => m.renderStyle !== 'pixels');
        if (rearModels.length > 0) models = rearModels;
      }
      const selectedId = state.catalogSelections[sl.slotKey];
      const curModel = models.find(m => m.id === selectedId) || models[0];
      if (!curModel) return '';
      const nrc = catApi.computeNrc(curModel.alpha);
      const searchUrl = catApi.buildSearchUrl(curModel, 'google');
      const mainCard = `
        <div class="catalog-cat-card" data-cat-slot="${sl.slotKey}">
          <div class="catalog-cat-top">
            <span>${sl.title}</span>
            <span style="font-size:0.69rem;color:var(--text-muted);" class="tabular-nums">NRC ${nrc.toFixed(2)} • ${catApi.formatDimsMm(curModel)}</span>
          </div>
          <div class="catalog-cat-controls">
            <select class="styled-select opening-select" data-catalog-select="${sl.slotKey}" aria-label="${sl.title}">
              ${models.map(m => `<option value="${esc(m.id)}" ${m.id === curModel.id ? 'selected' : ''}>${esc(m.name)} (${catApi.formatRub(m.priceRub)})</option>`).join('')}
            </select>
            <input type="number" class="catalog-price-inline tabular-nums" data-catalog-price="${esc(curModel.id)}" min="0" step="50" value="${curModel.priceRub}" title="Редактировать цену (${curModel.unit})" aria-label="Цена ${esc(curModel.name)}">
            <span style="font-size:0.72rem;color:var(--text-muted);">₽/${curModel.unit}</span>
          </div>
          <div class="catalog-meta-line">
            <span>${esc(curModel.brand)} ${curModel.isReferencePrice ? '(справ.)' : '(своя цена ★)'}</span>
            <span class="catalog-mini-actions">
              <button type="button" class="catalog-mini-btn" data-catalog-edit="${esc(curModel.id)}" data-catalog-slot="${sl.slotKey}" title="Редактировать α(f), габариты и ссылку">✎ α/мм</button>
              <a href="${esc(curModel.shopUrl || searchUrl)}" target="_blank" rel="noopener noreferrer" class="catalog-mini-btn" title="Найти актуальную цену в РФ">Найти ↗</a>
            </span>
          </div>
        </div>`;

      if (sl.slotKey !== 'diffuser') return mainCard;

      const pixelsModel = catApi.getModelById('df_echoton_pixels_600');
      if (!pixelsModel) return mainCard;
      const pixelsOn = state.allowedPanelSizes?.diffuserPixels !== false;
      const lateShownModel = pixelsOn ? pixelsModel : curModel;
      const lateNrc = catApi.computeNrc(lateShownModel.alpha);
      const lateSearchUrl = catApi.buildSearchUrl(pixelsModel, 'google');
      const lateCard = `
        <div class="catalog-cat-card" data-cat-slot="late_diffuser">
          <div class="catalog-cat-top">
            <span>Поздние отражения (дополнение к QRD)</span>
            <span style="font-size:0.69rem;color:var(--text-muted);" class="tabular-nums">NRC ${lateNrc.toFixed(2)} • ${catApi.formatDimsMm(lateShownModel)}</span>
          </div>
          <div class="catalog-cat-controls">
            <select class="styled-select opening-select" id="catalogLateDiffSelect" aria-label="Диффузор поздних отражений">
              <option value="pixels" ${pixelsOn ? 'selected' : ''}>${esc(pixelsModel.name)} (${catApi.formatRub(pixelsModel.priceRub)})</option>
              <option value="same_as_rear" ${!pixelsOn ? 'selected' : ''}>Как тыловой диффузор — ${esc(curModel.name)}</option>
            </select>
            ${pixelsOn ? `
              <input type="number" class="catalog-price-inline tabular-nums" data-catalog-price="${esc(pixelsModel.id)}" min="0" step="50" value="${pixelsModel.priceRub}" title="Редактировать цену (${pixelsModel.unit})" aria-label="Цена ${esc(pixelsModel.name)}">
              <span style="font-size:0.72rem;color:var(--text-muted);">₽/${pixelsModel.unit}</span>
            ` : `<span style="font-size:0.72rem;color:var(--text-muted);white-space:nowrap;">Откл.</span>`}
          </div>
          <div class="catalog-meta-line">
            <span>${pixelsOn ? `${esc(pixelsModel.brand)} ${pixelsModel.isReferencePrice ? '(справ.)' : '(своя цена ★)'}` : 'Используются тыловые QRD Шрёдера'}</span>
            <span class="catalog-mini-actions">
              <button type="button" class="catalog-mini-btn" data-catalog-edit="${esc(pixelsModel.id)}" data-catalog-slot="diffuser" title="Редактировать α(f), габариты и ссылку">✎ α/мм</button>
              <a href="${esc(pixelsModel.shopUrl || lateSearchUrl)}" target="_blank" rel="noopener noreferrer" class="catalog-mini-btn" title="Найти актуальную цену в РФ">Найти ↗</a>
            </span>
          </div>
        </div>`;

      return mainCard + lateCard;
    }).join('');

    container.querySelectorAll('[data-catalog-select]').forEach(sel => {
      sel.addEventListener('change', () => {
        applyCatalogSelectionToState(sel.dataset.catalogSelect, sel.value);
      });
    });

    el('catalogLateDiffSelect')?.addEventListener('change', e => {
      const enablePixels = e.target.value === 'pixels';
      state.allowedPanelSizes.diffuserPixels = enablePixels;
      syncControlsFromState();
      recalculate();
      showToast(enablePixels
        ? 'Добавлен 2D-диффузор Echoton Pixels для поздних отражений (в дополнение к QRD Шрёдера)'
        : '2D-диффузор Echoton Pixels отключён — везде используются тыловые QRD Шрёдера');
    });

    container.querySelectorAll('[data-catalog-price]').forEach(inp => {
      inp.addEventListener('change', () => {
        const val = Math.max(0, Math.round(parseFloat(inp.value) || 0));
        catApi.saveModelOverride(inp.dataset.catalogPrice, { priceRub: val, isReferencePrice: false });
        renderCatalogQuickList();
        recalculate();
        showToast(`Цена обновлена: ${catApi.formatRub(val)}`);
      });
    });

    container.querySelectorAll('[data-catalog-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        openTechCatalogModal(btn.dataset.catalogEdit);
      });
    });
  }

  function applyCatalogSelectionToState(slotKey, modelId) {
    const catApi = window.AcousticCatalog;
    if (!catApi) return;
    const model = catApi.getModelById(modelId);
    if (!model) return;

    if (slotKey === 'diffuser' && model.renderStyle === 'pixels') {
      // Пиксельный 2D-диффузор идёт как дополнение для поздних отражений и не затирает тыловые QRD Шрёдера
      state.allowedPanelSizes.diffuserPixels = true;
      const curRear = catApi.getModelById(state.catalogSelections?.diffuser);
      if (!curRear || curRear.renderStyle === 'pixels') {
        state.catalogSelections = { ...(state.catalogSelections || {}), diffuser: 'df_qrd7_wood_600' };
      }
      syncControlsFromState();
      recalculate();
      showToast('2D-диффузор Echoton Pixels включён для поздних отражений (в дополнение к тыловым QRD Шрёдера)');
      return;
    }

    state.catalogSelections = { ...(state.catalogSelections || {}), [slotKey]: model.id };

    if (slotKey === 'wall_absorber') {
      if (model.renderStyle === 'perforated') state.wallType = 'perforated';
      else if (model.id.includes('pet')) state.wallType = 'pet';
      else state.wallType = 'broadband';
    } else if (slotKey === 'base_wall' && model.engineKey && WALL_MATERIALS[model.engineKey]) {
      state.wallBase = model.engineKey;
      state.structureMaterial = WALL_LEGACY_MIGRATION[model.engineKey]?.structureMaterial || 'frame';
      const geom = getActiveRoomGeometry(state);
      state.walls = buildWallsFromPolygon(geom.poly, state.walls, state.wallBase, state.screenWallIndex || 0, {
        preserveStructure: false,
        preserveFinish: true,
        defaultStructure: state.structureMaterial
      });
    } else if (slotKey === 'base_floor' && model.engineKey && FLOOR_MATERIALS[model.engineKey]) {
      state.floorBase = model.engineKey;
    }

    syncControlsFromState();
    recalculate();
    showToast(`Выбрана модель: ${model.name}`);
  }

  function renderTechModalList() {
    const listEl = el('techCatModelList');
    const catApi = window.AcousticCatalog;
    if (!listEl || !catApi) return;
    const q = techModalSearch.trim().toLowerCase();
    const models = catApi.getAllModels().filter(m => {
      if (techModalFilterCat !== 'all' && m.category !== techModalFilterCat) return false;
      if (q && !(`${m.name} ${m.brand} ${m.description}`.toLowerCase().includes(q))) return false;
      return true;
    });

    if (!models.some(m => m.id === techModalActiveModelId)) {
      techModalActiveModelId = models[0]?.id || null;
    }

    const esc = s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    listEl.innerHTML = models.length === 0
      ? `<div style="padding:1rem;font-size:0.8rem;color:var(--text-muted);text-align:center;">Ничего не найдено. Нажмите «+ Новая / DIY» чтобы создать модель.</div>`
      : models.map(m => {
          const active = m.id === techModalActiveModelId ? 'is-selected' : '';
          const tag = m.isCustom ? 'DIY' : (m.isEdited ? 'Изм.' : 'РФ');
          return `
            <button type="button" class="tech-model-item ${active}" data-tech-model="${esc(m.id)}">
              <div style="display:flex;justify-content:space-between;gap:0.4rem;align-items:center;">
                <strong style="font-size:0.8rem;">${esc(m.name)}</strong>
                <span class="badge-pill badge-pill--info" style="font-size:0.65rem;">${tag}</span>
              </div>
              <div style="font-size:0.71rem;color:var(--text-muted);display:flex;justify-content:space-between;gap:0.4rem;" class="tabular-nums">
                <span>${esc(m.brand)}</span>
                <span><strong>${catApi.formatRub(m.priceRub)}</strong> / ${m.unit}</span>
              </div>
              <div style="font-size:0.69rem;color:var(--text-muted);" class="tabular-nums">
                ${catApi.formatDimsMm(m)} • NRC ${catApi.computeNrc(m.alpha).toFixed(2)}
              </div>
            </button>`;
        }).join('');

    listEl.querySelectorAll('[data-tech-model]').forEach(btn => {
      btn.addEventListener('click', () => {
        techModalActiveModelId = btn.dataset.techModel;
        renderTechModalList();
        populateTechModalEditor(techModalActiveModelId);
      });
    });

    if (techModalActiveModelId) populateTechModalEditor(techModalActiveModelId);
  }

  function populateTechModalEditor(modelId) {
    const catApi = window.AcousticCatalog;
    const m = catApi ? catApi.getModelById(modelId) : null;
    if (!m) return;

    el('techEdHeading').textContent = m.isCustom ? 'Редактор пользовательской / DIY модели' : 'Редактор модели из каталога РФ';
    el('techEdName').value = m.name;
    el('techEdBrand').value = m.brand;
    el('techEdDesc').value = m.description;
    el('techEdCategory').value = m.category;
    el('techEdSurfaceRoleWrap').style.display = m.category === 'base_material' ? 'flex' : 'none';
    el('techEdSurfaceRole').value = m.surfaceRole || 'wall';
    el('techEdRenderStyle').value = m.renderStyle || 'fabric';
    el('techEdPrice').value = m.priceRub;
    el('techEdUnit').value = m.unit;
    el('techEdPackWrap').style.display = m.unit === 'уп.' ? 'flex' : 'none';
    el('techEdPackQty').value = m.packQty || 1;
    el('techEdWeight').value = m.weightKg;
    el('techEdWidth').value = m.dimensionsMm.width;
    el('techEdHeight').value = m.dimensionsMm.height;
    el('techEdDepth').value = m.dimensionsMm.depth;
    el('techEdMount').value = m.mount || '';
    el('techEdShopUrl').value = m.shopUrl || '';
    el('techEdDeleteBtn').style.display = m.isCustom ? 'inline-flex' : 'none';
    el('techEdResetBtn').style.display = m.isCustom ? 'none' : 'inline-flex';
    el('techEdRefBadge').textContent = m.isReferencePrice ? 'Справочная цена' : 'Цена изменена ★';

    const alphaGrid = el('techEdAlphaGrid');
    const alphaNorm = catApi.normalizeAlphaObj(m.alpha);
    alphaGrid.innerHTML = catApi.OCTAVE_BANDS.map(f => {
      const val = alphaNorm[f];
      const barH = Math.max(8, Math.round((val / 1.05) * 100));
      return `
        <div class="tech-alpha-cell">
          <div class="tech-alpha-bar-wrap"><div class="tech-alpha-bar" style="height:${barH}%;"></div></div>
          <span>${f >= 1000 ? `${f / 1000}k` : f} Гц</span>
          <input type="number" data-alpha-band="${f}" min="0" max="1.05" step="0.01" value="${val.toFixed(2)}" aria-label="Коэффициент поглощения ${f} Гц">
        </div>`;
    }).join('');

    const updateNrcAndLinks = () => {
      const curAlpha = {};
      alphaGrid.querySelectorAll('[data-alpha-band]').forEach(inp => {
        const f = Number(inp.dataset.alphaBand);
        const v = Math.max(0, Math.min(1.05, parseFloat(inp.value) || 0));
        curAlpha[f] = v;
        const bar = inp.closest('.tech-alpha-cell')?.querySelector('.tech-alpha-bar');
        if (bar) bar.style.height = `${Math.max(8, Math.round((v / 1.05) * 100))}%`;
      });
      el('techEdNrcBadge').textContent = `NRC ${catApi.computeNrc(curAlpha).toFixed(2)}`;
      const mockModel = {
        name: el('techEdName').value,
        dimensionsMm: { width: el('techEdWidth').value, height: el('techEdHeight').value, depth: el('techEdDepth').value },
        searchQuery: m.isCustom ? '' : m.searchQuery
      };
      el('techEdSearchGoogle').href = catApi.buildSearchUrl(mockModel, 'google');
      el('techEdSearchOzon').href = catApi.buildSearchUrl(mockModel, 'ozon');
      const shopVal = el('techEdShopUrl').value.trim();
      const openShop = el('techEdOpenShopLink');
      if (shopVal && /^https?:\/\//i.test(shopVal)) {
        openShop.href = shopVal;
        openShop.style.display = 'inline-flex';
      } else {
        openShop.style.display = 'none';
      }
    };

    alphaGrid.querySelectorAll('[data-alpha-band]').forEach(inp => inp.addEventListener('input', updateNrcAndLinks));
    el('techEdShopUrl').addEventListener('input', updateNrcAndLinks);
    updateNrcAndLinks();
  }

  function readTechEditorPayload() {
    const catApi = window.AcousticCatalog;
    const alpha = {};
    el('techEdAlphaGrid').querySelectorAll('[data-alpha-band]').forEach(inp => {
      alpha[inp.dataset.alphaBand] = Math.max(0, Math.min(1.05, parseFloat(inp.value) || 0));
    });
    const cat = el('techEdCategory').value;
    return {
      name: el('techEdName').value,
      brand: el('techEdBrand').value,
      description: el('techEdDesc').value,
      category: cat,
      surfaceRole: cat === 'base_material' ? el('techEdSurfaceRole').value : undefined,
      renderStyle: el('techEdRenderStyle').value,
      priceRub: Math.max(0, Math.round(parseFloat(el('techEdPrice').value) || 0)),
      unit: el('techEdUnit').value,
      packQty: Math.max(1, parseInt(el('techEdPackQty').value, 10) || 1),
      weightKg: Math.max(0.1, parseFloat(el('techEdWeight').value) || 5.0),
      dimensionsMm: {
        width: Math.max(100, parseInt(el('techEdWidth').value, 10) || 600),
        height: Math.max(100, parseInt(el('techEdHeight').value, 10) || 1200),
        depth: Math.max(5, parseInt(el('techEdDepth').value, 10) || 50)
      },
      mount: el('techEdMount').value,
      shopUrl: el('techEdShopUrl').value.trim(),
      alpha: catApi.normalizeAlphaObj(alpha)
    };
  }

  function openTechCatalogModal(focusModelId = null) {
    const modal = el('techCatalogModal');
    const catApi = window.AcousticCatalog;
    if (!modal || !catApi) return;
    if (focusModelId) {
      const m = catApi.getModelById(focusModelId);
      if (m) {
        techModalFilterCat = m.category;
        techModalActiveModelId = m.id;
      }
    }
    el('techCatFilterGroup')?.querySelectorAll('[data-tech-cat]').forEach(b => {
      b.classList.toggle('is-active', b.dataset.techCat === techModalFilterCat);
    });
    modal.hidden = false;
    modal.classList.add('is-open');
    renderTechModalList();
    el('closeTechCatalogBtn')?.focus();
  }

  function closeTechCatalogModal() {
    const modal = el('techCatalogModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.hidden = true;
  }

  function exportEstimateCsv() {
    const est = state._lastEstimate;
    const catApi = window.AcousticCatalog;
    if (!est || !catApi) return;
    const escCsv = val => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Раздел', 'Модель', 'Производитель / Тип', 'Зона монтажа', 'Габариты', 'Кол-во', 'Ед.', 'Площадь (м²)', 'Масса (кг)', 'Цена за ед. (₽)', 'Сумма (₽)', 'Ссылка'];
    const rows = [
      ...est.acousticRows.map(r => ['Акустика', r.name, r.brand, r.zone, r.dims, r.displayQty, r.unitLabel, r.area.toFixed(2), r.weight.toFixed(1), r.unitPriceRub, r.totalRub, r.model?.shopUrl || '']),
      ...est.baseRows.map(r => ['Отделка зала', r.name, r.brand, r.zone, r.dims, r.displayQty, r.unitLabel, r.area.toFixed(2), r.weight.toFixed(1), r.unitPriceRub, r.totalRub, r.model?.shopUrl || '']),
      ['ИТОГО', `Кинозал ${state.atmosLayout}`, '', `${state.L.toFixed(1)}×${state.W.toFixed(1)}×${state.H.toFixed(1)} м`, '', '', '', '', '', '', est.totalRub, '']
    ];
    const csv = '\uFEFF' + [header, ...rows].map(line => line.map(escCsv).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildProjectFilename('csv', 'смета');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Смета выгружена в ${a.download}`);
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
    const placedLateCnt = sim.panels3D.filter(p => p.kind === 'diffuser' && p.lateRole).length;
    const placedRearCnt = sim.panels3D.filter(p => p.kind === 'diffuser' && p.zoneRole === 'rear_qrd').length;
    const isPolySpec = state.roomShapeMode === 'polygon' && sim.geom;
    const roomDesc = isPolySpec
      ? `Полигон ${sim.geom.walls.length} стен (${sim.geom.areaFloor.toFixed(1)} м² × ${state.H.toFixed(1)} м, V = ${sim.V.toFixed(1)} м³)`
      : `${state.L.toFixed(1)} × ${state.W.toFixed(1)} × ${state.H.toFixed(1)} м (V = ${sim.V.toFixed(1)} м³)`;
    const specStruct = WALL_STRUCTURES[normalizeWallStructureId(state.structureMaterial || state.wallBase)];
    const specApp = resolveWallAppearance(null, state);
    const perWallCustom = (sim.geom?.walls || [])
      .filter(w => w.finishColorRal !== undefined)
      .map(w => {
        const wa = resolveWallAppearance(w, state);
        return `Стена #${w.index + 1}: ${wa.ralInfo ? wa.ralInfo.name : 'Натур.'} (LRV ${wa.lrv}%)`;
      });
    const lines = [
      `ТЕХНИЧЕСКОЕ ЗАДАНИЕ — DOLBY ATMOS 3D ПРОЕКТ (ACOUSTIC.LAB)`,
      `Формат: ${state.atmosLayout} (${state.subCount} LFE) | Зал: ${roomDesc}`,
      `Капитальная стена: ${specStruct?.name || 'Каркас'} (Rw ${specStruct?.rw || 46} дБ) | Отделка: ${specApp.finish.name} (${specApp.ralInfo ? `${specApp.ralInfo.name} — ${specApp.ralInfo.desc}, LRV ${specApp.lrv}%` : 'Натуральный оттенок'})`,
      perWallCustom.length > 0 ? `Индивидуальная окраска стен: ${perWallCustom.join('; ')}` : null,
      `Позиция слушателя MLP: X = ${state.mlp.x.toFixed(2)} м, Z = ${state.mlp.z.toFixed(2)} м, Высота ушей = ${(state.mlp.y + state.H / 2).toFixed(2)} м`,
      `RT60 (500–2k Гц): ${sim.rtMidRaw.toFixed(2)} с -> ${sim.rtMidTreated.toFixed(2)} с (Допуск: ${sim.targetMidMin.toFixed(2)}–${sim.targetMidMax.toFixed(2)} с)`,
      `Звукоизоляция стен (с учётом проёмов): ~${sim.rwEff.toFixed(1)} дБ${sim.rwDrop > 0 ? ` (−${sim.rwDrop.toFixed(1)} дБ)` : ''}`,
      ...(sim.openings && sim.openings.length > 0 ? [
        `--------------------------------------------------`,
        `ОКНА И ДВЕРИ ЗАЛА:`,
        ...sim.openings.map((op, i) => `  • #${i + 1} ${op.spec.name} | Стена: #${op.wallIndex + 1} (${op.wall}) | ${op.width.toFixed(2)}×${op.height.toFixed(2)} м | Отступ: ${op.offset.toFixed(2)} м | Низ: ${op.sill.toFixed(2)} м${op.kind === 'door' ? ` | Откр.: ${op.swing}` : ''}`)
      ] : []),
      `--------------------------------------------------`,
      `КАЛИБРОВКА КАНАЛОВ DOLBY ATMOS:`,
      ...chLines,
      `--------------------------------------------------`,
      `ВЕДОМОСТЬ МАТЕРИАЛОВ И СМЕТА (РФ):`,
      ...(state._lastEstimate
        ? [
            ...state._lastEstimate.acousticRows.map(r => `  • ${r.name}: ${r.displayQty} ${r.unitLabel} (${r.area.toFixed(2)} м²) × ${r.unitPriceRub.toLocaleString('ru-RU')} ₽ = ${r.totalRub.toLocaleString('ru-RU')} ₽`),
            ...state._lastEstimate.baseRows.map(r => `  • [Отделка] ${r.name}: ${r.displayQty} ${r.unitLabel} × ${r.unitPriceRub.toLocaleString('ru-RU')} ₽ = ${r.totalRub.toLocaleString('ru-RU')} ₽`),
            `  ИТОГО СМЕТА: ${state._lastEstimate.totalRub.toLocaleString('ru-RU')} ₽ (Акустика: ${state._lastEstimate.acousticSubtotalRub.toLocaleString('ru-RU')} ₽, Отделка: ${state._lastEstimate.baseSubtotalRub.toLocaleString('ru-RU')} ₽)`
          ]
        : [
            state.wallPanels > 0 ? `  • ${ACOUSTIC_PRODUCTS[state.wallType].name}: ${sim.panels3D.filter(p => p.kind === 'wall').length} шт. (${sim.effWallPanelArea.toFixed(2)} м²)` : null,
            placedLateCnt > 0 ? `  • Рассеиватель QRD-7: ${placedLateCnt} шт.` : null,
            state.clouds > 0 ? `  • ${ACOUSTIC_PRODUCTS.cloud.name}: ${sim.panels3D.filter(p => p.kind === 'cloud').length} шт.` : null,
            state.traps > 0 ? `  • ${ACOUSTIC_PRODUCTS.basstrap.name}: ${sim.panels3D.filter(p => p.kind === 'basstrap').length} шт.` : null,
            placedRearCnt > 0 ? `  • ${ACOUSTIC_PRODUCTS.diffuser.name}: ${placedRearCnt} шт.` : null
          ]),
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
        el('tabCatalog')?.classList.toggle('is-active', tab === 'catalog');
        if (tab === 'materials') {
          requestAnimationFrame(() => ChartsController.refreshMiniRt60());
        } else if (tab === 'catalog') {
          renderCatalogQuickList();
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
      const geom = getActiveRoomGeometry(state);
      const coords = computeDolbyCoordsFromMlp({ ...state, badPositions: false }, state.mlp);
      ['L', 'C', 'R'].forEach(id => {
        if (state.speakers[id] && coords[id]) {
          state.speakers[id] = { id, ...clampNodeToRoom(coords[id], DOLBY_SPECS[id].role, state.L, state.W, state.H, geom.poly) };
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

    el('ctrlWallStructure')?.addEventListener('change', e => {
      const nextStruct = normalizeWallStructureId(e.target.value, 'frame');
      state.structureMaterial = nextStruct;
      state.wallBase = WALL_STRUCTURES[nextStruct]?.catalogKey || 'drywall';
      if (window.AcousticCatalog?.WALL_BASE_TO_MODEL[state.wallBase]) {
        state.catalogSelections.base_wall = window.AcousticCatalog.WALL_BASE_TO_MODEL[state.wallBase];
      }
      const geom = getActiveRoomGeometry(state);
      state.walls = buildWallsFromPolygon(geom.poly, state.walls, state.wallBase, state.screenWallIndex || 0, {
        preserveStructure: false,
        preserveFinish: true,
        defaultStructure: nextStruct
      });
      syncControlsFromState();
      renderCatalogQuickList();
      recalculate();
      showToast(`Капитальная стена: ${WALL_STRUCTURES[nextStruct].name} (Rw ${WALL_STRUCTURES[nextStruct].rw} дБ)`);
    });

    el('ctrlWallFinish')?.addEventListener('change', e => {
      const nextFinish = normalizeWallFinishId(e.target.value, 'paint');
      state.finishMaterial = nextFinish;
      // При выборе фактурной лофт/деревянной отделки сбрасываем принудительный цвет к натуральному
      if (['brick_decor', 'arch_concrete', 'wood_veneer'].includes(nextFinish)) {
        state.finishColorRal = null;
      } else if (!state.finishColorRal) {
        state.finishColorRal = WALL_FINISHES[nextFinish]?.defaultRal || '7016';
      }
      const geom = getActiveRoomGeometry(state);
      state.walls = buildWallsFromPolygon(geom.poly, state.walls, state.wallBase, state.screenWallIndex || 0, {
        preserveStructure: true,
        preserveFinish: false,
        preserveColor: false,
        defaultFinish: nextFinish
      });
      syncControlsFromState();
      recalculate();
      showToast(`Финишная отделка: ${WALL_FINISHES[nextFinish].name}`);
    });

    el('ctrlWallColorScope')?.addEventListener('change', () => {
      syncWallRalUI(getActiveRoomGeometry(state));
    });

    el('wallRalSwatches')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-wall-ral]');
      if (!btn) return;
      applyWallRalSelection(btn.dataset.wallRal);
    });

    el('wallScreenBlackBtn')?.addEventListener('click', () => {
      const geom = getActiveRoomGeometry(state);
      const scrIdx = geom.screenWallIndex || 0;
      state.walls = geom.walls.map((w, wi) => (wi === scrIdx ? { ...w, finishColorRal: '9005' } : { ...w }));
      if (el('ctrlWallColorScope')) el('ctrlWallColorScope').value = String(scrIdx);
      syncControlsFromState();
      recalculate();
      showToast(`Экранная стена #${scrIdx + 1} окрашена в RAL 9005 (Глубокий чёрный, LRV 0%)`);
    });
    el('ctrlFloorBase').addEventListener('change', e => {
      state.floorBase = e.target.value;
      if (window.AcousticCatalog?.FLOOR_BASE_TO_MODEL[state.floorBase]) {
        state.catalogSelections.base_floor = window.AcousticCatalog.FLOOR_BASE_TO_MODEL[state.floorBase];
      }
      renderCatalogQuickList();
      recalculate();
    });

    if (el('ctrlRoomShapeMode')) {
      el('ctrlRoomShapeMode').addEventListener('change', e => {
        if (e.target.value === 'polygon') {
          if (!Array.isArray(state.polygon) || state.polygon.length < 3) {
            state.polygon = rectToPolygon(state.L, state.W);
          }
          state.roomShapeMode = 'polygon';
          state.walls = buildWallsFromPolygon(state.polygon, state.walls, state.wallBase, state.screenWallIndex || 0, {
            defaultStructure: state.structureMaterial,
            defaultFinish: state.finishMaterial
          });
        } else {
          state.roomShapeMode = 'rectangular';
          state.polygon = rectToPolygon(state.L, state.W);
          state.screenWallIndex = 0;
          state.walls = buildWallsFromPolygon(state.polygon, state.walls, state.wallBase, 0, {
            preserveMaterial: false,
            defaultStructure: state.structureMaterial,
            defaultFinish: state.finishMaterial
          });
        }
        syncControlsFromState();
        recalculate();
      });
    }

    if (el('openFloorplanImporterBtn')) {
      el('openFloorplanImporterBtn').addEventListener('click', () => {
        const mod = window.RoomFloorplanImporter;
        if (!mod || typeof mod.openFloorplanImporter !== 'function') {
          showToast('Модуль редактора плана ещё загружается...');
          return;
        }
        mod.openFloorplanImporter(
          {
            polygon: getActiveRoomGeometry(state).poly,
            screenWallIndex: state.screenWallIndex,
            walls: state.walls,
            ceilingPhotoTextureId: state.ceilingPhotoTextureId,
            ceilingPhotoMeta: state.ceilingPhotoMeta,
            ceilingPhotoSeeThrough: state.ceilingPhotoSeeThrough !== false,
            H: state.H
          },
          payload => applyFloorplanImporterPayload(payload)
        );
      });
    }

    window.addEventListener('acoustic-fdtd-ready', () => {
      if (state.roomShapeMode === 'polygon') recalculate();
    });

    window.addEventListener('wall-texture:changed', () => {
      syncControlsFromState();
    });

    const ATMOS_ARCH_COLLAPSED_KEY = 'acoustic_atmos_arch_collapsed_v1';
    const OPENINGS_COLLAPSED_KEY = 'acoustic_atmos_openings_collapsed_v1';
    const ROOM_SHAPE_COLLAPSED_KEY = 'acoustic_atmos_room_shape_collapsed_v1';

    try {
      const aaSaved = localStorage.getItem(ATMOS_ARCH_COLLAPSED_KEY);
      setDeckGroupCollapsed('atmosArchGroup', 'toggleAtmosArchGroupBtn', aaSaved === '1', null);

      const opSaved = localStorage.getItem(OPENINGS_COLLAPSED_KEY);
      if (opSaved === '1') {
        setDeckGroupCollapsed('openingsGroup', 'toggleOpeningsGroupBtn', true, null);
      }
      const rsSaved = localStorage.getItem(ROOM_SHAPE_COLLAPSED_KEY);
      if (rsSaved === '1') {
        setDeckGroupCollapsed('roomShapeGroup', 'toggleRoomShapeGroupBtn', true, null);
        updateRoomShapeBadge();
      }
    } catch (_) {}

    if (el('toggleAtmosArchGroupBtn')) {
      el('toggleAtmosArchGroupBtn').addEventListener('click', () => {
        const groupEl = el('atmosArchGroup');
        const nextCollapsed = !groupEl?.classList.contains('is-collapsed');
        setDeckGroupCollapsed('atmosArchGroup', 'toggleAtmosArchGroupBtn', nextCollapsed, ATMOS_ARCH_COLLAPSED_KEY);
      });
    }

    if (el('toggleOpeningsGroupBtn')) {
      el('toggleOpeningsGroupBtn').addEventListener('click', () => {
        const groupEl = el('openingsGroup');
        const nextCollapsed = !groupEl?.classList.contains('is-collapsed');
        setDeckGroupCollapsed('openingsGroup', 'toggleOpeningsGroupBtn', nextCollapsed, OPENINGS_COLLAPSED_KEY);
      });
    }

    if (el('toggleRoomShapeGroupBtn')) {
      el('toggleRoomShapeGroupBtn').addEventListener('click', () => {
        const groupEl = el('roomShapeGroup');
        const nextCollapsed = !groupEl?.classList.contains('is-collapsed');
        setDeckGroupCollapsed('roomShapeGroup', 'toggleRoomShapeGroupBtn', nextCollapsed, ROOM_SHAPE_COLLAPSED_KEY);
        updateRoomShapeBadge();
      });
    }

    const addOpening = kind => {
      const isDoor = kind === 'door';
      const geom = getActiveRoomGeometry(state);
      const targetWallIdx = isDoor ? Math.min(geom.walls.length - 1, 2) : Math.min(geom.walls.length - 1, 3);
      const wObj = geom.walls[targetWallIdx] || geom.walls[0];
      const defaultWall = wObj.legacyWall || `wall_${targetWallIdx}`;
      const span = wObj.length;
      const newOp = {
        id: `op_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        kind,
        subtype: isDoor ? 'door_hollow' : 'window_std',
        wall: defaultWall,
        wallIndex: targetWallIdx,
        offset: Number((span * 0.5).toFixed(1)),
        width: isDoor ? 0.9 : 1.5,
        height: isDoor ? Math.min(2.1, Number((state.H - 0.15).toFixed(1))) : Math.min(1.5, Number((state.H - 0.95).toFixed(1))),
        sill: isDoor ? 0 : 0.85,
        swing: 'out'
      };
      state.openings = [...(state.openings || []), newOp];
      selectedOpeningId = newOp.id;
      setDeckGroupCollapsed('openingsGroup', 'toggleOpeningsGroupBtn', false, OPENINGS_COLLAPSED_KEY);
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
        if (state.roomShapeMode !== 'polygon' && (key === 'L' || key === 'W')) {
          state.polygon = rectToPolygon(state.L, state.W);
          state.walls = buildWallsFromPolygon(state.polygon, state.walls, state.wallBase, state.screenWallIndex || 0);
        }
        syncSliderFill(e.target);
        if (enforceSeatingConstraints(state)) {
          syncControlsFromState();
          showToast('Зал слишком мал (L < 4.6 м) — 2-й ряд кресел удалён');
        } else {
          syncControlsFromState();
        }
        ensureActiveSpeakersMatchConfig();
        state.activePreset = '';
        if (el('presetSelect')) el('presetSelect').value = '';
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
        if (window.AcousticCatalog?.WALL_TYPE_TO_MODEL[state.wallType]) {
          state.catalogSelections.wall_absorber = window.AcousticCatalog.WALL_TYPE_TO_MODEL[state.wallType];
        }
        document.querySelectorAll('#wallPanelTypeGroup .mat-pill').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderCatalogQuickList();
        recalculate();
      });
    });

    document.querySelectorAll('[data-panel-size]').forEach(chk => {
      chk.addEventListener('change', () => {
        const key = chk.dataset.panelSize;
        state.allowedPanelSizes[key] = chk.checked;
        if (key === 'diffuserPixels') {
          if (window.AcousticCatalog && state.catalogSelections?.diffuser === 'df_echoton_pixels_600') {
            state.catalogSelections.diffuser = 'df_qrd7_wood_600';
          }
          renderCatalogQuickList();
          showToast(chk.checked
            ? 'Добавлен 2D-диффузор Echoton Pixels для поздних отражений (в дополнение к тыловым Шрёдера QRD)'
            : '2D-диффузор Echoton Pixels отключён — везде используются тыловые Шрёдера QRD');
        }
        const chip = chk.closest('.panel-size-chip');
        if (chip) chip.classList.toggle('is-checked', chk.checked);
        if (key === 'wallHoriz') {
          showToast(chk.checked ? 'Разрешён горизонтальный разворот панелей 1200×600 мм' : 'Строго вертикальный монтаж 600×1200 мм');
        }
        recalculate();
      });
    });

    el('ctrlAutoThickness')?.addEventListener('click', () => {
      state.autoThickness = !(state.autoThickness !== false);
      syncControlsFromState();
      recalculate();
      showToast(state.autoThickness
        ? 'Авто-толщина включена: SBIR/тыл ≥ 100 мм, стандартные отражения 50 мм'
        : 'Авто-толщина отключена: используется единая модель из каталога');
    });

    el('restoreHiddenPanelsBtn')?.addEventListener('click', () => {
      const ov = state.panelOverrides || {};
      Object.keys(ov).forEach(k => {
        if (ov[k]?.hidden) {
          if (ov[k].modelId || ov[k].customColorHex || ov[k].edgeColorHex || ov[k].printTextureId) delete ov[k].hidden;
          else delete ov[k];
        }
      });
      syncControlsFromState();
      recalculate();
      showToast('Скрытые панели восстановлены');
    });

    el('resetAllPanelOverridesBtn')?.addEventListener('click', () => {
      state.panelOverrides = {};
      state.manualPanels = [];
      closePanel3DInspector();
      syncControlsFromState();
      recalculate();
      showToast('Все ручные замены и панели по лучам сброшены');
    });

    el('p3dCloseBtn')?.addEventListener('click', closePanel3DInspector);

    el('p3dModelSelect')?.addEventListener('change', e => {
      if (activeReflectionMeta) {
        const m = window.AcousticCatalog?.getModelById?.(e.target.value);
        const hintEl = el('p3dReflHint');
        if (m && hintEl) {
          hintEl.style.display = 'block';
          hintEl.textContent = `Выбрано: ${m.dimensionsMm.height}×${m.dimensionsMm.width}×${m.dimensionsMm.depth} мм • ${window.AcousticCatalog.formatRub(m.priceRub)}/${m.unit}`;
        }
        return;
      }
      if (!activePanelMeta) return;
      const newModelId = e.target.value;
      const manualTarget = (state.manualPanels || []).find(mp => mp.id === activePanelMeta.panelId);
      if (manualTarget) {
        const prevSnapshot = { ...manualTarget };
        const m = window.AcousticCatalog?.getModelById?.(newModelId);
        manualTarget.modelId = newModelId;
        if (m?.dimensionsMm) {
          manualTarget.w = Math.max(0.24, m.dimensionsMm.width / 1000);
          manualTarget.h = Math.max(0.24, m.dimensionsMm.height / 1000);
        }
        const geom = getActiveRoomGeometry(state);
        const occupied = (state.simResult?.panels3D || []).filter(
          p => p.panelId !== manualTarget.id && (p.kind === 'basstrap' || p.isManual)
        );
        const check = resolveManualPanelPlacement(
          manualTarget,
          state,
          geom,
          normalizeOpenings(state),
          occupied
        );
        if (check.blocked) {
          Object.assign(manualTarget, prevSnapshot);
          e.target.value = prevSnapshot.modelId;
          showToast(check.reason || 'Выбранная модель не помещается в эту точку');
          return;
        }
        Object.assign(manualTarget, check);
        if (state.panelOverrides) delete state.panelOverrides[manualTarget.id];
      } else {
        const ids = activePanelMeta.mergedPanelIds?.length ? activePanelMeta.mergedPanelIds : [activePanelMeta.panelId];
        if (!state.panelOverrides) state.panelOverrides = {};
        ids.forEach(pid => {
          state.panelOverrides[pid] = {
            ...(state.panelOverrides[pid] || {}),
            modelId: newModelId,
            locked: true
          };
        });
      }
      syncControlsFromState();
      recalculate();
      const updated = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId);
      if (updated) renderPanel3DInspector({ ...activePanelMeta, ...updated });
      showToast('Модель объекта заменена и учтена в RT60 и смете');
    });

    el('p3dInstallReflBtn')?.addEventListener('click', () => {
      if (!activeReflectionMeta || activeReflectionMeta.surfaceType === 'floor') return;
      const catApi = window.AcousticCatalog;
      const modelId = el('p3dModelSelect')?.value;
      const model = catApi?.getModelById?.(modelId);
      if (!model) return;

      const geom = getActiveRoomGeometry(state);
      const openings = normalizeOpenings(state);
      const id = `manual_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const isCeiling = activeReflectionMeta.surfaceType === 'ceiling';
      const rawSpec = {
        id,
        reflectionId: activeReflectionMeta.reflectionId,
        channelId: activeReflectionMeta.channelId,
        modelId: model.id,
        surfaceType: activeReflectionMeta.surfaceType,
        wall: activeReflectionMeta.wall,
        wallIndex: activeReflectionMeta.wallIndex,
        u: activeReflectionMeta.wallLocalU || 0,
        v: activeReflectionMeta.wallLocalY || 0,
        x: activeReflectionMeta.pointEngine[0],
        z: activeReflectionMeta.pointEngine[2],
        w: Math.max(0.24, (model.dimensionsMm?.width || 600) / 1000),
        h: Math.max(0.24, (model.dimensionsMm?.height || (isCeiling ? 1200 : 1200)) / 1000)
      };

      const occupied = (state.simResult?.panels3D || []).filter(p => p.kind === 'basstrap' || p.isManual);
      const resolved = resolveManualPanelPlacement(rawSpec, state, geom, openings, occupied);
      if (resolved.blocked) {
        showToast(resolved.reason || 'Невозможно установить панель: зона занята АС Atmos или проёмом');
        return;
      }

      const finalModelId = resolved.modelIdOverride || rawSpec.modelId;
      const finalModel = catApi?.getModelById?.(finalModelId) || model;
      const newEntry = { ...rawSpec, ...resolved, modelId: finalModelId };
      if (!Array.isArray(state.manualPanels)) state.manualPanels = [];
      state.manualPanels.push(newEntry);

      state.compareRaw = false;
      el('compareRawBtn')?.classList.remove('is-raw');
      if (el('compareRawLabel')) el('compareRawLabel').textContent = 'С отделкой';
      state.layers.panels = true;
      state.selectedReflectionId = null;
      state.selectedPanelId = id;

      syncControlsFromState();
      recalculate();

      const placed = (state.simResult?.panels3D || []).find(p => p.panelId === id);
      if (placed) {
        renderPanel3DInspector(placed);
        window.Viewport3D?.highlightPanel?.(placed);
      } else {
        closePanel3DInspector();
      }
      showToast(resolved.shifted
        ? `Установлена «${finalModel.name}» (со сдвигом/адаптацией под АС Atmos и проёмы)`
        : `Установлена «${finalModel.name}» в точку отражения ${activeReflectionMeta.channelId}`);
    });

    el('p3dEditPanelBtn')?.addEventListener('click', () => {
      if (!activeReflectionMeta?.hitPanel) return;
      const target = (state.simResult?.panels3D || []).find(p => p.panelId === activeReflectionMeta.hitPanel.panelId) || activeReflectionMeta.hitPanel;
      selectPanel3D(target);
      window.Viewport3D?.highlightPanel?.(target);
      window.Viewport3D?.syncScene?.();
    });

    el('p3dApplyZoneBtn')?.addEventListener('click', () => {
      if (!activePanelMeta) return;
      const curPanel = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId) || activePanelMeta;
      const newModelId = el('p3dModelSelect').value;
      const targetRole = activePanelMeta.zoneRole;
      const sameZonePanels = (state.simResult?.panels3D || []).filter(p => p.zoneRole === targetRole);
      if (!state.panelOverrides) state.panelOverrides = {};
      sameZonePanels.forEach(p => {
        state.panelOverrides[p.panelId] = {
          modelId: newModelId,
          customColorHex: curPanel.customColorHex || null,
          customColorName: curPanel.customColorName || null,
          edgeColorHex: curPanel.edgeColorHex || null,
          edgeColorName: curPanel.edgeColorName || null,
          printTextureId: curPanel.printTextureId || null,
          printMeta: curPanel.printMeta ? { ...curPanel.printMeta } : null,
          locked: true
        };
      });
      syncControlsFromState();
      recalculate();
      const updated = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId);
      if (updated) renderPanel3DInspector({ ...activePanelMeta, ...updated });
      showToast(`Модель и отделка применены ко всем в зоне (${sameZonePanels.length} шт.)`);
    });

    el('p3dResetBtn')?.addEventListener('click', () => {
      if (!activePanelMeta) return;
      const manualTarget = (state.manualPanels || []).find(mp => mp.id === activePanelMeta.panelId);
      if (manualTarget) {
        manualTarget.customColorHex = null;
        manualTarget.customColorName = null;
        manualTarget.edgeColorHex = null;
        manualTarget.edgeColorName = null;
        manualTarget.printTextureId = null;
        manualTarget.printMeta = null;
      } else if (state.panelOverrides) {
        const ids = activePanelMeta.mergedPanelIds?.length ? activePanelMeta.mergedPanelIds : [activePanelMeta.panelId];
        ids.forEach(pid => delete state.panelOverrides[pid]);
      }
      syncControlsFromState();
      recalculate();
      const updated = (state.simResult?.panels3D || []).find(p => p.panelId === activePanelMeta.panelId);
      if (updated) renderPanel3DInspector({ ...activePanelMeta, ...updated });
      showToast('Восстановлены авто-подбор, цвет и принт по умолчанию');
    });

    el('p3dHideBtn')?.addEventListener('click', () => {
      if (!activePanelMeta) return;
      const manualIdx = (state.manualPanels || []).findIndex(mp => mp.id === activePanelMeta.panelId);
      if (manualIdx !== -1) {
        state.manualPanels.splice(manualIdx, 1);
        closePanel3DInspector();
        syncControlsFromState();
        recalculate();
        showToast('Ручная панель удалена из 3D-сцены и сметы');
        return;
      }
      const ids = activePanelMeta.mergedPanelIds?.length ? activePanelMeta.mergedPanelIds : [activePanelMeta.panelId];
      if (!state.panelOverrides) state.panelOverrides = {};
      ids.forEach(pid => {
        state.panelOverrides[pid] = { ...(state.panelOverrides[pid] || {}), hidden: true, locked: true };
      });
      closePanel3DInspector();
      syncControlsFromState();
      recalculate();
      showToast('Объект скрыт из расчёта и 3D-сцены');
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (state.selectedPanelId || state.selectedReflectionId) && !el('techCatalogModal')?.classList.contains('is-open')) {
        closePanel3DInspector();
        window.Viewport3D?.syncScene?.();
      }
    });

    // Обработчики каталога моделей РФ, бюджета и технического модального окна
    el('ctrlIncludeBaseEstimate')?.addEventListener('click', () => {
      state.includeBaseInEstimate = !(state.includeBaseInEstimate !== false);
      el('ctrlIncludeBaseEstimate').setAttribute('aria-checked', String(state.includeBaseInEstimate));
      recalculate();
    });
    el('topBudgetOpenCatalogBtn')?.addEventListener('click', () => {
      document.querySelector('.deck-tab-btn[data-tab="catalog"]')?.click();
    });
    el('topBudgetEditBtn')?.addEventListener('click', () => openTechCatalogModal());
    el('openTechCatalogBtn')?.addEventListener('click', () => openTechCatalogModal());
    el('openCatalogFromSpecBtn')?.addEventListener('click', () => openTechCatalogModal());
    el('exportCsvSpecBtn')?.addEventListener('click', exportEstimateCsv);
    el('closeTechCatalogBtn')?.addEventListener('click', closeTechCatalogModal);
    el('techCatalogModal')?.addEventListener('click', e => {
      if (e.target === el('techCatalogModal')) closeTechCatalogModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && el('techCatalogModal')?.classList.contains('is-open')) {
        closeTechCatalogModal();
      }
    });

    el('techCatFilterGroup')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-tech-cat]');
      if (!btn) return;
      techModalFilterCat = btn.dataset.techCat;
      el('techCatFilterGroup').querySelectorAll('[data-tech-cat]').forEach(b => b.classList.toggle('is-active', b === btn));
      renderTechModalList();
    });
    el('techCatSearchInput')?.addEventListener('input', e => {
      techModalSearch = e.target.value || '';
      renderTechModalList();
    });
    el('techEdCategory')?.addEventListener('change', e => {
      el('techEdSurfaceRoleWrap').style.display = e.target.value === 'base_material' ? 'flex' : 'none';
    });
    el('techEdUnit')?.addEventListener('change', e => {
      el('techEdPackWrap').style.display = e.target.value === 'уп.' ? 'flex' : 'none';
    });

    const createDiyAndOpen = () => {
      const catApi = window.AcousticCatalog;
      if (!catApi) return;
      const defaultCat = (techModalFilterCat && techModalFilterCat !== 'all') ? techModalFilterCat : 'wall_absorber';
      const created = catApi.addCustomModel({
        category: defaultCat,
        surfaceRole: defaultCat === 'base_material' ? 'wall' : undefined,
        name: 'Своя / DIY модель',
        brand: 'DIY (Своими руками, РФ)',
        description: 'Пользовательская конструкция (задайте размеры, α(f) и цену)',
        dimensionsMm: defaultCat === 'ceiling_cloud' ? { width: 1200, height: 1200, depth: 80 } : { width: 600, height: 1200, depth: 100 },
        weightKg: 7.5,
        mount: 'Пользовательский крепёж',
        unit: defaultCat === 'base_material' ? 'м²' : 'шт',
        priceRub: 2500,
        alpha: { 63: 0.25, 125: 0.52, 250: 0.80, 500: 0.92, 1000: 0.95, 2000: 0.92, 4000: 0.88, 8000: 0.84 }
      });
      openTechCatalogModal(created.id);
      renderCatalogQuickList();
      showToast('Создана новая DIY-модель — задайте α(f), размеры и цену');
    };
    el('addCustomDiyModelBtn')?.addEventListener('click', createDiyAndOpen);
    el('techCatNewModelBtn')?.addEventListener('click', createDiyAndOpen);

    el('resetCatalogDefaultsBtn')?.addEventListener('click', () => {
      const catApi = window.AcousticCatalog;
      if (!catApi) return;
      const defs = catApi.DEFAULT_SELECTED_MODELS;
      state.catalogSelections = {
        ...defs,
        base_wall: catApi.WALL_BASE_TO_MODEL[state.wallBase] || defs.base_wall,
        base_floor: catApi.FLOOR_BASE_TO_MODEL[state.floorBase] || defs.base_floor,
        base_ceiling: defs.base_ceiling
      };
      state.wallType = 'broadband';
      state.autoThickness = true;
      state.panelOverrides = {};
      if (state.allowedPanelSizes) {
        state.allowedPanelSizes.diffuserPixels = true;
      }
      closePanel3DInspector();
      syncControlsFromState();
      recalculate();
      showToast('Модели каталога сброшены к заводским настройкам');
    });

    el('factoryResetProjectBtn')?.addEventListener('click', () => {
      StateStorage.clear();
      window.WallTextureStore?.clearAll?.();
      (window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore)?.clearAll?.();
      const catApi = window.AcousticCatalog;
      const cfgClone = JSON.parse(JSON.stringify(PRESETS.atmos714));
      const rectPoly = rectToPolygon(cfgClone.L, cfgClone.W);
      closePanel3DInspector();
      Object.assign(state, cfgClone, {
        badPositions: false,
        roomShapeMode: 'rectangular',
        polygon: rectPoly,
        screenWallIndex: 0,
        walls: buildWallsFromPolygon(rectPoly, [], cfgClone.wallBase || 'drywall', 0, {
          defaultStructure: cfgClone.structureMaterial,
          defaultFinish: cfgClone.finishMaterial
        }),
        ceilingPhotoTextureId: null,
        ceilingPhotoMeta: null,
        ceilingPhotoSeeThrough: true,
        openings: cfgClone.openings || [],
        activePreset: 'atmos714',
        panelPriority: 'walls',
        autoThickness: true,
        includeBaseInEstimate: true,
        allowedPanelSizes: {
          wallHoriz: true,
          wallMini: true,
          cloudCompact: true,
          trapMini: true,
          diffuserPixels: true
        },
        catalogSelections: catApi ? { ...catApi.DEFAULT_SELECTED_MODELS } : {},
        panelColorDefaults: { wall: null, cloud: null, basstrap: null, diffuser: null },
        panelOverrides: {},
        manualPanels: [],
        selectedReflectionId: null,
        compareRaw: false,
        _fdtdModalCache: null
      });
      generateStandardDolbyPositions(state);
      window.Viewport3D?.setAtmosObjectVisible?.(true, { persist: true });
      window.Viewport3D?.setWallTexturesVisible?.(false, { persist: true });
      el('compareRawBtn')?.classList.remove('is-raw');
      el('compareRawBtn')?.setAttribute('aria-pressed', 'false');
      if (el('compareRawLabel')) el('compareRawLabel').textContent = 'С отделкой';
      setActiveUserPreset('');
      renderUserPresetsSelect('');
      syncControlsFromState();
      recalculate();
      Viewport3D.triggerPulse();
      showToast('Выполнен полный сброс проекта к заводским настройкам');
    });

    const commitTechEditor = useInProject => {
      const catApi = window.AcousticCatalog;
      if (!catApi || !techModalActiveModelId) return;
      const patch = readTechEditorPayload();
      const updated = catApi.saveModelOverride(techModalActiveModelId, patch);
      if (!updated) return;
      if (useInProject) {
        const slotKey = updated.category === 'base_material'
          ? `base_${updated.surfaceRole || 'wall'}`
          : updated.category;
        applyCatalogSelectionToState(slotKey, updated.id);
      } else {
        renderCatalogQuickList();
        recalculate();
      }
      renderTechModalList();
      showToast(useInProject ? `Сохранено и применено: ${updated.name}` : `Параметры сохранены: ${updated.name}`);
    };
    el('techCatEditorForm')?.addEventListener('submit', e => {
      e.preventDefault();
      commitTechEditor(false);
    });
    el('techEdSaveUseBtn')?.addEventListener('click', () => commitTechEditor(true));
    el('techEdResetBtn')?.addEventListener('click', () => {
      const catApi = window.AcousticCatalog;
      if (!catApi || !techModalActiveModelId) return;
      catApi.resetModelOverride(techModalActiveModelId);
      renderTechModalList();
      renderCatalogQuickList();
      recalculate();
      showToast('Параметры модели сброшены к заводским');
    });
    el('techEdDeleteBtn')?.addEventListener('click', () => {
      const catApi = window.AcousticCatalog;
      if (!catApi || !techModalActiveModelId) return;
      const deletedId = techModalActiveModelId;
      if (catApi.deleteCustomModel(deletedId)) {
        state.catalogSelections = catApi.resolveSelections(state.catalogSelections);
        techModalActiveModelId = null;
        renderTechModalList();
        renderCatalogQuickList();
        recalculate();
        showToast('Пользовательская DIY-модель удалена');
      }
    });

    const bindNodeAxis = (id, axis) => {
      el(id).addEventListener('input', e => {
        const val = parseFloat(e.target.value);
        const target = state.selectedNodeId === 'MLP' ? state.mlp : state.speakers[state.selectedNodeId];
        if (!target) return;
        const nextPt = { ...target };
        if (axis === 'y') nextPt.y = val - state.H / 2;
        else nextPt[axis] = val;
        const role = state.selectedNodeId === 'MLP' ? 'mlp' : (DOLBY_SPECS[state.selectedNodeId]?.role || 'bed');
        const geom = getActiveRoomGeometry(state);
        Object.assign(target, clampNodeToRoom(nextPt, role, state.L, state.W, state.H, geom.isPoly ? geom.poly : null));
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
        const { L, W, H } = state;
        const geom = getActiveRoomGeometry(state);
        const scrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
        const depthAtCenter = geom.isPoly
          ? rayPolygonDistance2D(scrWall.mid.x + scrWall.normal.x * 0.15, scrWall.mid.z + scrWall.normal.z * 0.15, scrWall.normal.x, scrWall.normal.z, geom.poly) + 0.15
          : L;

        if (p === 'rule38') {
          const cand = geom.isPoly
            ? { x: scrWall.mid.x + scrWall.normal.x * (depthAtCenter * 0.62), y: -H / 2 + 1.12, z: scrWall.mid.z + scrWall.normal.z * (depthAtCenter * 0.62) }
            : { x: L * 0.12, y: -H / 2 + 1.12, z: 0 };
          state.mlp = clampNodeToRoom(cand, 'mlp', L, W, H, geom.poly);
          if (geom.isPoly && !isScreenVisibleFromPoint(state.mlp, state, geom)) {
            state.mlp = clampNodeToRoom(findBestVisibleMlpInPolygon(state, geom), 'mlp', L, W, H, geom.poly);
          }
          showToast('MLP: золотое правило 38% длины от тыла');
        } else if (p === 'thx45') {
          const { scrW } = getScreenDimensions(state);
          const targetDist = Math.min(depthAtCenter - 0.75, scrW / (2 * Math.tan(22.5 * Math.PI / 180)));
          const cand = geom.isPoly
            ? { x: scrWall.mid.x + scrWall.normal.x * targetDist, y: -H / 2 + 1.12, z: scrWall.mid.z + scrWall.normal.z * targetDist }
            : { x: Math.min(L / 2 - 0.8, -L / 2 + targetDist), y: -H / 2 + 1.12, z: 0 };
          state.mlp = clampNodeToRoom(cand, 'mlp', L, W, H, geom.poly);
          showToast('MLP: угол просмотра THX 45° от экрана');
        } else if (p === 'row2') {
          if (!canFitSecondRow(state)) {
            showToast('Зал слишком мал — 2-й ряд недоступен');
            return;
          }
          state.seatingRows = 2;
          el('ctrlSeatingRows').value = '2';
          const distRow2 = Math.min(depthAtCenter - 0.65, depthAtCenter * 0.62 + 1.25);
          const cand = geom.isPoly
            ? { x: scrWall.mid.x + scrWall.normal.x * distRow2, y: -H / 2 + 1.44, z: scrWall.mid.z + scrWall.normal.z * distRow2 }
            : { x: Math.min(L / 2 - 0.65, L * 0.12 + 1.25), y: -H / 2 + 1.44, z: 0 };
          state.mlp = clampNodeToRoom(cand, 'mlp', L, W, H, geom.poly);
          showToast('MLP переключён на 2-й ряд на подиуме (+0.32 м)');
        } else if (p === 'centerBad') {
          const centroid = geom.isPoly ? getPolygonCentroid(geom.poly) : { x: 0, z: 0 };
          state.mlp = clampNodeToRoom({ x: centroid.x, y: -H / 2 + 1.12, z: centroid.z }, 'mlp', L, W, H, geom.poly);
          showToast('Тест: центр комнаты — максимальный провал баса!');
        }
        state.selectedNodeId = 'MLP';
        recalculate();
      });
    });

    el('resetDolbyLayoutBtn').addEventListener('click', () => {
      const geom = getActiveRoomGeometry(state);
      state.mlp = clampNodeToRoom(state.mlp, 'mlp', state.L, state.W, state.H, geom.poly);
      let mlpRelocated = false;
      if (geom.isPoly && !isScreenVisibleFromPoint(state.mlp, state, geom)) {
        state.mlp = clampNodeToRoom(findBestVisibleMlpInPolygon(state, geom), 'mlp', state.L, state.W, state.H, geom.poly);
        mlpRelocated = true;
      }
      state.screenDiag = geom.isPoly
        ? getOptimalScreenDiagForMlp(state.mlp, state)
        : getOptimalScreenDiagForMlp(state.mlp.x, state.L, state.W, state.H);
      if (state.screenDiag < 100) state.atScreen = false;
      alignSpeakersToCurrentMlp(state);

      const baseSim = runAcousticSimulation({ ...state, wallPanels: 0, lateDiffusers: 0, clouds: 0, traps: 0, diffusers: 0 });
      const V = baseSim.V;
      const floorArea = V / Math.max(2.2, state.H);
      const targetMid = (baseSim.targetMidMin + baseSim.targetMidMax) * 0.5;
      const optTraps = (baseSim.hasDimMatch || V > 110 || Math.abs(state.mlp.z) > state.W * 0.22) ? 6 : 4;
      const optClouds = Math.max(2, Math.min(8, Math.round(floorArea / 10)));
      const optDiffusers = state.L >= 4.5 ? (state.W >= 4.6 ? 6 : 4) : 0;
      const optLateDiffusers = V > 110 ? 6 : (V > 65 ? 4 : 2);

      let bestWP = 10, bestErr = Infinity;
      for (let wp = 0; wp <= 44; wp += 2) {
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
      showToast(mlpRelocated
        ? `MLP перемещён в зону прямой видимости экрана: ${state.screenDiag}", ${state.atmosLayout} и ${bestWP} панелей`
        : `Выровнено по MLP: экран ${state.screenDiag}", каналы ${state.atmosLayout} и ${bestWP} панелей`);
    });

    el('presetSelect')?.addEventListener('change', e => {
      const pKey = e.target.value;
      const cfg = PRESETS[pKey];
      if (!cfg) return;
      const cfgClone = JSON.parse(JSON.stringify(cfg));
      const rectPoly = rectToPolygon(cfgClone.L, cfgClone.W);
      const catApi = window.AcousticCatalog;
      const presetCatalog = catApi ? {
        ...catApi.DEFAULT_SELECTED_MODELS,
        wall_absorber: catApi.WALL_TYPE_TO_MODEL[cfgClone.wallType] || catApi.DEFAULT_SELECTED_MODELS.wall_absorber,
        base_wall: catApi.WALL_BASE_TO_MODEL[cfgClone.wallBase] || catApi.DEFAULT_SELECTED_MODELS.base_wall,
        base_floor: catApi.FLOOR_BASE_TO_MODEL[cfgClone.floorBase] || catApi.DEFAULT_SELECTED_MODELS.base_floor
      } : {};
      const prevAtmosActive = state.atmosObjectActive !== false;
      const prevWallTextures = Boolean(state.layers?.wallTextures);
      closePanel3DInspector();
      window.WallTextureStore?.clearAll?.();
      (window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore)?.clearAll?.();
      Object.assign(state, cfgClone, {
        badPositions: Boolean(cfgClone.badPositions),
        roomShapeMode: 'rectangular',
        polygon: rectPoly,
        screenWallIndex: 0,
        walls: buildWallsFromPolygon(rectPoly, [], cfgClone.wallBase || 'drywall', 0),
        ceilingPhotoTextureId: null,
        ceilingPhotoMeta: null,
        ceilingPhotoSeeThrough: true,
        openings: cfgClone.openings || [],
        activePreset: pKey,
        catalogSelections: presetCatalog,
        autoThickness: true,
        panelColorDefaults: { wall: null, cloud: null, basstrap: null, diffuser: null },
        panelOverrides: {},
        manualPanels: [],
        selectedReflectionId: null,
        compareRaw: false,
        atmosObjectActive: prevAtmosActive,
        layers: {
          ...(state.layers || {}),
          wallTextures: prevWallTextures
        },
        _fdtdModalCache: null
      });
      generateStandardDolbyPositions(state);
      el('compareRawBtn').classList.remove('is-raw');
      el('compareRawLabel').textContent = 'С отделкой';
      setActiveUserPreset('');
      renderUserPresetsSelect('');
      syncControlsFromState();
      recalculate();
      Viewport3D.triggerPulse();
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

    let savedPrintFilter = null;
    let savedDocTitle = null;
    const prepareForPrint = (specOnly = false) => {
      if (savedPrintFilter === null) savedPrintFilter = activeSurfaceFilter;
      if (savedDocTitle === null) savedDocTitle = document.title;
      document.title = `${getActiveProjectName()} — ТЗ и 2D-чертежи`;
      activeSurfaceFilter = 'all';
      if (state.simResult) {
        const sched = state._panelSchedule || buildPanelSchedule(state.simResult, state);
        state._panelSchedule = sched;
        renderPanelScheduleTable(sched);
        renderBlueprints2D(state.simResult, state, sched);
      }
      if (specOnly) document.body.classList.add('print-spec-only');
    };
    const restoreAfterPrint = () => {
      document.body.classList.remove('print-spec-only');
      if (savedDocTitle !== null) {
        document.title = savedDocTitle;
        savedDocTitle = null;
      }
      if (savedPrintFilter !== null) {
        activeSurfaceFilter = savedPrintFilter;
        savedPrintFilter = null;
        if (state._panelSchedule) renderPanelScheduleTable(state._panelSchedule);
      }
    };
    window.addEventListener('beforeprint', () => prepareForPrint(false));
    window.addEventListener('afterprint', restoreAfterPrint);

    const printSpecBtn = el('printSpecPdfBtn');
    if (printSpecBtn) {
      printSpecBtn.addEventListener('click', () => {
        prepareForPrint(true);
        requestAnimationFrame(() => {
          window.print();
        });
      });
    }

    const surfFilterWrap = document.querySelector('[data-surf-filter]')?.parentElement;
    if (surfFilterWrap) {
      surfFilterWrap.addEventListener('click', e => {
        const btn = e.target.closest('[data-surf-filter]');
        if (!btn) return;
        activeSurfaceFilter = btn.dataset.surfFilter;
        surfFilterWrap.querySelectorAll('[data-surf-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
        if (state._panelSchedule) renderPanelScheduleTable(state._panelSchedule);
      });
    }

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
        if (deleteUserPresetBtn) deleteUserPresetBtn.disabled = !(id || activeUserPresetId);
        if (!id) return;

        isApplyingUserPreset = true;
        const loaded = StateStorage.loadUserPreset(id);
        if (loaded) {
          state.compareRaw = false;
          el('compareRawBtn').classList.remove('is-raw');
          el('compareRawLabel').textContent = 'С отделкой';
          syncControlsFromState();
          recalculate();
          setActiveUserPreset(loaded.id);
          isApplyingUserPreset = false;
          renderUserPresetsSelect(loaded.id);
          Viewport3D.triggerPulse();
          showToast(`Загружен пресет: ${loaded.name}`);
        } else {
          isApplyingUserPreset = false;
          setActiveUserPreset('');
          renderUserPresetsSelect('');
          showToast('Не удалось загрузить выбранный пресет');
        }
      });
    }

    const handleSaveUserPreset = () => {
      const rawName = userPresetNameInput ? userPresetNameInput.value : '';
      const cleanName = rawName.trim();
      const presets = StateStorage.getUserPresets();
      const activeObj = activeUserPresetId ? presets.find(p => p.id === activeUserPresetId) : null;
      const shouldOverwrite = Boolean(activeObj && (!cleanName || cleanName === activeObj.name));

      const res = StateStorage.saveUserPreset(cleanName, shouldOverwrite ? activeObj.id : '');
      if (!res.ok) {
        if (res.reason === 'limit') {
          showToast(`Лимит ${res.max} пресетов — удалите один из списка`);
        } else {
          showToast('Не удалось сохранить пресет в localStorage');
        }
        return;
      }
      if (userPresetNameInput) userPresetNameInput.value = '';
      setActiveUserPreset(res.preset.id);
      renderUserPresetsSelect(res.preset.id);
      showToast(
        res.updated
          ? `Пресет перезаписан: ${res.preset.name}`
          : `Пресет сохранён (${res.count}/${res.max}): ${res.preset.name}`
      );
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
        const id = userPresetSelect.value || activeUserPresetId;
        if (!id) return;
        const res = StateStorage.deleteUserPreset(id);
        if (res.ok) {
          if (id === activeUserPresetId) setActiveUserPreset('');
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

        const baseWallA = getCombinedWallProps(state.structureMaterial || state.wallBase, state.finishMaterial || 'paint').alpha[4] ?? 0.10;
        const baseFloorA = ({ hardwood: 0.06, carpet: 0.14 })[state.floorBase] || 0.08;
        const trapBonus = Math.min(0.28, (state.traps || 0) * 0.035);
        const wallBonus = Math.min(0.22, ((state.wallPanels || 0) * 0.72) / Math.max(10, 2 * (L + W) * H) * 0.6);
        const cloudBonus = Math.min(0.25, ((state.clouds || 0) * 1.44) / Math.max(4, L * W) * 0.65);
        const wallAlpha = Number(clampNum(baseWallA + wallBonus + trapBonus * 0.6, 0.03, 0.85).toFixed(2));

        const roomSim = {
          version: 1,
          source: 'DolbyAtmos3DSim',
          name: getActiveProjectName(),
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
        a.download = buildProjectFilename('txt');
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
        state.roomShapeMode = 'rectangular';
        state.L = L; state.W = W; state.H = H;
        state.screenWallIndex = 0;
        state.polygon = rectToPolygon(L, W);
        state.walls = buildWallsFromPolygon(state.polygon, [], state.wallBase, 0);
        state.openings = [];
        state.manualPanels = [];
        state.selectedReflectionId = null;
        state._fdtdModalCache = null;
        enforceSeatingConstraints(state);
        ensureActiveSpeakersMatchConfig();

        const numOr = (v, fb) => (Number.isFinite(Number(v)) ? Number(v) : fb);
         const fromRoomSim = (p, role) => clampNodeToRoom(
           {
             x: numOr(p.y, L / 2) - L / 2,
             y: numOr(p.z, 1.12) - H / 2,
             z: numOr(p.x, W / 2) - W / 2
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
          const importedName = String(parsed.projectName || parsed.roomSim?.name || file.name.replace(/\.(txt|json)$/i, '')).trim();
          if (userPresetNameInput && importedName) {
            userPresetNameInput.value = importedName.slice(0, 42);
          }
          state.compareRaw = false;
          el('compareRawBtn').classList.remove('is-raw');
          el('compareRawLabel').textContent = 'С отделкой';
          setActiveUserPreset('');
          renderUserPresetsSelect('');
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

    // Сохранение и загрузка полного проекта с фото стен (.json) на ПК
    if (exportRoomTxtBtn && exportRoomTxtBtn.parentElement && !el('exportProjectPhotosBtn')) {
      const parentBox = exportRoomTxtBtn.parentElement;
      const expJsonBtn = document.createElement('button');
      expJsonBtn.type = 'button';
      expJsonBtn.id = 'exportProjectPhotosBtn';
      expJsonBtn.className = 'btn btn-ghost btn-sm header-json-btn';
      expJsonBtn.title = 'Сохранить проект вместе со всеми фото стен на ПК (.json)';
      expJsonBtn.setAttribute('aria-label', 'Сохранить проект с фото (.json)');
      expJsonBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
          <polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
        </svg>
        <span>.json</span>`;

      const impJsonBtn = document.createElement('button');
      impJsonBtn.type = 'button';
      impJsonBtn.id = 'importProjectPhotosBtn';
      impJsonBtn.className = 'btn btn-ghost btn-sm header-json-btn';
      impJsonBtn.title = 'Загрузить проект с фото стен (.json) с ПК';
      impJsonBtn.setAttribute('aria-label', 'Загрузить проект с фото (.json)');
      impJsonBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
        </svg>
        <span>Открыть .json</span>`;

      const impJsonInput = document.createElement('input');
      impJsonInput.type = 'file';
      impJsonInput.id = 'importProjectPhotosInput';
      impJsonInput.accept = '.json,application/json';
      impJsonInput.hidden = true;

      parentBox.append(expJsonBtn, impJsonBtn, impJsonInput);

      const packTextureForExport = async (texId, wallTextures) => {
        if (!texId || wallTextures[texId]) return;
        const texStore = getSessionTexStore();
        const idbStore = window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore;
        const entry = texStore?.getTexture?.(texId);
        if (entry && entry.blob) {
          wallTextures[texId] = {
            dataUrl: await texStore.blobToDataUrl(entry.blob),
            meta: entry.meta || {}
          };
          return;
        }
        const rec = await idbStore?.getTextureRecord?.(texId);
        if (rec && typeof rec.dataUrl === 'string' && rec.dataUrl.startsWith('data:image/')) {
          wallTextures[texId] = { dataUrl: rec.dataUrl, meta: rec.meta || {} };
        }
      };

      expJsonBtn.addEventListener('click', async () => {
        try {
          const wallTextures = {};
          const geom = getActiveRoomGeometry(state);
          for (const w of geom.walls) {
            await packTextureForExport(w.photoTextureId, wallTextures);
          }
          await packTextureForExport(state.ceilingPhotoTextureId, wallTextures);

          const panelPrintIds = new Set([
            ...Object.values(state.panelOverrides || {}).map(o => o?.printTextureId),
            ...(state.manualPanels || []).map(mp => mp?.printTextureId),
            ...(state.simResult?.panels3D || []).map(p => p?.printTextureId)
          ].filter(Boolean));
          for (const pTexId of panelPrintIds) {
            await packTextureForExport(pTexId, wallTextures);
          }

          const projectName = getActiveProjectName();
          const bundle = {
            format: 'ACOUSTIC_LAB_PROJECT_PHOTOS_V1',
            projectName,
            exportedAt: new Date().toISOString(),
            atmosState: StateStorage.serializeState(),
            wallTextures
          };
          const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = buildProjectFilename('json');
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast(`Проект с фото сохранён в ${a.download}`);
        } catch (err) {
          console.error('Ошибка экспорта проекта с фото:', err);
          showToast('Не удалось сохранить проект с фото (.json)');
        }
      });

      const importProjectJsonFromFile = async file => {
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const texStore = getSessionTexStore();
          const idbStore = window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore;

          texStore.clearAll();
          await idbStore?.clearAll?.();

          const srcObj = parsed.atmosState || parsed.floorplan || null;
          if (!srcObj) throw new Error('Некорректный формат JSON');

          const saveTexBoth = async (texId, dataUrl, meta = {}) => {
            if (!texId || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return false;
            const blob = await texStore.dataUrlToBlob(dataUrl);
            texStore.saveTexture(texId, blob, meta, { silent: true });
            await idbStore?.saveTextureRecord?.(texId, dataUrl, meta);
            return true;
          };

          let loadedTexCount = 0;

          // 1. Встроенные DataURL внутри массива стен (обратная совместимость)
          if (Array.isArray(srcObj.walls)) {
            for (let i = 0; i < srcObj.walls.length; i++) {
              const w = srcObj.walls[i];
              if (!w || typeof w !== 'object') continue;
              const inlineUrl = w.photoTextureDataUrl || w.textureDataUrl || w.photoDataUrl || w.dataUrl;
              if (typeof inlineUrl === 'string' && inlineUrl.startsWith('data:image/')) {
                if (!w.photoTextureId) w.photoTextureId = `wtex_${Date.now()}_${i}`;
                if (await saveTexBoth(w.photoTextureId, inlineUrl, w.photoMeta || {})) loadedTexCount++;
              }
              delete w.photoTextureDataUrl;
              delete w.textureDataUrl;
              delete w.photoDataUrl;
              delete w.dataUrl;
            }
          }

          // 2. Встроенный DataURL потолка (обратная совместимость)
          const inlineCeilUrl = srcObj.ceilingPhotoDataUrl || parsed.ceilingPhotoDataUrl;
          if (typeof inlineCeilUrl === 'string' && inlineCeilUrl.startsWith('data:image/')) {
            if (!srcObj.ceilingPhotoTextureId) srcObj.ceilingPhotoTextureId = `ctex_${Date.now()}`;
            if (await saveTexBoth(srcObj.ceilingPhotoTextureId, inlineCeilUrl, srcObj.ceilingPhotoMeta || {})) loadedTexCount++;
          }
          delete srcObj.ceilingPhotoDataUrl;

          // 3. Карты текстур wallTextures / textures (поддержка ключей texId, wall_i, ceiling и строковых значений)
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
              if (!srcObj.ceilingPhotoTextureId) srcObj.ceilingPhotoTextureId = `ctex_${Date.now()}`;
              targetId = srcObj.ceilingPhotoTextureId;
            } else {
              const m = /^wall_(\d+)$|^(\d+)$/.exec(rawKey);
              if (m && Array.isArray(srcObj.walls)) {
                const wi = Number(m[1] ?? m[2]);
                if (srcObj.walls[wi]) {
                  if (!srcObj.walls[wi].photoTextureId) srcObj.walls[wi].photoTextureId = `wtex_${Date.now()}_${wi}`;
                  targetId = srcObj.walls[wi].photoTextureId;
                }
              }
            }
            if (await saveTexBoth(targetId, dataUrl, meta)) loadedTexCount++;
          }

          if (parsed.atmosState) {
            StateStorage.applySavedObject(parsed.atmosState);
          } else if (parsed.floorplan && Array.isArray(parsed.floorplan.polygon)) {
            state.roomShapeMode = 'polygon';
            state.polygon = normalizePolygonOrientation(parsed.floorplan.polygon);
            state.screenWallIndex = parsed.floorplan.screenWallIndex || 0;
            if (Number.isFinite(Number(parsed.floorplan.H))) state.H = Number(parsed.floorplan.H);
            const b = getPolygonBounds(state.polygon);
            state.L = Number(b.L.toFixed(2));
            state.W = Number(b.W.toFixed(2));
            state.walls = buildWallsFromPolygon(state.polygon, parsed.floorplan.walls || [], state.wallBase, state.screenWallIndex);
            state.ceilingPhotoTextureId = parsed.floorplan.ceilingPhotoTextureId || null;
            state.ceilingPhotoMeta = parsed.floorplan.ceilingPhotoMeta || null;
            state.ceilingPhotoSeeThrough = parsed.floorplan.ceilingPhotoSeeThrough !== false;
            generateStandardDolbyPositions(state);
          } else {
            throw new Error('Некорректный формат JSON');
          }

          if (loadedTexCount > 0) {
            state.layers = { ...(state.layers || {}), wallPhotos: true };
          }

          const importedName = String(parsed.projectName || parsed.roomSim?.name || file.name.replace(/\.json$/i, '')).trim();
          if (userPresetNameInput && importedName) {
            userPresetNameInput.value = importedName.slice(0, 42);
          }
          state.compareRaw = false;
          el('compareRawBtn')?.classList.remove('is-raw');
          if (el('compareRawLabel')) el('compareRawLabel').textContent = 'С отделкой';
          setActiveUserPreset('');
          renderUserPresetsSelect('');
          syncControlsFromState();
          recalculate();
          texStore.notifyBatch?.();
          Viewport3D.triggerPulse();
          showToast(loadedTexCount > 0
            ? `Проект и фото (${loadedTexCount} шт.) загружены из ${file.name}`
            : `Проект загружен из ${file.name}`);
        } catch (err) {
          console.error('Ошибка импорта проекта с фото:', err);
          showToast('Не удалось загрузить проект (.json)');
        }
      };

      impJsonBtn.addEventListener('click', () => impJsonInput.click());
      impJsonInput.addEventListener('change', () => {
        const file = impJsonInput.files?.[0];
        impJsonInput.value = '';
        if (file) importProjectJsonFromFile(file);
      });

      // Поддержка Drag & Drop файла проекта .json на область 3D-симулятора
      const stageCard = document.querySelector('.viewport-card');
      if (stageCard && !stageCard.dataset.jsonDropBound) {
        stageCard.dataset.jsonDropBound = '1';
        stageCard.addEventListener('dragover', e => {
          const files = e.dataTransfer?.items;
          if (!files || !files.length) return;
          e.preventDefault();
        });
        stageCard.addEventListener('drop', e => {
          const f = e.dataTransfer?.files?.[0];
          if (f && (/\.json$/i.test(f.name) || f.type === 'application/json')) {
            e.preventDefault();
            importProjectJsonFromFile(f);
          }
        });
      }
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
    const viewOpts = StateStorage.loadViewOptions();
    state.atmosObjectActive = viewOpts.showAtmosObject;
    state.layers = {
      ...(state.layers || {}),
      wallTextures: viewOpts.showWallTextures
    };
    const activeMeta = restored ? StateStorage.getActiveUserPresetMeta() : null;
    if (activeMeta && StateStorage.getUserPresets().some(p => p.id === activeMeta.id)) {
      activeUserPresetId = activeMeta.id;
      activeUserPresetSnapshot = activeMeta.snapshot || '';
    }
    syncControlsFromState();
    renderUserPresetsSelect(activeUserPresetId);
    initBindings();
    initSplitResizer();
    initRevealObserver();
    recalculate();
    if (activeUserPresetId) {
      syncActiveUserPresetDirtyState();
      renderUserPresetsSelect(isUserPresetDirty ? '' : activeUserPresetId);
    }
  }

  return { init, recalculate, syncControlsFromState, syncInspector, selectPanel3D, selectReflectionPoint3D, closePanel3DInspector, alignSpeakerToDolby };
})();


/* ==========================================================================
   8. BOOTSTRAP
   ========================================================================== */
async function initWallPhotoCacheRestore() {
  if (initWallPhotoCacheRestore._started) return;
  const cacheStore = window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore;
  if (!cacheStore) return;
  initWallPhotoCacheRestore._started = true;

  try {
    const res = await cacheStore.restoreAllOnStartup(state);
    if (res && res.restoredCount > 0) {
      UIController.syncControlsFromState?.();
      UIController.recalculate?.();
      window.Viewport3D?.syncScene?.();
    }
  } catch (err) {
    console.warn('Ошибка авто-восстановления текстур из IndexedDB:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  ChartsController.initCharts();
  UIController.init();
  HistoryManager.init();
  window.Viewport3D?.init?.();
  window.Viewport3D?.setAtmosObjectVisible?.(state.atmosObjectActive !== false, { persist: false });
  window.Viewport3D?.setWallTexturesVisible?.(Boolean(state.layers?.wallTextures), { persist: false });

  if (window.RoomFloorplanImporter?.WallPhotoDiskStore || window.WallPhotoDiskStore) {
    initWallPhotoCacheRestore();
  } else {
    window.addEventListener('room-floorplan-importer:ready', initWallPhotoCacheRestore, { once: true });
  }

  ThemeManager.onChange(() => {
    ChartsController.updateTheme();
    window.Viewport3D?.updateTheme?.();
  });
});