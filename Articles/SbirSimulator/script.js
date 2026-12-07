/* ============================================================
   SBIR Simulator — script.js
   Модуль: темы → физика → график → UI → 3D-сцена
   ============================================================ */

/* ────────────────────────────────────────────────────────────
   0. Константы модели
   ──────────────────────────────────────────────────────────── */
const SPEED_OF_SOUND = 343;              // м/с при 20 °C
const ROOM = { w: 5.0, h: 2.8, d: 6.4 }; // ширина × высота × глубина
const ROOM_VOL = ROOM.w * ROOM.h * ROOM.d;
const SCHROEDER_FREQ = 2000 * Math.sqrt(0.5 / ROOM_VOL); // ~149 Гц при RT60 = 0.5 с

const F_MIN = 20;
const F_MAX = 20000;
const N_POINTS = 720;

const DB_MIN = -30;
const DB_MAX = 12;

const REFLECT_WALL  = 0.90;
const REFLECT_FLOOR = 0.80;
const REFLECT_CEIL  = 0.75;

const SPEAKER_RADIUS_EFF = 0.075; // эффективный радиус излучения (м)
const BAFFLE_STEP_FREQ   = 550;   // частота бафл-степа для корпуса 0.24 м

/* Состояние сцены (координаты Three.js: x — ширина, y — высота, z — глубина) */
const state = {
  speaker:  { x: ROOM.w / 2, y: 0.95, z: 1.00 },
  listener: { x: ROOM.w / 2, y: 1.15, z: ROOM.d - 1.00 },
  allBoundaries: false,
  frontTreatment: 'none', // 'none' | 'thin' | 'thick'
  smoothing: 0,           // 0 | 6 (1/6 окт.) | 3 (1/3 окт.)
};

const DEFAULTS = structuredCloneSafe(state);
function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }

/* Сетка частот (лог) */
const freqs = new Float64Array(N_POINTS);
for (let i = 0; i < N_POINTS; i++) {
  freqs[i] = F_MIN * Math.pow(F_MAX / F_MIN, i / (N_POINTS - 1));
}

/* ────────────────────────────────────────────────────────────
   1. Тема
   ──────────────────────────────────────────────────────────── */
const ThemeManager = (() => {
  const KEY = 'sbir-theme';
  const root = document.documentElement;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const buttons = Array.from(document.querySelectorAll('[data-theme-choice]'));
  const listeners = [];

  function resolve(pref) {
    if (pref === 'system') return mq.matches ? 'dark' : 'light';
    return pref === 'light' ? 'light' : 'dark';
  }

  function apply(pref) {
    const theme = resolve(pref);
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-theme-pref', pref);
    root.style.colorScheme = theme;
    buttons.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.themeChoice === pref));
    });
    listeners.forEach((fn) => {
      try { fn(theme); } catch (_) { /* изоляция подписчиков */ }
    });
  }

  function readStored() {
    try {
      const v = localStorage.getItem(KEY);
      return ['dark', 'light', 'system'].includes(v) ? v : 'dark';
    } catch (_) {
      return 'dark';
    }
  }

  function store(pref) {
    try { localStorage.setItem(KEY, pref); } catch (_) { /* приватный режим */ }
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const pref = btn.dataset.themeChoice;
      store(pref);
      apply(pref);
    });
  });

  const onSystemChange = () => {
    if (root.getAttribute('data-theme-pref') === 'system') apply('system');
  };
  if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSystemChange);
  else if (typeof mq.addListener === 'function') mq.addListener(onSystemChange);

  // Синхронизация с состоянием, уже выставленным anti-FOUC-скриптом
  apply(readStored());

  return {
    onChange(fn) { listeners.push(fn); },
    current() { return root.getAttribute('data-theme'); },
  };
})();

/* ────────────────────────────────────────────────────────────
   2. Физика: метод мнимых источников + направленность + поглощение
   ──────────────────────────────────────────────────────────── */
function buildImageSources() {
  const s = state.speaker;
  const list = [
    // Фронтальная стена за АС (z = 0) — главный источник SBIR
    { x: s.x, y: s.y, z: -s.z, R: REFLECT_WALL, key: 'front', axis: 'z', plane: 0 },
  ];

  if (state.allBoundaries) {
    list.push(
      { x: s.x, y: s.y, z: 2 * ROOM.d - s.z, R: REFLECT_WALL,  key: 'back',    axis: 'z', plane: ROOM.d },
      { x: -s.x,             y: s.y, z: s.z, R: REFLECT_WALL,  key: 'left',    axis: 'x', plane: 0      },
      { x: 2 * ROOM.w - s.x, y: s.y, z: s.z, R: REFLECT_WALL,  key: 'right',   axis: 'x', plane: ROOM.w },
      { x: s.x, y: -s.y,             z: s.z, R: REFLECT_FLOOR, key: 'floor',   axis: 'y', plane: 0      },
      { x: s.x, y: 2 * ROOM.h - s.y, z: s.z, R: REFLECT_CEIL,  key: 'ceiling', axis: 'y', plane: ROOM.h },
    );
  }
  return list;
}

/** Косинус угла между акустической осью АС (+Z) и направлением луча к точке отражения. */
function reflectionCosTheta(img, s, l) {
  const denom = l[img.axis] - img[img.axis];
  const t = Math.abs(denom) > 1e-6 ? (img.plane - img[img.axis]) / denom : 0.5;
  const px = img.x + t * (l.x - img.x);
  const py = img.y + t * (l.y - img.y);
  const pz = img.z + t * (l.z - img.z);

  const vx = px - s.x;
  const vy = py - s.y;
  const vz = pz - s.z;
  const len = Math.hypot(vx, vy, vz);
  return len > 1e-6 ? vz / len : 0;
}

/** Направленность АС: дифракция на баффле + внеосевое сужение (ka) для твитера/СЧ. */
function speakerDirectivity(cosTheta, f) {
  const u = clamp((1 - cosTheta) * 0.5, 0, 1); // 0 = ось (0°), 0.5 = 90°, 1 = тыл (180°)
  const baffle = 1 / Math.sqrt(1 + Math.pow((u * f) / 480, 2));
  const sinFront = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(cosTheta, 0), 2)));
  const kaSin = ((2 * Math.PI * f * 0.028) / SPEED_OF_SOUND) * sinFront;
  const beaming = 1 / Math.sqrt(1 + Math.pow(0.62 * kaSin, 2));
  const floor = 0.07 + 0.12 * (1 - u); // −14 дБ сбоку до −23 дБ за корпусом
  return Math.max(floor, baffle * beaming);
}

/** Внеосевой угол (°) от акустической оси (+Z) до слушателя. */
function listenerOffAxisDeg() {
  const s = state.speaker;
  const l = state.listener;
  const rawR0 = Math.hypot(l.x - s.x, l.y - s.y, l.z - s.z);
  if (rawR0 < 1e-4) return 0;
  const cos0 = clamp((l.z - s.z) / rawR0, -1, 1);
  return Math.acos(cos0) * (180 / Math.PI);
}

/** Частотно-зависимый коэффициент отражения стены за АС. */
function frontWallReflection(baseR, f, treatment) {
  if (treatment === 'none') return baseR;
  const fEff = treatment === 'thin' ? 850 : 90;
  const alphaMax = treatment === 'thin' ? 0.85 : 0.90;
  const x = Math.pow(f / fEff, 1.6);
  const alpha = alphaMax * (x / (1 + x));
  return Math.min(baseR, Math.sqrt(clamp(1 - alpha, 0.02, 1)));
}

/** Энергетическое дробно-октавное сглаживание (1/N октавы). */
function applyOctaveSmoothing(dbCurve, fraction) {
  if (!fraction) return dbCurve;
  const stepOct = Math.log2(F_MAX / F_MIN) / (N_POINTS - 1);
  const half = Math.max(1, Math.round((0.5 / fraction) / stepOct));
  const power = new Float64Array(N_POINTS);
  for (let i = 0; i < N_POINTS; i++) {
    power[i] = Math.pow(10, dbCurve[i] / 10);
  }

  const out = new Float64Array(N_POINTS);
  for (let i = 0; i < N_POINTS; i++) {
    let sum = 0;
    let wSum = 0;
    const j0 = Math.max(0, i - half);
    const j1 = Math.min(N_POINTS - 1, i + half);
    for (let j = j0; j <= j1; j++) {
      const w = 0.5 * (1 + Math.cos((Math.PI * (j - i)) / (half + 1)));
      sum += power[j] * w;
      wSum += w;
    }
    out[i] = 10 * Math.log10(Math.max(sum / wSum, 1e-12));
  }
  return out;
}

/**
 * Комплексное суммирование прямого и отражённых лучей.
 * Результат нормирован по прямому звуку: 0 дБ = АС без отражений.
 */
function computeCurve() {
  const s = state.speaker;
  const l = state.listener;

  const rawR0 = Math.hypot(l.x - s.x, l.y - s.y, l.z - s.z);
  const r0 = Math.max(0.25, rawR0);
  const cosDirect = rawR0 > 1e-4 ? clamp((l.z - s.z) / rawR0, -1, 1) : 1;

  const images = buildImageSources().map((img) => ({
    key: img.key,
    R: img.R,
    ri: Math.max(0.25, Math.hypot(l.x - img.x, l.y - img.y, l.z - img.z)),
    cosTheta: reflectionCosTheta(img, s, l),
  }));

  const raw = new Float64Array(N_POINTS);
  const invR0 = 1 / r0;

  for (let i = 0; i < N_POINTS; i++) {
    const f = freqs[i];
    const w = (2 * Math.PI * f) / SPEED_OF_SOUND;

    // Прямой луч с учётом внеосевого угла (нормирован к осевому 0 дБ)
    let re = speakerDirectivity(cosDirect, f) * invR0;
    let im = 0;

    for (let k = 0; k < images.length; k++) {
      const g = images[k];
      const phase = w * (g.ri - r0);
      const Rwall = g.key === 'front'
        ? frontWallReflection(g.R, f, state.frontTreatment)
        : g.R;
      const amp = (Rwall * speakerDirectivity(g.cosTheta, f)) / g.ri;
      re += amp * Math.cos(phase);
      im -= amp * Math.sin(phase);
    }

    const mag = Math.hypot(re, im) * r0;
    raw[i] = 20 * Math.log10(Math.max(mag, 1e-6));
  }

  return applyOctaveSmoothing(raw, state.smoothing);
}

/** Точная частота первой противофазной отмены от фронтальной стены (Δr = λ/2). */
function firstNullFrequency() {
  const s = state.speaker;
  const l = state.listener;
  const r0 = Math.hypot(l.x - s.x, l.y - s.y, l.z - s.z);
  const rFront = Math.hypot(l.x - s.x, l.y - s.y, l.z + s.z);
  const deltaR = Math.max(0.05, rFront - r0);
  return SPEED_OF_SOUND / (2 * deltaR);
}

/* ────────────────────────────────────────────────────────────
   3. Утилиты
   ──────────────────────────────────────────────────────────── */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function withAlpha(color, alpha) {
  if (!color) return `rgba(128,128,128,${alpha})`;
  const c = color.trim();
  if (c.startsWith('#')) {
    let h = c.slice(1);
    if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
    if (h.length === 8) h = h.slice(0, 6);
    const n = parseInt(h, 16);
    if (Number.isNaN(n)) return c;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    return `rgba(${p[0]},${p[1]},${p[2]},${alpha})`;
  }
  return c;
}

function readTokens() {
  const cs = getComputedStyle(document.documentElement);
  const g = (n) => cs.getPropertyValue(n).trim();
  return {
    grid:      g('--chart-grid'),
    axis:      g('--chart-axis'),
    text:      g('--chart-text'),
    accent:    g('--accent'),
    accent2:   g('--accent-2'),
    surface:   g('--surface'),
    textMain:  g('--text-primary'),
    font:      g('--font-sans') || 'system-ui, sans-serif',
  };
}

/* ────────────────────────────────────────────────────────────
   4. График АЧХ (Canvas 2D)
   ──────────────────────────────────────────────────────────── */
const Chart = (() => {
  const canvas = document.getElementById('chart');
  const wrap = document.getElementById('chart-wrap');
  const tip = document.getElementById('chart-tip');
  const ctx = canvas.getContext('2d');

  const LOG_MIN = Math.log10(F_MIN);
  const LOG_MAX = Math.log10(F_MAX);

  let W = 0;
  let H = 0;
  let pad = { l: 44, r: 16, t: 16, b: 28 };

  let curve = null;
  let nullFreq = null;
  let hoverIdx = -1;

  const FREQ_TICKS = [
    20, 30, 40, 50, 60, 70, 80, 90, 100,
    200, 300, 400, 500, 600, 700, 800, 900, 1000,
    2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 20000,
  ];
  const FREQ_LABELS = {
    20: '20', 50: '50', 100: '100', 200: '200', 500: '500',
    1000: '1k', 2000: '2k', 5000: '5k', 10000: '10k', 20000: '20k',
  };
  const DB_TICKS = [-30, -24, -18, -12, -6, 0, 6, 12];

  const xOf = (f) =>
    pad.l + ((Math.log10(f) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * (W - pad.l - pad.r);

  const yOf = (db) =>
    pad.t + ((DB_MAX - db) / (DB_MAX - DB_MIN)) * (H - pad.t - pad.b);

  const fOf = (x) =>
    Math.pow(10, LOG_MIN + ((x - pad.l) / (W - pad.l - pad.r)) * (LOG_MAX - LOG_MIN));

  function resize() {
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width;
    H = rect.height;

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    pad = { l: W < 380 ? 32 : 44, r: 14, t: 14, b: 24 };
    render();
  }

  function render() {
    if (!curve || !W || !H) return;

    const T = readTokens();
    ctx.clearRect(0, 0, W, H);

    /* ── Горизонтальная сетка ── */
    ctx.lineWidth = 1;
    ctx.font = `500 10.5px ${T.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';

    for (const db of DB_TICKS) {
      const y = Math.round(yOf(db)) + 0.5;
      const isZero = db === 0;

      ctx.beginPath();
      ctx.strokeStyle = isZero ? T.axis : T.grid;
      ctx.moveTo(pad.l, y);
      ctx.lineTo(W - pad.r, y);
      ctx.stroke();

      ctx.fillStyle = isZero ? T.textMain : T.text;
      ctx.fillText(`${db > 0 ? '+' : ''}${db}`.replace('-', '−'), pad.l - 7, y);
    }

    /* ── Вертикальная сетка ── */
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (const f of FREQ_TICKS) {
      const x = Math.round(xOf(f)) + 0.5;
      const label = FREQ_LABELS[f];

      ctx.beginPath();
      ctx.strokeStyle = label ? T.grid : withAlpha(T.grid, 0.45);
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, H - pad.b);
      ctx.stroke();

      if (label) {
        ctx.fillStyle = T.text;
        ctx.fillText(label, x, H - pad.b + 7);
      }
    }

    /* ── Заливка под кривой ── */
    const grad = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
    grad.addColorStop(0, withAlpha(T.accent, 0.26));
    grad.addColorStop(0.62, withAlpha(T.accent, 0.07));
    grad.addColorStop(1, withAlpha(T.accent, 0));

    ctx.beginPath();
    ctx.moveTo(xOf(freqs[0]), H - pad.b);
    for (let i = 0; i < N_POINTS; i++) {
      ctx.lineTo(xOf(freqs[i]), yOf(clamp(curve[i], DB_MIN, DB_MAX)));
    }
    ctx.lineTo(xOf(freqs[N_POINTS - 1]), H - pad.b);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    /* ── Кривая ── */
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < N_POINTS; i++) {
      const x = xOf(freqs[i]);
      const y = yOf(clamp(curve[i], DB_MIN, DB_MAX));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = T.accent;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = withAlpha(T.accent, 0.55);
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();

    /* ── Маркер частоты Шрёдера ── */
    if (SCHROEDER_FREQ >= F_MIN && SCHROEDER_FREQ <= F_MAX) {
      const xs = Math.round(xOf(SCHROEDER_FREQ)) + 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = withAlpha(T.text, 0.36);
      ctx.lineWidth = 1;
      ctx.moveTo(xs, pad.t);
      ctx.lineTo(xs, H - pad.b);
      ctx.stroke();
      ctx.restore();

      ctx.font = `600 9.5px ${T.font}`;
      ctx.fillStyle = withAlpha(T.text, 0.78);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`fₛ ${Math.round(SCHROEDER_FREQ)} Гц`, xs + 5, H - pad.b - 5);
    }

    /* ── Маркер первой отмены ── */
    if (nullFreq && nullFreq >= F_MIN && nullFreq <= F_MAX) {
      const x = Math.round(xOf(nullFreq)) + 0.5;

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = withAlpha(T.accent2, 0.85);
      ctx.lineWidth = 1.4;
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, H - pad.b);
      ctx.stroke();
      ctx.restore();

      // Подпись
      const label = `f₁ ${nullFreq < 1000 ? Math.round(nullFreq) : (nullFreq / 1000).toFixed(2) + 'k'} Гц`;
      ctx.font = `650 10px ${T.font}`;
      const tw = ctx.measureText(label).width;

      let bx = x + 7;
      let by = pad.t + 4;
      if (bx + tw + 12 > W - pad.r) { bx = x - tw - 14; }
      if (bx < pad.l + 2) { bx = pad.l + 2; by = pad.t + 20; }

      ctx.fillStyle = withAlpha(T.accent2, 0.16);
      roundRect(ctx, bx - 1, by - 1, tw + 10, 17, 5);
      ctx.fill();

      ctx.fillStyle = T.accent2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + 4, by + 8);
    }

    /* ── Перекрестие ── */
    if (hoverIdx >= 0 && hoverIdx < N_POINTS) {
      const f = freqs[hoverIdx];
      const db = curve[hoverIdx];
      const x = xOf(f);
      const y = yOf(clamp(db, DB_MIN, DB_MAX));

      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = withAlpha(T.text, 0.5);
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, H - pad.b);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = T.accent;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = readTokens().surface;
      ctx.stroke();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* ── Наведение ── */
  function updateHover(clientX, clientY) {
    if (!curve) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;

    if (x < pad.l || x > W - pad.r) { hideHover(); return; }

    const f = fOf(x);
    // Бинарный поиск ближайшей точки
    let lo = 0, hi = N_POINTS - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (freqs[mid] < f) lo = mid; else hi = mid;
    }
    hoverIdx = Math.abs(freqs[lo] - f) < Math.abs(freqs[hi] - f) ? lo : hi;

    const db = curve[hoverIdx];
    const px = xOf(freqs[hoverIdx]);
    const py = yOf(clamp(db, DB_MIN, DB_MAX));

    const fTxt = freqs[hoverIdx] < 1000
      ? `${Math.round(freqs[hoverIdx])} Гц`
      : `${(freqs[hoverIdx] / 1000).toFixed(2)} кГц`;

    tip.hidden = false;
    tip.textContent = `${fTxt} · ${db > 0 ? '+' : ''}${db.toFixed(1).replace('-', '−')} дБ`;
    tip.style.left = `${clamp(px, 56, W - 56)}px`;
    tip.style.top = `${py}px`;

    render();
  }

  function hideHover() {
    if (hoverIdx === -1 && tip.hidden) return;
    hoverIdx = -1;
    tip.hidden = true;
    render();
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    updateHover(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', hideHover);

  const ro = new ResizeObserver(resize);
  ro.observe(wrap);

  return {
    setData(nextCurve, nextNullFreq) {
      curve = nextCurve;
      nullFreq = nextNullFreq;
      render();
    },
    refresh() { resize(); },
  };
})();

/* ────────────────────────────────────────────────────────────
   5. UI-панель
   ──────────────────────────────────────────────────────────── */
const UI = (() => {
  const elDist        = document.getElementById('m-dist');
  const elNull        = document.getElementById('m-null');
  const elDepth       = document.getElementById('m-depth');
  const inDistance    = document.getElementById('ctl-distance');
  const inSide        = document.getElementById('ctl-side');
  const inHeight      = document.getElementById('ctl-height');
  const outDistance   = document.getElementById('out-distance');
  const outSide       = document.getElementById('out-side');
  const outHeight     = document.getElementById('out-height');
  const segButtons    = Array.from(document.querySelectorAll('[data-boundaries]'));
  const treatButtons  = Array.from(document.querySelectorAll('[data-treatment]'));
  const smoothButtons = Array.from(document.querySelectorAll('[data-smoothing]'));
  const btnReset      = document.getElementById('btn-reset');
  const hudText       = document.getElementById('hud-text');

  let onInput = () => {};

  function sideDist() {
    return Math.min(state.speaker.x, ROOM.w - state.speaker.x);
  }

function syncOutputs() {
    if (outDistance) outDistance.textContent = `${state.speaker.z.toFixed(2)} м`;
    if (outSide) outSide.textContent = `${sideDist().toFixed(2)} м`;
    if (outHeight) outHeight.textContent = `${state.speaker.y.toFixed(2)} м`;
  }

  function syncControls() {
    if (inDistance) inDistance.value = state.speaker.z.toFixed(2);
    if (inSide) inSide.value = sideDist().toFixed(2);
    if (inHeight) inHeight.value = state.speaker.y.toFixed(2);

    syncOutputs();

    segButtons.forEach((b) => {
      const isAll = b.dataset.boundaries === 'all';
      b.setAttribute('aria-pressed', String(isAll === state.allBoundaries));
    });
    treatButtons.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.treatment === state.frontTreatment));
    });
    smoothButtons.forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.smoothing) === state.smoothing));
    });
  }

  function syncMetrics(curve) {
    const d = state.speaker.z;
    const f1 = firstNullFrequency();

    // Оценка максимального провала в SBIR-зоне 20–400 Гц
    let minDb = Infinity;
    for (let i = 0; i < N_POINTS; i++) {
      if (freqs[i] > 400) break;
      if (curve[i] < minDb) minDb = curve[i];
    }
    if (!Number.isFinite(minDb)) minDb = 0;

    elDist.textContent = d.toFixed(2);
    elNull.textContent = f1 >= 1000 ? (f1 / 1000).toFixed(2) : Math.round(f1);
    elNull.nextElementSibling.textContent = f1 >= 1000 ? 'кГц' : 'Гц';
    elDepth.textContent = `${minDb < 0 ? '−' : '+'}${Math.abs(minDb).toFixed(0)}`;

    const angleDeg = Math.round(listenerOffAxisDeg());
    hudText.textContent = `d\u00A0=\u00A0${d.toFixed(2)}\u00A0м · θ\u00A0=\u00A0${angleDeg}° · f₁\u00A0=\u00A0${
      f1 >= 1000 ? (f1 / 1000).toFixed(2) + '\u00A0кГц' : Math.round(f1) + '\u00A0Гц'
    }`;
  }

if (inDistance) {
    inDistance.addEventListener('input', () => {
      state.speaker.z = parseFloat(inDistance.value);
      syncOutputs();
      onInput('distance');
    });
  }

  if (inSide) {
    inSide.addEventListener('input', () => {
      const val = parseFloat(inSide.value);
      state.speaker.x = state.speaker.x <= ROOM.w / 2 ? val : ROOM.w - val;
      syncOutputs();
      onInput('side');
    });
  }

  if (inHeight) {
    inHeight.addEventListener('input', () => {
      state.speaker.y = parseFloat(inHeight.value);
      syncOutputs();
      onInput('height');
    });
  }

  segButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.allBoundaries = btn.dataset.boundaries === 'all';
      syncControls();
      onInput('boundaries');
    });
  });

  treatButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.frontTreatment = btn.dataset.treatment;
      syncControls();
      onInput('treatment');
    });
  });

  smoothButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.smoothing = Number(btn.dataset.smoothing);
      syncControls();
      onInput('smoothing');
    });
  });

  btnReset.addEventListener('click', () => {
    state.speaker.x = DEFAULTS.speaker.x;
    state.speaker.y = DEFAULTS.speaker.y;
    state.speaker.z = DEFAULTS.speaker.z;
    state.listener.x = DEFAULTS.listener.x;
    state.listener.y = DEFAULTS.listener.y;
    state.listener.z = DEFAULTS.listener.z;
    state.allBoundaries = DEFAULTS.allBoundaries;
    state.frontTreatment = DEFAULTS.frontTreatment;
    state.smoothing = DEFAULTS.smoothing;
    syncControls();
    onInput('reset');
  });

  return {
    bind(fn) { onInput = fn; },
    syncControls,
    syncMetrics,
    notify() { onInput('external'); },
  };
})();

/* ────────────────────────────────────────────────────────────
   6. Трёхмерная сцена
   ──────────────────────────────────────────────────────────── */
const Viewer = (() => {
  const host = document.getElementById('scene');
  const fallback = document.getElementById('viewer-fallback');

  let THREE = null;
  let ready = false;

  // Ссылки на объекты сцены
  let renderer, scene, camera, controls;
  let speakerGroup, standMesh, speakerShadow, listenerGroup, listenerShadow;
  let directLine, reflectLine, floorReflectLine, sideReflectLine, distLine, imageGhost;
  let roomFaceMat, roomEdgeMat, gridMat;

  let raycaster, pointerNdc, dragPlane;
  let dragTarget = null; // 'speaker' | 'listener' | null
  let visible = true;

  const tmpVec = { v: null };

  /* ── Вспомогательные ── */
  function makeRadialShadowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function makeFloorGrid() {
    const pts = [];
    const step = 0.5;
    for (let x = 0; x <= ROOM.w + 1e-6; x += step) {
      pts.push(x, 0, 0, x, 0, ROOM.d);
    }
    for (let z = 0; z <= ROOM.d + 1e-6; z += step) {
      pts.push(0, 0, z, ROOM.w, 0, z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    gridMat = new THREE.LineBasicMaterial({
      color: 0x5ad1c8, transparent: true, opacity: 0.14,
    });
    return new THREE.LineSegments(geo, gridMat);
  }

  function buildSpeaker() {
    const g = new THREE.Group();

    const cabMat = new THREE.MeshStandardMaterial({
      color: 0x1b2230, roughness: 0.48, metalness: 0.42,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x5ad1c8, emissive: 0x5ad1c8, emissiveIntensity: 0.42,
      roughness: 0.32, metalness: 0.25,
    });

    // Корпус
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.28), cabMat);
    g.add(cab);

    // НЧ/СЧ-драйвер
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 36), accentMat);
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(0, -0.035, 0.142);
    woofer.userData.isDriver = true;
    g.add(woofer);

    // Твитер
    const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.035, 28), accentMat);
    tweeter.rotation.x = Math.PI / 2;
    tweeter.position.set(0, 0.105, 0.142);
    tweeter.userData.isDriver = true;
    g.add(tweeter);

    // Акустическая ось — тонкий луч вперёд
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0.16),
      new THREE.Vector3(0, 0, 0.52),
    ]);
    const axis = new THREE.Line(axisGeo, new THREE.LineBasicMaterial({
      color: 0x5ad1c8, transparent: true, opacity: 0.35,
    }));
    g.add(axis);

    // Стойка: геометрия от 0 до 1 по Y, масштабируется в update
    const standGeo = new THREE.CylinderGeometry(0.022, 0.05, 1, 16, 1, true);
    standGeo.translate(0, 0.5, 0);
    standMesh = new THREE.Mesh(standGeo, cabMat);
    g.add(standMesh);

    // Пятак стойки
    const baseGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.018, 32);
    const base = new THREE.Mesh(baseGeo, cabMat);
    base.name = 'base';
    g.add(base);

    return g;
  }

  function buildListener() {
    const g = new THREE.Group();

    const mat = new THREE.MeshStandardMaterial({
      color: 0x8899b0, roughness: 0.5, metalness: 0.25,
      transparent: true, opacity: 0.92,
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 26, 18), mat);
    g.add(head);

    // Кольцо-ориентир на полу
    const ringGeo = new THREE.RingGeometry(0.20, 0.235, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x8899b0, transparent: true, opacity: 0.4, side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.name = 'ring';
    g.add(ring);

    // Вертикальная ось
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1, 0),
    ]);
    const axis = new THREE.Line(axisGeo, new THREE.LineBasicMaterial({
      color: 0x8899b0, transparent: true, opacity: 0.22,
    }));
    axis.name = 'axis';
    g.add(axis);

    return g;
  }

  function buildLines() {
    const group = new THREE.Group();

    const makeBounceLine = (opacity) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      return new THREE.Line(geo, new THREE.LineDashedMaterial({
        color: 0xf0885a, transparent: true, opacity,
        dashSize: 0.09, gapSize: 0.07,
      }));
    };

    // Прямой луч
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    directLine = new THREE.Line(dGeo, new THREE.LineBasicMaterial({
      color: 0x5ad1c8, transparent: true, opacity: 0.95,
    }));

    // Отражённые лучи (фронтальная стена + пол и бок в режиме «Все 6»)
    reflectLine = makeBounceLine(0.88);
    floorReflectLine = makeBounceLine(0.42);
    sideReflectLine = makeBounceLine(0.42);

    // Мерная линия «до стены» на полу
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    distLine = new THREE.Line(mGeo, new THREE.LineDashedMaterial({
      color: 0xf0885a, transparent: true, opacity: 0.45,
      dashSize: 0.05, gapSize: 0.05,
    }));

    // Призрак мнимого источника
    imageGhost = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.16, 1),
      new THREE.MeshBasicMaterial({
        color: 0xf0885a, wireframe: true, transparent: true, opacity: 0.32,
      })
    );

    group.add(directLine, reflectLine, floorReflectLine, sideReflectLine, distLine, imageGhost);
    return group;
  }

  function updateBounceLine(line, s, l, px, py, pz) {
    const pos = line.geometry.attributes.position;
    pos.setXYZ(0, s.x, s.y, s.z);
    pos.setXYZ(1, px, py, pz);
    pos.setXYZ(2, l.x, l.y, l.z);
    pos.needsUpdate = true;
    line.geometry.computeBoundingSphere();
    line.computeLineDistances();
  }

  /* ── Обновление позиций ── */
  function updateScene() {
    if (!ready) return;

    const s = state.speaker;
    const l = state.listener;

    /* АС */
    speakerGroup.position.set(s.x, s.y, s.z);

    const standLen = s.y - 0.18;
    const showStand = standLen > 0.04;
    standMesh.visible = showStand;
    if (showStand) {
      standMesh.scale.y = standLen;
      standMesh.position.y = -s.y;
    }
    const base = speakerGroup.getObjectByName('base');
    if (base) {
      base.visible = showStand;
      base.position.y = -s.y + 0.009;
    }

    speakerShadow.position.set(s.x, 0.012, s.z);

    /* Слушатель */
    listenerGroup.position.set(l.x, l.y, l.z);
    const ring = listenerGroup.getObjectByName('ring');
    if (ring) ring.position.y = -l.y + 0.014;
    const lAxis = listenerGroup.getObjectByName('axis');
    if (lAxis) lAxis.scale.y = l.y;

    listenerShadow.position.set(l.x, 0.012, l.z);

    /* Прямой луч */
    const dp = directLine.geometry.attributes.position;
    dp.setXYZ(0, s.x, s.y, s.z);
    dp.setXYZ(1, l.x, l.y, l.z);
    dp.needsUpdate = true;
    directLine.geometry.computeBoundingSphere();

    /* Отражённый луч от фронтальной стены z = 0 */
    const tFront = s.z / (l.z + s.z);
    updateBounceLine(
      reflectLine, s, l,
      s.x + tFront * (l.x - s.x),
      s.y + tFront * (l.y - s.y),
      0
    );
    imageGhost.position.set(s.x, s.y, -s.z);

    /* Дополнительные лучи (пол и ближайшая боковая стена) при «Все 6» */
    floorReflectLine.visible = state.allBoundaries;
    sideReflectLine.visible = state.allBoundaries;
    if (state.allBoundaries) {
      const tFloor = s.y / (s.y + l.y);
      updateBounceLine(
        floorReflectLine, s, l,
        s.x + tFloor * (l.x - s.x),
        0,
        s.z + tFloor * (l.z - s.z)
      );

      const useLeft = s.x <= ROOM.w / 2;
      const wallX = useLeft ? 0 : ROOM.w;
      const ds = Math.abs(s.x - wallX);
      const dl = Math.abs(l.x - wallX);
      const tSide = ds / Math.max(1e-4, ds + dl);
      updateBounceLine(
        sideReflectLine, s, l,
        wallX,
        s.y + tSide * (l.y - s.y),
        s.z + tSide * (l.z - s.z)
      );
    }

    /* Мерная линия по полу */
    const mp = distLine.geometry.attributes.position;
    mp.setXYZ(0, s.x, 0.02, 0);
    mp.setXYZ(1, s.x, 0.02, s.z);
    mp.needsUpdate = true;
    distLine.geometry.computeBoundingSphere();
    distLine.computeLineDistances();
  }

  /* ── Применение темы к материалам сцены ── */
  function applyTheme() {
    if (!ready) return;
    const cs = getComputedStyle(document.documentElement);
    const accent = new THREE.Color(cs.getPropertyValue('--accent').trim() || '#5ad1c8');
    const accent2 = new THREE.Color(cs.getPropertyValue('--accent-2').trim() || '#f0885a');

    roomFaceMat.color.copy(accent);
    roomEdgeMat.color.copy(accent);
    gridMat.color.copy(accent);

    directLine.material.color.copy(accent);
    reflectLine.material.color.copy(accent2);
    floorReflectLine.material.color.copy(accent2);
    sideReflectLine.material.color.copy(accent2);
    distLine.material.color.copy(accent2);
    imageGhost.material.color.copy(accent2);

    // Драйверы и ось АС (не затрагивая стойку и основание)
    speakerGroup.traverse((obj) => {
      if (obj.isMesh && obj.userData && obj.userData.isDriver && obj.material) {
        obj.material.color.copy(accent);
        if (obj.material.emissive) obj.material.emissive.copy(accent);
      }
      if (obj.isLine && obj.material && obj.material.color) {
        obj.material.color.copy(accent);
      }
    });
  }

  async function loadThreeModules() {
    try {
      const threeMod = await import('three');
      const orbitMod = await import('three/addons/controls/OrbitControls.js');
      return { THREE: threeMod, OrbitControls: orbitMod.OrbitControls };
    } catch (primaryErr) {
      console.warn('[SBIR] Основной CDN Three.js недоступен, пробую резервный:', primaryErr);
      const threeMod = await import('https://esm.sh/three@0.160.0');
      const orbitMod = await import('https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js');
      return { THREE: threeMod, OrbitControls: orbitMod.OrbitControls };
    }
  }

  function createRenderer() {
    try {
      return new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      return new THREE.WebGLRenderer({ antialias: false, alpha: true });
    }
  }

  /* ── Инициализация ── */
  async function init() {
    if (!host) return;

    try {
      const mods = await loadThreeModules();
      THREE = mods.THREE;
      const OrbitControls = mods.OrbitControls;
      tmpVec.v = new THREE.Vector3();

      /* Рендерер */
      renderer = createRenderer();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearAlpha(0);
      renderer.domElement.style.touchAction = 'none';
      host.appendChild(renderer.domElement);

      /* Сцена и камера */
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
      camera.position.set(ROOM.w / 2 + 3.8, 3.5, -4.2);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(ROOM.w / 2, 1.15, ROOM.d * 0.42);
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.minDistance = 3.2;
      controls.maxDistance = 22;
      controls.maxPolarAngle = Math.PI * 0.492;
      controls.enablePan = true;
      controls.update();

      /* Свет */
      scene.add(new THREE.HemisphereLight(0xffffff, 0x1a2333, 1.15));

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
      keyLight.position.set(7, 10, -5);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0x9ec4ff, 0.65);
      fillLight.position.set(-6, 4, 9);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
      rimLight.position.set(2, 3, 12);
      scene.add(rimLight);

      /* Оболочка комнаты (BackSide — видим изнутри) */
      const roomGeo = new THREE.BoxGeometry(ROOM.w, ROOM.h, ROOM.d);
      roomFaceMat = new THREE.MeshStandardMaterial({
        color: 0x5ad1c8, transparent: true, opacity: 0.055,
        side: THREE.BackSide, depthWrite: false,
        roughness: 1, metalness: 0,
      });
      const roomMesh = new THREE.Mesh(roomGeo, roomFaceMat);
      roomMesh.position.set(ROOM.w / 2, ROOM.h / 2, ROOM.d / 2);
      scene.add(roomMesh);

      roomEdgeMat = new THREE.LineBasicMaterial({
        color: 0x5ad1c8, transparent: true, opacity: 0.34,
      });
      const roomEdges = new THREE.LineSegments(new THREE.EdgesGeometry(roomGeo), roomEdgeMat);
      roomEdges.position.copy(roomMesh.position);
      scene.add(roomEdges);

      /* Пол — сетка 0,5 м */
      scene.add(makeFloorGrid());

      /* Контактные тени */
      const shadowTex = makeRadialShadowTexture();
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85,
      });
      const shadowGeo = new THREE.PlaneGeometry(1.3, 1.3);

      speakerShadow = new THREE.Mesh(shadowGeo, shadowMat);
      speakerShadow.rotation.x = -Math.PI / 2;
      scene.add(speakerShadow);

      listenerShadow = new THREE.Mesh(shadowGeo, shadowMat.clone());
      listenerShadow.rotation.x = -Math.PI / 2;
      listenerShadow.scale.setScalar(1.15);
      scene.add(listenerShadow);

      /* Объекты */
      speakerGroup = buildSpeaker();
      scene.add(speakerGroup);

      listenerGroup = buildListener();
      scene.add(listenerGroup);

      scene.add(buildLines());

      /* Raycasting для перетаскивания */
      raycaster = new THREE.Raycaster();
      pointerNdc = new THREE.Vector2();
      dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      /* Размер */
      const syncSize = () => {
        const rect = host.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return false;
        renderer.setSize(rect.width, rect.height, false);
        camera.aspect = rect.width / rect.height;
        camera.updateProjectionMatrix();
        if (ready) renderer.render(scene, camera);
        return true;
      };

      const ro = new ResizeObserver(() => { syncSize(); });
      ro.observe(host);

      if (!syncSize()) {
        renderer.setSize(640, 420, false);
        camera.aspect = 640 / 420;
        camera.updateProjectionMatrix();
        requestAnimationFrame(() => syncSize());
      }

      /* Пауза рендера вне вьюпорта */
      const io = new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible && ready) renderer.render(scene, camera);
      }, { threshold: 0 });
      io.observe(host);

      /* Цикл рендера */
      renderer.setAnimationLoop(() => {
        if (!visible) return;
        controls.update();
        renderer.render(scene, camera);
      });

      ready = true;
      applyTheme();
      updateScene();
      bindPointer();
      renderer.render(scene, camera);
    } catch (err) {
      console.error('[SBIR] 3D-сцена не инициализирована:', err);
      if (fallback) fallback.hidden = false;
    }
  }

  /* ── Перетаскивание АС и слушателя без параллакса ── */
  function bindPointer() {
    const el = renderer.domElement;

    function toNdc(e) {
      const rect = el.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    host.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      toNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.intersectObject(speakerGroup, true).length) {
        dragTarget = 'speaker';
        dragPlane.constant = -state.speaker.y;
      } else if (raycaster.intersectObject(listenerGroup, true).length) {
        dragTarget = 'listener';
        dragPlane.constant = -state.listener.y;
      } else {
        return;
      }

      e.stopPropagation();
      e.preventDefault();

      controls.enabled = false;
      el.style.cursor = 'grabbing';
      try { host.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    }, true);

    host.addEventListener('pointermove', (e) => {
      if (!dragTarget) {
        if (e.pointerType === 'mouse' && ready) {
          toNdc(e);
          raycaster.setFromCamera(pointerNdc, camera);
          const over =
            raycaster.intersectObject(speakerGroup, true).length > 0 ||
            raycaster.intersectObject(listenerGroup, true).length > 0;
          el.style.cursor = over ? 'grab' : 'default';
        }
        return;
      }

      e.preventDefault();
      toNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);

      const p = tmpVec.v;
      if (raycaster.ray.intersectPlane(dragPlane, p)) {
        if (dragTarget === 'speaker') {
          state.speaker.x = clamp(p.x, 0.25, ROOM.w - 0.25);
          state.speaker.z = clamp(p.z, 0.10, 3.00);
        } else if (dragTarget === 'listener') {
          state.listener.x = clamp(p.x, 0.25, ROOM.w - 0.25);
          state.listener.z = clamp(p.z, 0.20, ROOM.d - 0.25);
        }
        UI.syncControls();
        UI.notify();
      }
    }, { passive: false });

    function endDrag(e) {
      if (!dragTarget) return;
      dragTarget = null;
      controls.enabled = true;
      el.style.cursor = 'grab';
      try { host.releasePointerCapture(e.pointerId); } catch (_) { /* noop */ }
    }

    host.addEventListener('pointerup', endDrag);
    host.addEventListener('pointercancel', endDrag);
    host.addEventListener('lostpointercapture', endDrag);
  }

  return {
    init,
    updateScene,
    applyTheme,
    isReady: () => ready,
  };
})();

/* ────────────────────────────────────────────────────────────
   7. Оркестрация
   ──────────────────────────────────────────────────────────── */
let currentCurve = null;
let rafPending = false;

function refreshAll() {
  currentCurve = computeCurve();
  Chart.setData(currentCurve, firstNullFrequency());
  UI.syncMetrics(currentCurve);
  Viewer.updateScene();
}

function scheduleRefresh() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    refreshAll();
  });
}

/* Подключаем UI */
UI.bind(() => scheduleRefresh());

/* Реакция на смену темы */
ThemeManager.onChange(() => {
  Chart.refresh();
  Viewer.applyTheme();
});

/* Точная высота шапки (важно для calc(100dvh − …)) */
(() => {
  const header = document.querySelector('.topbar');
  if (!header) return;
  const sync = () => {
    document.documentElement.style.setProperty('--topbar-h', `${header.offsetHeight}px`);
  };
  new ResizeObserver(sync).observe(header);
  sync();
})();

/* Старт */
UI.syncControls();
refreshAll();

Viewer.init().then(() => {
  // После загрузки Three перерисовываем сцену актуальным состоянием
  Viewer.updateScene();
});

/* Пересчёт графика при изменении размеров окна (для DPR-переключений) */
window.addEventListener('resize', () => Chart.refresh(), { passive: true });
