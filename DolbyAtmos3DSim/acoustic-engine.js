/* ==========================================================================
   2. ACOUSTIC & DOLBY ATMOS DATABASE
   ========================================================================== */
const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
const BAND_LABELS = ['63 Гц', '125 Гц', '250 Гц', '500 Гц', '1 кГц', '2 кГц', '4 кГц', '8 кГц'];
const AIR_M = [0, 0, 0, 0.0006, 0.0012, 0.0026, 0.0068, 0.018];
const C_SOUND = 343.2;
const NEAR_WALL_DIST = 0.40; // Допустимая дистанция граничного расположения АС у стены/потолка (м)

const RAY_STATUS_COLORS = {
  absorbed:  { dark: '#22d3ee', light: '#0284c7', hexDark: 0x22d3ee, hexLight: 0x0284c7 }, // поглощено панелью/ковром (циан)
  diffused:  { dark: '#a78bfa', light: '#7c3aed', hexDark: 0xa78bfa, hexLight: 0x7c3aed }, // рассеяно QRD (фиолетовый)
  near_wall: { dark: '#f59e0b', light: '#d97706', hexDark: 0xf59e0b, hexLight: 0xd97706 }, // близко к стене — допустимо (оранжевый)
  uncovered: { dark: '#f43f5e', light: '#dc2626', hexDark: 0xf43f5e, hexLight: 0xdc2626 }  // непокрытое раннее отражение (алый)
};

const WALL_MATERIALS = {
  concrete: { name: 'Бетон / Штукатурка', rw: 54, alpha: [0.01, 0.01, 0.02, 0.02, 0.03, 0.04, 0.05, 0.05] },
  brick:    { name: 'Кирпич / Газоблок',  rw: 50, alpha: [0.02, 0.03, 0.03, 0.04, 0.05, 0.06, 0.07, 0.07] },
  drywall:  { name: 'ГКЛ на каркасе',     rw: 46, alpha: [0.18, 0.22, 0.14, 0.08, 0.05, 0.04, 0.04, 0.04] },
  glass:    { name: 'Остекление',         rw: 34, alpha: [0.18, 0.12, 0.08, 0.05, 0.04, 0.03, 0.02, 0.02] }
};

const OPENING_TYPES = {
  window_std:      { kind: 'window', name: 'Окно (2-кам. стеклопакет)',      rw: 34, alpha: [0.16, 0.12, 0.07, 0.04, 0.03, 0.02, 0.02, 0.02] },
  window_acoustic: { kind: 'window', name: 'Окно (акустический триплекс)',   rw: 42, alpha: [0.10, 0.08, 0.05, 0.03, 0.03, 0.02, 0.02, 0.02] },
  window_curtain:  { kind: 'window', name: 'Окно + штора блэкаут (складка)', rw: 35, alpha: [0.15, 0.16, 0.34, 0.56, 0.68, 0.72, 0.70, 0.65] },
  door_hollow:     { kind: 'door',   name: 'Дверь межкомнатная (МДФ)',      rw: 26, alpha: [0.14, 0.12, 0.08, 0.06, 0.07, 0.08, 0.08, 0.08] },
  door_acoustic:   { kind: 'door',   name: 'Дверь акустическая (массив + порог)', rw: 44, alpha: [0.08, 0.06, 0.05, 0.05, 0.06, 0.07, 0.07, 0.07] }
};

const FLOOR_MATERIALS = {
  hardwood: { name: 'Паркет / Ламинат', alpha: [0.02, 0.04, 0.04, 0.05, 0.06, 0.06, 0.07, 0.07] },
  carpet:   { name: 'Ковролин кинотеатра', alpha: [0.03, 0.05, 0.10, 0.22, 0.36, 0.50, 0.60, 0.65] }
};

const ACOUSTIC_PRODUCTS = {
  broadband:  { name: 'Панель базальт 100 мм + отступ 50 мм', area: 0.72, dims: '1200 × 600 × 100 мм', weight: 8.4, mount: 'Z-планка + отступ 50 мм', alpha: [0.28, 0.58, 0.88, 0.96, 0.98, 0.96, 0.92, 0.88] },
  perforated: { name: 'Перфорированная панель МДФ + войлок', area: 0.72, dims: '1200 × 600 × 45 мм',  weight: 9.8, mount: 'Каркас с ватой 40 мм', alpha: [0.15, 0.38, 0.74, 0.88, 0.82, 0.65, 0.48, 0.38] },
  pet:        { name: 'Панель из акустического PET-войлока', area: 0.72, dims: '1200 × 600 × 24 мм',  weight: 3.1, mount: 'Монтаж вплотную (скрытый крепёж)', alpha: [0.02, 0.05, 0.16, 0.42, 0.68, 0.80, 0.84, 0.86] },
  cloud:      { name: 'Потолочное акустическое «облако»', area: 1.44, dims: '1200 × 1200 × 60 мм', weight: 11.2, mount: 'Тросовый подвес (180 мм)', alpha: [0.32, 0.62, 0.92, 1.02, 1.04, 0.98, 0.94, 0.90] },
  basstrap:   { name: 'Угловая басовая ловушка VPR / Суперчанк', area: 0.85, dims: '1200 × 450 × 450 мм', weight: 14.0, mount: 'Угловой зажим в стык стен', alpha: [0.65, 0.86, 0.78, 0.64, 0.52, 0.46, 0.42, 0.40] },
  diffuser:   { name: 'Диффузор Шрёдера QRD-7 (массив)', area: 0.36, dims: '600 × 600 × 125 мм', weight: 6.5, mount: 'Силовая рейка (тыл)', alpha: [0.08, 0.12, 0.16, 0.20, 0.18, 0.15, 0.14, 0.12] }
};

const DOLBY_SPECS = {
  L:    { label: 'Фронт Левый (L)',        role: 'bed',    azim: [-32, -20], elev: [-8, 15],  targetTxt: '−22°…−30°, 0°' },
  C:    { label: 'Центр (C)',               role: 'bed',    azim: [-5, 5],    elev: [-15, 12], targetTxt: '0°, диалоги' },
  R:    { label: 'Фронт Правый (R)',       role: 'bed',    azim: [20, 32],   elev: [-8, 15],  targetTxt: '+22°…+30°, 0°' },
  Lw:   { label: 'Фронт Широкий L (Lw)',    role: 'bed',    azim: [-72, -48], elev: [-8, 15],  targetTxt: '−50°…−70°, 0°' },
  Rw:   { label: 'Фронт Широкий R (Rw)',    role: 'bed',    azim: [48, 72],   elev: [-8, 15],  targetTxt: '+50°…+70°, 0°' },
  Ls:   { label: 'Окружение L (Ls)',        role: 'bed',    azim: [-125,-95], elev: [0, 18],   targetTxt: '−100°…−120°' },
  Rs:   { label: 'Окружение R (Rs)',        role: 'bed',    azim: [95, 125],  elev: [0, 18],   targetTxt: '+100°…+120°' },
  Lss:  { label: 'Бок Окружение L (Lss)',   role: 'bed',    azim: [-112,-85], elev: [0, 18],   targetTxt: '−90°…−110°' },
  Rss:  { label: 'Бок Окружение R (Rss)',   role: 'bed',    azim: [85, 112],  elev: [0, 18],   targetTxt: '+90°…+110°' },
  Lrs:  { label: 'Тыл Окружение L (Lrs)',   role: 'bed',    azim: [-158,-128],elev: [0, 18],   targetTxt: '−135°…−150°' },
  Rrs:  { label: 'Тыл Окружение R (Rrs)',   role: 'bed',    azim: [128, 158], elev: [0, 18],   targetTxt: '+135°…+150°' },
  TFL:  { label: 'Верх Фронт L (TFL)',      role: 'height', azim: [-48, -16], elev: [28, 56],  fwdSign: 1,  targetTxt: 'Возв. +30°…+55° (вперёд)' },
  TFR:  { label: 'Верх Фронт R (TFR)',      role: 'height', azim: [16, 48],   elev: [28, 56],  fwdSign: 1,  targetTxt: 'Возв. +30°…+55° (вперёд)' },
  TML:  { label: 'Верх Центр L (TML)',      role: 'height', azim: [-110,-22], elev: [64, 90],  fwdSign: 0,  targetTxt: 'Возв. +65°…+90° (над MLP)' },
  TMR:  { label: 'Верх Центр R (TMR)',      role: 'height', azim: [22, 110],  elev: [64, 90],  fwdSign: 0,  targetTxt: 'Возв. +65°…+90° (над MLP)' },
  TRL:  { label: 'Верх Тыл L (TRL)',        role: 'height', azim: [-162,-125],elev: [28, 56],  fwdSign: -1, targetTxt: 'Возв. +30°…+55° (назад)' },
  TRR:  { label: 'Верх Тыл R (TRR)',        role: 'height', azim: [125, 162], elev: [28, 56],  fwdSign: -1, targetTxt: 'Возв. +30°…+55° (назад)' },
  Sub1: { label: 'Сабвуфер LFE 1',          role: 'sub',    targetTxt: 'Модальный узел НЧ' },
  Sub2: { label: 'Сабвуфер LFE 2',          role: 'sub',    targetTxt: 'Подавление поперечных мод' }
};

const LAYOUT_CHANNELS = {
  '5.1.2': ['L', 'C', 'R', 'Ls', 'Rs', 'TML', 'TMR'],
  '5.1.4': ['L', 'C', 'R', 'Ls', 'Rs', 'TFL', 'TFR', 'TRL', 'TRR'],
  '7.1.4': ['L', 'C', 'R', 'Lss', 'Rss', 'Lrs', 'Rrs', 'TFL', 'TFR', 'TRL', 'TRR'],
  '9.1.6': ['L', 'C', 'R', 'Lw', 'Rw', 'Lss', 'Rss', 'Lrs', 'Rrs', 'TFL', 'TFR', 'TML', 'TMR', 'TRL', 'TRR']
};

const PRESETS = {
  atmos714:    { atmosLayout: '7.1.4', subCount: 2, seatingRows: 2, screenDiag: 135, atScreen: true,  baffleWall: false, L: 6.8, W: 4.8, H: 3.1, wallBase: 'drywall',  floorBase: 'carpet',   wallType: 'broadband', wallPanels: 14, lateDiffusers: 4, clouds: 3, traps: 4, diffusers: 6, openings: [] },
  atmos916:    { atmosLayout: '9.1.6', subCount: 2, seatingRows: 2, screenDiag: 160, atScreen: true,  baffleWall: true,  L: 8.4, W: 5.8, H: 3.4, wallBase: 'drywall',  floorBase: 'carpet',   wallType: 'broadband', wallPanels: 20, lateDiffusers: 6, clouds: 4, traps: 6, diffusers: 8, openings: [] },
  atmos512:    {
    atmosLayout: '5.1.2', subCount: 1, seatingRows: 1, screenDiag: 85,  atScreen: false, baffleWall: false, L: 5.2, W: 3.9, H: 2.8, wallBase: 'brick', floorBase: 'hardwood', wallType: 'perforated', wallPanels: 10, lateDiffusers: 2, clouds: 2, traps: 2, diffusers: 4,
    openings: [
      { id: 'op_1', kind: 'window', subtype: 'window_std',  wall: 'left', offset: 2.5, width: 1.5, height: 1.5, sill: 0.85, swing: 'out' },
      { id: 'op_2', kind: 'door',   subtype: 'door_hollow', wall: 'rear', offset: 0.9, width: 0.9, height: 2.1, sill: 0.0,  swing: 'in' }
    ]
  },
  atmosStudio: { atmosLayout: '7.1.4', subCount: 2, seatingRows: 1, screenDiag: 110, atScreen: true,  baffleWall: true,  L: 6.0, W: 4.6, H: 3.2, wallBase: 'concrete', floorBase: 'carpet',   wallType: 'broadband', wallPanels: 18, lateDiffusers: 4, clouds: 4, traps: 6, diffusers: 6, openings: [] },
  cubeBad:     { atmosLayout: '7.1.4', subCount: 1, seatingRows: 1, screenDiag: 85,  atScreen: false, baffleWall: false, L: 4.4, W: 4.4, H: 4.4, wallBase: 'concrete', floorBase: 'hardwood', wallType: 'broadband', wallPanels: 0,  lateDiffusers: 0, clouds: 0, traps: 0, diffusers: 0, badPositions: true, openings: [] }
};

/* ==========================================================================
   3. SIMULATOR STATE & DOLBY ATMOS SPEAKER GENERATOR
   ========================================================================== */
const state = {
  ...PRESETS.atmos714,
  openings: JSON.parse(JSON.stringify(PRESETS.atmos714.openings)),
  activePreset: 'atmos714',
  compareRaw: false,
  allowedPanelSizes: {
    wallHoriz: true,
    wallMini: true,
    cloudCompact: true,
    trapMini: true,
    diffuserPixels: true
  },
  panelPriority: 'walls',
  interactionMode: 'orbit',
  atmosObjectActive: true,
  selectedNodeId: 'MLP',
  layers: { rays: true, allRays: false, cones: true, modes: true, panels: true },
  mlp: { x: 0.85, y: 1.15, z: 0.0 },
  speakers: {},
  simResult: null
};
function getScreenDimensions(cfg) {
  const diagMap = {
    65:  { w: 1.44, aspect: 16 / 9, isTv: true },
    85:  { w: 1.88, aspect: 16 / 9, isTv: true },
    100: { w: 2.21, aspect: 16 / 9, isTv: false },
    110: { w: 2.42, aspect: 16 / 9, isTv: false },
    135: { w: 2.98, aspect: 16 / 9, isTv: false },
    160: { w: 3.55, aspect: 2.35,   isTv: false }
  };
  const spec = diagMap[cfg.screenDiag] || diagMap[135];
  const scrW = Math.min(cfg.W - 0.35, spec.w);
  const scrH = Math.min(cfg.H - 0.45, scrW / spec.aspect);
  const baseBottom = spec.isTv ? 0.78 : 0.68;
  const scrY = -cfg.H / 2 + Math.min(cfg.H - scrH * 0.5 - 0.15, baseBottom + scrH * 0.5);
  return { scrW, scrH, scrY, isTv: spec.isTv };
}

function canFitSecondRow(cfg) {
  return cfg.L >= 4.6 && cfg.H >= 2.55;
}

function enforceSeatingConstraints(cfg) {
  if (!canFitSecondRow(cfg) && cfg.seatingRows === 2) {
    cfg.seatingRows = 1;
    if (cfg.mlp && cfg.mlp.y > -cfg.H / 2 + 1.25) {
      cfg.mlp.y = -cfg.H / 2 + 1.12;
    }
    return true;
  }
  return false;
}

function clampNodeToRoom(pt, role, L, W, H) {
  const m = 0.16;
  const safeX = Number.isFinite(pt.x) ? pt.x : 0;
  const safeZ = Number.isFinite(pt.z) ? pt.z : 0;
  const safeY = Number.isFinite(pt.y) ? pt.y : (-H / 2 + 1.12);
  const x = Math.max(-L / 2 + m, Math.min(L / 2 - m, safeX));
  const z = Math.max(-W / 2 + m, Math.min(W / 2 - m, safeZ));
  let y = safeY;
  if (role === 'sub') y = -H / 2 + 0.28;
  else y = Math.max(-H / 2 + 0.45, Math.min(H / 2 - 0.08, y));
  return { x, y, z };
}

function getOptimalScreenDiagForMlp(mlpX, L, W, H) {
  const frontWallX = -L / 2 + 0.14;
  const viewDist = Math.max(1.4, mlpX - frontWallX);
  // Целевой угол обзора ~40° (tan(20°) ≈ 0.364)
  const idealWidth = 2 * viewDist * Math.tan(20 * Math.PI / 180);
  const maxAllowedWidth = Math.max(1.4, Math.min(W - 0.5, (H - 0.85) * 1.78));
  const targetW = Math.min(idealWidth, maxAllowedWidth);
  const candidates = [
    { diag: 65,  w: 1.44 },
    { diag: 85,  w: 1.88 },
    { diag: 100, w: 2.21 },
    { diag: 110, w: 2.42 },
    { diag: 135, w: 2.98 },
    { diag: 160, w: 3.55 }
  ];
  let best = candidates[0];
  let bestDiff = Infinity;
  for (const c of candidates) {
    if (c.w > W - 0.40) continue;
    const diff = Math.abs(c.w - targetW);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = c;
    }
  }
  return best.diag;
}

function computeDolbyCoordsFromMlp(cfg, mlpPt) {
  const { L, W, H, atScreen, baffleWall, badPositions } = cfg;
  const hx = L / 2, hz = W / 2, hy = H / 2;
  const mlp = clampNodeToRoom(mlpPt, 'mlp', L, W, H);

  const { scrW: screenW, scrH: screenH, scrY, isTv } = getScreenDimensions(cfg);
  const effectiveAt = Boolean(atScreen && !isTv);
  const scrBottomY = scrY - screenH * 0.5;
  // Заэкранная акустика всегда позади полотна (scrX = 0.30..0.42); при ТВ/обычном экране — у стены без выдвижения в зал
  const frontWallX = -hx + (baffleWall ? (effectiveAt ? 0.14 : 0.24) : (effectiveAt ? 0.18 : 0.20));
  const rearWallX = hx - 0.18;
  const distToFront = Math.max(1.0, mlp.x - frontWallX);
  const distToRear = Math.max(0.8, rearWallX - mlp.x);

  const earY = Math.max(-hy + 0.65, Math.min(hy - 0.55, mlp.y + 0.02));
  const surrY = Math.max(-hy + 0.75, Math.min(hy - 0.35, mlp.y + 0.22));
  const ceilY = hy - 0.08;

  const placeFromMlpHoriz = (azimDeg, distM, yVal) => {
    const rad = (azimDeg * Math.PI) / 180;
    // В системе координат: -X = вперёд (к экрану), +Z = вправо, -Z = влево
    const dx = -distM * Math.cos(rad);
    const dz =  distM * Math.sin(rad);
    return { x: mlp.x + dx, y: yVal, z: mlp.z + dz };
  };

  const placeHeightFromMlp = (azimDeg, elevDeg, yVal) => {
    const dy = Math.max(0.75, yVal - mlp.y);
    const elevRad = Math.max(18 * Math.PI / 180, Math.min(88 * Math.PI / 180, (elevDeg * Math.PI) / 180));
    const horizDist = dy / Math.tan(elevRad);
    const azRad = (azimDeg * Math.PI) / 180;
    const dx = -horizDist * Math.cos(azRad);
    const dz =  horizDist * Math.sin(azRad);
    return { x: mlp.x + dx, y: yVal, z: mlp.z + dz };
  };

  const idealFrontOffset = distToFront * Math.tan(26 * Math.PI / 180);
  const dolbyMinOffset = distToFront * Math.tan(21 * Math.PI / 180);
  const lrZ = effectiveAt
    ? Math.min(hz - 0.24, Math.max(screenW * 0.36, Math.min(Math.max(screenW * 0.45, dolbyMinOffset), idealFrontOffset)))
    : Math.min(hz - 0.24, Math.max(screenW * 0.5 + 0.22, idealFrontOffset));

  const surrDist = Math.min(Math.max(1.1, distToFront * 0.82), Math.max(0.9, hz - Math.abs(mlp.z) - 0.22));
  const rearDist = Math.min(Math.max(1.0, distToRear * 0.92), 3.2);

  const centerY = effectiveAt
    ? Math.max(-hy + 0.55, Math.min(scrY + screenH * 0.15, earY))
    : Math.max(-hy + 0.35, Math.min(earY, scrBottomY - 0.14));

  const allCoords = {
    L:   { x: frontWallX, y: earY, z: mlp.z - lrZ },
    C:   { x: frontWallX, y: centerY, z: mlp.z },
    R:   { x: frontWallX, y: earY, z: mlp.z + lrZ },
    Lw:  placeFromMlpHoriz(-58, Math.min(distToFront * 0.9, hz - 0.22), earY),
    Rw:  placeFromMlpHoriz( 58, Math.min(distToFront * 0.9, hz - 0.22), earY),
    Ls:  placeFromMlpHoriz(-108, surrDist, surrY),
    Rs:  placeFromMlpHoriz( 108, surrDist, surrY),
    Lss: placeFromMlpHoriz(-96,  surrDist, surrY),
    Rss: placeFromMlpHoriz( 96,  surrDist, surrY),
    Lrs: placeFromMlpHoriz(-138, rearDist, surrY + 0.05),
    Rrs: placeFromMlpHoriz( 138, rearDist, surrY + 0.05),
    TFL: placeHeightFromMlp(-34, 52, ceilY),
    TFR: placeHeightFromMlp( 34, 52, ceilY),
    TML: placeHeightFromMlp(-65, 76, ceilY),
    TMR: placeHeightFromMlp( 65, 76, ceilY),
    TRL: placeHeightFromMlp(-142, 42, ceilY),
    TRR: placeHeightFromMlp( 142, 42, ceilY),
    Sub1: {
      x: mlp.x < 0 ? Math.min(hx - 0.35, -hx + Math.max(0.35, distToFront * 0.25)) : -hx + 0.38,
      y: -hy + 0.28,
      z: mlp.z <= 0 ? Math.min(hz - 0.35, -hz * 0.55) : -hz * 0.45
    },
    Sub2: {
      x: mlp.x > 0 ? Math.max(-hx + 0.35, hx - Math.max(0.35, distToRear * 0.25)) : hx - 0.38,
      y: -hy + 0.28,
      z: mlp.z >= 0 ? Math.max(-hz + 0.35, hz * 0.55) : hz * 0.45
    }
  };

  if (badPositions) {
    allCoords.L.z = -hz + 0.25;
    allCoords.R.z =  hz - 0.25;
    allCoords.Lss.x = -0.7;
    allCoords.Rss.x = -0.7;
    allCoords.TFL.x = -hx + 0.4;
    allCoords.TFR.x = -hx + 0.4;
    allCoords.Sub1 = { x: -hx + 0.3, y: -hy + 0.28, z: -hz + 0.3 };
  }

  return allCoords;
}

function generateStandardDolbyPositions(cfg) {
  const { L, W, H, atmosLayout, subCount, badPositions } = cfg;
  const hy = H / 2;

  const mlpX = badPositions ? 0.0 : L * 0.12;
  const mlpY = -hy + 1.12;
  const mlpZ = 0.0;
  state.mlp = clampNodeToRoom({ x: mlpX, y: mlpY, z: mlpZ }, 'mlp', L, W, H);

  const allCoords = computeDolbyCoordsFromMlp(cfg, state.mlp);
  const activeIds = [...LAYOUT_CHANNELS[atmosLayout], 'Sub1'];
  if (subCount === 2) activeIds.push('Sub2');

  const nextSpeakers = {};
  activeIds.forEach(id => {
    const c = allCoords[id];
    nextSpeakers[id] = { id, ...clampNodeToRoom(c, DOLBY_SPECS[id].role, L, W, H) };
  });
  state.speakers = nextSpeakers;

  if (state.selectedNodeId !== 'MLP' && !state.speakers[state.selectedNodeId]) {
    state.selectedNodeId = 'MLP';
  }
}

function alignSpeakersToCurrentMlp(cfg) {
  const { L, W, H, atmosLayout, subCount } = cfg;
  state.mlp = clampNodeToRoom(state.mlp, 'mlp', L, W, H);
  const allCoords = computeDolbyCoordsFromMlp({ ...cfg, badPositions: false }, state.mlp);
  const activeIds = [...LAYOUT_CHANNELS[atmosLayout], 'Sub1'];
  if (subCount === 2) activeIds.push('Sub2');

  const nextSpeakers = {};
  activeIds.forEach(id => {
    const c = allCoords[id];
    nextSpeakers[id] = { id, ...clampNodeToRoom(c, DOLBY_SPECS[id].role, L, W, H) };
  });
  state.speakers = nextSpeakers;

  if (state.selectedNodeId !== 'MLP' && !state.speakers[state.selectedNodeId]) {
    state.selectedNodeId = 'MLP';
  }
}

function ensureActiveSpeakersMatchConfig() {
  const desired = [...LAYOUT_CHANNELS[state.atmosLayout], 'Sub1'];
  if (state.subCount === 2) desired.push('Sub2');

  Object.keys(state.speakers).forEach(id => {
    if (!desired.includes(id)) delete state.speakers[id];
  });

  const missing = desired.filter(id => !state.speakers[id]);
  state.mlp = clampNodeToRoom(state.mlp, 'mlp', state.L, state.W, state.H);

  if (missing.length > 0) {
    const allCoords = computeDolbyCoordsFromMlp(state, state.mlp);
    missing.forEach(id => {
      const c = allCoords[id] || { x: 0, y: 0, z: 0 };
      state.speakers[id] = { id, ...clampNodeToRoom(c, DOLBY_SPECS[id].role, state.L, state.W, state.H) };
    });
  }

  Object.keys(state.speakers).forEach(id => {
    state.speakers[id] = { id, ...clampNodeToRoom(state.speakers[id], DOLBY_SPECS[id].role, state.L, state.W, state.H) };
  });

  if (state.selectedNodeId !== 'MLP' && !state.speakers[state.selectedNodeId]) {
    state.selectedNodeId = 'MLP';
  }
}



function dot(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
function sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function dist(a, b) { return Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]); }

function normalizeOpenings(cfg) {
  const rawList = Array.isArray(cfg.openings) ? cfg.openings : [];
  const { L, W, H } = cfg;
  return rawList.map((op, idx) => {
    const wall = ['left', 'right', 'front', 'rear'].includes(op.wall) ? op.wall : 'left';
    const isDoor = op.kind === 'door' || (op.subtype && op.subtype.startsWith('door_'));
    const kind = isDoor ? 'door' : 'window';
    const defaultSubtype = isDoor ? 'door_hollow' : 'window_std';
    const subtype = OPENING_TYPES[op.subtype] ? op.subtype : defaultSubtype;
    const spec = OPENING_TYPES[subtype];

    const span = (wall === 'left' || wall === 'right') ? L : W;
    const width = Math.max(0.5, Math.min(Math.max(0.6, span - 0.16), Number(op.width) || (isDoor ? 0.9 : 1.5)));
    const height = Math.max(0.5, Math.min(Math.max(0.6, H - 0.12), Number(op.height) || (isDoor ? 2.1 : 1.5)));
    const sill = isDoor ? 0 : Math.max(0, Math.min(Math.max(0, H - height - 0.05), Number.isFinite(Number(op.sill)) ? Number(op.sill) : 0.85));
    const minOff = width * 0.5 + 0.04;
    const maxOff = Math.max(minOff, span - width * 0.5 - 0.04);
    const offset = Math.max(minOff, Math.min(maxOff, Number.isFinite(Number(op.offset)) ? Number(op.offset) : span * 0.5));
    const swing = op.swing === 'in' ? 'in' : 'out';

    const u = offset - span * 0.5;
    const v = -H * 0.5 + sill + height * 0.5;
    const uVec = (wall === 'left' || wall === 'right') ? [1, 0, 0] : [0, 0, 1];
    const vVec = [0, 1, 0];
    let center;
    if (wall === 'left') center = [u, v, -W * 0.5];
    else if (wall === 'right') center = [u, v, W * 0.5];
    else if (wall === 'front') center = [-L * 0.5, v, u];
    else center = [L * 0.5, v, u];

    return {
      id: op.id || `op_${idx + 1}`,
      kind,
      subtype,
      spec,
      wall,
      span,
      offset,
      width,
      height,
      sill,
      swing,
      area: width * height,
      u,
      v,
      uMin: u - width * 0.5,
      uMax: u + width * 0.5,
      vMin: v - height * 0.5,
      vMax: v + height * 0.5,
      center,
      uVec,
      vVec
    };
  });
}

function checkOpeningHit(point, wallName, openings, tol = 0.02) {
  for (let i = 0; i < openings.length; i++) {
    const op = openings[i];
    if (op.wall !== wallName) continue;
    const u = (wallName === 'left' || wallName === 'right') ? point[0] : point[2];
    const v = point[1];
    if (Math.abs(u - op.u) <= op.width * 0.5 + tol && Math.abs(v - op.v) <= op.height * 0.5 + tol) {
      return op;
    }
  }
  return null;
}

function build3DPanelLayout(cfg) {
  const { L, W, H, wallBase, wallType, wallPanels, lateDiffusers = 0, clouds, traps, diffusers } = cfg;
  const panels = [];
  const openings = normalizeOpenings(cfg);
  const mlpObj = cfg.mlp || state.mlp;
  const spkMap = cfg.speakers || state.speakers;
  const spkEntries = Object.values(spkMap);
  const mlpPt = [mlpObj.x, mlpObj.y, mlpObj.z];
  const listenerPts = getListenerPoints(cfg, mlpPt);
  const wAlpha4 = (WALL_MATERIALS[wallBase] || WALL_MATERIALS.drywall).alpha[4];
  const cAlpha4 = 0.05;

  const isCornerBlockedByOpening = (cIdx, yBot, yTop) => {
    const isFront = cIdx < 2;
    const isLeft = (cIdx % 2) === 0;
    const endWall = isFront ? 'front' : 'rear';
    const sideWall = isLeft ? 'left' : 'right';
    const trapSpan = 0.47;
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      if (op.vMax <= yBot + 0.02 || op.vMin >= yTop - 0.02) continue;
      if (op.wall === sideWall) {
        const hitU = isFront ? (op.uMin < -L / 2 + trapSpan) : (op.uMax > L / 2 - trapSpan);
        if (hitU) return true;
      } else if (op.wall === endWall) {
        const hitU = isLeft ? (op.uMin < -W / 2 + trapSpan) : (op.uMax > W / 2 - trapSpan);
        if (hitU) return true;
      }
    }
    return false;
  };

// 1. Угловые НЧ-ловушки (1200×450×450 базовые, 600×450×450 половинки при разрешении trapMini)
  const sizePrefs = cfg.allowedPanelSizes || state.allowedPanelSizes || {
    wallHoriz: true, wallMini: true, cloudCompact: true, trapMini: true
  };
  const allowTrapMini = sizePrefs.trapMini !== false;
  const corners = [
    [-L / 2 + 0.24, -W / 2 + 0.24], [-L / 2 + 0.24, W / 2 - 0.24],
    [ L / 2 - 0.24, -W / 2 + 0.24], [ L / 2 - 0.24, W / 2 - 0.24]
  ];
  const cornerBottomTop = new Map();
  for (let t = 0; t < traps; t++) {
    const cIdx = t % 4;
    const stack = Math.floor(t / 4);
    const cornerHasTwoTiers = (t + 4) < traps || stack === 1;
    let useMini = false;
    if (allowTrapMini) {
      if (stack === 1 && H < 3.15) useMini = true;
      else if (stack === 0 && cornerHasTwoTiers && H <= 2.65) useMini = true;
    }
    const trapH = useMini ? 0.60 : 1.20;
    let py;
    if (stack === 0) {
      const bottomOffset = (useMini && cornerHasTwoTiers && H <= 2.65) ? 0.16 : 0.06;
      py = -H / 2 + trapH / 2 + bottomOffset;
      cornerBottomTop.set(cIdx, py + trapH / 2);
    } else {
      py = H / 2 - trapH / 2 - 0.06;
      const lowerTop = cornerBottomTop.get(cIdx);
      if (lowerTop !== undefined && (py - trapH / 2) < lowerTop + 0.02) {
        continue;
      }
    }
    if (isCornerBlockedByOpening(cIdx, py - trapH * 0.5, py + trapH * 0.5)) {
      continue;
    }
    panels.push({ kind: 'basstrap', matType: 'basstrap', wall: 'corner', center: [corners[cIdx][0], py, corners[cIdx][1]], w: 0.44, h: trapH });
  }

  const hasTrapAt = (isFront, isLeft, yVal, halfH = 0.60) => {
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (p.kind !== 'basstrap') continue;
      if ((p.center[0] < 0) === isFront && (p.center[2] < 0) === isLeft && Math.abs(yVal - p.center[1]) < (p.h * 0.5 + halfH)) {
        return true;
      }
    }
    return false;
  };

  // Запретные зоны: экран/ТВ, корпуса АС у стен, потолочные АС Atmos
  const { scrW, scrH, scrY, isTv } = getScreenDimensions(cfg);
  const isTransparentScr = Boolean(cfg.atScreen && !isTv);
  const spkC = spkMap.C;
  const desiredScrZ = spkC ? (mlpPt[2] * 0.65 + spkC.z * 0.35) : mlpPt[2];
  const maxScrOff = Math.max(0, W / 2 - 0.25 - scrW * 0.5);
  const scrZ = Math.max(-maxScrOff, Math.min(maxScrOff, desiredScrZ));

  const wallToUV = (wall, pt) => (wall === 'left' || wall === 'right') ? [pt[0], pt[1]] : [pt[2], pt[1]];
  const uvToCenter = (wall, u, v, offset = 0.04) => {
    if (wall === 'left')  return [u, v, -W / 2 + offset];
    if (wall === 'right') return [u, v,  W / 2 - offset];
    if (wall === 'front') return [-L / 2 + offset, v, u];
    return [L / 2 - offset, v, u];
  };

  const clampWallUV = (wall, u, v, w = 0.60, h = 1.20) => {
    const halfW = w * 0.5, halfH = h * 0.5;
    const cv = Math.max(-H / 2 + halfH + 0.01, Math.min(H / 2 - halfH - 0.01, v));
    const spanHalf = (wall === 'left' || wall === 'right') ? L / 2 : W / 2;
    let mNeg, mPos;
    if (wall === 'left' || wall === 'right') {
      const isLeft = wall === 'left';
      mNeg = hasTrapAt(true,  isLeft, cv, halfH) ? (0.46 + halfW) : (halfW + 0.04);
      mPos = hasTrapAt(false, isLeft, cv, halfH) ? (0.46 + halfW) : (halfW + 0.04);
    } else {
      const isFront = wall === 'front';
      mNeg = hasTrapAt(isFront, true,  cv, halfH) ? (0.46 + halfW) : (halfW + 0.04);
      mPos = hasTrapAt(isFront, false, cv, halfH) ? (0.46 + halfW) : (halfW + 0.04);
    }
    const minU = -spanHalf + mNeg;
    const maxU =  spanHalf - mPos;
    return [minU > maxU ? 0 : Math.max(minU, Math.min(maxU, u)), cv];
  };

  const wallSpeakerConflict = (wall, u, v, w = 0.60, h = 1.20) => {
    const hw = w * 0.5, hh = h * 0.5;
    for (let i = 0; i < spkEntries.length; i++) {
      const s = spkEntries[i];
      const spec = DOLBY_SPECS[s.id];
      if (!spec || spec.role === 'height') continue;
      const dPerp = wall === 'left' ? (s.z + W / 2) : (wall === 'right' ? (W / 2 - s.z) : (wall === 'front' ? (s.x + L / 2) : (L / 2 - s.x)));
      if (dPerp >= 0.35) continue;
      const [su, sv] = wallToUV(wall, [s.x, s.y, s.z]);
      const dx = Math.max(0, Math.abs(su - u) - hw);
      const dy = Math.max(0, Math.abs(sv - v) - hh);
      const clearance = spec.role === 'sub' ? 0.36 : 0.28;
      if (Math.hypot(dx, dy) < clearance) return true;
    }
    return false;
  };

  const collidesWall = (wall, u, v, w = 0.60, h = 1.20) => {
    if (wall === 'front' && !isTransparentScr) {
      if (Math.abs(u - scrZ) < (scrW + w) * 0.5 + 0.02 && Math.abs(v - scrY) < (scrH + h) * 0.5 + 0.02) return true;
    }
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      if (op.wall !== wall) continue;
      if (Math.abs(op.u - u) < (op.width + w) * 0.5 + 0.06 && Math.abs(op.v - v) < (op.height + h) * 0.5 + 0.06) {
        return true;
      }
    }
    if (wallSpeakerConflict(wall, u, v, w, h)) return true;
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (p.wall !== wall) continue;
      const [pu, pv] = wallToUV(wall, p.center);
      if (Math.abs(pu - u) < (p.w + w) * 0.5 + 0.005 && Math.abs(pv - v) < (p.h + h) * 0.5 + 0.005) return true;
    }
    return false;
  };

  const heightSpks = spkEntries.filter(s => DOLBY_SPECS[s.id] && DOLBY_SPECS[s.id].role === 'height');
  const violatesHeightSpeaker = (cx, cz, hw, hh) => {
    for (let i = 0; i < heightSpks.length; i++) {
      const hs = heightSpks[i];
      const dx = Math.max(0, Math.abs(hs.x - cx) - hw);
      const dz = Math.max(0, Math.abs(hs.z - cz) - hh);
      if (Math.hypot(dx, dz) < 0.45) return true;
    }
    return false;
  };

  const collidesCeiling = (cx, cz, w = 1.20, h = 1.20) => {
    const hw = w * 0.5, hh = h * 0.5;
    if (violatesHeightSpeaker(cx, cz, hw, hh)) return true;
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (p.wall === 'ceiling') {
        if (Math.abs(p.center[0] - cx) < (p.w + w) * 0.5 + 0.01 && Math.abs(p.center[2] - cz) < (p.h + h) * 0.5 + 0.01) return true;
      } else if (p.kind === 'basstrap' && p.center[1] + p.h * 0.5 > H / 2 - 0.25) {
        const inFront = p.center[0] < 0, inLeft = p.center[2] < 0;
        const xLim = inFront ? (-L / 2 + 0.48) : (L / 2 - 0.48);
        const zLim = inLeft ? (-W / 2 + 0.48) : (W / 2 - 0.48);
        if ((inFront ? (cx - hw < xLim) : (cx + hw > xLim)) && (inLeft ? (cz - hh < zLim) : (cz + hh > zLim))) return true;
      }
    }
    return false;
  };

  const rearRowX = cfg.seatingRows === 2 ? Math.min(L / 2 - 0.55, mlpPt[0] + 1.25) : mlpPt[0];
  const rearRowY = cfg.seatingRows === 2 ? Math.min(H / 2 - 0.45, mlpPt[1] + 0.32) : mlpPt[1];
  const rearTooClose = (L / 2 - rearRowX) < 1.8;

  const WALL_DEFS = {
    left:    { wall: 'left',    axis: 2, val: -W / 2, baseAlpha: wAlpha4 },
    right:   { wall: 'right',   axis: 2, val:  W / 2, baseAlpha: wAlpha4 },
    front:   { wall: 'front',   axis: 0, val: -L / 2, baseAlpha: wAlpha4 },
    rear:    { wall: 'rear',    axis: 0, val:  L / 2, baseAlpha: wAlpha4 },
    ceiling: { wall: 'ceiling', axis: 1, val:  H / 2, baseAlpha: cAlpha4 }
  };
  const WALL_SYM = { left: 'right', right: 'left', front: 'front', rear: 'rear', ceiling: 'ceiling' };

  const evalChannelWall = (cid, wallName) => {
    const s = spkMap[cid];
    if (!s) return [];
    const src = [s.x, s.y, s.z];
    const def = WALL_DEFS[wallName];
    const hits = [];
    for (let i = 0; i < listenerPts.length; i++) {
      const ev = evaluateReflection(src, listenerPts[i], def);
      if (ev && !ev.isNearSpeaker) {
        hits.push({ cid, wall: wallName, pt: ev.bounce, rawDb: ev.rawDb, delayMs: ev.delayMs, seatIdx: i });
      }
    }
    return hits;
  };

  // 2. Диффузоры QRD на тыльной стене: при дистанции < 1.8 м поднимаются выше ушей, при >= 1.8 м — в центре
  if (diffusers > 0) {
    const rearBounces = [];
    ['L', 'C', 'R'].forEach(cid => evalChannelWall(cid, 'rear').forEach(h => rearBounces.push(h.pt)));
    const rearCenterZ = rearBounces.length ? rearBounces.reduce((s, b) => s + b[2], 0) / rearBounces.length : mlpPt[2];
    let rearCenterY = rearBounces.length ? rearBounces.reduce((s, b) => s + b[1], 0) / rearBounces.length : rearRowY;

    let canPlaceQRD = true;
    if (rearTooClose) {
      const minQrdY = rearRowY + 0.62, maxQrdY = H / 2 - 0.36;
      if (minQrdY > maxQrdY) canPlaceQRD = false;
      else rearCenterY = minQrdY + (maxQrdY - minQrdY) * 0.5;
    }

    if (canPlaceQRD) {
      const baseMarginL = hasTrapAt(false, true, rearCenterY, 0.30) ? 0.76 : 0.34;
      const baseMarginR = hasTrapAt(false, false, rearCenterY, 0.30) ? 0.76 : 0.34;
      const maxColsFit = Math.max(1, Math.floor((W - baseMarginL - baseMarginR) / 0.64) + 1);
      const cols = Math.min(maxColsFit, diffusers, diffusers <= 4 ? 2 : 3);
      const rows = Math.ceil(diffusers / cols);

      const spanY = (rows - 1) * 0.64;
      const minBaseY = (rearTooClose ? (rearRowY + 0.62) : (-H / 2 + 0.36)) + spanY * 0.5;
      const maxBaseY = H / 2 - 0.36 - spanY * 0.5;
      let baseY = minBaseY <= maxBaseY ? Math.max(minBaseY, Math.min(maxBaseY, rearCenterY)) : (minBaseY + maxBaseY) * 0.5;
      if (!rearTooClose && collidesWall('rear', rearCenterZ, baseY - spanY * 0.5, 0.60, 0.60)) {
        baseY = Math.min(maxBaseY, baseY + 0.35);
      }

      let placedDiff = 0;
      for (let r = 0; r < rows && placedDiff < diffusers; r++) {
        const dy = Math.max(-H / 2 + 0.36, Math.min(H / 2 - 0.36, baseY + (r - (rows - 1) / 2) * 0.64));
        if (rearTooClose && Math.abs(dy - rearRowY) < 0.55) continue;
        const mL = hasTrapAt(false, true, dy, 0.30) ? 0.76 : 0.34;
        const mR = hasTrapAt(false, false, dy, 0.30) ? 0.76 : 0.34;
        const rowMaxCols = Math.max(1, Math.floor((W - mL - mR) / 0.64) + 1);
        const rowCount = Math.min(cols, rowMaxCols, diffusers - placedDiff);
        const spanZ = (rowCount - 1) * 0.64;
        const minBaseZ = -W / 2 + mL + spanZ * 0.5;
        const maxBaseZ =  W / 2 - mR - spanZ * 0.5;
        const baseZ = minBaseZ <= maxBaseZ ? Math.max(minBaseZ, Math.min(maxBaseZ, rearCenterZ)) : (-W / 2 + mL + W / 2 - mR) * 0.5;

        for (let c = 0; c < rowCount; c++) {
          const dz = Math.max(-W / 2 + mL, Math.min(W / 2 - mR, baseZ + (c - (rowCount - 1) / 2) * 0.64));
          if (!collidesWall('rear', dz, dy, 0.60, 0.60)) {
            panels.push({ kind: 'diffuser', matType: 'diffuser', wall: 'rear', center: [L / 2 - 0.06, dy, dz], uVec: [0, 0, 1], vVec: [0, 1, 0], w: 0.60, h: 0.60 });
            placedDiff++;
          }
        }
      }
    }
  }

  const SYM_PAIR_MAP = {
    L: 'R', R: 'L', Lw: 'Rw', Rw: 'Lw',
    Ls: 'Rs', Rs: 'Ls', Lss: 'Rss', Rss: 'Lss', Lrs: 'Rrs', Rrs: 'Lrs',
    TFL: 'TFR', TFR: 'TFL', TML: 'TMR', TMR: 'TML', TRL: 'TRR', TRR: 'TRL'
  };

  // Диагональный выбор стороны при нечётном остатке (1 шт.): отдаёт приоритет четверти,
  // диагонально противоположной самой заполненной части зала (FL <-> RR, FR <-> RL)
  const pickBalancedSideIndex = (ptA, ptB, existingList) => {
    const counts = { FL: 0, FR: 0, RL: 0, RR: 0 };
    const qKey = p => (p[0] <= mlpPt[0] ? 'F' : 'R') + (p[2] <= mlpPt[2] ? 'L' : 'R');
    existingList.forEach(item => {
      if ((item.kind === 'wall' || item.kind === 'diffuser' || item.kind === 'cloud') && Math.abs(item.center[2] - mlpPt[2]) > 0.08) {
        counts[qKey(item.center)]++;
      }
    });
    const diagOpp = { FL: 'RR', FR: 'RL', RL: 'FR', RR: 'FL' };
    const qA = qKey(ptA), qB = qKey(ptB);
    const sA = counts[qA] * 10 - counts[diagOpp[qA]] * 2;
    const sB = counts[qB] * 10 - counts[diagOpp[qB]] * 2;
    return sA <= sB ? 0 : 1;
  };

  // 3. Стеновые панели:
  // Приоритет 1: боковые отражения 1-го ряда (L/R -> C -> Lw/Rw)
  // Приоритет 2 (если нет Baffle Wall): фронтальная стена (SBIR за L/R/C + отражения тыла на фронт)
  // Приоритет 3: тыл -> 2-й ряд боковых -> сурраунды -> высоты Atmos -> добор
  if (wallPanels > 0) {
    const placedWallSet = [];
    const addWallPanel = (wall, u, v, w = 0.60, h = 1.20) => {
      const uVec = (wall === 'left' || wall === 'right') ? [1, 0, 0] : [0, 0, 1];
      const obj = { kind: 'wall', matType: wallType, wall, center: uvToCenter(wall, u, v), uVec, vVec: [0, 1, 0], w, h };
      panels.push(obj);
      placedWallSet.push(obj);
      return obj;
    };

    const wallHitsCache = { left: [], right: [], front: [], rear: [] };
    spkEntries.forEach(s => {
      if (!DOLBY_SPECS[s.id] || DOLBY_SPECS[s.id].role === 'sub') return;
      ['left', 'right', 'front', 'rear'].forEach(wName => {
        if (wName === 'front' && cfg.baffleWall) return;
        evalChannelWall(s.id, wName).forEach(h => {
          const [hu, hv] = wallToUV(wName, h.pt);
          wallHitsCache[wName].push({ pt: h.pt, u: hu, v: hv, rawDb: h.rawDb });
        });
      });
    });

    const WALL_FORMATS = [{ w: 0.60, h: 1.20 }];
    if (sizePrefs.wallHoriz !== false) WALL_FORMATS.push({ w: 1.20, h: 0.60 });
    if (sizePrefs.wallMini !== false)  WALL_FORMATS.push({ w: 0.60, h: 0.60 });

    const resolveWallPlacement = (wall, targetPt, allowAdaptive = true) => {
      if (WALL_FORMATS.length === 0) return null;
      if (checkPanelHit(targetPt, wall, panels, 0.04)) return null;
      const [tu, tv] = wallToUV(wall, targetPt);
      const dirToCenter = (wall === 'front' || wall === 'rear') ? (tu <= mlpPt[2] ? 1 : -1) : (tu <= mlpPt[0] ? 1 : -1);
      const uncoveredHits = (wallHitsCache[wall] || []).filter(h => !checkPanelHit(h.pt, wall, panels, 0.04));
      const formats = allowAdaptive ? WALL_FORMATS : [WALL_FORMATS[0]];

      for (let f = 0; f < formats.length; f++) {
        const { w: fw, h: fh } = formats[f];
        const hw = fw * 0.5, hh = fh * 0.5;
        const [cu, cv] = clampWallUV(wall, tu, tv, fw, fh);
        let preferV = cv;
        if (fw === 0.60 && fh === 1.20 && tv < 0.02 && H >= 2.72) {
          const roomForTop = H / 2 - 1.82;
          if (cv > roomForTop && Math.abs(tv - roomForTop) <= 0.48) {
            preferV = Math.max(-H / 2 + 0.61, roomForTop);
          }
        }

        const rawCandidates = [[cu, preferV]];
        if (preferV !== cv) rawCandidates.push([cu, cv]);

        uncoveredHits.forEach(h => {
          if (Math.abs(h.u - tu) <= fw - 0.04 && Math.abs(h.v - tv) <= fh - 0.04) {
            const [mu, mv] = clampWallUV(wall, (tu + h.u) * 0.5, (tv + h.v) * 0.5, fw, fh);
            if (Math.abs(mu - tu) <= hw + 0.01 && Math.abs(mv - tv) <= hh + 0.01) rawCandidates.push([mu, mv]);
            const [su, sv] = clampWallUV(wall, tu, (tv + h.v) * 0.5, fw, fh);
            if (Math.abs(sv - tv) <= hh + 0.01) rawCandidates.push([su, sv]);
          }
        });

        [0.14, 0.28, -0.14, -0.28, 0.42, -0.42, 0.54, -0.54].forEach(dv => {
          const [nu, nv] = clampWallUV(wall, tu, tv + dv, fw, fh);
          if (Math.abs(nv - tv) <= hh) rawCandidates.push([nu, nv]);
        });
        [0.16, -0.16, 0.30, -0.30, 0.44, -0.44, 0.64, -0.64].forEach(d => {
          const [nu, nv] = clampWallUV(wall, tu + d * dirToCenter, preferV, fw, fh);
          if (Math.abs(nu - tu) <= hw + 0.08) rawCandidates.push([nu, nv]);
        });

        let best = null;
        let bestScore = -Infinity;
        for (let i = 0; i < rawCandidates.length; i++) {
          const [candU, candV] = rawCandidates[i];
          if (collidesWall(wall, candU, candV, fw, fh)) continue;
          const coversTarget = Math.abs(candU - tu) <= hw + 0.01 && Math.abs(candV - tv) <= hh + 0.01;
          let hitCount = 0;
          for (let k = 0; k < uncoveredHits.length; k++) {
            if (Math.abs(uncoveredHits[k].u - candU) <= hw + 0.015 && Math.abs(uncoveredHits[k].v - candV) <= hh + 0.015) {
              hitCount++;
            }
          }
          const distPenalty = Math.hypot(candU - tu, candV - tv) * 0.45;
          const score = (coversTarget ? 100 : 0) + hitCount * 12 - distPenalty;
          if (score > bestScore) {
            bestScore = score;
            best = { wall, u: candU, v: candV, w: fw, h: fh };
          }
        }
        if (best) return best;
      }
      return null;
    };

    const buildWallGroups = (channelItems, allowedWalls, seatFilter = null) => {
      const groups = [];
      channelItems.forEach(item => {
        if (Array.isArray(item)) {
          const [cA, cB] = item;
          allowedWalls.forEach(wA => {
            const wB = WALL_SYM[wA];
            if (!allowedWalls.includes(wB)) return;
            const hA_list = evalChannelWall(cA, wA), hB_list = evalChannelWall(cB, wB);
            const len = Math.min(hA_list.length, hB_list.length);
            for (let k = 0; k < len; k++) {
              if (seatFilter !== null && k !== seatFilter) continue;
              const hA = hA_list[k], hB = hB_list[k];
              if (wA === wB && Math.abs(hA.pt[2] - hB.pt[2]) < 0.64 && Math.abs(hA.pt[1] - hB.pt[1]) < 0.35) {
                groups.push({ type: 'single', seatIdx: k, rawDb: Math.max(hA.rawDb, hB.rawDb), items: [{ wall: wA, pt: [(hA.pt[0] + hB.pt[0]) * 0.5, (hA.pt[1] + hB.pt[1]) * 0.5, (hA.pt[2] + hB.pt[2]) * 0.5] }] });
              } else {
                groups.push({ type: 'pair', seatIdx: k, rawDb: (hA.rawDb + hB.rawDb) * 0.5, items: [hA, hB] });
              }
            }
          });
        } else {
          allowedWalls.forEach(w => {
            evalChannelWall(item, w).forEach((h, k) => {
              if (seatFilter !== null && k !== seatFilter) return;
              groups.push({ type: 'single', seatIdx: k, rawDb: h.rawDb, items: [h] });
            });
          });
        }
      });
      groups.sort((a, b) => (a.seatIdx - b.seatIdx) || (b.rawDb - a.rawDb));
      return groups;
    };

    const deferredPairs = [];
    const executeWallGroups = groups => {
      for (let i = 0; i < groups.length && placedWallSet.length < wallPanels; i++) {
        const g = groups[i];
        const rem = wallPanels - placedWallSet.length;
        if (g.type === 'pair') {
          if (rem < 2) { deferredPairs.push(g); continue; }
          const rA = resolveWallPlacement(g.items[0].wall, g.items[0].pt);
          if (!rA) {
            if (Math.abs(mlpPt[2]) >= 0.12) {
              const rBOnly = resolveWallPlacement(g.items[1].wall, g.items[1].pt);
              if (rBOnly) addWallPanel(rBOnly.wall, rBOnly.u, rBOnly.v, rBOnly.w, rBOnly.h);
            }
            continue;
          }
          addWallPanel(rA.wall, rA.u, rA.v, rA.w, rA.h);
          const rB = resolveWallPlacement(g.items[1].wall, g.items[1].pt);
          if (rB) addWallPanel(rB.wall, rB.u, rB.v, rB.w, rB.h);
          else if (Math.abs(mlpPt[2]) < 0.12) { panels.pop(); placedWallSet.pop(); deferredPairs.push(g); }
        } else {
          const r = resolveWallPlacement(g.items[0].wall, g.items[0].pt);
          if (r) addWallPanel(r.wall, r.u, r.v, r.w, r.h);
        }
      }
    };

    const placeFrontSbirForPair = (cA, cB) => {
      const sA = spkMap[cA], sB = spkMap[cB];
      if (!sA || !sB || (wallPanels - placedWallSet.length) < 2) return;
      if ((sA.x + L / 2) < 0.35 && (sB.x + L / 2) < 0.35) return;
      const tryResolve = s => resolveWallPlacement('front', [-L / 2 + 0.04, s.y, s.z]);
      const rA = tryResolve(sA);
      if (!rA) return;
      addWallPanel(rA.wall, rA.u, rA.v, rA.w, rA.h);
      const rB = tryResolve(sB);
      if (rB) addWallPanel(rB.wall, rB.u, rB.v, rB.w, rB.h);
      else { panels.pop(); placedWallSet.pop(); }
    };

    // Шаг А: Первые боковые отражения для 1-го ряда (L/R -> C -> Lw/Rw)
    executeWallGroups(buildWallGroups([['L', 'R']], ['left', 'right'], 0));
    executeWallGroups(buildWallGroups(['C'], ['left', 'right'], 0));
    executeWallGroups(buildWallGroups([['Lw', 'Rw']], ['left', 'right'], 0));

    // Шаг Б: Фронтальная стена (только если НЕТ Baffle Wall)
    if (!cfg.baffleWall && placedWallSet.length < wallPanels) {
      // 1) SBIR прямо по осям L/R/C при ручном отодвигании АС от передней стены
      placeFrontSbirForPair('L', 'R');
      if (spkMap.C && (spkMap.C.x + L / 2) >= 0.35 && placedWallSet.length < wallPanels) {
        const rC = resolveWallPlacement('front', [-L / 2 + 0.04, spkMap.C.y, spkMap.C.z]);
        if (rC) addWallPanel(rC.wall, rC.u, rC.v, rC.w, rC.h);
      }
      // 2) Ранние отражения от тыла и сурраундов на фронтальную стену (1-й ряд)
      executeWallGroups(buildWallGroups([['Lrs', 'Rrs'], ['Ls', 'Rs'], ['Lss', 'Rss']], ['front'], 0));
    }

    // Шаг В: Тыльные поглотители (при <1.8 м на уровне ушей, при >=1.8 м — по бокам от QRD)
    executeWallGroups(buildWallGroups(['C'], ['rear']));
    executeWallGroups(buildWallGroups([['L', 'R'], ['Lw', 'Rw']], ['rear']));

    // Шаг Г: 2-й ряд боковых (если есть), сурраунды и высоты Atmos
    executeWallGroups(buildWallGroups([['L', 'R'], 'C', ['Lw', 'Rw']], ['left', 'right']));
    executeWallGroups(buildWallGroups([['Lss', 'Rss'], ['Ls', 'Rs'], ['Lrs', 'Rrs']], ['left', 'right', 'rear']));
    executeWallGroups(buildWallGroups([['TFL', 'TFR'], ['TRL', 'TRR'], ['TML', 'TMR']], cfg.baffleWall ? ['left', 'right', 'rear'] : ['left', 'right', 'rear', 'front']));

    // Шаг Д: Доп. слой SBIR по бокам от L/R на фронте (если нет Baffle Wall и есть разрешённый формат)
    if (!cfg.baffleWall && placedWallSet.length < wallPanels && WALL_FORMATS.length > 0) {
      const sbirFmt = WALL_FORMATS[0];
      const offStep = sbirFmt.w + 0.04;
      ['L', 'R', 'C'].forEach(cid => {
        const s = spkMap[cid];
        if (!s) return;
        [-offStep, offStep].forEach(off => {
          if (placedWallSet.length >= wallPanels) return;
          const [u, v] = clampWallUV('front', s.z + off, s.y, sbirFmt.w, sbirFmt.h);
          if (!collidesWall('front', u, v, sbirFmt.w, sbirFmt.h)) {
            addWallPanel('front', u, v, sbirFmt.w, sbirFmt.h);
          }
        });
      });
    }

    // Остаточный симметричный добор
    if (placedWallSet.length < wallPanels && WALL_FORMATS.length > 0) {
      const gridFmt = WALL_FORMATS[0];
      const stepU = gridFmt.w + 0.04;
      const halfH = gridFmt.h * 0.5;
      const symAxisZ = Math.abs(mlpPt[2]) < 0.12 ? 0 : mlpPt[2];
      const existingSide = placedWallSet.filter(p => p.wall === 'left' || p.wall === 'right').map(p => wallToUV(p.wall, p.center));
      const baseV = existingSide.length ? existingSide[0][1] : Math.max(-H / 2 + halfH + 0.01, mlpPt[1]);
      const vLevels = [baseV, H / 2 - halfH - 0.01, -H / 2 + halfH + 0.01];
      const maxCols = Math.ceil(Math.max(L, W) / stepU) + 2;
      const singlePool = [], pairPool = [];
      const resWalls = !cfg.baffleWall ? ['front', 'rear'] : ['rear'];

      vLevels.forEach(v => {
        for (let k = 0; k < maxCols; k++) {
          const xList = k === 0 ? [mlpPt[0]] : [mlpPt[0] + k * stepU, mlpPt[0] - k * stepU];
          xList.forEach(x => {
            const [cuL, cvL] = clampWallUV('left', x, v, gridFmt.w, gridFmt.h);
            const [cuR, cvR] = clampWallUV('right', x, v, gridFmt.w, gridFmt.h);
            if (Math.abs(cuL - x) <= 0.18 && Math.abs(cuR - x) <= 0.18) {
              pairPool.push({ cells: [{ wall: 'left', u: cuL, v: cvL }, { wall: 'right', u: cuR, v: cvR }] });
            }
          });
          resWalls.forEach(wName => {
            if (k === 0) {
              const [cu, cv] = clampWallUV(wName, symAxisZ, v, gridFmt.w, gridFmt.h);
              if (Math.abs(cu - symAxisZ) <= 0.15) singlePool.push({ wall: wName, u: cu, v: cv });
            } else {
              const uL = symAxisZ - k * stepU, uR = symAxisZ + k * stepU;
              const [cuL, cvL] = clampWallUV(wName, uL, v, gridFmt.w, gridFmt.h);
              const [cuR, cvR] = clampWallUV(wName, uR, v, gridFmt.w, gridFmt.h);
              if (Math.abs(cuL - uL) <= 0.15 && Math.abs(cuR - uR) <= 0.15) {
                pairPool.push({ cells: [{ wall: wName, u: cuL, v: cvL }, { wall: wName, u: cuR, v: cvR }] });
              }
            }
          });
        }
      });

      // 1) Сначала закрываем отложенные пары и оставшиеся непокрытые точки отражений (в т.ч. Atmos)
      for (let i = 0; i < deferredPairs.length && placedWallSet.length < wallPanels; i++) {
        const g = deferredPairs[i];
        const idx = pickBalancedSideIndex(g.items[0].pt, g.items[1].pt, panels);
        [g.items[idx], g.items[1 - idx]].forEach(it => {
          if (placedWallSet.length < wallPanels) {
            const r = resolveWallPlacement(it.wall, it.pt);
            if (r) addWallPanel(r.wall, r.u, r.v, r.w, r.h);
          }
        });
      }
      const remWallHits = ['left', 'right', 'rear', ...(cfg.baffleWall ? [] : ['front'])]
        .flatMap(wName => (wallHitsCache[wName] || []).map(h => ({ wall: wName, ...h })))
        .sort((a, b) => b.rawDb - a.rawDb);
      for (let i = 0; i < remWallHits.length && placedWallSet.length < wallPanels; i++) {
        const r = resolveWallPlacement(remWallHits[i].wall, remWallHits[i].pt);
        if (r) addWallPanel(r.wall, r.u, r.v, r.w, r.h);
      }

      // 2) Только оставшиеся сверх всех лучей панели раскладываем по симметричной сетке разрешённым форматом
      if ((wallPanels - placedWallSet.length) % 2 === 1) {
        for (let i = 0; i < singlePool.length && placedWallSet.length < wallPanels; i++) {
          if (!collidesWall(singlePool[i].wall, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h)) {
            addWallPanel(singlePool[i].wall, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h);
            break;
          }
        }
      }
      for (let i = 0; i < pairPool.length && (wallPanels - placedWallSet.length) >= 2; i++) {
        const [c0, c1] = pairPool[i].cells;
        if (!collidesWall(c0.wall, c0.u, c0.v, gridFmt.w, gridFmt.h) && !collidesWall(c1.wall, c1.u, c1.v, gridFmt.w, gridFmt.h)) {
          addWallPanel(c0.wall, c0.u, c0.v, gridFmt.w, gridFmt.h);
          addWallPanel(c1.wall, c1.u, c1.v, gridFmt.w, gridFmt.h);
        }
      }
      for (let i = 0; i < singlePool.length && placedWallSet.length < wallPanels; i++) {
        if (!collidesWall(singlePool[i].wall, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h)) {
          addWallPanel(singlePool[i].wall, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h);
        }
      }
    }
  }

  // 4. Потолочные «облака» (ТОЛЬКО для АС уровня ушей; отступ 0.78 м от стен; >= 0.45 м от Atmos)
  if (clouds > 0) {
    const placedClouds = [];
    const clampCloud = (cx, cz, cw = 1.20, ch = 1.20) => {
      const mX = cw * 0.5 + 0.18;
      const mZ = ch * 0.5 + 0.18;
      const minX = -L / 2 + mX, maxX = L / 2 - mX;
      const minZ = -W / 2 + mZ, maxZ = W / 2 - mZ;
      return [minX > maxX ? 0 : Math.max(minX, Math.min(maxX, cx)), minZ > maxZ ? 0 : Math.max(minZ, Math.min(maxZ, cz))];
    };
    const addCloud = (cx, cz, cw = 1.20, ch = 1.20) => {
      const obj = { kind: 'cloud', matType: 'cloud', wall: 'ceiling', center: [cx, H / 2 - 0.18, cz], uVec: [1, 0, 0], vVec: [0, 0, 1], w: cw, h: ch };
      panels.push(obj);
      placedClouds.push(obj);
    };
    const CLOUD_TIERS = [[{ w: 1.20, h: 1.20 }]];
    if (sizePrefs.cloudCompact !== false) {
      CLOUD_TIERS.push([{ w: 1.20, h: 0.60 }, { w: 0.60, h: 1.20 }]);
      CLOUD_TIERS.push([{ w: 0.60, h: 0.60 }]);
    }
    const tryPlaceCloud = (tx, tz, force = false) => {
      if (CLOUD_TIERS.length === 0 || placedClouds.length >= clouds) return false;
      if (!force && checkPanelHit([tx, H / 2, tz], 'ceiling', placedClouds, 0.04)) return false;

      for (let tIdx = 0; tIdx < CLOUD_TIERS.length; tIdx++) {
        const tier = CLOUD_TIERS[tIdx];
        const covering = [], nearby = [];

        tier.forEach(({ w: cw, h: ch }) => {
          const hw = cw * 0.5, hh = ch * 0.5;
          const [cx, cz] = clampCloud(tx, tz, cw, ch);
          const cands = [[cx, cz]];
          [0.15, 0.30, 0.45, 0.56, 0.68, 0.80].forEach(d => {
            cands.push(
              clampCloud(cx, cz + d, cw, ch), clampCloud(cx, cz - d, cw, ch),
              clampCloud(cx + d, cz, cw, ch), clampCloud(cx - d, cz, cw, ch)
            );
          });
          heightSpks.forEach(hs => {
            const offX = hw + 0.455, offZ = hh + 0.455;
            [hs.x - offX, hs.x + offX].forEach(txH => { if (Math.abs(txH - tx) <= hw + 0.04) cands.push(clampCloud(txH, cz, cw, ch)); });
            [hs.z - offZ, hs.z + offZ].forEach(tzH => { if (Math.abs(tzH - tz) <= hh + 0.04) cands.push(clampCloud(cx, tzH, cw, ch)); });
          });

          cands.forEach(([nx, nz]) => {
            if (collidesCeiling(nx, nz, cw, ch)) return;
            const dShift = Math.hypot(nx - tx, nz - tz);
            if (Math.abs(nx - tx) <= hw + 0.04 && Math.abs(nz - tz) <= hh + 0.04) {
              covering.push({ d: dShift, nx, nz, cw, ch });
            } else if (dShift <= 0.90) {
              nearby.push({ d: dShift, nx, nz, cw, ch });
            }
          });
        });

        covering.sort((a, b) => a.d - b.d);
        nearby.sort((a, b) => a.d - b.d);
        const best = covering[0] || nearby[0];
        if (best) { addCloud(best.nx, best.nz, best.cw, best.ch); return true; }
      }
      return false;
    };

    const ceilOrder = [['L', 'R'], 'C', ['Lw', 'Rw'], ['Lss', 'Rss'], ['Ls', 'Rs'], ['Lrs', 'Rrs']];
    for (let sIdx = 0; sIdx < listenerPts.length && placedClouds.length < clouds; sIdx++) {
      for (let ci = 0; ci < ceilOrder.length && placedClouds.length < clouds; ci++) {
        const item = ceilOrder[ci];
        if (Array.isArray(item)) {
          const hA = evalChannelWall(item[0], 'ceiling'), hB = evalChannelWall(item[1], 'ceiling');
          if (sIdx >= Math.min(hA.length, hB.length)) continue;
          const bA = hA[sIdx].pt, bB = hB[sIdx].pt;
          const needA = !checkPanelHit(bA, 'ceiling', placedClouds, 0.04);
          const needB = !checkPanelHit(bB, 'ceiling', placedClouds, 0.04);
          const rem = clouds - placedClouds.length;
          if (needA && needB) {
            const midX = (bA[0] + bB[0]) * 0.5, midZ = (bA[2] + bB[2]) * 0.5;
            if (rem === 1 || Math.abs(bA[2] - bB[2]) < 0.75) tryPlaceCloud(midX, midZ, true);
            else if (Math.abs(bA[2] - bB[2]) <= 2.35 && W >= 2.8 && rem >= 2) {
              if (!(tryPlaceCloud(midX, midZ - 0.62, true) && tryPlaceCloud(midX, midZ + 0.62, true))) tryPlaceCloud(midX, midZ, true);
            } else if (rem >= 2) { tryPlaceCloud(bA[0], bA[2]); tryPlaceCloud(bB[0], bB[2]); }
            else tryPlaceCloud(midX, midZ, true);
          } else {
            if (needA) tryPlaceCloud(bA[0], bA[2]);
            if (needB) tryPlaceCloud(bB[0], bB[2]);
          }
        } else {
          const hList = evalChannelWall(item, 'ceiling');
          if (sIdx < hList.length) tryPlaceCloud(hList[sIdx].pt[0], hList[sIdx].pt[2]);
        }
      }
    }

    if (placedClouds.length < clouds && CLOUD_TIERS.length > 0) {
      const symZ = Math.abs(mlpPt[2]) < 0.12 ? 0 : mlpPt[2];
      const allowedCloudSizes = CLOUD_TIERS.flat();
      const stepX = allowedCloudSizes[0].w + 0.04;
      for (let x = -L / 2 + allowedCloudSizes[0].w * 0.5 + 0.18; x <= L / 2 - allowedCloudSizes[0].w * 0.5 - 0.18 + 1e-6 && placedClouds.length < clouds; x += stepX) {
        let placedCenter = false;
        if ((clouds - placedClouds.length) % 2 === 1) {
          for (let s = 0; s < allowedCloudSizes.length; s++) {
            const { w: cw, h: ch } = allowedCloudSizes[s];
            const [c0x, c0z] = clampCloud(x, symZ, cw, ch);
            if (!collidesCeiling(c0x, c0z, cw, ch)) {
              addCloud(c0x, c0z, cw, ch);
              placedCenter = true;
              break;
            }
          }
          if (placedCenter) continue;
        }
        for (let k = 1; k <= 6 && (clouds - placedClouds.length) >= 2; k++) {
          for (let s = 0; s < allowedCloudSizes.length; s++) {
            const { w: cw, h: ch } = allowedCloudSizes[s];
            const stepZ = k * (ch * 0.5 + 0.04);
            const [cLx, cLz] = clampCloud(x, symZ - stepZ, cw, ch);
            const [cRx, cRz] = clampCloud(x, symZ + stepZ, cw, ch);
            if (Math.abs(cLz - cRz) >= ch && !collidesCeiling(cLx, cLz, cw, ch) && !collidesCeiling(cRx, cRz, cw, ch)) {
              addCloud(cLx, cLz, cw, ch);
              addCloud(cRx, cRz, cw, ch);
              break;
            }
          }
        }
        if (placedClouds.length < clouds) {
          for (let s = 0; s < allowedCloudSizes.length; s++) {
            const { w: cw, h: ch } = allowedCloudSizes[s];
            const [c0x, c0z] = clampCloud(x, symZ, cw, ch);
            if (!collidesCeiling(c0x, c0z, cw, ch)) {
              addCloud(c0x, c0z, cw, ch);
              break;
            }
          }
        }
      }
    }
  }

  // 5. Рассеиватели поздних отражений: строго задняя половина (x>=0), не фронт, >=1.5 м от всех ушей,
  //    задержка 12–40 мс, заполнение от тыла к середине с соблюдением запретных зон
  if (lateDiffusers > 0) {
    let placedLate = 0;
    const isFarFromEars = pt => listenerPts.every(lp => dist(pt, lp) >= 1.5);
    const addLateObj = pl => {
      panels.push({ kind: 'diffuser', matType: 'diffuser', lateRole: true, wall: pl.wall, center: pl.center, uVec: pl.uVec, vVec: pl.vVec, w: 0.60, h: 0.60 });
      placedLate++;
    };

    const resolveLatePlacement = hit => {
      if (hit.wall === 'front' || hit.pt[0] < 0) return null;
      if (checkPanelHit(hit.pt, hit.wall, panels, 0.04)) return null;
      if (hit.wall === 'ceiling') {
        const clampC = (x, z) => [Math.max(0.30, Math.min(L / 2 - 0.34, x)), Math.max(-W / 2 + 0.34, Math.min(W / 2 - 0.34, z))];
        const [cx, cz] = clampC(hit.pt[0], hit.pt[2]);
        const offs = [[0,0], [0,0.26], [0,-0.26], [0.26,0], [-0.26,0], [0,0.48], [0,-0.48]];
        for (let i = 0; i < offs.length; i++) {
          const [nx, nz] = clampC(cx + offs[i][0], cz + offs[i][1]);
          const cpt = [nx, H / 2 - 0.08, nz];
          if (isFarFromEars(cpt) && !collidesCeiling(nx, nz, 0.60, 0.60)) return { wall: 'ceiling', x: nx, z: nz, center: cpt, uVec: [1, 0, 0], vVec: [0, 0, 1] };
        }
        return null;
      }
      const [tu, tv] = wallToUV(hit.wall, hit.pt);
      const [cu, cv] = clampWallUV(hit.wall, tu, tv, 0.60, 0.60);
      const uVec = (hit.wall === 'left' || hit.wall === 'right') ? [1, 0, 0] : [0, 0, 1];
      const offs = [[0,0], [0.24,0], [-0.24,0], [0,0.24], [0,-0.24], [0.44,0], [-0.44,0]];
      for (let i = 0; i < offs.length; i++) {
        const [nu, nv] = clampWallUV(hit.wall, cu + offs[i][0], cv + offs[i][1], 0.60, 0.60);
        if ((hit.wall === 'left' || hit.wall === 'right') && nu < 0.30) continue;
        if (hit.wall === 'rear' && rearTooClose && Math.abs(nv - rearRowY) < 0.55) continue;
        const cpt = uvToCenter(hit.wall, nu, nv, 0.06);
        if (isFarFromEars(cpt) && !collidesWall(hit.wall, nu, nv, 0.60, 0.60)) return { wall: hit.wall, u: nu, v: nv, center: cpt, uVec, vVec: [0, 1, 0] };
      }
      return null;
    };

    const rawLateHits = [];
    spkEntries.forEach(spk => {
      if (!DOLBY_SPECS[spk.id] || DOLBY_SPECS[spk.id].role === 'sub') return;
      ['left', 'right', 'rear', 'ceiling'].forEach(wName => {
        evalChannelWall(spk.id, wName).forEach(h => {
          if (h.pt[0] >= 0 && h.delayMs >= 12 && h.delayMs <= 40 && isFarFromEars(h.pt) && !checkPanelHit(h.pt, wName, panels, 0.04)) rawLateHits.push(h);
        });
      });
    });

    const lateGroups = [];
    const usedHitIdx = new Set();
    for (let i = 0; i < rawLateHits.length; i++) {
      if (usedHitIdx.has(i)) continue;
      const hA = rawLateHits[i];
      const mateId = SYM_PAIR_MAP[hA.cid];
      const mateIdx = mateId ? rawLateHits.findIndex((hB, j) => j > i && !usedHitIdx.has(j) && hB.cid === mateId && hB.wall === WALL_SYM[hA.wall] && hB.seatIdx === hA.seatIdx) : -1;
      if (mateIdx !== -1) {
        const hB = rawLateHits[mateIdx];
        usedHitIdx.add(i); usedHitIdx.add(mateIdx);
        if (hA.wall === hB.wall && ((hA.wall === 'ceiling' && Math.hypot(hA.pt[0] - hB.pt[0], hA.pt[2] - hB.pt[2]) < 0.64) || (hA.wall !== 'ceiling' && Math.abs(hA.pt[2] - hB.pt[2]) < 0.64 && Math.abs(hA.pt[1] - hB.pt[1]) < 0.35))) {
          lateGroups.push({ type: 'single', xAvg: (hA.pt[0] + hB.pt[0]) * 0.5, items: [{ wall: hA.wall, pt: [(hA.pt[0] + hB.pt[0]) * 0.5, (hA.pt[1] + hB.pt[1]) * 0.5, (hA.pt[2] + hB.pt[2]) * 0.5] }] });
        } else {
          lateGroups.push({ type: 'pair', xAvg: (hA.pt[0] + hB.pt[0]) * 0.5, items: [hA, hB] });
        }
      } else {
        usedHitIdx.add(i);
        lateGroups.push({ type: 'single', xAvg: hA.pt[0], items: [hA] });
      }
    }
    lateGroups.sort((a, b) => b.xAvg - a.xAvg);

    const deferredLate = [];
    for (let i = 0; i < lateGroups.length && placedLate < lateDiffusers; i++) {
      const g = lateGroups[i];
      if (g.type === 'pair') {
        if ((lateDiffusers - placedLate) < 2) { deferredLate.push(g); continue; }
        const plA = resolveLatePlacement(g.items[0]);
        if (!plA) continue;
        const tmp = { kind: 'diffuser', matType: 'diffuser', lateRole: true, wall: plA.wall, center: plA.center, uVec: plA.uVec, vVec: plA.vVec, w: 0.60, h: 0.60 };
        panels.push(tmp);
        const plB = resolveLatePlacement(g.items[1]);
        panels.pop();
        if (plB) { addLateObj(plA); addLateObj(plB); } else deferredLate.push(g);
      } else {
        const pl = resolveLatePlacement(g.items[0]);
        if (pl) addLateObj(pl);
      }
    }

    if (placedLate < lateDiffusers) {
      const step = 0.64;
      const symZ = Math.abs(mlpPt[2]) < 0.12 ? 0 : mlpPt[2];
      const gridGroups = [];
      for (let x = L / 2 - 0.34; x >= 0.30; x -= step) {
        [H / 2 - 0.34, 0, -H / 2 + 0.34].forEach(v => {
          const [cuL, cvL] = clampWallUV('left', x, v, 0.60, 0.60), [cuR, cvR] = clampWallUV('right', x, v, 0.60, 0.60);
          const cL = uvToCenter('left', cuL, cvL, 0.06), cR = uvToCenter('right', cuR, cvR, 0.06);
          if (cuL >= 0.30 && cuR >= 0.30 && isFarFromEars(cL) && isFarFromEars(cR)) {
            gridGroups.push({ type: 'pair', xAvg: (cL[0] + cR[0]) * 0.5, cells: [{ wall: 'left', u: cuL, v: cvL, center: cL, uVec: [1, 0, 0], vVec: [0, 1, 0] }, { wall: 'right', u: cuR, v: cvR, center: cR, uVec: [1, 0, 0], vVec: [0, 1, 0] }] });
          }
        });
        const c0 = [x, H / 2 - 0.08, symZ];
        if (isFarFromEars(c0)) gridGroups.push({ type: 'single', xAvg: x, cells: [{ wall: 'ceiling', x, z: symZ, center: c0, uVec: [1, 0, 0], vVec: [0, 0, 1] }] });
        for (let kz = 1; kz <= 5; kz++) {
          const zL = symZ - kz * step, zR = symZ + kz * step;
          if (zL < -W / 2 + 0.34 || zR > W / 2 - 0.34) continue;
          const cL = [x, H / 2 - 0.08, zL], cR = [x, H / 2 - 0.08, zR];
          if (isFarFromEars(cL) && isFarFromEars(cR)) gridGroups.push({ type: 'pair', xAvg: x, cells: [{ wall: 'ceiling', x, z: zL, center: cL, uVec: [1, 0, 0], vVec: [0, 0, 1] }, { wall: 'ceiling', x, z: zR, center: cR, uVec: [1, 0, 0], vVec: [0, 0, 1] }] });
        }
      }
      gridGroups.sort((a, b) => b.xAvg - a.xAvg);
      const isFree = cell => cell.wall === 'ceiling' ? !collidesCeiling(cell.x, cell.z, 0.60, 0.60) : !collidesWall(cell.wall, cell.u, cell.v, 0.60, 0.60);
      for (let i = 0; i < gridGroups.length && placedLate < lateDiffusers; i++) {
        const g = gridGroups[i];
        if (g.type === 'pair') { if ((lateDiffusers - placedLate) >= 2 && isFree(g.cells[0]) && isFree(g.cells[1])) { addLateObj(g.cells[0]); addLateObj(g.cells[1]); } }
        else if (isFree(g.cells[0])) addLateObj(g.cells[0]);
      }
      for (let i = 0; i < deferredLate.length && placedLate < lateDiffusers; i++) {
        const items = deferredLate[i].items, idx = items.length === 2 ? pickBalancedSideIndex(items[0].pt, items[1].pt, panels) : 0;
        [items[idx], ...(items.length === 2 ? [items[1 - idx]] : [])].forEach(it => { if (placedLate < lateDiffusers) { const pl = resolveLatePlacement(it); if (pl) addLateObj(pl); } });
      }
      for (let i = 0; i < gridGroups.length && placedLate < lateDiffusers; i++) {
        const cells = gridGroups[i].cells, idx = cells.length === 2 ? pickBalancedSideIndex(cells[0].center, cells[1].center, panels) : 0;
        [cells[idx], ...(cells.length === 2 ? [cells[1 - idx]] : [])].forEach(c => { if (placedLate < lateDiffusers && isFree(c)) addLateObj(c); });
      }
    }
  }

  const prioMode = cfg.panelPriority || state.panelPriority || 'walls';
  return resolvePanelCollisions(panels, cfg, prioMode);
}

function resolvePanelCollisions(rawPanels, cfg, prioMode = 'walls') {
  const { L, W, H, baffleWall } = cfg;
  const GAP = 0.018;
  const WALL_MARGIN = 0.02;
  const TRAP_LEG = 0.44;
  const MIN_PANEL_DIM = 0.18;
  const baffleOff = baffleWall ? 0.17 : 0;

  const toV3Obj = pt => ({ x: pt[2], y: pt[1], z: pt[0] });
  const normV3 = v => {
    const len = Math.hypot(v.x, v.y, v.z) || 1;
    return { x: v.x / len, y: v.y / len, z: v.z / len };
  };
  const crossV3 = (a, b) => ({
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  });

  const getPanelPrio = p => {
    const isCloud = p.kind === 'cloud' || p.wall === 'ceiling';
    if (prioMode === 'ceiling') {
      if (isCloud) return 300;
      if (p.kind === 'diffuser') return 200;
      return 100;
    }
    if (p.kind === 'diffuser') return 300;
    if (isCloud) return 100;
    return 200;
  };

  const items = rawPanels.map((p, idx) => {
    if (p.kind === 'basstrap') {
      const isFront = p.center[0] < 0;
      const isLeft = p.center[2] < 0;
      const cornerX = isLeft ? -W / 2 + 0.015 : W / 2 - 0.015;
      const cornerZ = isFront ? -L / 2 + 0.015 : L / 2 - 0.015;
      return {
        raw: p,
        idx,
        isTrap: true,
        isCloud: false,
        wall: 'basstrap',
        prio: 400,
        isFront,
        isLeft,
        sX: isLeft ? 1 : -1,
        sZ: isFront ? 1 : -1,
        w: TRAP_LEG,
        h: p.h,
        pos: { x: cornerX, y: p.center[1], z: cornerZ },
        minX: isLeft ? cornerX : cornerX - TRAP_LEG,
        maxX: isLeft ? cornerX + TRAP_LEG : cornerX,
        minY: p.center[1] - p.h / 2,
        maxY: p.center[1] + p.h / 2,
        minZ: isFront ? cornerZ : cornerZ - TRAP_LEG,
        maxZ: isFront ? cornerZ + TRAP_LEG : cornerZ
      };
    }

    const pos = toV3Obj(p.center);
    let u = normV3(toV3Obj(p.uVec));
    const v = normV3(toV3Obj(p.vVec));
    let n = normV3(crossV3(u, v));
    const targetY = p.wall === 'ceiling' ? 0 : pos.y;
    if (n.x * (-pos.x) + n.y * (targetY - pos.y) + n.z * (-pos.z) < 0) {
      n = { x: -n.x, y: -n.y, z: -n.z };
      u = { x: -u.x, y: -u.y, z: -u.z };
    }

    const isCloud = p.kind === 'cloud' || p.wall === 'ceiling' || n.y < -0.7;
    let wall = 'ceiling';
    if (!isCloud) {
      if (n.x > 0.7) wall = 'left';
      else if (n.x < -0.7) wall = 'right';
      else if (n.z > 0.7) wall = 'front';
      else wall = 'rear';
    }

    const depth = p.kind === 'diffuser'
      ? 0.125
      : (isCloud ? 0.06 : (p.matType === 'broadband' ? 0.095 : (p.matType === 'perforated' ? 0.045 : 0.024)));

    return {
      raw: p,
      idx,
      isTrap: false,
      isCloud,
      wall,
      prio: getPanelPrio(p),
      u, v, n,
      w: p.w,
      h: p.h,
      depth,
      pos,
      halfX: 0, halfY: 0, halfZ: 0,
      minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0
    };
  });

  const updateBounds = it => {
    if (it.isTrap) {
      it.minX = it.isLeft ? it.pos.x : it.pos.x - TRAP_LEG;
      it.maxX = it.isLeft ? it.pos.x + TRAP_LEG : it.pos.x;
      it.minY = it.pos.y - it.h / 2;
      it.maxY = it.pos.y + it.h / 2;
      it.minZ = it.isFront ? it.pos.z : it.pos.z - TRAP_LEG;
      it.maxZ = it.isFront ? it.pos.z + TRAP_LEG : it.pos.z;
      return;
    }
    it.halfX = 0.5 * (Math.abs(it.u.x) * it.w + Math.abs(it.v.x) * it.h);
    it.halfY = 0.5 * (Math.abs(it.u.y) * it.w + Math.abs(it.v.y) * it.h);
    it.halfZ = 0.5 * (Math.abs(it.u.z) * it.w + Math.abs(it.v.z) * it.h);

    if (it.wall === 'left') {
      it.minX = it.pos.x; it.maxX = it.pos.x + it.depth;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z - it.halfZ; it.maxZ = it.pos.z + it.halfZ;
    } else if (it.wall === 'right') {
      it.minX = it.pos.x - it.depth; it.maxX = it.pos.x;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z - it.halfZ; it.maxZ = it.pos.z + it.halfZ;
    } else if (it.wall === 'front') {
      it.minX = it.pos.x - it.halfX; it.maxX = it.pos.x + it.halfX;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z; it.maxZ = it.pos.z + it.depth;
    } else if (it.wall === 'rear') {
      it.minX = it.pos.x - it.halfX; it.maxX = it.pos.x + it.halfX;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z - it.depth; it.maxZ = it.pos.z;
    } else {
      it.minX = it.pos.x - it.halfX; it.maxX = it.pos.x + it.halfX;
      it.minY = it.pos.y - it.depth; it.maxY = it.pos.y + 0.004;
      it.minZ = it.pos.z - it.halfZ; it.maxZ = it.pos.z + it.halfZ;
    }
  };

  const clampItem = it => {
    if (it.isTrap) {
      it.h = Math.max(MIN_PANEL_DIM, Math.min(it.h, H - 0.04));
      it.pos.y = Math.max(-H / 2 + it.h / 2 + 0.02, Math.min(H / 2 - it.h / 2 - 0.02, it.pos.y));
      updateBounds(it);
      return;
    }
    updateBounds(it);
    if (it.wall === 'left' || it.wall === 'right') {
      const minZ = -L / 2 + WALL_MARGIN + baffleOff + it.halfZ;
      const maxZ = L / 2 - WALL_MARGIN - it.halfZ;
      if (minZ <= maxZ) it.pos.z = Math.max(minZ, Math.min(maxZ, it.pos.z));
      const minY = -H / 2 + 0.04 + it.halfY;
      const maxY = H / 2 - WALL_MARGIN - it.halfY;
      if (minY <= maxY) it.pos.y = Math.max(minY, Math.min(maxY, it.pos.y));
    } else if (it.wall === 'front' || it.wall === 'rear') {
      const minX = -W / 2 + WALL_MARGIN + it.halfX;
      const maxX = W / 2 - WALL_MARGIN - it.halfX;
      if (minX <= maxX) it.pos.x = Math.max(minX, Math.min(maxX, it.pos.x));
      const minY = -H / 2 + 0.04 + it.halfY;
      const maxY = H / 2 - WALL_MARGIN - it.halfY;
      if (minY <= maxY) it.pos.y = Math.max(minY, Math.min(maxY, it.pos.y));
    } else {
      const minX = -W / 2 + WALL_MARGIN + it.halfX;
      const maxX = W / 2 - WALL_MARGIN - it.halfX;
      if (minX <= maxX) it.pos.x = Math.max(minX, Math.min(maxX, it.pos.x));
      const minZ = -L / 2 + WALL_MARGIN + baffleOff + it.halfZ;
      const maxZ = L / 2 - WALL_MARGIN - it.halfZ;
      if (minZ <= maxZ) it.pos.z = Math.max(minZ, Math.min(maxZ, it.pos.z));
      const minY = Math.max(-H / 2 + 1.85 + it.depth, H / 2 - 0.55);
      const maxY = H / 2 - 0.02;
      if (minY <= maxY) it.pos.y = Math.max(minY, Math.min(maxY, it.pos.y));
    }
    updateBounds(it);
  };

  const trimEdge = (it, axis, cutAmount, collidingEdgeDir) => {
    if (cutAmount <= 0.002) return;
    if (it.isTrap) {
      if (axis === 'y') {
        const nextH = Math.max(MIN_PANEL_DIM, it.h - cutAmount);
        const actual = it.h - nextH;
        it.h = nextH;
        it.pos.y -= collidingEdgeDir * actual * 0.5;
        clampItem(it);
      }
      return;
    }
    const useW = Math.abs(it.u[axis]) >= Math.abs(it.v[axis]);
    const curDim = useW ? it.w : it.h;
    const nextDim = Math.max(MIN_PANEL_DIM, curDim - cutAmount);
    const actual = curDim - nextDim;
    if (actual <= 0.001) return;
    if (useW) it.w = nextDim;
    else it.h = nextDim;
    it.pos[axis] -= collidingEdgeDir * actual * 0.5;
    clampItem(it);
  };

  const getOverlap = (a, b) => {
    const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) + GAP;
    const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + GAP;
    const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) + GAP;
    if (ox > 0.002 && oy > 0.002 && oz > 0.002) return { ox, oy, oz };
    return null;
  };

  items.sort((a, b) => (b.prio - a.prio) || (a.idx - b.idx));
  items.forEach(clampItem);

  const PASSES = 4;
  for (let pass = 0; pass < PASSES; pass++) {
    const allowTrim = pass >= PASSES - 2;
    for (let j = 0; j < items.length; j++) {
      const b = items[j];
      for (let i = 0; i < j; i++) {
        const a = items[i];

        if (a.isTrap && b.isTrap) {
          if (a.isFront === b.isFront && a.isLeft === b.isLeft) {
            const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + GAP;
            if (oy > 0.002) {
              b.pos.y += (b.pos.y >= a.pos.y ? 1 : -1) * oy;
              clampItem(b);
            }
          }
          continue;
        }

        if (a.isTrap && !b.isTrap) {
          const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + GAP;
          if (oy <= 0.002) continue;
          const qx = a.sX > 0 ? b.minX : b.maxX;
          const qz = a.sZ > 0 ? b.minZ : b.maxZ;
          const dx = (qx - a.pos.x) * a.sX;
          const dz = (qz - a.pos.z) * a.sZ;
          const limit = TRAP_LEG + GAP * 1.414;
          if (dx >= -GAP && dz >= -GAP && (dx + dz) < limit) {
            const pen = limit - (Math.max(0, dx) + Math.max(0, dz));
            if (pen <= 0.002) continue;
            if (b.wall === 'left' || b.wall === 'right') {
              const beforeZ = b.pos.z;
              b.pos.z += a.sZ * pen;
              clampItem(b);
              if (allowTrim && Math.abs(b.pos.z - beforeZ) < pen * 0.9) trimEdge(b, 'z', pen - Math.abs(b.pos.z - beforeZ), -a.sZ);
            } else if (b.wall === 'front' || b.wall === 'rear') {
              const beforeX = b.pos.x;
              b.pos.x += a.sX * pen;
              clampItem(b);
              if (allowTrim && Math.abs(b.pos.x - beforeX) < pen * 0.9) trimEdge(b, 'x', pen - Math.abs(b.pos.x - beforeX), -a.sX);
            } else if (b.isCloud) {
              if (prioMode === 'ceiling' && a.maxY > H / 2 - 0.35) {
                const cutY = Math.max(0, a.maxY - (b.minY - GAP));
                if (cutY > 0.002) trimEdge(a, 'y', cutY, 1);
              } else {
                const beforeX = b.pos.x, beforeZ = b.pos.z;
                if (dx <= dz) b.pos.x += a.sX * pen;
                else b.pos.z += a.sZ * pen;
                clampItem(b);
                const moved = Math.abs(b.pos.x - beforeX) + Math.abs(b.pos.z - beforeZ);
                if (allowTrim && moved < pen * 0.9) {
                  if (dx <= dz) trimEdge(b, 'x', pen - moved, -a.sX);
                  else trimEdge(b, 'z', pen - moved, -a.sZ);
                }
              }
            }
          }
          continue;
        }

        const ov = getOverlap(a, b);
        if (!ov) continue;

        if (a.isCloud !== b.isCloud) {
          const wallItem = a.isCloud ? b : a;
          const cloudItem = a.isCloud ? a : b;
          if (prioMode === 'ceiling') {
            const beforeY = wallItem.pos.y;
            wallItem.pos.y -= ov.oy;
            clampItem(wallItem);
            const movedY = beforeY - wallItem.pos.y;
            if (allowTrim && movedY < ov.oy - 0.003) trimEdge(wallItem, 'y', ov.oy - movedY, 1);
          } else if (wallItem.wall === 'left' || wallItem.wall === 'right') {
            const dirX = wallItem.wall === 'left' ? 1 : -1;
            const beforeX = cloudItem.pos.x;
            cloudItem.pos.x += dirX * ov.ox;
            clampItem(cloudItem);
            const movedX = Math.abs(cloudItem.pos.x - beforeX);
            if (allowTrim && movedX < ov.ox - 0.003) trimEdge(cloudItem, 'x', ov.ox - movedX, -dirX);
          } else {
            const dirZ = wallItem.wall === 'front' ? 1 : -1;
            const beforeZ = cloudItem.pos.z;
            cloudItem.pos.z += dirZ * ov.oz;
            clampItem(cloudItem);
            const movedZ = Math.abs(cloudItem.pos.z - beforeZ);
            if (allowTrim && movedZ < ov.oz - 0.003) trimEdge(cloudItem, 'z', ov.oz - movedZ, -dirZ);
          }
          continue;
        }

        if (a.isCloud && b.isCloud) {
          const dx = b.pos.x >= a.pos.x ? 1 : -1;
          const dz = b.pos.z >= a.pos.z ? 1 : -1;
          if (ov.ox <= ov.oz) {
            const bx = b.pos.x; b.pos.x += dx * ov.ox; clampItem(b);
            const rem = ov.ox - Math.abs(b.pos.x - bx);
            if (rem > 0.003) {
              const bz = b.pos.z; b.pos.z += dz * ov.oz; clampItem(b);
              if (allowTrim && Math.abs(b.pos.z - bz) < ov.oz - 0.003) trimEdge(b, 'x', rem, -dx);
            }
          } else {
            const bz = b.pos.z; b.pos.z += dz * ov.oz; clampItem(b);
            const rem = ov.oz - Math.abs(b.pos.z - bz);
            if (rem > 0.003) {
              const bx = b.pos.x; b.pos.x += dx * ov.ox; clampItem(b);
              if (allowTrim && Math.abs(b.pos.x - bx) < ov.ox - 0.003) trimEdge(b, 'z', rem, -dz);
            }
          }
          continue;
        }

        if (a.wall === b.wall) {
          const horizAxis = (b.wall === 'left' || b.wall === 'right') ? 'z' : 'x';
          const penH = horizAxis === 'z' ? ov.oz : ov.ox;
          const dirH = b.pos[horizAxis] >= a.pos[horizAxis] ? 1 : -1;
          const dirY = b.pos.y >= a.pos.y ? 1 : -1;
          if (penH <= ov.oy) {
            const prev = b.pos[horizAxis]; b.pos[horizAxis] += dirH * penH; clampItem(b);
            const rem = penH - Math.abs(b.pos[horizAxis] - prev);
            if (allowTrim && rem > 0.003) trimEdge(b, horizAxis, rem, -dirH);
          } else {
            const prev = b.pos.y; b.pos.y += dirY * ov.oy; clampItem(b);
            const rem = ov.oy - Math.abs(b.pos.y - prev);
            if (allowTrim && rem > 0.003) trimEdge(b, 'y', rem, -dirY);
          }
          continue;
        }

        if (b.wall === 'left' || b.wall === 'right') {
          const awayZ = a.wall === 'front' ? 1 : -1;
          const prevZ = b.pos.z; b.pos.z += awayZ * ov.oz; clampItem(b);
          const rem = ov.oz - Math.abs(b.pos.z - prevZ);
          if (allowTrim && rem > 0.003) trimEdge(b, 'z', rem, -awayZ);
        } else {
          const awayX = a.wall === 'left' ? 1 : -1;
          const prevX = b.pos.x; b.pos.x += awayX * ov.ox; clampItem(b);
          const rem = ov.ox - Math.abs(b.pos.x - prevX);
          if (allowTrim && rem > 0.003) trimEdge(b, 'x', rem, -awayX);
        }
      }
    }
  }

  return items
    .slice()
    .sort((a, b) => a.idx - b.idx)
    .map(it => {
      if (it.isTrap) {
        return {
          ...it.raw,
          h: Number(it.h.toFixed(4)),
          center: [it.raw.center[0], Number(it.pos.y.toFixed(4)), it.raw.center[2]]
        };
      }
      return {
        ...it.raw,
        w: Number(it.w.toFixed(4)),
        h: Number(it.h.toFixed(4)),
        center: [Number(it.pos.z.toFixed(4)), Number(it.pos.y.toFixed(4)), Number(it.pos.x.toFixed(4))]
      };
    });
}

function computeImageBounce(src, dst, axis, planeVal) {
  const mirrored = [...src];
  mirrored[axis] = 2 * planeVal - src[axis];
  const denom = dst[axis] - mirrored[axis];
  if (Math.abs(denom) < 1e-5) return null;
  const t = (planeVal - mirrored[axis]) / denom;
  if (t <= 0 || t >= 1) return null;
  return [
    mirrored[0] + t * (dst[0] - mirrored[0]),
    mirrored[1] + t * (dst[1] - mirrored[1]),
    mirrored[2] + t * (dst[2] - mirrored[2])
  ];
}

function evaluateReflection(src, dst, def) {
  const bounce = computeImageBounce(src, dst, def.axis, def.val);
  if (!bounce) return null;
  const dDirect = Math.max(0.2, dist(src, dst));
  const pathLen = dist(src, bounce) + dist(bounce, dst);
  const delayMs = ((pathLen - dDirect) / C_SOUND) * 1000;
  const distLossDb = 20 * Math.log10(dDirect / pathLen);
  const dBounce = dist(src, bounce);
  const isNearSpeaker = dBounce < 0.35;

  const axisVec = [(dst[0] - src[0]) / dDirect, (dst[1] - src[1]) / dDirect, (dst[2] - src[2]) / dDirect];
  const dSafe = Math.max(0.05, dBounce);
  const rayVec = [(bounce[0] - src[0]) / dSafe, (bounce[1] - src[1]) / dSafe, (bounce[2] - src[2]) / dSafe];
  const cosTheta = Math.max(-1, Math.min(1, dot(axisVec, rayVec)));
  const dirLossDb = 20 * Math.log10(Math.max(0.25, 0.62 + 0.38 * cosTheta));
  const wallLossDb = 10 * Math.log10(Math.max(0.03, 1 - def.baseAlpha));
  const rawDb = Number(Math.max(-34, distLossDb + dirLossDb + wallLossDb).toFixed(1));

  return { bounce, dDirect, pathLen, delayMs, distLossDb, dirLossDb, rawDb, dBounce, isNearSpeaker };
}

function getListenerPoints(cfg, mlpPt) {
  const { L, W, H } = cfg;
  const pts = [[mlpPt[0], mlpPt[1], mlpPt[2]]];
  if (cfg.seatingRows === 'solo') return pts;
  [-0.55, 0.55].forEach(dz => {
    const z = mlpPt[2] + dz;
    if (Math.abs(z) <= W / 2 - 0.28) pts.push([mlpPt[0], mlpPt[1], z]);
  });
  if (cfg.seatingRows === 2) {
    const r2x = Math.min(L / 2 - 0.55, mlpPt[0] + 1.25);
    const r2y = Math.min(H / 2 - 0.45, mlpPt[1] + 0.32);
    [0, -0.55, 0.55].forEach(dz => {
      const z = mlpPt[2] + dz;
      if (Math.abs(z) <= W / 2 - 0.28) pts.push([r2x, r2y, z]);
    });
  }
  return pts;
}

function checkPanelHit(point, wallName, panels, tol = 0.04) {
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    if (p.wall !== wallName || !p.uVec) continue;
    const delta = sub(point, p.center);
    if (Math.abs(dot(delta, p.uVec)) <= p.w * 0.5 + tol && Math.abs(dot(delta, p.vVec)) <= p.h * 0.5 + tol) {
      return p;
    }
  }
  return null;
}

function evaluateDolbyChannel(spk, mlp, maxDist) {
  const spec = DOLBY_SPECS[spk.id];
  const dx = spk.x - mlp.x;
  const dy = spk.y - mlp.y;
  const dz = spk.z - mlp.z;
  const d = Math.hypot(dx, dy, dz);
  const fwd = -dx;
  const right = dz;
  const horiz = Math.hypot(dx, dz);

  const rawAzim = Math.atan2(right, fwd) * 180 / Math.PI;
  const rawElev = Math.atan2(dy, Math.max(0.01, horiz)) * 180 / Math.PI;
  const azim = Math.abs(rawAzim) < 0.05 ? 0 : rawAzim;
  const elev = Math.abs(rawElev) < 0.05 ? 0 : rawElev;
  const delayMs = ((maxDist - d) / C_SOUND) * 1000;

  if (spec.role === 'sub') {
    return { id: spk.id, label: spec.label, role: 'sub', azim, elev, dist: d, delayMs, status: 'ok', statusText: 'LFE активен', targetTxt: spec.targetTxt };
  }

  let azimOk = azim >= spec.azim[0] && azim <= spec.azim[1];
  let elevOk = elev >= spec.elev[0] && elev <= spec.elev[1];
  let dirOk = true;
  if (spec.fwdSign === 1 && fwd < 0.15) dirOk = false;
  if (spec.fwdSign === -1 && fwd > -0.15) dirOk = false;

  let status = 'ok';
  let statusText = 'В допуске Dolby';
  if (!dirOk || Math.abs(elev - (spec.elev[0] + spec.elev[1]) * 0.5) > 28 || (!azimOk && Math.min(Math.abs(azim - spec.azim[0]), Math.abs(azim - spec.azim[1])) > 16)) {
    status = 'bad';
    statusText = 'Вне сектора Dolby';
  } else if (!azimOk || !elevOk) {
    status = 'warn';
    statusText = !azimOk ? 'Сдвиг азимута' : 'Сдвиг высоты';
  }

  return { id: spk.id, label: spec.label, role: spec.role, azim, elev, dist: d, delayMs, status, statusText, targetTxt: spec.targetTxt };
}

function runAcousticSimulation(cfg) {
  const { L, W, H, wallBase, floorBase, wallType, wallPanels, lateDiffusers = 0, clouds, traps, diffusers, seatingRows } = cfg;
  const V = L * W * H;
  const S_floor = L * W;
  const S_ceil = L * W;
  const S_walls = 2 * (L + W) * H;
  const S_total = 2 * (L * W + L * H + W * H);

  const openings = normalizeOpenings(cfg);
  const S_openings = Math.min(S_walls * 0.75, openings.reduce((s, op) => s + op.area, 0));
  const panels3D = build3DPanelLayout(cfg);

  const wMat = WALL_MATERIALS[wallBase];
  const fMat = FLOOR_MATERIALS[floorBase];
  const ceilBaseAlpha = [0.02, 0.04, 0.04, 0.04, 0.05, 0.05, 0.06, 0.06];
  const seatAbs = seatingRows === 2
    ? [0.42, 0.65, 0.95, 1.25, 1.48, 1.58, 1.58, 1.52]
    : (seatingRows === 'solo'
      ? [0.10, 0.16, 0.24, 0.32, 0.38, 0.42, 0.42, 0.40]
      : [0.22, 0.36, 0.54, 0.72, 0.85, 0.92, 0.92, 0.88]);

  const maxWallArea = Math.max(0.5, (S_walls - S_openings) * 0.92);
  const maxCeilArea = S_ceil * 0.88;
  const ceilLateCount = panels3D.filter(p => p.kind === 'diffuser' && p.wall === 'ceiling').length;
  const wallDiffuserCount = panels3D.filter(p => p.kind === 'diffuser' && p.wall !== 'ceiling').length;

  const placedWallArea = panels3D.filter(p => p.kind === 'wall').reduce((s, p) => s + p.w * p.h, 0);
  const placedCloudArea = panels3D.filter(p => p.kind === 'cloud').reduce((s, p) => s + p.w * p.h, 0);
  const placedTraps = panels3D.filter(p => p.kind === 'basstrap');
  const placedTrapArea = placedTraps.reduce((s, p) => s + ACOUSTIC_PRODUCTS.basstrap.area * (p.h / 1.20), 0);
  const effTrapUnits = placedTraps.reduce((s, p) => s + (p.h < 0.9 ? 0.62 : 1.0), 0);
  const reqWallPanelArea = wallPanels > 0 ? placedWallArea : 0;
  const reqWallDiffuserArea = wallDiffuserCount * ACOUSTIC_PRODUCTS.diffuser.area;
  const reqTrapArea = traps > 0 ? placedTrapArea : 0;
  const wallScale = (reqWallPanelArea + reqWallDiffuserArea + reqTrapArea) > maxWallArea
    ? maxWallArea / (reqWallPanelArea + reqWallDiffuserArea + reqTrapArea) : 1;

  const effWallPanelArea = reqWallPanelArea * wallScale;
  const effWallDiffuserArea = reqWallDiffuserArea * wallScale;
  const effTrapArea = reqTrapArea * wallScale;
  const effCloudArea = Math.min(maxCeilArea, clouds > 0 ? placedCloudArea : 0);
  const effCeilDiffuserArea = Math.min(Math.max(0, maxCeilArea - effCloudArea), ceilLateCount * ACOUSTIC_PRODUCTS.diffuser.area);
  const effDiffuserArea = effWallDiffuserArea + effCeilDiffuserArea;

  const rt60Raw = [];
  const rt60Treated = [];
  const S_wallsNet = Math.max(0, S_walls - S_openings);
  for (let b = 0; b < BANDS.length; b++) {
    let openAbsRaw = 0;
    let openAbsTrt = 0;
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      const rawSpec = op.subtype === 'window_curtain' ? OPENING_TYPES.window_std : op.spec;
      openAbsRaw += op.area * rawSpec.alpha[b];
      openAbsTrt += op.area * op.spec.alpha[b];
    }

    const A_raw = S_wallsNet * wMat.alpha[b] + openAbsRaw + S_floor * fMat.alpha[b] + S_ceil * ceilBaseAlpha[b] + seatAbs[b] * 0.55;
    const alphaRaw = Math.max(0.015, Math.min(0.95, A_raw / S_total));
    rt60Raw.push(Number(((0.161 * V) / (-S_total * Math.log(1 - alphaRaw) + 4 * AIR_M[b] * V)).toFixed(3)));

    const uncovWalls = Math.max(0, S_wallsNet - effWallPanelArea - effWallDiffuserArea - effTrapArea * 0.55);
    const uncovCeil = Math.max(0, S_ceil - effCloudArea * 0.65 - effCeilDiffuserArea);
    const A_trt =
      uncovWalls * wMat.alpha[b] +
      openAbsTrt +
      S_floor * fMat.alpha[b] +
      uncovCeil * ceilBaseAlpha[b] +
      effWallPanelArea * ACOUSTIC_PRODUCTS[wallType].alpha[b] +
      effCloudArea * ACOUSTIC_PRODUCTS.cloud.alpha[b] +
      effTrapArea * ACOUSTIC_PRODUCTS.basstrap.alpha[b] +
      effDiffuserArea * ACOUSTIC_PRODUCTS.diffuser.alpha[b] +
      seatAbs[b];
    const alphaTrt = Math.max(0.02, Math.min(0.95, A_trt / S_total));
    rt60Treated.push(Number(((0.161 * V) / (-S_total * Math.log(1 - alphaTrt) + 4 * AIR_M[b] * V)).toFixed(3)));
  }

  // Интегральный индекс звукоизоляции ограждения стен с учётом проёмов (закон пропускания звука)
  const baseRw = wMat.rw || 46;
  let rwEff = baseRw;
  if (openings.length > 0 && S_walls > 0) {
    let tauSum = S_wallsNet * Math.pow(10, -0.1 * baseRw);
    for (let i = 0; i < openings.length; i++) {
      tauSum += openings[i].area * Math.pow(10, -0.1 * openings[i].spec.rw);
    }
    rwEff = Number((-10 * Math.log10(Math.max(1e-7, tauSum / S_walls))).toFixed(1));
  }
  const rwDrop = Number(Math.max(0, baseRw - rwEff).toFixed(1));

  const rtMidRaw = (rt60Raw[3] + rt60Raw[4] + rt60Raw[5]) / 3;
  const rtMidTreated = (rt60Treated[3] + rt60Treated[4] + rt60Treated[5]) / 3;

  const volScale = Math.max(0.84, Math.min(1.24, Math.pow(V / 95, 0.24)));
  const targetMin = [0.36, 0.31, 0.27, 0.26, 0.26, 0.25, 0.23, 0.20].map(v => Number((v * volScale).toFixed(2)));
  const targetMax = [0.62, 0.52, 0.45, 0.43, 0.43, 0.41, 0.38, 0.35].map(v => Number((v * volScale).toFixed(2)));
  const targetMidMin = (targetMin[3] + targetMin[4] + targetMin[5]) / 3;
  const targetMidMax = (targetMax[3] + targetMax[4] + targetMax[5]) / 3;

  const activeRtForFs = cfg.compareRaw ? rtMidRaw : rtMidTreated;
  const schroeder = Math.round(2000 * Math.sqrt(activeRtForFs / V));

  const dimsSorted = [L, W, H].slice().sort((a, b) => a - b);
  const r1 = dimsSorted[1] / dimsSorted[0], r2 = dimsSorted[2] / dimsSorted[0];
  const hasDimMatch =
    Math.abs(L - W) < 0.22 || Math.abs(W - H) < 0.22 || Math.abs(L - H) < 0.22 ||
    Math.abs(L / H - 2.0) < 0.08 || Math.abs(W / H - 2.0) < 0.08 || Math.abs(L / W - 2.0) < 0.08;
  const inBolt = !hasDimMatch && r1 >= 1.12 && r1 <= 1.75 && r2 >= 1.35 && r2 <= 2.65 && (r2 - r1) >= 0.16;

  const modes = [];
  for (let nx = 0; nx <= 5; nx++) {
    for (let ny = 0; ny <= 5; ny++) {
      for (let nz = 0; nz <= 5; nz++) {
        if (nx === 0 && ny === 0 && nz === 0) continue;
        const freq = (C_SOUND / 2) * Math.sqrt((nx / L) ** 2 + (ny / W) ** 2 + (nz / H) ** 2);
        if (freq > 260) continue;
        const nonZero = (nx > 0 ? 1 : 0) + (ny > 0 ? 1 : 0) + (nz > 0 ? 1 : 0);
        modes.push({ freq, nx, ny, nz, nonZero, typeName: nonZero === 1 ? 'Аксиальная' : nonZero === 2 ? 'Тангенциальная' : 'Косая', weight: nonZero === 1 ? 1.0 : nonZero === 2 ? 0.52 : 0.28 });
      }
    }
  }
  modes.sort((a, b) => a.freq - b.freq);
  for (let i = 0; i < modes.length; i++) {
    let cluster = 1;
    for (let j = 0; j < modes.length; j++) {
      if (i !== j && Math.abs(modes[i].freq - modes[j].freq) / modes[i].freq < 0.032) cluster++;
    }
    modes[i].cluster = cluster;
  }

  const mlp = state.mlp;
  const subs = ['Sub1', 'Sub2'].filter(id => state.speakers[id]).map(id => state.speakers[id]);
  const modalBins = [31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250];
  const trapDamping = Math.min(0.66, effTrapUnits * 0.092 + (wallBase === 'drywall' ? 0.12 : 0));

  // Соответствие осей: nx -> X (L), ny -> Z (W), nz -> Y (H)
  const psi = (pt, m) =>
    Math.cos((m.nx * Math.PI * (pt.x + L / 2)) / L) *
    Math.cos((m.ny * Math.PI * (pt.z + W / 2)) / W) *
    Math.cos((m.nz * Math.PI * (pt.y + H / 2)) / H);

  const modalRawCurve = [];
  const modalTreatedCurve = [];

  modalBins.forEach(fc => {
    let rawSq = 0;
    let subSq = 0;
    modes.forEach(m => {
      const bell = Math.exp(-(((m.freq / fc) - 1) ** 2) / (2 * 0.11 * 0.11));
      if (bell < 0.04) return;
      const listenerCoupling = Math.abs(psi(mlp, m));
      let subSum = 0;
      subs.forEach(s => { subSum += psi(s, m); });
      const subNorm = subs.length > 0 ? Math.abs(subSum) / subs.length : 0.8;

      const amp = bell * m.weight * (1 + (m.cluster - 1) * 0.35) * 11.5;
      rawSq += (amp * Math.max(0.25, listenerCoupling)) ** 2;
      subSq += (amp * Math.max(0.2, listenerCoupling * subNorm * 1.15)) ** 2;
    });

    // Энергетическое (RMS) суммирование + ослабление выше зоны доминирования отдельных мод
    const schroederFade = fc <= 125 ? 1.0 : Math.max(0.42, 1.0 - (fc - 125) / 220);
    const rawVal = Math.sqrt(rawSq) * schroederFade;
    const subVal = Math.sqrt(subSq) * schroederFade;

    const clampedRaw = Number(Math.min(26, 2.2 + rawVal).toFixed(1));
    const damped = Number(Math.min(26, Math.max(1.4, (2.0 + subVal) * (1 - trapDamping * (fc < 140 ? 0.94 : 0.65)))).toFixed(1));
    modalRawCurve.push(clampedRaw);
    modalTreatedCurve.push(damped);
  });

  // Оценка ровности баса в рабочем диапазоне сабвуферов и нижних мод (31.5–125 Гц)
  const activeBassBins = (cfg.compareRaw ? modalRawCurve : modalTreatedCurve).slice(0, 7);
  const meanLfe = activeBassBins.reduce((s, v) => s + v, 0) / activeBassBins.length;
  const ripple = activeBassBins.reduce((s, v) => s + Math.abs(v - meanLfe), 0) / activeBassBins.length;
  const peakExcess = activeBassBins.reduce((s, v) => s + Math.max(0, v - 9.0), 0) / activeBassBins.length;
  const nearCenterNull = Math.abs(mlp.x) < L * 0.08 || Math.abs(mlp.z) > W * 0.35;
  const subBonus = cfg.compareRaw ? -4 : (subs.length === 2 ? 5 : -4);
  const bassUniformity = Math.round(Math.max(25, Math.min(98, 97 - ripple * 4.2 - peakExcess * 2.5 - (nearCenterNull ? 10 : 0) + subBonus)));

  const spkArr = Object.values(state.speakers);
  const maxDist = Math.max(...spkArr.map(s => dist([s.x, s.y, s.z], [mlp.x, mlp.y, mlp.z])));
  const channelEvaluations = spkArr.map(s => evaluateDolbyChannel(s, mlp, maxDist));
  const bedHeightEvals = channelEvaluations.filter(e => e.role !== 'sub');
  const okCount = bedHeightEvals.filter(e => e.status === 'ok').length;
  const atmosCompliancePct = Math.round((okCount / Math.max(1, bedHeightEvals.length)) * 100);

  const dst = [mlp.x, mlp.y, mlp.z];
  const primaryTraceIds = new Set(
    (state.selectedNodeId !== 'MLP' && state.speakers[state.selectedNodeId] && DOLBY_SPECS[state.selectedNodeId].role !== 'sub')
      ? [state.selectedNodeId]
      : ['L', 'R'].filter(id => state.speakers[id])
  );
  const allTraceChannels = spkArr.filter(s => DOLBY_SPECS[s.id] && DOLBY_SPECS[s.id].role !== 'sub');

  const reflectionDefs = [
    { label: 'Стена L',   wall: 'left',    axis: 2, val: -W / 2, baseAlpha: wMat.alpha[4] },
    { label: 'Стена R',   wall: 'right',   axis: 2, val:  W / 2, baseAlpha: wMat.alpha[4] },
    { label: 'Потолок',   wall: 'ceiling', axis: 1, val:  H / 2, baseAlpha: ceilBaseAlpha[4] },
    { label: 'Пол',       wall: 'floor',   axis: 1, val: -H / 2, baseAlpha: fMat.alpha[4] },
    { label: 'Фронт',     wall: 'front',   axis: 0, val: -L / 2, baseAlpha: wMat.alpha[4] },
    { label: 'Тыл',       wall: 'rear',    axis: 0, val:  L / 2, baseAlpha: wMat.alpha[4] }
  ];

  const rays = [];
  const allChannelRays = [];
  const etcByWall = {};
  const treatableEtcByWall = {};
  const nearWallBedSet = new Set();
  let allRaysCovered = 0;
  let allRaysTreatableTotal = 0;

  allTraceChannels.forEach((spk) => {
    const src = [spk.x, spk.y, spk.z];
    const dDirect = Math.max(0.2, dist(src, dst));
    const axisVec = [(dst[0] - src[0]) / dDirect, (dst[1] - src[1]) / dDirect, (dst[2] - src[2]) / dDirect];
    const isPrimary = primaryTraceIds.has(spk.id);
    const role = DOLBY_SPECS[spk.id].role;

    reflectionDefs.forEach(def => {
      const bounce = computeImageBounce(src, dst, def.axis, def.val);
      if (!bounce) return;
      const pathLen = dist(src, bounce) + dist(bounce, dst);
      const delayMs = ((pathLen - dDirect) / C_SOUND) * 1000;
      const distLossDb = 20 * Math.log10(dDirect / pathLen);

      // Направленность АС на 1 кГц: излучение за заднюю стенку корпуса ослаблено на 10–12 дБ
      const dBounce = Math.max(0.05, dist(src, bounce));
      const dToWall = Math.abs(src[def.axis] - def.val);
      const isNearBoundary = def.wall !== 'floor' && (dBounce < 0.35 || dToWall < NEAR_WALL_DIST);

      const rayVec = [(bounce[0] - src[0]) / dBounce, (bounce[1] - src[1]) / dBounce, (bounce[2] - src[2]) / dBounce];
      const cosTheta = Math.max(-1, Math.min(1, dot(axisVec, rayVec)));
      const dirLossDb = 20 * Math.log10(Math.max(0.25, 0.62 + 0.38 * cosTheta));

      const hitPanel = checkPanelHit(bounce, def.wall, panels3D);
      const hitOpening = !hitPanel ? checkOpeningHit(bounce, def.wall, openings, 0.02) : null;
      const isBaffleFront = Boolean(cfg.baffleWall && def.wall === 'front');

      if (role === 'bed' && def.wall !== 'ceiling' && def.wall !== 'floor' && dToWall < NEAR_WALL_DIST && !isBaffleFront) {
        nearWallBedSet.add(spk.id);
      }

      let rawBaseAlpha = def.baseAlpha;
      if (hitOpening) {
        rawBaseAlpha = (hitOpening.subtype === 'window_curtain' ? OPENING_TYPES.window_std : hitOpening.spec).alpha[4];
      }
      const rawDb = Number(Math.max(-34, distLossDb + dirLossDb + 10 * Math.log10(Math.max(0.03, 1 - rawBaseAlpha))).toFixed(1));

      let effAlpha = def.baseAlpha;
      let status = 'uncovered';
      if (hitPanel) {
        if (hitPanel.kind === 'diffuser') { effAlpha = 0.88; status = 'diffused'; }
        else { effAlpha = ACOUSTIC_PRODUCTS[hitPanel.matType].alpha[4]; status = 'absorbed'; }
      } else if (hitOpening) {
        effAlpha = hitOpening.spec.alpha[4];
        status = effAlpha >= 0.45 ? 'absorbed' : (isNearBoundary ? 'near_wall' : 'uncovered');
      } else if (isBaffleFront) {
        effAlpha = 0.92;
        status = 'absorbed';
      } else if (def.wall === 'floor' && cfg.floorBase === 'carpet') {
        status = 'absorbed';
      } else if (isNearBoundary) {
        // Гранично-связанное отражение при близком расположении АС к стене/потолку: панель вплотную не ставится
        status = 'near_wall';
      }

      const trtDb = Number(Math.max(-34, distLossDb + dirLossDb + 10 * Math.log10(Math.max(0.015, 1 - effAlpha))).toFixed(1));
      const finalStatus = cfg.compareRaw ? 'uncovered' : status;
      const isNearWallRay = finalStatus === 'near_wall';

      if (def.wall !== 'floor' && !isNearWallRay) {
        allRaysTreatableTotal++;
        if (finalStatus !== 'uncovered') allRaysCovered++;
      }

      if (isPrimary) {
        const activePeak = cfg.compareRaw ? rawDb : trtDb;
        const prev = etcByWall[def.wall];
        if (!prev || activePeak > (cfg.compareRaw ? prev.rawDb : prev.trtDb)) {
          etcByWall[def.wall] = {
            wall: def.wall,
            label: `+${delayMs.toFixed(1)} мс (${def.label})`,
            delayMs,
            rawDb,
            trtDb,
            status: finalStatus,
            nearWall: isNearWallRay,
            colorPalette: RAY_STATUS_COLORS[finalStatus]
          };
        }
        if (def.wall !== 'floor' && !isNearWallRay) {
          const prevTrt = treatableEtcByWall[def.wall];
          if (!prevTrt || activePeak > (cfg.compareRaw ? prevTrt.rawDb : prevTrt.trtDb)) {
            treatableEtcByWall[def.wall] = { wall: def.wall, rawDb, trtDb };
          }
        }
      }

      const rayObj = {
        channelId: spk.id,
        role,
        isPrimary,
        src,
        dst,
        bounce,
        wall: def.wall,
        label: def.label,
        delayMs,
        rawDb,
        trtDb,
        hitPanel,
        hitOpening,
        isNearWall: isNearWallRay,
        status: finalStatus,
        colorPalette: RAY_STATUS_COLORS[finalStatus]
      };
      allChannelRays.push(rayObj);
      if (isPrimary) rays.push(rayObj);
    });
  });

  const etcPoints = [
    { wall: 'direct', label: '0.0 мс (Прямой)', delayMs: 0, rawDb: 0, trtDb: 0, isDirect: true },
    ...Object.values(etcByWall)
  ];
  etcPoints.sort((a, b) => a.delayMs - b.delayMs);

  // Пик оценивается по управляемым поверхностям (стены и потолок), исключая граничные отражения АС у стен
  const treatableEtc = Object.values(treatableEtcByWall);
  const maxEtcPeak = treatableEtc.length
    ? Math.max(-34, ...treatableEtc.map(p => cfg.compareRaw ? p.rawDb : p.trtDb))
    : -34;
  const floorEtc = etcByWall.floor;
  const floorPeak = floorEtc ? (cfg.compareRaw ? floorEtc.rawDb : floorEtc.trtDb) : -34;

  const diagnostics = [];
  const badChannels = bedHeightEvals.filter(e => e.status === 'bad');
  const warnChannels = bedHeightEvals.filter(e => e.status === 'warn');

  if (badChannels.length > 0) {
    diagnostics.push({ level: 'bad', text: `Отклонение углов Dolby: каналы ${badChannels.map(c => c.id).join(', ')} вне рабочего сектора — сдвиньте их в 3D или к MLP.` });
  } else if (warnChannels.length > 0) {
    diagnostics.push({ level: 'warn', text: `Умеренный сдвиг азимута/высоты у ${warnChannels.map(c => c.id).join(', ')} — проверьте углы в таблице калибровки.` });
  } else {
    diagnostics.push({ level: 'ok', text: `Все ${bedHeightEvals.length} каналов ${cfg.atmosLayout} откалиброваны в идеальных секторах Dolby Atmos.` });
  }

  if (nearCenterNull) {
    diagnostics.push({ level: 'bad', text: `Позиция MLP близка к провалу стоячих волн (центр зала) — сместите диван на 38% длины от тыла.` });
  } else if (subs.length < 2) {
    diagnostics.push({ level: 'warn', text: `Один сабвуфер даёт неравномерный бас по рядам — добавьте 2-й сабвуфер (7.2.4) для выравнивания.` });
  } else {
    diagnostics.push({ level: 'ok', text: `Равномерность НЧ в точке MLP ${bassUniformity}% благодаря разнесённым сабвуферам и положению кресел.` });
  }

  const activeRT = cfg.compareRaw ? rtMidRaw : rtMidTreated;
  if (activeRT > targetMidMax + 0.04 || maxEtcPeak > -12) {
    diagnostics.push({ level: 'bad', text: `Высокая энергия отражений (RT60 ${activeRT.toFixed(2)} с, пик стен/потолка ${maxEtcPeak.toFixed(1)} дБ) — установите панели и облака.` });
  } else if (activeRT < targetMidMin - 0.04) {
    diagnostics.push({ level: 'warn', text: `Зал переглушен (RT60 ${activeRT.toFixed(2)} с ниже допуска ${targetMidMin.toFixed(2)} с) — уменьшите число панелей.` });
  } else {
    diagnostics.push({ level: 'ok', text: `Реверберация RT60 (${activeRT.toFixed(2)} с) и подавление ранних пиков (${maxEtcPeak.toFixed(1)} дБ) в стандарте.` });
  }

  const nearWallBedIds = [...nearWallBedSet];
  if (!cfg.compareRaw && nearWallBedIds.length > 0) {
    diagnostics.push({
      level: 'warn',
      text: `Близкое расположение АС (${nearWallBedIds.join(', ')}) к стене допустимо — учтите граничный подъём НЧ (Boundary Gain) и срез кроссовера.`
    });
  }

  if (!cfg.compareRaw && cfg.floorBase === 'hardwood' && floorPeak > -9) {
    diagnostics.push({ level: 'warn', text: `Отражение от жёсткого пола (${floorPeak.toFixed(1)} дБ) — рекомендуется плотный ковёр перед 1-м рядом.` });
  }

  if (!cfg.baffleWall) {
    const frontPanels = panels3D.filter(p => p.wall === 'front');
    const lrSpks = ['L', 'R'].map(id => state.speakers[id]).filter(Boolean);
    const hasSbirRisk = lrSpks.some(s => {
      const dWall = s.x + L / 2;
      if (dWall < NEAR_WALL_DIST || dWall > 1.85) return false;
      if (cfg.compareRaw) return true;
      return !frontPanels.some(p => Math.abs(p.center[2] - s.z) <= 0.72);
    });
    if (hasSbirRisk) {
      diagnostics.push({ level: 'warn', text: `Риск SBIR-провала от передней стены за L/R (без Baffle Wall) — добавьте панели на фронт или включите Baffle Wall.` });
    }
  }

  // Диагностика окон и дверей: отражения, звукоизоляция NC-18, коллизии с экраном/АС/креслами
  if (openings.length > 0) {
    const openingHits = allChannelRays.filter(r => r.hitOpening && r.hitOpening.spec.alpha[4] < 0.35);
    if (openingHits.length > 0) {
      const hitCh = [...new Set(openingHits.map(r => r.channelId))].slice(0, 4).join(', ');
      const hasWindowHit = openingHits.some(r => r.hitOpening.kind === 'window');
      diagnostics.push({
        level: openingHits.some(r => r.isPrimary) ? 'bad' : 'warn',
        text: `Первые отражения (${hitCh}) попадают на ${hasWindowHit ? 'стекло окна' : 'полотно двери'} без поглощения — закройте окно шторой блэкаут или сдвиньте MLP.`
      });
    }

    if (rwEff < 39 || rwDrop >= 7) {
      diagnostics.push({
        level: rwEff < 35 ? 'bad' : 'warn',
        text: `Проёмы снижают звукоизоляцию стен с ${baseRw} до ~${rwEff.toFixed(0)} дБ (−${rwDrop.toFixed(0)} дБ): риск нарушения фона NC-18 и утечки LFE 115 дБ — нужен триплекс / акустическая дверь.`
      });
    }

    const { scrW, scrH, scrY } = getScreenDimensions(cfg);
    const spkC = state.speakers.C;
    const desiredScrZ = spkC ? (mlp.z * 0.65 + spkC.z * 0.35) : mlp.z;
    const maxScrOff = Math.max(0, W / 2 - 0.25 - scrW * 0.5);
    const scrZ = Math.max(-maxScrOff, Math.min(maxScrOff, desiredScrZ));

    let hasScreenConflict = false;
    let hasSpeakerConflict = false;
    let hasSwingConflict = false;
    const seatCenters = [
      [mlp.x, mlp.z],
      ...(cfg.seatingRows === 2 ? [[Math.min(L / 2 - 0.55, mlp.x + 1.25), mlp.z]] : [])
    ];

    openings.forEach(op => {
      if (op.wall === 'front') {
        if (cfg.baffleWall || (Math.abs(op.u - scrZ) < (scrW + op.width) * 0.5 && Math.abs(op.v - scrY) < (scrH + op.height) * 0.5)) {
          hasScreenConflict = true;
        }
      }
      spkArr.forEach(s => {
        const dPerp = op.wall === 'left' ? (s.z + W / 2) : (op.wall === 'right' ? (W / 2 - s.z) : (op.wall === 'front' ? (s.x + L / 2) : (L / 2 - s.x)));
        const su = (op.wall === 'left' || op.wall === 'right') ? s.x : s.z;
        if (dPerp < 0.42 && Math.abs(su - op.u) <= op.width * 0.5 + 0.12 && s.y >= op.vMin - 0.15 && s.y <= op.vMax + 0.15) {
          hasSpeakerConflict = true;
        }
        if (op.kind === 'door' && op.swing === 'in' && dPerp < op.width + 0.15 && Math.abs(su - op.u) <= op.width * 0.5 + 0.15) {
          hasSwingConflict = true;
        }
      });
      if (op.kind === 'door' && op.swing === 'in') {
        seatCenters.forEach(([sx, sz]) => {
          const dPerp = op.wall === 'left' ? (sz + W / 2) : (op.wall === 'right' ? (W / 2 - sz) : (op.wall === 'front' ? (sx + L / 2) : (L / 2 - sx)));
          const su = (op.wall === 'left' || op.wall === 'right') ? sx : sz;
          if (dPerp < op.width + 0.42 && Math.abs(su - op.u) <= op.width * 0.5 + 0.55) {
            hasSwingConflict = true;
          }
        });
      }
    });

    if (hasScreenConflict) {
      diagnostics.push({ level: 'bad', text: `Конфликт на передней стене: окно/дверь перекрываются экраном или конструкцией Baffle Wall.` });
    }
    if (hasSpeakerConflict) {
      diagnostics.push({ level: 'warn', text: `АС или сабвуфер перекрывает створ окна/двери — сместите проём или переставьте канал.` });
    }
    if (hasSwingConflict) {
      diagnostics.push({ level: 'warn', text: `Дверь открывается внутрь и задевает зону кресел или акустики — переключите открывание наружу.` });
    }
  }

  return {
    V, S_walls, S_ceil, S_total, S_openings, openings, rwEff, rwDrop,
    effWallPanelArea, effCloudArea, effTrapArea, effDiffuserArea, effTrapUnits,
    coveragePct: Math.round(((effWallPanelArea + effCloudArea + effDiffuserArea) / (Math.max(1, S_walls - S_openings) + S_ceil)) * 100),
    rt60Raw, rt60Treated, rtMidRaw, rtMidTreated,
    targetMin, targetMax, targetMidMin, targetMidMax,
    schroeder, inBolt, hasDimMatch,
    modes: modes.slice(0, 8),
    dominantAxial: modes.find(m => m.nonZero === 1) || modes[0],
    modalBins, modalRawCurve, modalTreatedCurve, bassUniformity,
    channelEvaluations, atmosCompliancePct, okCount, totalBedHeight: bedHeightEvals.length,
    panels3D, rays, allChannelRays, allRaysCovered, allRaysTreatableTotal, etcPoints, maxEtcPeak, diagnostics
  };
}