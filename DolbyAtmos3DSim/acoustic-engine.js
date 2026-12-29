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

// Слой 1: Капитальная (несущая) конструкция стены — отвечает за звукоизоляцию Rw и НЧ-жёсткость
const WALL_STRUCTURES = {
  concrete: { name: 'Бетон (монолит)',                rw: 55, lfAlpha: [0.01, 0.01, 0.01], isRigid: true,  isFramed: false, catalogKey: 'concrete' },
  brick:    { name: 'Кирпич (кладка)',                rw: 52, lfAlpha: [0.02, 0.02, 0.03], isRigid: true,  isFramed: false, catalogKey: 'brick' },
  gasblock: { name: 'Пеноблок / Газоблок (заштукат.)', rw: 46, lfAlpha: [0.02, 0.03, 0.04], isRigid: true,  isFramed: false, catalogKey: 'gasblock' },
  frame:    { name: 'Каркасная перегородка (ГКЛ + минвата)', rw: 46, lfAlpha: [0.18, 0.22, 0.14], isRigid: false, isFramed: true, catalogKey: 'drywall' },
  wood:     { name: 'Дерево / Брус',                  rw: 42, lfAlpha: [0.14, 0.12, 0.09], isRigid: false, isFramed: true, catalogKey: 'drywall' }
};

// Слой 2: Финишная отделка — видна в 3D, отвечает за СЧ/ВЧ-поглощение α(f) и PBR-текстуру
const WALL_FINISHES = {
  paint:         { name: 'Матовая краска (по шпаклёвке / ГКЛ)', tintable: true, defaultRal: '7016', naturalHex: '#C5C7C4', tileW: 0.60, tileH: 0.60, roughness: 0.89, metalness: 0.02, alpha: [0.01, 0.01, 0.02, 0.03, 0.04, 0.04, 0.05, 0.05] },
  plaster:       { name: 'Декоративная штукатурка (микроцемент)', tintable: true, defaultRal: '7024', naturalHex: '#9A9EA2', tileW: 0.80, tileH: 0.80, roughness: 0.86, metalness: 0.03, alpha: [0.01, 0.02, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07] },
  fabric:        { name: 'Акустическая ткань / Текстильные обои', tintable: true, defaultRal: '9005', naturalHex: '#3D474A', tileW: 0.25, tileH: 0.25, roughness: 0.94, metalness: 0.01, alpha: [0.02, 0.04, 0.08, 0.14, 0.22, 0.30, 0.36, 0.42] },
  wallpaper:     { name: 'Обои под покраску / Флизелин',       tintable: true, defaultRal: '7035', naturalHex: '#D7D9CB', tileW: 1.06, tileH: 1.06, roughness: 0.84, metalness: 0.02, alpha: [0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09] },
  brick_decor:   { name: 'Декоративный кирпич (лофт 250×65 мм)', tintable: true, defaultRal: null,   naturalHex: '#9B5D47', tileW: 1.04, tileH: 0.60, roughness: 0.86, metalness: 0.02, alpha: [0.02, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.07] },
  arch_concrete: { name: 'Архитектурный бетон (лофт)',           tintable: true, defaultRal: null,   naturalHex: '#828890', tileW: 1.20, tileH: 0.60, roughness: 0.80, metalness: 0.05, alpha: [0.01, 0.01, 0.01, 0.02, 0.02, 0.02, 0.03, 0.03] },
  wood_veneer:   { name: 'Деревянные панели / Шпон',             tintable: true, defaultRal: null,   naturalHex: '#9C7046', tileW: 0.90, tileH: 1.20, roughness: 0.58, metalness: 0.04, alpha: [0.10, 0.11, 0.09, 0.07, 0.06, 0.06, 0.07, 0.07] }
};

const WALL_MATERIALS = {
  concrete: { name: 'Бетон (монолит)',            rw: 55, alpha: [0.01, 0.01, 0.01, 0.02, 0.02, 0.02, 0.03, 0.03] },
  plaster:  { name: 'Штукатурка (минеральная)',   rw: 51, alpha: [0.01, 0.02, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07] },
  brick:    { name: 'Кирпич (полнотелый)',        rw: 52, alpha: [0.02, 0.02, 0.03, 0.03, 0.04, 0.05, 0.06, 0.06] },
  gasblock: { name: 'Газоблок (D500, 200–300 мм)', rw: 46, alpha: [0.03, 0.04, 0.05, 0.06, 0.08, 0.10, 0.12, 0.13] },
  drywall:  { name: 'ГКЛ на каркасе',             rw: 46, alpha: [0.18, 0.22, 0.14, 0.08, 0.05, 0.04, 0.04, 0.04] },
  glass:    { name: 'Остекление',                 rw: 34, alpha: [0.18, 0.12, 0.08, 0.05, 0.04, 0.03, 0.02, 0.02] }
};

const WALL_LEGACY_MIGRATION = {
  concrete:         { structureMaterial: 'concrete', finishMaterial: 'arch_concrete', finishColorRal: null },
  concrete_plaster: { structureMaterial: 'concrete', finishMaterial: 'plaster',       finishColorRal: '7035' },
  plaster:          { structureMaterial: 'concrete', finishMaterial: 'plaster',       finishColorRal: '7035' },
  brick:            { structureMaterial: 'brick',    finishMaterial: 'brick_decor',   finishColorRal: null },
  gasblock:         { structureMaterial: 'gasblock', finishMaterial: 'plaster',       finishColorRal: '7035' },
  aerated_concrete: { structureMaterial: 'gasblock', finishMaterial: 'plaster',       finishColorRal: '7035' },
  gas_block:        { structureMaterial: 'gasblock', finishMaterial: 'plaster',       finishColorRal: '7035' },
  drywall:          { structureMaterial: 'frame',    finishMaterial: 'paint',         finishColorRal: '7016' },
  gkl:              { structureMaterial: 'frame',    finishMaterial: 'paint',         finishColorRal: '7016' },
  glass:            { structureMaterial: 'frame',    finishMaterial: 'paint',         finishColorRal: '7035' }
};

function normalizeWallStructureId(id, fallback = 'frame') {
  if (typeof id === 'string') {
    if (WALL_STRUCTURES[id]) return id;
    const mapped = WALL_LEGACY_MIGRATION[id]?.structureMaterial;
    if (mapped && WALL_STRUCTURES[mapped]) return mapped;
  }
  return WALL_STRUCTURES[fallback] ? fallback : 'frame';
}

function normalizeWallFinishId(id, fallback = 'paint') {
  if (typeof id === 'string') {
    if (WALL_FINISHES[id]) return id;
    const mapped = WALL_LEGACY_MIGRATION[id]?.finishMaterial;
    if (mapped && WALL_FINISHES[mapped]) return mapped;
  }
  return WALL_FINISHES[fallback] ? fallback : 'paint';
}

function normalizeWallMaterialId(id, fallback = 'drywall') {
  if (typeof id === 'string') {
    if (WALL_MATERIALS[id]) return id;
    if (WALL_STRUCTURES[id]) return WALL_STRUCTURES[id].catalogKey;
    const aliasMap = {
      aerated_concrete: 'gasblock',
      gas_block: 'gasblock',
      gkl: 'drywall',
      frame: 'drywall',
      wood: 'drywall',
      concrete_plaster: 'concrete'
    };
    const mapped = aliasMap[id];
    if (mapped && WALL_MATERIALS[mapped]) return mapped;
  }
  return WALL_MATERIALS[fallback] ? fallback : 'drywall';
}

function getRalInfoByCode(ralVal) {
  if (!ralVal || ralVal === 'natural') return null;
  const clean = String(ralVal).trim();
  const list = (typeof window !== 'undefined' && Array.isArray(window.ralColors)) ? window.ralColors : [];
  const hit = list.find(c =>
    c.code === clean ||
    c.name.toLowerCase() === clean.toLowerCase() ||
    c.hex.toLowerCase() === clean.toLowerCase()
  );
  if (hit) return hit;
  if (/^#[0-9a-f]{6}$/i.test(clean)) {
    return { name: clean.toUpperCase(), hex: clean.toUpperCase(), code: clean.toUpperCase(), desc: 'Пользовательский цвет' };
  }
  return null;
}

function computeColorLrv(hex) {
  const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return 50;
  const toLin = v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const r = toLin(parseInt(m[1], 16));
  const g = toLin(parseInt(m[2], 16));
  const b = toLin(parseInt(m[3], 16));
  return Math.max(0, Math.min(100, Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * 100)));
}

function resolveWallAppearance(wObj, cfg = state) {
  const finishId = normalizeWallFinishId(wObj?.finishId || cfg?.finishMaterial, 'paint');
  const finish = WALL_FINISHES[finishId] || WALL_FINISHES.paint;
  const rawRal = (wObj && wObj.finishColorRal !== undefined)
    ? wObj.finishColorRal
    : (cfg?.finishColorRal !== undefined ? cfg.finishColorRal : finish.defaultRal);
  const ralInfo = (rawRal && rawRal !== 'natural') ? getRalInfoByCode(rawRal) : null;
  const effectiveHex = ralInfo ? ralInfo.hex : (finish.naturalHex || '#9CA3AF');
  return {
    finishId,
    finish,
    ralCode: ralInfo ? ralInfo.code : null,
    ralInfo,
    isTinted: Boolean(ralInfo),
    effectiveHex,
    lrv: computeColorLrv(effectiveHex)
  };
}

function getCombinedWallProps(structureId, finishId) {
  const sId = normalizeWallStructureId(structureId, 'frame');
  const fId = normalizeWallFinishId(finishId, 'paint');
  const struct = WALL_STRUCTURES[sId] || WALL_STRUCTURES.frame;
  const finish = WALL_FINISHES[fId] || WALL_FINISHES.paint;
  const alpha = finish.alpha.map((fa, b) => {
    if (b < 3) {
      const lf = struct.lfAlpha[b] ?? 0.02;
      return Number(Math.max(lf, fa).toFixed(3));
    }
    return Number(fa.toFixed(3));
  });
  return {
    structureId: sId,
    finishId: fId,
    name: `${struct.name} / ${finish.name}`,
    structureName: struct.name,
    finishName: finish.name,
    rw: struct.rw,
    isRigid: struct.isRigid,
    isFramed: struct.isFramed,
    alpha
  };
}

function getWallPhysicsForWall(wObj, cfg = state) {
  const sId = normalizeWallStructureId(wObj?.structureId || cfg?.structureMaterial || cfg?.wallBase, 'frame');
  const fId = normalizeWallFinishId(wObj?.finishId || cfg?.finishMaterial, 'paint');
  return getCombinedWallProps(sId, fId);
}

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

/* ==========================================================================
   2.5 POLYGON GEOMETRY ENGINE & MIGRATION (N >= 3 WALLS)
   ========================================================================== */
function rectToPolygon(L, W) {
  const hx = L * 0.5;
  const hz = W * 0.5;
  // Порядок: Wall 0 = front (-x), Wall 1 = right (+z), Wall 2 = rear (+x), Wall 3 = left (-z)
  return [
    { x: -hx, z: -hz },
    { x: -hx, z:  hz },
    { x:  hx, z:  hz },
    { x:  hx, z: -hz }
  ];
}

function polygonSignedAreaXZ(poly) {
  let s = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    s += a.z * b.x - b.z * a.x;
  }
  return 0.5 * s;
}

function normalizePolygonOrientation(rawPoly) {
  if (!Array.isArray(rawPoly) || rawPoly.length < 3) return rectToPolygon(6.8, 4.8);
  const cleaned = [];
  for (let i = 0; i < rawPoly.length; i++) {
    const p = rawPoly[i];
    const x = Number(p.x);
    const z = Number(p.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(x - prev.x, z - prev.z) > 0.04) {
      cleaned.push({ x: Number(x.toFixed(4)), z: Number(z.toFixed(4)) });
    }
  }
  if (cleaned.length > 2) {
    const first = cleaned[0];
    const last = cleaned[cleaned.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) <= 0.04) cleaned.pop();
  }
  if (cleaned.length < 3) return rectToPolygon(6.8, 4.8);
  if (polygonSignedAreaXZ(cleaned) < 0) cleaned.reverse();
  return cleaned;
}

function segmentsIntersect2D(a1, a2, b1, b2) {
  const ccw = (p1, p2, p3) => (p3.z - p1.z) * (p2.x - p1.x) - (p2.z - p1.z) * (p3.x - p1.x);
  const d1 = ccw(b1, b2, a1);
  const d2 = ccw(b1, b2, a2);
  const d3 = ccw(a1, a2, b1);
  const d4 = ccw(a1, a2, b2);
  return (((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
          ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6)));
}

function validatePolygon(poly) {
  if (!Array.isArray(poly) || poly.length < 3) return { valid: false, reason: 'Менее 3 вершин' };
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a1 = poly[i];
    const a2 = poly[(i + 1) % n];
    if (Math.hypot(a2.x - a1.x, a2.z - a1.z) < 0.25) return { valid: false, reason: `Стена #${i + 1} < 0.25 м` };
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsIntersect2D(a1, a2, poly[j], poly[(j + 1) % n])) {
        return { valid: false, reason: `Самопересечение стен #${i + 1} и #${j + 1}` };
      }
    }
  }
  const area = Math.abs(polygonSignedAreaXZ(poly));
  if (area < 3.0) return { valid: false, reason: 'Площадь < 3.0 м²' };
  return { valid: true, area };
}

function getPolygonBounds(poly) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    if (poly[i].x < minX) minX = poly[i].x;
    if (poly[i].x > maxX) maxX = poly[i].x;
    if (poly[i].z < minZ) minZ = poly[i].z;
    if (poly[i].z > maxZ) maxZ = poly[i].z;
  }
  return { minX, maxX, minZ, maxZ, L: Math.max(1, maxX - minX), W: Math.max(1, maxZ - minZ) };
}

function buildWallsFromPolygon(poly, prevWalls = [], defaultMaterial = 'drywall', screenWallIndex = 0, options = {}) {
  const preserveMaterial = options.preserveMaterial !== false;
  const preserveStructure = options.preserveStructure !== undefined ? Boolean(options.preserveStructure) : preserveMaterial;
  const preserveFinish = options.preserveFinish !== undefined ? Boolean(options.preserveFinish) : preserveMaterial;
  const preserveColor = options.preserveColor !== undefined ? Boolean(options.preserveColor) : true;
  const legacyDef = WALL_LEGACY_MIGRATION[defaultMaterial] || {};
  const defStruct = normalizeWallStructureId(options.defaultStructure || legacyDef.structureMaterial || defaultMaterial, 'frame');
  const defFinish = normalizeWallFinishId(options.defaultFinish || legacyDef.finishMaterial || 'paint', 'paint');

  const n = poly.length;
  const legacyNames = n === 4 ? ['front', 'right', 'rear', 'left'] : null;
  const walls = [];
  for (let i = 0; i < n; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % n];
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const length = Math.max(0.1, Math.hypot(dx, dz));
    const tangent = { x: dx / length, z: dz / length };
    // При ориентации polygonSignedAreaXZ >= 0 внутренняя нормаль всегда (dz/L, -dx/L)
    const normal = { x: dz / length, z: -dx / length };
    const prev = prevWalls && prevWalls[i];
    const prevLegacy = prev && prev.materialId ? WALL_LEGACY_MIGRATION[prev.materialId] : null;
    const prevStruct = prev && prev.structureId
      ? normalizeWallStructureId(prev.structureId, '')
      : (prevLegacy ? prevLegacy.structureMaterial : '');
    const prevFinish = prev && prev.finishId
      ? normalizeWallFinishId(prev.finishId, '')
      : (prevLegacy ? prevLegacy.finishMaterial : '');

    const structureId = (preserveStructure && prevStruct && WALL_STRUCTURES[prevStruct])
      ? prevStruct
      : defStruct;
    const finishId = (preserveFinish && prevFinish && WALL_FINISHES[prevFinish])
      ? prevFinish
      : defFinish;

    let finishColorRal = undefined;
    if (preserveColor && prev) {
      if (prev.finishColorRal !== undefined) {
        finishColorRal = prev.finishColorRal;
      } else if (prevLegacy && prev.materialId !== defaultMaterial && prevLegacy.finishColorRal !== undefined) {
        finishColorRal = prevLegacy.finishColorRal;
      }
    }

    const matId = WALL_STRUCTURES[structureId]?.catalogKey || normalizeWallMaterialId(defaultMaterial);
    const photoTextureId = (prev && prev.photoTextureId) ? String(prev.photoTextureId) : null;
    const photoMeta = (prev && prev.photoMeta && typeof prev.photoMeta === 'object') ? { ...prev.photoMeta } : null;
    walls.push({
      id: `wall_${i}`,
      index: i,
      legacyWall: legacyNames ? legacyNames[i] : null,
      p0,
      p1,
      mid: { x: (p0.x + p1.x) * 0.5, z: (p0.z + p1.z) * 0.5 },
      length,
      angleDeg: Number((Math.atan2(dz, dx) * 180 / Math.PI).toFixed(2)),
      tangent,
      normal,
      structureId,
      finishId,
      finishColorRal,
      materialId: matId,
      photoTextureId,
      photoMeta,
      isScreenWall: i === screenWallIndex
    });
  }
  return walls;
}

function pointInPolygonXZ(x, z, poly) {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i].x, zi = poly[i].z;
    const xj = poly[j].x, zj = poly[j].z;
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function closestPointOnSegmentXZ(px, pz, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq < 1e-10 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / lenSq));
  const x = a.x + t * dx;
  const z = a.z + t * dz;
  return { x, z, t, dist: Math.hypot(px - x, pz - z) };
}

function clampPointToPolygonXZ(pt, poly, margin = 0.16) {
  let x = Number.isFinite(pt.x) ? pt.x : 0;
  let z = Number.isFinite(pt.z) ? pt.z : 0;
  const n = poly.length;

  const getEdgeNormal = i => {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const len = Math.max(1e-6, Math.hypot(b.x - a.x, b.z - a.z));
    return { nx: (b.z - a.z) / len, nz: -(b.x - a.x) / len };
  };

  const findNearestEdge = (px, pz) => {
    let best = null;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const hit = closestPointOnSegmentXZ(px, pz, a, b);
      if (!best || hit.dist < best.dist) {
        const { nx, nz } = getEdgeNormal(i);
        best = { ...hit, nx, nz, idx: i };
      }
    }
    return best;
  };

  if (!pointInPolygonXZ(x, z, poly)) {
    const edge = findNearestEdge(x, z);
    if (edge) {
      const candidates = [
        [edge.x + edge.nx * margin, edge.z + edge.nz * margin]
      ];
      // Если точка за пределами угла — сдвигаем по биссектрисе двух смежных стен
      const vIdx = edge.t < 0.1 ? edge.idx : (edge.t > 0.9 ? (edge.idx + 1) % n : -1);
      if (vIdx >= 0) {
        const n1 = getEdgeNormal((vIdx - 1 + n) % n);
        const n2 = getEdgeNormal(vIdx);
        const bx = n1.nx + n2.nx;
        const bz = n1.nz + n2.nz;
        const bl = Math.hypot(bx, bz);
        if (bl > 1e-4) {
          const ux = bx / bl, uz = bz / bl;
          const vx = poly[vIdx].x, vz = poly[vIdx].z;
          candidates.push(
            [vx + ux * margin * 1.42, vz + uz * margin * 1.42],
            [vx + ux * margin, vz + uz * margin],
            [vx + ux * 0.04, vz + uz * 0.04]
          );
        }
      }
      candidates.push([edge.x + edge.nx * 0.04, edge.z + edge.nz * 0.04]);

      let placed = false;
      for (let i = 0; i < candidates.length; i++) {
        const [cx, cz] = candidates[i];
        if (pointInPolygonXZ(cx, cz, poly)) {
          x = cx;
          z = cz;
          placed = true;
          break;
        }
      }
      if (!placed) {
        const c = getPolygonCentroid(poly);
        const dx = c.x - edge.x, dz = c.z - edge.z;
        const dl = Math.hypot(dx, dz) || 1;
        for (const step of [margin, 0.04]) {
          const cx = edge.x + (dx / dl) * step;
          const cz = edge.z + (dz / dl) * step;
          if (pointInPolygonXZ(cx, cz, poly)) {
            x = cx;
            z = cz;
            break;
          }
        }
      }
    }
  }

  // Многопроходное отталкивание от всех близких стен (корректно в углах и вдоль правой/задней стен)
  for (let pass = 0; pass < 3; pass++) {
    const edge = findNearestEdge(x, z);
    if (!edge || edge.dist >= margin - 1e-4) break;
    const push = margin - edge.dist;
    const cx = x + edge.nx * push;
    const cz = z + edge.nz * push;
    if (pointInPolygonXZ(cx, cz, poly)) {
      x = cx;
      z = cz;
    } else {
      const cx2 = x + edge.nx * Math.min(push, 0.03);
      const cz2 = z + edge.nz * Math.min(push, 0.03);
      if (pointInPolygonXZ(cx2, cz2, poly)) {
        x = cx2;
        z = cz2;
      }
      break;
    }
  }

  if (!pointInPolygonXZ(x, z, poly)) {
    const c = getPolygonCentroid(poly);
    x = c.x;
    z = c.z;
  }
  return { x, z };
}

function getPolygonCentroid(poly) {
  let sx = 0, sz = 0, area6 = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const cross = a.z * b.x - b.z * a.x;
    area6 += cross;
    sx += (a.x + b.x) * cross;
    sz += (a.z + b.z) * cross;
  }
  if (Math.abs(area6) < 1e-6) {
    return { x: poly.reduce((s, p) => s + p.x, 0) / n, z: poly.reduce((s, p) => s + p.z, 0) / n };
  }
  return { x: sx / (3 * area6), z: sz / (3 * area6) };
}

function getActiveRoomGeometry(cfg) {
  const isPoly = cfg && cfg.roomShapeMode === 'polygon' && Array.isArray(cfg.polygon) && cfg.polygon.length >= 3;
  const poly = isPoly ? normalizePolygonOrientation(cfg.polygon) : rectToPolygon(cfg.L || 6.8, cfg.W || 4.8);
  const screenWallIndex = Math.max(0, Math.min(poly.length - 1, Number(cfg?.screenWallIndex) || 0));
  const walls = buildWallsFromPolygon(poly, cfg?.walls || [], cfg?.wallBase || 'drywall', screenWallIndex, {
    defaultStructure: cfg?.structureMaterial,
    defaultFinish: cfg?.finishMaterial
  });
  const bounds = getPolygonBounds(poly);
  const areaFloor = Math.abs(polygonSignedAreaXZ(poly));
  const perimeter = walls.reduce((s, w) => s + w.length, 0);
  return { isPoly, poly, walls, screenWallIndex, bounds, areaFloor, perimeter };
}

function migrateRoomState(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const next = { ...raw };
  const L = Number(next.L) || 6.8;
  const W = Number(next.W) || 4.8;
  if (next.roomShapeMode !== 'polygon' || !Array.isArray(next.polygon) || next.polygon.length < 3) {
    next.roomShapeMode = 'rectangular';
    next.polygon = rectToPolygon(L, W);
    next.screenWallIndex = 0;
  } else {
    const rawCount = next.polygon.length;
    const rawScrIdx = Math.max(0, Math.min(rawCount - 1, Number(next.screenWallIndex) || 0));
    const wasNegArea = polygonSignedAreaXZ(next.polygon) < 0;
    next.polygon = normalizePolygonOrientation(next.polygon);
    const bounds = getPolygonBounds(next.polygon);
    next.L = Number(bounds.L.toFixed(2));
    next.W = Number(bounds.W.toFixed(2));
    const nLen = next.polygon.length;
    const mappedScr = (wasNegArea && rawCount === nLen)
      ? (nLen - 1 - ((rawScrIdx + 1) % nLen))
      : rawScrIdx;
    next.screenWallIndex = Math.max(0, Math.min(nLen - 1, mappedScr));
    if (wasNegArea && rawCount === nLen && Array.isArray(next.walls) && next.walls.length === nLen) {
      const remappedWalls = [];
      for (let i = 0; i < nLen; i++) {
        remappedWalls.push(next.walls[nLen - 1 - ((i + 1) % nLen)]);
      }
      next.walls = remappedWalls;
    }
  }

  const legacyBase = typeof raw.wallBase === 'string' ? raw.wallBase : 'drywall';
  const legacyMap = WALL_LEGACY_MIGRATION[legacyBase] || WALL_LEGACY_MIGRATION.drywall;
  next.structureMaterial = normalizeWallStructureId(
    raw.structureMaterial || legacyMap.structureMaterial,
    'frame'
  );
  next.finishMaterial = normalizeWallFinishId(
    raw.finishMaterial || legacyMap.finishMaterial,
    'paint'
  );
  if (raw.finishColorRal !== undefined) {
    next.finishColorRal = raw.finishColorRal === 'natural' ? null : (raw.finishColorRal ? String(raw.finishColorRal) : null);
  } else if (!raw.structureMaterial && !raw.finishMaterial) {
    next.finishColorRal = legacyMap.finishColorRal ?? null;
  } else {
    next.finishColorRal = WALL_FINISHES[next.finishMaterial]?.defaultRal ?? null;
  }

  next.wallBase = WALL_STRUCTURES[next.structureMaterial]?.catalogKey || normalizeWallMaterialId(next.wallBase, 'drywall');
  next.walls = buildWallsFromPolygon(next.polygon, next.walls, next.wallBase, next.screenWallIndex, {
    defaultStructure: next.structureMaterial,
    defaultFinish: next.finishMaterial
  });

  if (Array.isArray(next.openings)) {
    const mapLegacyIdx = { front: 0, right: 1, rear: 2, back: 2, left: 3 };
    next.openings = next.openings.map(op => {
      if (Number.isInteger(op.wallIndex) && op.wallIndex >= 0 && op.wallIndex < next.walls.length) {
        return { ...op };
      }
      const key = op.wall === 'back' ? 'rear' : (op.wall || 'left');
      const wIdx = Math.min(next.walls.length - 1, mapLegacyIdx[key] ?? 3);
      let offset = Number(op.offset);
      if (key === 'left') offset = L - (Number.isFinite(offset) ? offset : L * 0.5);
      else if (key === 'rear') offset = W - (Number.isFinite(offset) ? offset : W * 0.5);
      return { ...op, wallIndex: wIdx, offset };
    });
  }
  next.ceilingPhotoTextureId = raw.ceilingPhotoTextureId ? String(raw.ceilingPhotoTextureId) : null;
  next.ceilingPhotoMeta = (raw.ceilingPhotoMeta && typeof raw.ceilingPhotoMeta === 'object') ? { ...raw.ceilingPhotoMeta } : null;
  next.ceilingPhotoSeeThrough = raw.ceilingPhotoSeeThrough !== false;
  return next;
}

const PRESETS = {
  atmos714:    { roomShapeMode: 'rectangular', screenWallIndex: 0, atmosLayout: '7.1.4', subCount: 2, seatingRows: 2, screenDiag: 135, atScreen: true,  baffleWall: false, L: 6.8, W: 4.8, H: 3.1, wallBase: 'drywall',  structureMaterial: 'frame',    finishMaterial: 'paint',         finishColorRal: '7016', floorBase: 'carpet',   wallType: 'broadband', wallPanels: 14, lateDiffusers: 4, clouds: 3, traps: 4, diffusers: 6, openings: [] },
  atmos916:    { roomShapeMode: 'rectangular', screenWallIndex: 0, atmosLayout: '9.1.6', subCount: 2, seatingRows: 2, screenDiag: 160, atScreen: true,  baffleWall: true,  L: 8.4, W: 5.8, H: 3.4, wallBase: 'drywall',  structureMaterial: 'frame',    finishMaterial: 'fabric',        finishColorRal: '9005', floorBase: 'carpet',   wallType: 'broadband', wallPanels: 20, lateDiffusers: 6, clouds: 4, traps: 6, diffusers: 8, openings: [] },
  atmos512:    {
    roomShapeMode: 'rectangular', screenWallIndex: 0, atmosLayout: '5.1.2', subCount: 1, seatingRows: 1, screenDiag: 85,  atScreen: false, baffleWall: false, L: 5.2, W: 3.9, H: 2.8, wallBase: 'brick', structureMaterial: 'brick', finishMaterial: 'brick_decor', finishColorRal: null, floorBase: 'hardwood', wallType: 'perforated', wallPanels: 10, lateDiffusers: 2, clouds: 2, traps: 2, diffusers: 4,
    openings: [
      { id: 'op_1', kind: 'window', subtype: 'window_std',  wall: 'left', wallIndex: 3, offset: 2.7, width: 1.5, height: 1.5, sill: 0.85, swing: 'out' },
      { id: 'op_2', kind: 'door',   subtype: 'door_hollow', wall: 'rear', wallIndex: 2, offset: 3.0, width: 0.9, height: 2.1, sill: 0.0,  swing: 'in' }
    ]
  },
  atmosStudio: { roomShapeMode: 'rectangular', screenWallIndex: 0, atmosLayout: '7.1.4', subCount: 2, seatingRows: 1, screenDiag: 110, atScreen: true,  baffleWall: true,  L: 6.0, W: 4.6, H: 3.2, wallBase: 'concrete', structureMaterial: 'concrete', finishMaterial: 'arch_concrete', finishColorRal: null,   floorBase: 'carpet',   wallType: 'broadband', wallPanels: 18, lateDiffusers: 4, clouds: 4, traps: 6, diffusers: 6, openings: [] },
  cubeBad:     { roomShapeMode: 'rectangular', screenWallIndex: 0, atmosLayout: '7.1.4', subCount: 1, seatingRows: 1, screenDiag: 85,  atScreen: false, baffleWall: false, L: 4.4, W: 4.4, H: 4.4, wallBase: 'concrete', structureMaterial: 'concrete', finishMaterial: 'plaster',       finishColorRal: '9010', floorBase: 'hardwood', wallType: 'broadband', wallPanels: 0,  lateDiffusers: 0, clouds: 0, traps: 0, diffusers: 0, badPositions: true, openings: [] }
};

/* ==========================================================================
   3. SIMULATOR STATE & DOLBY ATMOS SPEAKER GENERATOR
   ========================================================================== */
const state = {
  ...PRESETS.atmos714,
  polygon: rectToPolygon(PRESETS.atmos714.L, PRESETS.atmos714.W),
  walls: buildWallsFromPolygon(rectToPolygon(PRESETS.atmos714.L, PRESETS.atmos714.W), [], PRESETS.atmos714.wallBase, 0, {
    defaultStructure: PRESETS.atmos714.structureMaterial,
    defaultFinish: PRESETS.atmos714.finishMaterial
  }),
  ceilingPhotoTextureId: null,
  ceilingPhotoMeta: null,
  ceilingPhotoSeeThrough: true,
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
  autoThickness: true,
  panelColorDefaults: { wall: null, cloud: null, basstrap: null, diffuser: null },
  panelOverrides: {},
  manualPanels: [],
  selectedPanelId: null,
  selectedReflectionId: null,
  catalogSelections: {
    corner_trap: 'ct_vpr_superchunk_1200',
    wall_absorber: 'wa_acoustic_fabric_100',
    ceiling_cloud: 'cc_ecophon_cloud_1200',
    diffuser: 'df_qrd7_wood_600',
    base_wall: 'bm_drywall_frame',
    base_floor: 'bm_carpet_cinema',
    base_ceiling: 'bm_ceiling_gypsum'
  },
  includeBaseInEstimate: true,
  interactionMode: 'orbit',
  atmosObjectActive: true,
  selectedNodeId: 'MLP',
  layers: { rays: true, allRays: false, cones: true, modes: true, panels: true, wallTextures: true, wallPhotos: true },
  mlp: { x: 0.85, y: 1.15, z: 0.0 },
  speakers: {},
  simResult: null,
  _fdtdModalCache: null
};

function resolveCatalogProduct(cfg, category, fallbackKey) {
  const base = ACOUSTIC_PRODUCTS[fallbackKey] || ACOUSTIC_PRODUCTS.broadband;
  const catApi = typeof window !== 'undefined' ? window.AcousticCatalog : null;
  if (!catApi || typeof catApi.getModelById !== 'function') return base;
  const selMap = cfg?.catalogSelections || state?.catalogSelections || {};
  const modelId = selMap[category];
  const model = modelId ? catApi.getModelById(modelId) : null;
  if (!model) return base;
  const dims = model.dimensionsMm || {};
  const wM = Math.max(0.15, (Number(dims.width) || 600) / 1000);
  const hM = Math.max(0.15, (Number(dims.height) || 1200) / 1000);
  const dM = Math.max(0.01, (Number(dims.depth) || 50) / 1000);
  const area = category === 'corner_trap'
    ? Number((2 * (wM * hM) * 0.78).toFixed(3))
    : Number((wM * hM).toFixed(3));
  return {
    name: model.name || base.name,
    area: area > 0 ? area : base.area,
    dims: `${Math.round(hM * 1000)} × ${Math.round(wM * 1000)} × ${Math.round(dM * 1000)} мм`,
    weight: Number(model.weightKg) || base.weight,
    mount: model.mount || base.mount,
    alpha: catApi.alphaToArray(model.alpha),
    renderStyle: model.renderStyle || 'fabric',
    catalogModel: model
  };
}

function resolveCatalogBaseMaterial(cfg, role, fallbackMat) {
  const catApi = typeof window !== 'undefined' ? window.AcousticCatalog : null;
  if (!catApi || typeof catApi.getModelById !== 'function') return fallbackMat;
  const selMap = cfg?.catalogSelections || state?.catalogSelections || {};
  const modelId = selMap[`base_${role}`];
  const model = modelId ? catApi.getModelById(modelId) : null;
  if (!model) return fallbackMat;
  return {
    ...fallbackMat,
    name: model.name || fallbackMat.name,
    rw: Number.isFinite(Number(model.rw)) && Number(model.rw) > 0 ? Number(model.rw) : (fallbackMat.rw || 46),
    alpha: catApi.alphaToArray(model.alpha),
    catalogModel: model
  };
}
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
  const geom = getActiveRoomGeometry(cfg);
  const scrWallLen = geom.walls[geom.screenWallIndex] ? geom.walls[geom.screenWallIndex].length : cfg.W;
  const scrW = Math.min(Math.max(0.8, scrWallLen - 0.35), spec.w);
  const scrH = Math.min(cfg.H - 0.45, scrW / spec.aspect);
  const baseBottom = spec.isTv ? 0.78 : 0.68;
  const scrY = -cfg.H / 2 + Math.min(cfg.H - scrH * 0.5 - 0.15, baseBottom + scrH * 0.5);
  return { scrW, scrH, scrY, isTv: spec.isTv };
}

function canFitSecondRow(cfg) {
  if ((cfg.H || 3.1) < 2.55) return false;
  if (cfg.roomShapeMode === 'polygon' && Array.isArray(cfg.polygon) && cfg.polygon.length >= 3) {
    const geom = getActiveRoomGeometry(cfg);
    const scrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
    let minD = Infinity;
    let maxD = -Infinity;
    for (let i = 0; i < geom.poly.length; i++) {
      const pt = geom.poly[i];
      const d = (pt.x - scrWall.mid.x) * scrWall.normal.x + (pt.z - scrWall.mid.z) * scrWall.normal.z;
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    }
    return (maxD - Math.max(0, minD)) >= 4.4;
  }
  return cfg.L >= 4.6;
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

function clampNodeToRoom(pt, role, L, W, H, poly = null) {
  const m = role === 'sub' ? 0.24 : 0.16;
  const safeX = Number.isFinite(pt.x) ? pt.x : 0;
  const safeZ = Number.isFinite(pt.z) ? pt.z : 0;
  const safeY = Number.isFinite(pt.y) ? pt.y : (-H / 2 + 1.12);
  let x, z;
  if (Array.isArray(poly) && poly.length >= 3) {
    const clamped = clampPointToPolygonXZ({ x: safeX, z: safeZ }, poly, m);
    x = clamped.x;
    z = clamped.z;
  } else {
    x = Math.max(-L / 2 + m, Math.min(L / 2 - m, safeX));
    z = Math.max(-W / 2 + m, Math.min(W / 2 - m, safeZ));
  }
  let y = safeY;
  if (role === 'sub') y = Math.max(-H / 2 + 0.24, Math.min(H / 2 - 0.24, y));
  else y = Math.max(-H / 2 + 0.45, Math.min(H / 2 - 0.08, y));
  return { x, y, z };
}

function getOptimalScreenDiagForMlp(mlpOrX, LOrCfg, W, H) {
  let viewDist;
  let maxWallW;
  let roomH;

  if (mlpOrX && typeof mlpOrX === 'object' && LOrCfg && typeof LOrCfg === 'object') {
    const cfg = LOrCfg;
    const geom = getActiveRoomGeometry(cfg);
    const scrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
    const dFront = (mlpOrX.x - scrWall.mid.x) * scrWall.normal.x + (mlpOrX.z - scrWall.mid.z) * scrWall.normal.z;
    viewDist = Math.max(1.4, dFront - 0.14);
    maxWallW = scrWall.length;
    roomH = cfg.H || 3.1;
  } else {
    const frontWallX = -LOrCfg / 2 + 0.14;
    viewDist = Math.max(1.4, mlpOrX - frontWallX);
    maxWallW = W;
    roomH = H;
  }

  // Целевой угол обзора ~40° (tan(20°) ≈ 0.364)
  const idealWidth = 2 * viewDist * Math.tan(20 * Math.PI / 180);
  const maxAllowedWidth = Math.max(1.4, Math.min(maxWallW - 0.40, (roomH - 0.85) * 1.78));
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
    if (c.w > maxWallW - 0.36) continue;
    const diff = Math.abs(c.w - targetW);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = c;
    }
  }
  return best.diag;
}

function getListenerFrame(cfg) {
  const geom = getActiveRoomGeometry(cfg);
  const scrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
  // Вперёд (к экрану) = -normal экранной стены; вправо = +tangent экранной стены
  const fwd = { x: -scrWall.normal.x, z: -scrWall.normal.z };
  const right = { x: scrWall.tangent.x, z: scrWall.tangent.z };
  return { geom, scrWall, fwd, right };
}

function rayPolygonDistance2D(originX, originZ, dirX, dirZ, poly) {
  let minT = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const sx = b.x - a.x;
    const sz = b.z - a.z;
    const denom = dirX * sz - dirZ * sx;
    if (Math.abs(denom) < 1e-8) continue;
    const dx = a.x - originX;
    const dz = a.z - originZ;
    const t = (dx * sz - dz * sx) / denom;
    const u = (dx * dirZ - dz * dirX) / denom;
    if (t > 0.05 && u >= -1e-4 && u <= 1 + 1e-4 && t < minT) {
      minT = t;
    }
  }
  return Number.isFinite(minT) ? minT : 2.5;
}

function computeDolbyCoordsFromMlp(cfg, mlpPt) {
  const { L, W, H, atScreen, baffleWall, badPositions } = cfg;
  const { geom, scrWall, fwd, right } = getListenerFrame(cfg);
  const hx = L / 2, hz = W / 2, hy = H / 2;
  const mlp = clampNodeToRoom(mlpPt, 'mlp', L, W, H, geom.poly);

  const { scrW: screenW, scrH: screenH, scrY, isTv } = getScreenDimensions(cfg);
  const effectiveAt = Boolean(atScreen && !isTv);
  const scrBottomY = scrY - screenH * 0.5;
  const frontInset = baffleWall ? (effectiveAt ? 0.14 : 0.24) : (effectiveAt ? 0.18 : 0.20);

  // Проекция на экранную стену вдоль нормали
  const distToFrontWall = Math.max(1.0, (mlp.x - scrWall.mid.x) * scrWall.normal.x + (mlp.z - scrWall.mid.z) * scrWall.normal.z);
  const distToFront = Math.max(0.9, distToFrontWall - frontInset);
  const distToRear = Math.max(0.8, rayPolygonDistance2D(mlp.x, mlp.z, -fwd.x, -fwd.z, geom.poly) - 0.18);
  const distLeft = Math.max(0.8, rayPolygonDistance2D(mlp.x, mlp.z, -right.x, -right.z, geom.poly) - 0.20);
  const distRight = Math.max(0.8, rayPolygonDistance2D(mlp.x, mlp.z, right.x, right.z, geom.poly) - 0.20);

  const earY = Math.max(-hy + 0.65, Math.min(hy - 0.55, mlp.y + 0.02));
  const surrY = Math.max(-hy + 0.75, Math.min(hy - 0.35, mlp.y + 0.22));
  const ceilY = hy - 0.08;

  const placeFromMlpHoriz = (azimDeg, distM, yVal) => {
    const rad = (azimDeg * Math.PI) / 180;
    const fComp = distM * Math.cos(rad);
    const rComp = distM * Math.sin(rad);
    const raw = {
      x: mlp.x + fwd.x * fComp + right.x * rComp,
      y: yVal,
      z: mlp.z + fwd.z * fComp + right.z * rComp
    };
    if (!geom.isPoly) return raw;
    const maxRay = Math.max(0.45, rayPolygonDistance2D(mlp.x, mlp.z, fwd.x * Math.cos(rad) + right.x * Math.sin(rad), fwd.z * Math.cos(rad) + right.z * Math.sin(rad), geom.poly) - 0.18);
    const dUse = Math.min(distM, maxRay);
    return {
      x: mlp.x + fwd.x * (dUse * Math.cos(rad)) + right.x * (dUse * Math.sin(rad)),
      y: yVal,
      z: mlp.z + fwd.z * (dUse * Math.cos(rad)) + right.z * (dUse * Math.sin(rad))
    };
  };

  const placeHeightFromMlp = (azimDeg, elevDeg, yVal) => {
    const dy = Math.max(0.75, yVal - mlp.y);
    const elevRad = Math.max(18 * Math.PI / 180, Math.min(88 * Math.PI / 180, (elevDeg * Math.PI) / 180));
    const horizDist = dy / Math.tan(elevRad);
    const azRad = (azimDeg * Math.PI) / 180;
    const dirX = fwd.x * Math.cos(azRad) + right.x * Math.sin(azRad);
    const dirZ = fwd.z * Math.cos(azRad) + right.z * Math.sin(azRad);
    let dUse = horizDist;
    if (geom.isPoly) {
      const maxRay = Math.max(0.25, rayPolygonDistance2D(mlp.x, mlp.z, dirX, dirZ, geom.poly) - 0.18);
      dUse = Math.min(horizDist, maxRay);
    }
    return {
      x: mlp.x + dirX * dUse,
      y: yVal,
      z: mlp.z + dirZ * dUse
    };
  };

  const idealFrontOffset = distToFront * Math.tan(26 * Math.PI / 180);
  const dolbyMinOffset = distToFront * Math.tan(21 * Math.PI / 180);
  const maxHalfScrWall = Math.max(0.45, scrWall.length * 0.5 - 0.24);
  const lrZ = effectiveAt
    ? Math.min(maxHalfScrWall, Math.max(screenW * 0.36, Math.min(Math.max(screenW * 0.45, dolbyMinOffset), idealFrontOffset)))
    : Math.min(maxHalfScrWall, Math.max(screenW * 0.5 + 0.22, idealFrontOffset));

  // Центр экрана на выбранной стене + смещение MLP вдоль стены с ограничением длиной экранной стены
  const mlpAlongScr = (mlp.x - scrWall.mid.x) * right.x + (mlp.z - scrWall.mid.z) * right.z;
  const cAlong = Math.max(-maxHalfScrWall + lrZ, Math.min(maxHalfScrWall - lrZ, mlpAlongScr));
  const frontPt = along => ({
    x: scrWall.mid.x + scrWall.normal.x * frontInset + right.x * along,
    z: scrWall.mid.z + scrWall.normal.z * frontInset + right.z * along
  });

  const surrDist = Math.min(Math.max(1.1, distToFront * 0.82), Math.max(0.9, Math.min(distLeft, distRight)));
  const rearDist = Math.min(Math.max(1.0, distToRear * 0.92), 3.2);

  const centerY = effectiveAt
    ? Math.max(-hy + 0.55, Math.min(scrY + screenH * 0.15, earY))
    : Math.max(-hy + 0.35, Math.min(earY, scrBottomY - 0.14));

  const pL = frontPt(cAlong - lrZ);
  const pC = frontPt(cAlong);
  const pR = frontPt(cAlong + lrZ);

  const allCoords = {
    L:   { x: pL.x, y: earY, z: pL.z },
    C:   { x: pC.x, y: centerY, z: pC.z },
    R:   { x: pR.x, y: earY, z: pR.z },
    Lw:  placeFromMlpHoriz(-58, Math.min(distToFront * 0.9, distLeft), earY),
    Rw:  placeFromMlpHoriz( 58, Math.min(distToFront * 0.9, distRight), earY),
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
      x: scrWall.mid.x + scrWall.normal.x * 0.36 - right.x * Math.min(maxHalfScrWall, scrWall.length * 0.32),
      y: -hy + 0.28,
      z: scrWall.mid.z + scrWall.normal.z * 0.36 - right.z * Math.min(maxHalfScrWall, scrWall.length * 0.32)
    },
    Sub2: (() => {
      const backStep = Math.max(0.6, distToRear * 0.78);
      const rightStep = Math.min(1.4, distRight * 0.65);
      if (!geom.isPoly) {
        return {
          x: mlp.x - fwd.x * backStep + right.x * rightStep,
          y: -hy + 0.28,
          z: mlp.z - fwd.z * backStep + right.z * rightStep
        };
      }
      const rawDirX = -fwd.x * backStep + right.x * rightStep;
      const rawDirZ = -fwd.z * backStep + right.z * rightStep;
      const rawLen = Math.hypot(rawDirX, rawDirZ) || 1;
      const ux = rawDirX / rawLen;
      const uz = rawDirZ / rawLen;
      const maxRay = Math.max(0.35, rayPolygonDistance2D(mlp.x, mlp.z, ux, uz, geom.poly) - 0.28);
      const dUse = Math.min(rawLen, maxRay);
      return {
        x: mlp.x + ux * dUse,
        y: -hy + 0.28,
        z: mlp.z + uz * dUse
      };
    })()
  };

  if (badPositions && !geom.isPoly) {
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

function isScreenVisibleFromPoint(pt, cfg, geom) {
  const { scrWall, walls, screenWallIndex } = {
    scrWall: geom.walls[geom.screenWallIndex] || geom.walls[0],
    walls: geom.walls,
    screenWallIndex: geom.screenWallIndex
  };
  const { scrW } = getScreenDimensions(cfg);
  const dFront = (pt.x - scrWall.mid.x) * scrWall.normal.x + (pt.z - scrWall.mid.z) * scrWall.normal.z;
  if (dFront < 0.8) return false;
  const checkPts = [
    [scrWall.mid.x + scrWall.normal.x * 0.10, 0, scrWall.mid.z + scrWall.normal.z * 0.10],
    [scrWall.mid.x + scrWall.normal.x * 0.10 - scrWall.tangent.x * scrW * 0.38, 0, scrWall.mid.z + scrWall.normal.z * 0.10 - scrWall.tangent.z * scrW * 0.38],
    [scrWall.mid.x + scrWall.normal.x * 0.10 + scrWall.tangent.x * scrW * 0.38, 0, scrWall.mid.z + scrWall.normal.z * 0.10 + scrWall.tangent.z * scrW * 0.38]
  ];
  const pArr = [pt.x, 0, pt.z];
  return checkPts.every(sp => !isSegmentBlockedByWalls(pArr, sp, walls, screenWallIndex));
}

function findBestVisibleMlpInPolygon(cfg, geom) {
  const { poly, walls, screenWallIndex, bounds } = geom;
  const scrWall = walls[screenWallIndex] || walls[0];
  const hy = (cfg.H || 3.1) / 2;
  const { scrW } = getScreenDimensions(cfg);

  const scrPts = [-scrW * 0.40, 0, scrW * 0.40].map(off => [
    scrWall.mid.x + scrWall.normal.x * 0.12 + scrWall.tangent.x * off,
    0,
    scrWall.mid.z + scrWall.normal.z * 0.12 + scrWall.tangent.z * off
  ]);

  const minWallDist = (px, pz) => {
    let best = Infinity;
    for (let i = 0; i < walls.length; i++) {
      const d = closestPointOnSegmentXZ(px, pz, walls[i].p0, walls[i].p1).dist;
      if (d < best) best = d;
    }
    return best;
  };

  // Минимальная видимая глубина открытой секции перед экраном (ограничена ближайшим выступом)
  const sectionDepth = Math.min(...scrPts.map(sp =>
    rayPolygonDistance2D(sp[0], sp[2], scrWall.normal.x, scrWall.normal.z, poly)
  ));

  let bestPt = null;
  let bestScore = -Infinity;
  const step = 0.25;

  for (let x = bounds.minX + 0.45; x <= bounds.maxX - 0.45; x += step) {
    for (let z = bounds.minZ + 0.45; z <= bounds.maxZ - 0.45; z += step) {
      if (!pointInPolygonXZ(x, z, poly)) continue;
      const dWall = minWallDist(x, z);
      if (dWall < 0.45) continue;

      const dFront = (x - scrWall.mid.x) * scrWall.normal.x + (z - scrWall.mid.z) * scrWall.normal.z;
      if (dFront < 1.05) continue;

      const ptArr = [x, 0, z];
      const visCenter = !isSegmentBlockedByWalls(ptArr, scrPts[1], walls, screenWallIndex);
      if (!visCenter) continue;

      const visLeft = !isSegmentBlockedByWalls(ptArr, scrPts[0], walls, screenWallIndex);
      const visRight = !isSegmentBlockedByWalls(ptArr, scrPts[2], walls, screenWallIndex);
      const visAll = visLeft && visRight;

      let sideVis = 0;
      [-0.55, 0.55].forEach(lat => {
        const sx = x + scrWall.tangent.x * lat;
        const sz = z + scrWall.tangent.z * lat;
        if (pointInPolygonXZ(sx, sz, poly) && !isSegmentBlockedByWalls([sx, 0, sz], scrPts[1], walls, screenWallIndex)) {
          sideVis++;
        }
      });

      const uAlong = (x - scrWall.mid.x) * scrWall.tangent.x + (z - scrWall.mid.z) * scrWall.tangent.z;
      const rayBack = rayPolygonDistance2D(x, z, -scrWall.normal.x, -scrWall.normal.z, poly);
      const dLeft = rayPolygonDistance2D(x, z, -scrWall.tangent.x, -scrWall.tangent.z, poly);
      const dRight = rayPolygonDistance2D(x, z, scrWall.tangent.x, scrWall.tangent.z, poly);
      const symSpace = Math.min(dLeft, dRight);

      const localDepth = Math.min(sectionDepth + 1.2, dFront + rayBack);
      const idealFront = Math.min(localDepth - 0.75, Math.max(1.6, localDepth * 0.62));
      const pastCornerPen = Math.max(0, dFront - (sectionDepth - 0.45)) * 28.0;

      const outOfScrSpan = Math.max(0, Math.abs(uAlong) - scrWall.length * 0.42);
      const score =
        (visAll ? 300 : 0) +
        sideVis * 45 +
        (dWall >= 0.70 ? 60 : 0) -
        Math.abs(dFront - idealFront) * 14.0 -
        pastCornerPen -
        Math.abs(uAlong) * 24.0 -
        outOfScrSpan * 180.0 +
        Math.min(symSpace, 2.2) * 8.0 +
        Math.min(rayBack, 2.0) * 5.0;

      if (score > bestScore) {
        bestScore = score;
        bestPt = { x, y: -hy + 1.12, z };
      }
    }
  }

  if (bestPt) return bestPt;
  const fallbackD = Math.max(0.9, Math.min(sectionDepth - 0.65, sectionDepth * 0.55));
  const cand = {
    x: scrWall.mid.x + scrWall.normal.x * fallbackD,
    y: -hy + 1.12,
    z: scrWall.mid.z + scrWall.normal.z * fallbackD
  };
  if (pointInPolygonXZ(cand.x, cand.z, poly)) return cand;
  const centroid = getPolygonCentroid(poly);
  return { x: centroid.x, y: -hy + 1.12, z: centroid.z };
}

function generateStandardDolbyPositions(cfg) {
  const { L, W, H, atmosLayout, subCount, badPositions } = cfg;
  const geom = getActiveRoomGeometry(cfg);
  const hy = H / 2;

  const mlpPt = geom.isPoly
    ? findBestVisibleMlpInPolygon(cfg, geom)
    : { x: badPositions ? 0.0 : L * 0.12, y: -hy + 1.12, z: 0.0 };
  state.mlp = clampNodeToRoom(mlpPt, 'mlp', L, W, H, geom.poly);

  const allCoords = computeDolbyCoordsFromMlp(cfg, state.mlp);
  const activeIds = [...LAYOUT_CHANNELS[atmosLayout], 'Sub1'];
  if (subCount === 2) activeIds.push('Sub2');

  const nextSpeakers = {};
  activeIds.forEach(id => {
    const c = allCoords[id];
    nextSpeakers[id] = { id, ...clampNodeToRoom(c, DOLBY_SPECS[id].role, L, W, H, geom.poly) };
  });
  state.speakers = nextSpeakers;

  if (state.selectedNodeId !== 'MLP' && !state.speakers[state.selectedNodeId]) {
    state.selectedNodeId = 'MLP';
  }
}

function alignSpeakersToCurrentMlp(cfg) {
  const { L, W, H, atmosLayout, subCount } = cfg;
  const geom = getActiveRoomGeometry(cfg);
  state.mlp = clampNodeToRoom(state.mlp, 'mlp', L, W, H, geom.poly);
  const allCoords = computeDolbyCoordsFromMlp({ ...cfg, badPositions: false }, state.mlp);
  const activeIds = [...LAYOUT_CHANNELS[atmosLayout], 'Sub1'];
  if (subCount === 2) activeIds.push('Sub2');

  const nextSpeakers = {};
  activeIds.forEach(id => {
    const c = allCoords[id];
    nextSpeakers[id] = { id, ...clampNodeToRoom(c, DOLBY_SPECS[id].role, L, W, H, geom.poly) };
  });
  state.speakers = nextSpeakers;

  if (state.selectedNodeId !== 'MLP' && !state.speakers[state.selectedNodeId]) {
    state.selectedNodeId = 'MLP';
  }
}

function ensureActiveSpeakersMatchConfig() {
  const geom = getActiveRoomGeometry(state);
  const desired = [...LAYOUT_CHANNELS[state.atmosLayout], 'Sub1'];
  if (state.subCount === 2) desired.push('Sub2');

  Object.keys(state.speakers).forEach(id => {
    if (!desired.includes(id)) delete state.speakers[id];
  });

  const missing = desired.filter(id => !state.speakers[id]);
  state.mlp = clampNodeToRoom(state.mlp, 'mlp', state.L, state.W, state.H, geom.poly);

  if (missing.length > 0) {
    const allCoords = computeDolbyCoordsFromMlp(state, state.mlp);
    missing.forEach(id => {
      const c = allCoords[id] || { x: state.mlp.x, y: state.mlp.y, z: state.mlp.z };
      state.speakers[id] = { id, ...clampNodeToRoom(c, DOLBY_SPECS[id].role, state.L, state.W, state.H, geom.poly) };
    });
  }

  Object.keys(state.speakers).forEach(id => {
    state.speakers[id] = { id, ...clampNodeToRoom(state.speakers[id], DOLBY_SPECS[id].role, state.L, state.W, state.H, geom.poly) };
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
  const { H } = cfg;
  const geom = getActiveRoomGeometry(cfg);
  const walls = geom.walls;
  const legacyMap = { front: 0, right: 1, rear: 2, back: 2, left: 3 };

  return rawList.map((op, idx) => {
    let wallIndex = Number.isInteger(op.wallIndex) ? op.wallIndex : (legacyMap[op.wall] ?? 0);
    wallIndex = Math.max(0, Math.min(walls.length - 1, wallIndex));
    const wallObj = walls[wallIndex];
    const wall = wallObj.legacyWall || `wall_${wallIndex}`;

    const isDoor = op.kind === 'door' || (op.subtype && op.subtype.startsWith('door_'));
    const kind = isDoor ? 'door' : 'window';
    const defaultSubtype = isDoor ? 'door_hollow' : 'window_std';
    const subtype = OPENING_TYPES[op.subtype] ? op.subtype : defaultSubtype;
    const spec = OPENING_TYPES[subtype];

    const span = wallObj.length;
    const maxFitWidth = Math.max(0.24, span - 0.08);
    const width = Math.min(maxFitWidth, Math.max(Math.min(0.45, maxFitWidth), Number(op.width) || (isDoor ? 0.9 : 1.5)));
    const height = Math.max(0.45, Math.min(Math.max(0.5, H - 0.12), Number(op.height) || (isDoor ? 2.1 : 1.5)));
    const sill = isDoor ? 0 : Math.max(0, Math.min(Math.max(0, H - height - 0.05), Number.isFinite(Number(op.sill)) ? Number(op.sill) : 0.85));
    const minOff = Math.min(span * 0.5, width * 0.5 + 0.04);
    const maxOff = Math.max(minOff, span - minOff);
    const offset = Math.max(minOff, Math.min(maxOff, Number.isFinite(Number(op.offset)) ? Number(op.offset) : span * 0.5));
    const swing = op.swing === 'in' ? 'in' : 'out';

    const u = offset - span * 0.5;
    const v = -H * 0.5 + sill + height * 0.5;
    const uVec = [wallObj.tangent.x, 0, wallObj.tangent.z];
    const vVec = [0, 1, 0];
    const normal = [wallObj.normal.x, 0, wallObj.normal.z];
    const center = [
      wallObj.mid.x + wallObj.tangent.x * u,
      v,
      wallObj.mid.z + wallObj.tangent.z * u
    ];

    return {
      id: op.id || `op_${idx + 1}`,
      kind,
      subtype,
      spec,
      wall,
      wallIndex,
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
      vVec,
      normal
    };
  });
}

function checkOpeningHit(point, wallKeyOrIdx, openings, tol = 0.02) {
  for (let i = 0; i < openings.length; i++) {
    const op = openings[i];
    const match = typeof wallKeyOrIdx === 'number'
      ? op.wallIndex === wallKeyOrIdx
      : (op.wall === wallKeyOrIdx || `wall_${op.wallIndex}` === wallKeyOrIdx);
    if (!match) continue;
    const delta = sub(point, op.center);
    if (Math.abs(dot(delta, op.uVec)) <= op.width * 0.5 + tol && Math.abs(point[1] - op.v) <= op.height * 0.5 + tol) {
      return op;
    }
  }
  return null;
}

function finalizePanelModelsAndOverrides(panels, cfg) {
  const catApi = typeof window !== 'undefined' ? window.AcousticCatalog : null;
  const { L, W, H, wallBase, wallType } = cfg;
  const structId = normalizeWallStructureId(cfg.structureMaterial || wallBase, 'frame');
  const geom = getActiveRoomGeometry(cfg);
  const V = (geom.isPoly ? geom.areaFloor : (L * W)) * H;
  const dimsSorted = [L, W, H].slice().sort((a, b) => a - b);
  const hasDimMatch =
    Math.abs(L - W) < 0.22 || Math.abs(W - H) < 0.22 || Math.abs(L - H) < 0.22 ||
    Math.abs(L / H - 2.0) < 0.08 || Math.abs(W / H - 2.0) < 0.08 || Math.abs(L / W - 2.0) < 0.08;
  const deepRoomMode = hasDimMatch || V < 75 || Boolean(WALL_STRUCTURES[structId]?.isRigid);

  const sel = cfg.catalogSelections || state?.catalogSelections || {};
  const autoThick = cfg.autoThickness !== false;
  const overrides = cfg.panelOverrides || state?.panelOverrides || {};
  const diffPixelsOn = cfg.allowedPanelSizes?.diffuserPixels !== false;

  const fallbackWallId = sel.wall_absorber || (WALL_TYPE_TO_MODEL_FALLBACK[wallType] || 'wa_acoustic_fabric_100');
  const fallbackCloudId = sel.ceiling_cloud || 'cc_ecophon_cloud_1200';
  const fallbackTrapId = sel.corner_trap || 'ct_vpr_superchunk_1200';
  const fallbackDiffId = sel.diffuser || 'df_qrd7_wood_600';

  const spkList = Object.values(cfg.speakers || state?.speakers || {});
  const usedIds = new Set();

  const resolveModelById = id => (catApi && typeof catApi.getModelById === 'function' ? catApi.getModelById(id) : null);

  panels.forEach((p, idx) => {
    // 1. Определение роли зоны, если не задана явно на шаге раскладки
    if (!p.zoneRole) {
      if (p.kind === 'basstrap') p.zoneRole = 'trap';
      else if (p.kind === 'cloud') p.zoneRole = 'cloud';
      else if (p.kind === 'diffuser') p.zoneRole = p.lateRole ? 'late_diff' : 'rear_qrd';
      else p.zoneRole = 'reflection';
    }

    // Детект близости к фронту/мониторам (SBIR) если стеновая панель рядом с АС (< 1.35 м)
    if (p.kind === 'wall' && p.zoneRole !== 'rear_abs') {
      const nearBedSpk = spkList.some(s => {
        const spec = DOLBY_SPECS[s.id];
        if (!spec || spec.role !== 'bed') return false;
        const isFrontSpk = ['L', 'C', 'R', 'Lw', 'Rw'].includes(s.id);
        return isFrontSpk && Math.hypot(p.center[0] - s.x, p.center[2] - s.z) < 1.35;
      });
      if (nearBedSpk) {
        p.zoneRole = 'sbir';
        p.isPrimaryRefl = true;
      }
    }

    const wallRuMap = { left: 'Левая стена', right: 'Правая стена', front: 'Фронтальная стена', rear: 'Тыльная стена', ceiling: 'Потолок', corner: 'Угол зала' };
    if (!p.zoneLabel) {
      const wName = Number.isInteger(p.wallIndex) ? `Стена #${p.wallIndex + 1}` : (wallRuMap[p.wall] || 'Стена');
      if (p.zoneRole === 'sbir') p.zoneLabel = `Зона SBIR (${wName})`;
      else if (p.zoneRole === 'rear_abs') p.zoneLabel = `Тыловое поглощение (${wName})`;
      else if (p.zoneRole === 'fill') p.zoneLabel = `Добор RT60 (${wName})`;
      else if (p.zoneRole === 'cloud') p.zoneLabel = p.isPrimaryRefl ? 'Потолочное облако (1-е отражение)' : 'Потолочное облако (добор)';
      else if (p.zoneRole === 'trap') p.zoneLabel = 'Угловая НЧ-ловушка';
      else if (p.zoneRole === 'rear_qrd') p.zoneLabel = 'Тыловой диффузор QRD';
      else if (p.zoneRole === 'late_diff') p.zoneLabel = `Позднее отражение (${wName})`;
      else p.zoneLabel = `1-е отражение (${wName})`;
    }

    // 2. Детерминированный стабильный panelId
    let baseId = p.panelId || `${p.zoneRole}_${p.wall || 'w'}_${idx}`;
    let finalId = baseId;
    let suffix = 2;
    while (usedIds.has(finalId)) {
      finalId = `${baseId}_${suffix++}`;
    }
    usedIds.add(finalId);
    p.panelId = finalId;

    // 3. Выбор авто-модели и рекомендуемой толщины
    let recThick = 50;
    let autoModelId = fallbackWallId;

    if (p.zoneRole === 'trap') {
      const tm = resolveModelById(fallbackTrapId);
      recThick = tm?.dimensionsMm?.depth || 450;
      autoModelId = fallbackTrapId;
    } else if (p.zoneRole === 'rear_qrd' || p.zoneRole === 'late_diff') {
      const baseDiff = resolveModelById(fallbackDiffId);
      // Тыловые диффузоры (rear_qrd) всегда сохраняют базовый диффузор (Шрёдера QRD / Skyline),
      // а Echoton Pixels при включённой опции работает как дополнение только для зоны поздних отражений (late_diff).
      const rearModelId = (baseDiff && baseDiff.renderStyle !== 'pixels') ? baseDiff.id : 'df_qrd7_wood_600';
      autoModelId = (p.zoneRole === 'late_diff' && diffPixelsOn)
        ? 'df_echoton_pixels_600'
        : rearModelId;
      const dm = resolveModelById(autoModelId);
      recThick = dm?.dimensionsMm?.depth || 125;
    } else if (p.zoneRole === 'cloud') {
      const baseCloud = resolveModelById(fallbackCloudId);
      const wantDeepCloud = Boolean(autoThick && p.isPrimaryRefl && deepRoomMode);
      recThick = wantDeepCloud ? 100 : (baseCloud?.dimensionsMm?.depth || 60);
      if (autoThick) {
        if (wantDeepCloud) {
          autoModelId = (baseCloud && baseCloud.dimensionsMm.depth >= 95) ? baseCloud.id : 'cc_ecophon_cloud_100';
        } else {
          autoModelId = (baseCloud && baseCloud.dimensionsMm.depth <= 65) ? baseCloud.id : 'cc_ecophon_cloud_50';
        }
      } else {
        autoModelId = fallbackCloudId;
      }
    } else {
      // Стеновые панели: SBIR / тыловое НЧ -> >=100 мм; стандартные первые отражения / добор -> 50 мм (или 100 мм в проблемных НЧ-залах)
      const baseWall = resolveModelById(fallbackWallId);
      const needDeepWall = p.zoneRole === 'sbir' || p.zoneRole === 'rear_abs' || Boolean(p.isPrimaryRefl && deepRoomMode);
      recThick = needDeepWall ? 100 : 50;

      if (autoThick) {
        const isDiyWall = Boolean(baseWall && (baseWall.id.includes('diy') || baseWall.brand?.includes('DIY')));
        if (needDeepWall) {
          autoModelId = (baseWall && baseWall.dimensionsMm.depth >= 95)
            ? baseWall.id
            : (isDiyWall ? 'wa_diy_rockwool_100' : 'wa_acoustic_fabric_100');
        } else {
          autoModelId = (baseWall && (baseWall.dimensionsMm.depth <= 75 || isDiyWall))
            ? baseWall.id
            : 'wa_acoustic_fabric_50';
        }
      } else {
        autoModelId = fallbackWallId;
      }
    }

    if (p.isManual && p.forcedModelId) {
      autoModelId = p.forcedModelId;
      const fm = resolveModelById(autoModelId);
      if (fm?.dimensionsMm?.depth) recThick = fm.dimensionsMm.depth;
    }

    p.recommendedThicknessMm = recThick;
    p.autoModelId = autoModelId;

    // 4. Применение ручного переопределения пользователя (panelOverrides, цвет RAL, фото-принт)
    const ov = overrides[finalId];
    if (ov && ov.hidden) {
      p.hidden = true;
    }

    const chosenId = (ov && ov.modelId) ? ov.modelId : autoModelId;
    const chosenModel = resolveModelById(chosenId) || resolveModelById(autoModelId);
    p.modelId = chosenModel ? chosenModel.id : chosenId;

    const catColorKey = p.kind === 'cloud'
      ? 'cloud'
      : (p.kind === 'basstrap' ? 'basstrap' : (p.kind === 'diffuser' ? 'diffuser' : 'wall'));
    const defCol = (cfg.panelColorDefaults || state?.panelColorDefaults || {})[catColorKey] || null;

    p.customColorHex = (ov && ov.customColorHex) || p.customColorHex || (defCol && defCol.hex) || null;
    p.customColorName = (ov && ov.customColorName) || p.customColorName || (defCol && defCol.name) || null;
    p.edgeColorHex = (ov && ov.edgeColorHex) || p.edgeColorHex || (defCol && defCol.edgeHex) || null;
    p.edgeColorName = (ov && ov.edgeColorName) || p.edgeColorName || (defCol && defCol.edgeName) || null;
    p.printTextureId = (ov && ov.printTextureId) || p.printTextureId || null;
    p.printMeta = (ov && ov.printMeta && typeof ov.printMeta === 'object') ? { ...ov.printMeta } : (p.printMeta || null);
    p.isOverridden = Boolean(
      p.isManual ||
      (ov && ((ov.modelId && ov.modelId !== autoModelId) || ov.customColorHex || ov.edgeColorHex || ov.printTextureId))
    );

    if (chosenModel) {
      p.modelName = chosenModel.name;
      p.thicknessMm = Number(ov?.customThicknessMm) || chosenModel.dimensionsMm?.depth || recThick;
      p.airGapMm = Number(chosenModel.airGapMm) || 0;
      p.renderStyle = chosenModel.renderStyle || (p.kind === 'diffuser' ? 'qrd' : (p.kind === 'cloud' ? 'cloud' : (p.kind === 'basstrap' ? 'trap' : 'fabric')));
      p.qrdOrder = chosenModel.qrdOrder;
      p.alpha = catApi.alphaToArray(chosenModel.alpha);

      // Поддержка кросс-замены на 3D-сцене (например, стеновая панель <-> большой/малый диффузор)
      if ((ov && ov.modelId) || p.isManual) {
        const targetW = Math.max(0.24, (chosenModel.dimensionsMm?.width || 600) / 1000);
        const targetH = Math.max(0.24, (chosenModel.dimensionsMm?.height || 600) / 1000);
        if (chosenModel.category === 'diffuser') {
          p.kind = 'diffuser';
          p.matType = 'diffuser';
          if (p.wall === 'ceiling') {
            p.w = targetW;
            p.h = targetH;
          } else if (p.zoneRole !== 'rear_qrd' || targetH <= 0.65) {
            p.w = targetW;
            p.h = Math.min(targetH, Math.max(0.4, H - 0.16));
          }
        } else if (chosenModel.category === 'wall_absorber' && p.kind === 'diffuser' && p.wall !== 'ceiling') {
          p.kind = 'wall';
          p.matType = chosenModel.renderStyle === 'perforated' ? 'perforated' : 'broadband';
        }
      }
    } else {
      const fbProd = p.kind === 'cloud' ? ACOUSTIC_PRODUCTS.cloud : (p.kind === 'basstrap' ? ACOUSTIC_PRODUCTS.basstrap : (p.kind === 'diffuser' ? ACOUSTIC_PRODUCTS.diffuser : ACOUSTIC_PRODUCTS[wallType]));
      p.modelName = fbProd.name;
      p.thicknessMm = recThick;
      p.airGapMm = 0;
      p.renderStyle = p.kind === 'diffuser' ? 'qrd' : (p.kind === 'cloud' ? 'cloud' : (p.kind === 'basstrap' ? 'trap' : 'fabric'));
      p.alpha = fbProd.alpha;
    }
  });

  return panels;
}

function syncAutoPanelModelsAfterCollision(panels, cfg) {
  const catApi = typeof window !== 'undefined' ? window.AcousticCatalog : null;
  if (!catApi || typeof catApi.getModelById !== 'function') return panels;
  const overrides = cfg.panelOverrides || state?.panelOverrides || {};

  panels.forEach(p => {
    if (p.hidden || p.isManual) return;
    const ov = overrides[p.panelId];
    if (ov && ov.modelId) return;

    if (p.kind === 'cloud') {
      const area = p.w * p.h;
      const minSide = Math.min(p.w, p.h);
      const maxSide = Math.max(p.w, p.h);
      // Если авто-облако сжалось до компактного (~1200×600 / 600×1200) и не задано глубокое 100 мм — переключаем на штатную компактную модель из каталога
      if (area <= 0.88 && minSide <= 0.72 && maxSide >= 0.88 && (p.thicknessMm || 60) <= 75) {
        const compactModel = catApi.getModelById('cc_echoton_cloud_1200x600');
        if (compactModel) {
          p.modelId = compactModel.id;
          p.modelName = compactModel.name;
          p.thicknessMm = compactModel.dimensionsMm?.depth || 60;
          p.alpha = catApi.alphaToArray(compactModel.alpha);
          p.autoModelId = compactModel.id;
        }
      }
    }
  });

  return panels;
}

const WALL_TYPE_TO_MODEL_FALLBACK = {
  broadband: 'wa_acoustic_fabric_100',
  perforated: 'wa_mdf_perforated_45',
  pet: 'wa_pet_felt_24'
};

function resolveManualPanelPlacement(spec, cfg, geom = getActiveRoomGeometry(cfg), openings = normalizeOpenings(cfg), existingPanels = []) {
  const catApi = typeof window !== 'undefined' ? window.AcousticCatalog : null;
  const model = catApi?.getModelById?.(spec.modelId) || null;
  const dims = model?.dimensionsMm || {};
  const isDiffuser = model?.category === 'diffuser';
  const surfaceType = spec.surfaceType === 'ceiling' ? 'ceiling' : 'wall';
  const H = cfg.H || 3.1;
  const prioMode = cfg.panelPriority || state.panelPriority || 'walls';
  const sizePrefs = cfg.allowedPanelSizes || state.allowedPanelSizes || {};
  const spkMap = cfg.speakers || state.speakers || {};
  const spkEntries = Object.values(spkMap);
  const heightSpks = spkEntries.filter(s => DOLBY_SPECS[s.id]?.role === 'height');
  const baffleOff = cfg.baffleWall ? 0.17 : 0;

  let w = Number(spec.w) || Math.max(0.25, (Number(dims.width) || 600) / 1000);
  let h = Number(spec.h) || Math.max(0.25, (Number(dims.height) || (surfaceType === 'ceiling' || isDiffuser ? 600 : 1200)) / 1000);
  let shifted = false;

  if (surfaceType === 'ceiling') {
    const rawX = Number.isFinite(Number(spec.x)) ? Number(spec.x) : (Array.isArray(spec.center) ? Number(spec.center[0]) : 0);
    const rawZ = Number.isFinite(Number(spec.z)) ? Number(spec.z) : (Array.isArray(spec.center) ? Number(spec.center[2]) : 0);
    const wallPad = prioMode === 'ceiling' ? 0.06 : 0.18;

    const isCeilingBlocked = (cx, cz, cw, ch) => {
      const hw = cw * 0.5, hh = ch * 0.5;
      if (geom.isPoly) {
        const pts = [
          [cx - hw - wallPad, cz - hh - wallPad], [cx + hw + wallPad, cz - hh - wallPad],
          [cx + hw + wallPad, cz + hh + wallPad], [cx - hw - wallPad, cz + hh + wallPad],
          [cx, cz - hh - wallPad], [cx, cz + hh + wallPad],
          [cx - hw - wallPad, cz], [cx + hw + wallPad, cz],
          [cx, cz]
        ];
        for (let k = 0; k < pts.length; k++) {
          if (!pointInPolygonXZ(pts[k][0], pts[k][1], geom.poly)) return true;
        }
      } else {
        const minX = -cfg.L * 0.5 + baffleOff + hw + wallPad;
        const maxX =  cfg.L * 0.5 - hw - wallPad;
        const minZ = -cfg.W * 0.5 + hh + wallPad;
        const maxZ =  cfg.W * 0.5 - hh - wallPad;
        if (minX > maxX || minZ > maxZ || cx < minX || cx > maxX || cz < minZ || cz > maxZ) return true;
      }

      // Запретная зона потолочных АС Atmos (минимум 0.45 м)
      for (let i = 0; i < heightSpks.length; i++) {
        const hs = heightSpks[i];
        const dx = Math.max(0, Math.abs(hs.x - cx) - hw);
        const dz = Math.max(0, Math.abs(hs.z - cz) - hh);
        if (Math.hypot(dx, dz) < 0.45) return true;
      }

      // Коллизии с НЧ-ловушками и уже стоящими панелями
      for (let i = 0; i < existingPanels.length; i++) {
        const p = existingPanels[i];
        if (!p || p.panelId === spec.id) continue;
        if (p.wall === 'ceiling') {
          if (Math.abs(p.center[0] - cx) < (p.w + cw) * 0.5 + 0.018 && Math.abs(p.center[2] - cz) < (p.h + ch) * 0.5 + 0.018) {
            return true;
          }
        } else if (p.kind === 'basstrap' && p.center[1] + p.h * 0.5 > H * 0.5 - 0.30) {
          if (Math.hypot(p.center[0] - cx, p.center[2] - cz) < Math.hypot(hw, hh) + 0.38) return true;
        }
      }
      return false;
    };

    const tiers = [[{ cw: w, ch: h }]];
    if (!isDiffuser && w >= 0.9 && h >= 0.9 && sizePrefs.cloudCompact !== false) {
      tiers.push([{ cw: 1.20, ch: 0.60 }, { cw: 0.60, ch: 1.20 }]);
      tiers.push([{ cw: 0.60, ch: 0.60 }]);
    }

    let picked = null;
    for (let t = 0; t < tiers.length && !picked; t++) {
      let bestCovering = null;
      let bestNearby = null;
      tiers[t].forEach(({ cw, ch }) => {
        const hw = cw * 0.5, hh = ch * 0.5;
        const cands = [[rawX, rawZ]];
        [0.16, 0.32, 0.48, 0.64, 0.80, 1.00, 1.25].forEach(d => {
          cands.push(
            [rawX, rawZ + d], [rawX, rawZ - d], [rawX + d, rawZ], [rawX - d, rawZ],
            [rawX + d * 0.7, rawZ + d * 0.7], [rawX + d * 0.7, rawZ - d * 0.7],
            [rawX - d * 0.7, rawZ + d * 0.7], [rawX - d * 0.7, rawZ - d * 0.7]
          );
        });
        heightSpks.forEach(hs => {
          const offX = hw + 0.46, offZ = hh + 0.46;
          [hs.x - offX, hs.x + offX].forEach(nx => cands.push([nx, rawZ]));
          [hs.z - offZ, hs.z + offZ].forEach(nz => cands.push([rawX, nz]));
        });

        cands.forEach(([nx, nz]) => {
          if (isCeilingBlocked(nx, nz, cw, ch)) return;
          const dShift = Math.hypot(nx - rawX, nz - rawZ);
          const covers = Math.abs(nx - rawX) <= hw + 0.04 && Math.abs(nz - rawZ) <= hh + 0.04;
          const item = { x: nx, z: nz, cw, ch, d: dShift };
          if (covers) {
            if (!bestCovering || dShift < bestCovering.d) bestCovering = item;
          } else {
            if (!bestNearby || dShift < bestNearby.d) bestNearby = item;
          }
        });
      });
      picked = bestCovering || bestNearby;
    }

    if (!picked) {
      return {
        blocked: true,
        reason: 'Недостаточно места на потолке: мешают каналы Dolby Atmos или соседние облака'
      };
    }

    if (picked.d > 0.02 || Math.abs(picked.cw - w) > 0.02 || Math.abs(picked.ch - h) > 0.02) {
      shifted = true;
    }
    let modelIdOverride = null;
    if (!isDiffuser && Math.abs(picked.cw * picked.ch - 0.72) < 0.06 && (model?.dimensionsMm?.depth || 60) <= 75) {
      modelIdOverride = 'cc_echoton_cloud_1200x600';
    }

    return {
      blocked: false,
      surfaceType: 'ceiling',
      wall: 'ceiling',
      wallIndex: -1,
      x: Number(picked.x.toFixed(4)),
      z: Number(picked.z.toFixed(4)),
      w: Number(picked.cw.toFixed(4)),
      h: Number(picked.ch.toFixed(4)),
      center: [Number(picked.x.toFixed(4)), Number((H * 0.5 - 0.18).toFixed(4)), Number(picked.z.toFixed(4))],
      uVec: [1, 0, 0],
      vVec: [0, 0, 1],
      normal: [0, -1, 0],
      kind: isDiffuser ? 'diffuser' : 'cloud',
      matType: isDiffuser ? 'diffuser' : 'cloud',
      modelIdOverride,
      shifted
    };
  }

  const walls = geom.walls;
  let wIdx = Number.isInteger(spec.wallIndex) ? spec.wallIndex : -1;
  if (wIdx < 0 || wIdx >= walls.length) {
    wIdx = walls.findIndex(item => item.legacyWall === spec.wall || item.id === spec.wall);
  }
  if (wIdx < 0 || wIdx >= walls.length) wIdx = 0;
  const wObj = walls[wIdx];

  if (wObj.index === geom.screenWallIndex && cfg.baffleWall) {
    return {
      blocked: true,
      reason: 'На фронтальной стене Baffle Wall акустические панели не устанавливаются'
    };
  }

  if (wObj.length < w + 0.08) {
    w = Math.max(0.24, Number((wObj.length - 0.08).toFixed(3)));
    shifted = true;
  }
  if (H < h + 0.08) {
    h = Math.max(0.24, Number((H - 0.08).toFixed(3)));
    shifted = true;
  }

  let minU = -wObj.length * 0.5 + w * 0.5 + 0.03;
  let maxU =  wObj.length * 0.5 - w * 0.5 - 0.03;
  if (baffleOff > 0) {
    const nW = walls.length;
    if (wObj.index === (geom.screenWallIndex + 1) % nW) minU += baffleOff;
    if (wObj.index === (geom.screenWallIndex - 1 + nW) % nW) maxU -= baffleOff;
  }
  const minV = -H * 0.5 + h * 0.5 + 0.03;
  const maxV =  H * 0.5 - h * 0.5 - 0.03;
  if (minU > maxU || minV > maxV) {
    return { blocked: true, reason: 'Панель не помещается на выбранную стену' };
  }

  const rawU = Number.isFinite(Number(spec.u)) ? Number(spec.u) : 0;
  const rawV = Number.isFinite(Number(spec.v)) ? Number(spec.v) : 0;
  let u = Math.max(minU, Math.min(maxU, rawU));
  let v = Math.max(minV, Math.min(maxV, rawV));
  if (Math.hypot(u - rawU, v - rawV) > 0.02) shifted = true;

  const { scrW, scrH, scrY, isTv } = getScreenDimensions(cfg);
  const isTransparentScr = Boolean(cfg.atScreen && !isTv);
  const mlpObj = cfg.mlp || state.mlp;
  const scrWall = walls[geom.screenWallIndex] || walls[0];
  const mlpAlong = (mlpObj.x - scrWall.mid.x) * scrWall.tangent.x + (mlpObj.z - scrWall.mid.z) * scrWall.tangent.z;
  const maxScrOff = Math.max(0, scrWall.length * 0.5 - 0.25 - scrW * 0.5);
  const scrU = Math.max(-maxScrOff, Math.min(maxScrOff, mlpAlong));

  const hasObstacleAt = (candU, candV) => {
    if (candU < minU - 1e-4 || candU > maxU + 1e-4 || candV < minV - 1e-4 || candV > maxV + 1e-4) return true;
    if (wObj.index === geom.screenWallIndex && !isTransparentScr) {
      if (Math.abs(candU - scrU) < (scrW + w) * 0.5 + 0.03 && Math.abs(candV - scrY) < (scrH + h) * 0.5 + 0.03) return true;
    }
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      if (op.wallIndex !== wObj.index && op.wall !== wObj.legacyWall) continue;
      if (Math.abs(op.u - candU) < (op.width + w) * 0.5 + 0.04 && Math.abs(op.v - candV) < (op.height + h) * 0.5 + 0.04) {
        return true;
      }
    }
    // Запретная зона настенных/напольных АС и сабвуферов
    const hw = w * 0.5, hh = h * 0.5;
    for (let i = 0; i < spkEntries.length; i++) {
      const s = spkEntries[i];
      const spkSpec = DOLBY_SPECS[s.id];
      if (!spkSpec || spkSpec.role === 'height') continue;
      const dPerp = (s.x - wObj.p0.x) * wObj.normal.x + (s.z - wObj.p0.z) * wObj.normal.z;
      if (dPerp < -0.05 || dPerp >= 0.35) continue;
      const su = (s.x - wObj.mid.x) * wObj.tangent.x + (s.z - wObj.mid.z) * wObj.tangent.z;
      const dx = Math.max(0, Math.abs(su - candU) - hw);
      const dy = Math.max(0, Math.abs(s.y - candV) - hh);
      const clearance = spkSpec.role === 'sub' ? 0.36 : 0.30;
      if (Math.hypot(dx, dy) < clearance) return true;
    }

    // Коллизии с угловыми НЧ-ловушками и другими панелями на стене
    const cx = wObj.mid.x + wObj.tangent.x * candU;
    const cz = wObj.mid.z + wObj.tangent.z * candU;
    const segA = { x: cx - wObj.tangent.x * hw, z: cz - wObj.tangent.z * hw };
    const segB = { x: cx + wObj.tangent.x * hw, z: cz + wObj.tangent.z * hw };

    for (let i = 0; i < existingPanels.length; i++) {
      const p = existingPanels[i];
      if (!p || p.panelId === spec.id) continue;
      if (p.kind === 'basstrap') {
        if (Math.abs(candV - p.center[1]) >= hh + p.h * 0.5 + 0.018) continue;
        if (closestPointOnSegmentXZ(p.center[0], p.center[2], segA, segB).dist < 0.38) return true;
      } else if (p.wallIndex === wObj.index || p.wall === wObj.legacyWall) {
        const pu = (p.center[0] - wObj.mid.x) * wObj.tangent.x + (p.center[2] - wObj.mid.z) * wObj.tangent.z;
        if (Math.abs(pu - candU) < (p.w + w) * 0.5 + 0.018 && Math.abs(p.center[1] - candV) < (p.h + h) * 0.5 + 0.018) {
          return true;
        }
      }
    }
    return false;
  };

  if (hasObstacleAt(u, v)) {
    let bestCover = null;
    let bestAny = null;
    for (let cu = minU; cu <= maxU + 1e-4; cu += 0.14) {
      for (let dv = -1.2; dv <= 1.2; dv += 0.14) {
        const cv = Math.max(minV, Math.min(maxV, v + dv));
        if (hasObstacleAt(cu, cv)) continue;
        const d = Math.hypot(cu - rawU, cv - rawV);
        const covers = Math.abs(cu - rawU) <= w * 0.5 + 0.02 && Math.abs(cv - rawV) <= h * 0.5 + 0.02;
        if (covers) {
          if (!bestCover || d < bestCover.d) bestCover = { u: cu, v: cv, d };
        } else {
          if (!bestAny || d < bestAny.d) bestAny = { u: cu, v: cv, d };
        }
      }
    }
    const found = bestCover || bestAny;
    if (!found) {
      return {
        blocked: true,
        reason: 'На стене нет свободного места — мешают АС, проёмы или НЧ-ловушки'
      };
    }
    u = found.u;
    v = found.v;
    shifted = true;
  }

  const wallKey = geom.isPoly ? `wall_${wObj.index}` : (wObj.legacyWall || `wall_${wObj.index}`);
  const wallInset = 0.003;
  return {
    blocked: false,
    surfaceType: 'wall',
    wall: wallKey,
    wallIndex: wObj.index,
    u: Number(u.toFixed(4)),
    v: Number(v.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
    center: [
      Number((wObj.mid.x + wObj.tangent.x * u + wObj.normal.x * wallInset).toFixed(4)),
      Number(v.toFixed(4)),
      Number((wObj.mid.z + wObj.tangent.z * u + wObj.normal.z * wallInset).toFixed(4))
    ],
    uVec: [wObj.tangent.x, 0, wObj.tangent.z],
    vVec: [0, 1, 0],
    normal: [wObj.normal.x, 0, wObj.normal.z],
    kind: isDiffuser ? 'diffuser' : 'wall',
    matType: isDiffuser ? 'diffuser' : (model?.renderStyle === 'perforated' ? 'perforated' : (model?.id?.includes('pet') ? 'pet' : 'broadband')),
    shifted
  };
}

function computeReflectionBounceForId(reflectionId, cfg, geom) {
  if (!reflectionId || typeof reflectionId !== 'string') return null;
  const parts = reflectionId.split('::');
  if (parts.length !== 2) return null;
  const [channelId, wallKey] = parts;
  const spk = (cfg.speakers || state.speakers || {})[channelId];
  const mlp = cfg.mlp || state.mlp;
  if (!spk || !mlp) return null;

  const H = cfg.H || 3.1;
  const src = [spk.x, spk.y, spk.z];
  const dst = [mlp.x, mlp.y, mlp.z];
  const { isPoly, poly, walls } = geom;

  if (wallKey === 'ceiling') {
    const bounce = computeImageBounce(src, dst, 1, H / 2);
    if (!bounce) return null;
    if (isPoly) {
      if (!pointInPolygonXZ(bounce[0], bounce[2], poly)) return null;
      if (isSegmentBlockedByWalls(src, bounce, walls) || isSegmentBlockedByWalls(bounce, dst, walls)) return null;
    }
    return {
      surfaceType: 'ceiling',
      wall: 'ceiling',
      wallIndex: -1,
      x: bounce[0],
      z: bounce[2]
    };
  }

  let wObj = null;
  if (wallKey.startsWith('wall_')) {
    const idx = parseInt(wallKey.slice(5), 10);
    if (Number.isInteger(idx) && walls[idx]) wObj = walls[idx];
  }
  if (!wObj) {
    const legacyIdxMap = { front: 0, right: 1, rear: 2, left: 3 };
    wObj = walls.find(w => w.legacyWall === wallKey)
      || (Number.isInteger(legacyIdxMap[wallKey]) ? walls[legacyIdxMap[wallKey]] : null);
  }
  if (!wObj) return null;

  const dSrc = (src[0] - wObj.p0.x) * wObj.normal.x + (src[2] - wObj.p0.z) * wObj.normal.z;
  const dDst = (dst[0] - wObj.p0.x) * wObj.normal.x + (dst[2] - wObj.p0.z) * wObj.normal.z;
  if (dSrc <= 0 || dDst <= 0) return null;

  const mirX = src[0] - 2 * dSrc * wObj.normal.x;
  const mirZ = src[2] - 2 * dSrc * wObj.normal.z;
  const den = (dst[0] - mirX) * wObj.normal.x + (dst[2] - mirZ) * wObj.normal.z;
  if (Math.abs(den) < 1e-5) return null;

  const t = ((wObj.p0.x - mirX) * wObj.normal.x + (wObj.p0.z - mirZ) * wObj.normal.z) / den;
  if (t <= 0 || t >= 1) return null;

  const bx = mirX + t * (dst[0] - mirX);
  const by = src[1] + t * (dst[1] - src[1]);
  const bz = mirZ + t * (dst[2] - mirZ);
  if (by <= -H / 2 || by >= H / 2) return null;

  const u = (bx - wObj.mid.x) * wObj.tangent.x + (bz - wObj.mid.z) * wObj.tangent.z;
  if (Math.abs(u) > wObj.length * 0.5) return null;

  if (isPoly) {
    const bounce = [bx, by, bz];
    if (isSegmentBlockedByWalls(src, bounce, walls, wObj.index) || isSegmentBlockedByWalls(bounce, dst, walls, wObj.index)) {
      return null;
    }
  }

  return {
    surfaceType: 'wall',
    wall: isPoly ? `wall_${wObj.index}` : (wObj.legacyWall || `wall_${wObj.index}`),
    wallIndex: wObj.index,
    u,
    v: by
  };
}

function buildManualPanelItems(cfg, geom, openings, basePanels = []) {
  const list = Array.isArray(cfg.manualPanels) ? cfg.manualPanels : (Array.isArray(state.manualPanels) ? state.manualPanels : []);
  if (!list.length) return [];
  const accumulated = [...basePanels];
  const out = [];
  list.forEach((mp, idx) => {
    let specForPlacement = mp;
    if (mp.reflectionId) {
      const liveAnchor = computeReflectionBounceForId(mp.reflectionId, cfg, geom);
      if (!liveAnchor) return;
      specForPlacement = { ...mp, ...liveAnchor };
    }
    const resolved = resolveManualPanelPlacement(specForPlacement, cfg, geom, openings, accumulated);
    if (resolved.blocked) return;
    const surfLabel = resolved.surfaceType === 'ceiling'
      ? 'Потолок'
      : `Стена #${resolved.wallIndex + 1}`;
    const item = {
      panelId: String(mp.id || `manual_${idx + 1}`),
      isManual: true,
      manualId: String(mp.id || `manual_${idx + 1}`),
      reflectionId: mp.reflectionId || null,
      forcedModelId: resolved.modelIdOverride || mp.modelId,
      customColorHex: mp.customColorHex || null,
      customColorName: mp.customColorName || null,
      edgeColorHex: mp.edgeColorHex || null,
      edgeColorName: mp.edgeColorName || null,
      printTextureId: mp.printTextureId || null,
      printMeta: mp.printMeta || null,
      zoneRole: 'manual',
      zoneLabel: `Ручная установка (${surfLabel}${mp.channelId ? ` • ${mp.channelId}` : ''})`,
      isPrimaryRefl: true,
      kind: resolved.kind,
      matType: resolved.matType,
      wall: resolved.wall,
      wallIndex: resolved.wallIndex,
      center: resolved.center,
      uVec: resolved.uVec,
      vVec: resolved.vVec,
      normal: resolved.normal,
      w: resolved.w,
      h: resolved.h
    };
    accumulated.push(item);
    out.push(item);
  });
  return out;
}

function buildPolygon3DPanelLayout(cfg) {
  const { H, wallType, wallPanels, lateDiffusers = 0, clouds, traps, diffusers } = cfg;
  const geom = getActiveRoomGeometry(cfg);
  const { poly, walls, screenWallIndex } = geom;
  const n = walls.length;
  const panels = [];
  const openings = normalizeOpenings(cfg);
  const mlpObj = cfg.mlp || state.mlp;
  const spkMap = cfg.speakers || state.speakers;
  const spkEntries = Object.values(spkMap);
  const mlpPt = [mlpObj.x, mlpObj.y, mlpObj.z];
  const listenerPts = getListenerPoints(cfg, mlpPt);
  const scrWall = walls[screenWallIndex];
  const { scrW, scrH, scrY, isTv } = getScreenDimensions(cfg);
  const isTransparentScr = Boolean(cfg.atScreen && !isTv);
  const spkC = spkMap.C;
  const mlpAlongScr = (mlpPt[0] - scrWall.mid.x) * scrWall.tangent.x + (mlpPt[2] - scrWall.mid.z) * scrWall.tangent.z;
  const cAlongScr = spkC ? ((spkC.x - scrWall.mid.x) * scrWall.tangent.x + (spkC.z - scrWall.mid.z) * scrWall.tangent.z) : mlpAlongScr;
  const maxScrOff = Math.max(0, scrWall.length * 0.5 - 0.25 - scrW * 0.5);
  const scrU = Math.max(-maxScrOff, Math.min(maxScrOff, mlpAlongScr * 0.65 + cAlongScr * 0.35));
  const baffleOff = cfg.baffleWall ? 0.17 : 0;

  // 1. Угловые НЧ-ловушки: только во внутренних углах (< 150°), по реальным лучам стен
  const sizePrefs = cfg.allowedPanelSizes || state.allowedPanelSizes || {};
  const allowTrapMini = sizePrefs.trapMini !== false;
  const TRAP_LEG = 0.44;
  const cornerInfos = [];
  for (let i = 0; i < n; i++) {
    const prevWall = walls[(i - 1 + n) % n];
    const nextWall = walls[i];
    const vertex = poly[i];
    // При polygonSignedAreaXZ >= 0 внутренний выпуклый угол (< 180°) имеет cross > 0,
    // а входящий выступающий угол (> 180°, например 270° в Г-образном зале) имеет cross < 0.
    const cross = prevWall.tangent.z * nextWall.tangent.x - prevWall.tangent.x * nextWall.tangent.z;
    const dirPrev = { x: -prevWall.tangent.x, z: -prevWall.tangent.z };
    const dirNext = { x: nextWall.tangent.x, z: nextWall.tangent.z };
    const dotT = dirPrev.x * dirNext.x + dirPrev.z * dirNext.z;
    const interiorAngDeg = Math.acos(Math.max(-1, Math.min(1, dotT))) * 180 / Math.PI;
    if (cross <= 0.05 || interiorAngDeg > 150) continue;

    const bx = dirPrev.x + dirNext.x;
    const bz = dirPrev.z + dirNext.z;
    const bLen = Math.hypot(bx, bz);
    if (bLen < 1e-4) continue;
    const bisX = bx / bLen;
    const bisZ = bz / bLen;

    // Сдвигаем передние ловушки на толщину Baffle Wall, если угол примыкает к экранной стене
    let shiftX = bisX * 0.015;
    let shiftZ = bisZ * 0.015;
    if (baffleOff > 0 && (prevWall.index === screenWallIndex || nextWall.index === screenWallIndex)) {
      const sinA = Math.max(0.45, Math.sin((interiorAngDeg * Math.PI) / 180));
      const slide = (baffleOff + 0.015) / sinA;
      const along = prevWall.index === screenWallIndex ? dirNext : dirPrev;
      shiftX += along.x * slide;
      shiftZ += along.z * slide;
    }
    const cornerPt = { x: vertex.x + shiftX, z: vertex.z + shiftZ };
    const cx = cornerPt.x + (dirPrev.x + dirNext.x) * (TRAP_LEG / 3);
    const cz = cornerPt.z + (dirPrev.z + dirNext.z) * (TRAP_LEG / 3);
    if (!pointInPolygonXZ(cornerPt.x, cornerPt.z, poly) || !pointInPolygonXZ(cx, cz, poly)) continue;
    const spkBlocked = spkEntries.some(s =>
      DOLBY_SPECS[s.id]?.role !== 'height' && Math.hypot(s.x - cx, s.z - cz) < 0.36
    );
    if (spkBlocked) continue;

    const distToScr = Math.hypot(vertex.x - scrWall.mid.x, vertex.z - scrWall.mid.z);
    cornerInfos.push({
      i, vertex, cornerPt, dirPrev, dirNext, bisX, bisZ,
      cx, cz, interiorAngDeg, distToScr,
      prevIdx: prevWall.index, nextIdx: nextWall.index
    });
  }
  cornerInfos.sort((a, b) => a.distToScr - b.distToScr);

  const blockedCorner = (cInfo, yBot, yTop) => {
    for (let k = 0; k < openings.length; k++) {
      const op = openings[k];
      if (op.vMax <= yBot + 0.02 || op.vMin >= yTop - 0.02) continue;
      if (op.wallIndex === cInfo.nextIdx && op.offset - op.width * 0.5 < 0.48) return true;
      if (op.wallIndex === cInfo.prevIdx && (op.span - (op.offset + op.width * 0.5)) < 0.48) return true;
    }
    return false;
  };

  if (cornerInfos.length > 0) {
    const cornerBottomTop = new Map();
    for (let t = 0; t < traps; t++) {
      const cInfo = cornerInfos[t % cornerInfos.length];
      const stack = Math.floor(t / cornerInfos.length);
      if (stack > 1) break;
      const twoTiers = (t + cornerInfos.length) < traps || stack === 1;
      const useMini = allowTrapMini && ((stack === 1 && H < 3.15) || (stack === 0 && twoTiers && H <= 2.65));
      const trapH = useMini ? 0.60 : 1.20;
      let py;
      if (stack === 0) {
        py = -H / 2 + trapH / 2 + (useMini && twoTiers && H <= 2.65 ? 0.16 : 0.06);
        cornerBottomTop.set(cInfo.i, py + trapH / 2);
      } else {
        py = H / 2 - trapH / 2 - 0.06;
        const lowerTop = cornerBottomTop.get(cInfo.i);
        if (lowerTop !== undefined && (py - trapH / 2) < lowerTop + 0.02) continue;
      }
      if (blockedCorner(cInfo, py - trapH * 0.5, py + trapH * 0.5)) continue;
      panels.push({
        panelId: `trap_corner_${cInfo.i}_t${stack}`,
        zoneRole: 'trap',
        zoneLabel: `Угловая НЧ-ловушка (Стены #${cInfo.prevIdx + 1}/#${cInfo.nextIdx + 1})`,
        kind: 'basstrap',
        matType: 'basstrap',
        wall: 'corner',
        wallIndex: cInfo.nextIdx,
        prevWallIndex: cInfo.prevIdx,
        nextWallIndex: cInfo.nextIdx,
        cornerAngleDeg: Number((Math.atan2(cInfo.bisZ, cInfo.bisX) * 180 / Math.PI).toFixed(2)),
        cornerPt: [cInfo.cornerPt.x, cInfo.cornerPt.z],
        dirPrev: [cInfo.dirPrev.x, cInfo.dirPrev.z],
        dirNext: [cInfo.dirNext.x, cInfo.dirNext.z],
        center: [cInfo.cx, py, cInfo.cz],
        w: TRAP_LEG,
        h: trapH
      });
    }
  }

  buildManualPanelItems(cfg, geom, openings, panels).forEach(item => panels.push(item));

const wallSpeakerConflict = (wObj, u, v, pw, ph) => {
    const hw = pw * 0.5, hh = ph * 0.5;
    for (let i = 0; i < spkEntries.length; i++) {
      const s = spkEntries[i];
      const spec = DOLBY_SPECS[s.id];
      if (!spec || spec.role === 'height') continue;
      const dPerp = (s.x - wObj.p0.x) * wObj.normal.x + (s.z - wObj.p0.z) * wObj.normal.z;
      if (dPerp < -0.05 || dPerp >= 0.35) continue;
      const su = (s.x - wObj.mid.x) * wObj.tangent.x + (s.z - wObj.mid.z) * wObj.tangent.z;
      const dx = Math.max(0, Math.abs(su - u) - hw);
      const dy = Math.max(0, Math.abs(s.y - v) - hh);
      const clearance = spec.role === 'sub' ? 0.36 : 0.30;
      if (Math.hypot(dx, dy) < clearance) return true;
    }
    return false;
  };

  const collidesPolyWall = (wObj, u, v, pw, ph, depthHint = 0.16) => {
    const hw = pw * 0.5, hh = ph * 0.5;
    if (Math.abs(u) + hw > wObj.length * 0.5 - 0.14) return true;
    if (v - hh < -H / 2 + 0.03 || v + hh > H / 2 - 0.03) return true;
    if (baffleOff > 0) {
      if (wObj.index === (screenWallIndex + 1) % n && (u - hw) < (-wObj.length * 0.5 + baffleOff + 0.03)) return true;
      if (wObj.index === (screenWallIndex - 1 + n) % n && (u + hw) > (wObj.length * 0.5 - baffleOff - 0.03)) return true;
    }
    const checkPts = [u, u - hw, u + hw];
    for (let k = 0; k < checkPts.length; k++) {
      const px = wObj.mid.x + wObj.tangent.x * checkPts[k] + wObj.normal.x * depthHint;
      const pz = wObj.mid.z + wObj.tangent.z * checkPts[k] + wObj.normal.z * depthHint;
      if (!pointInPolygonXZ(px, pz, poly)) return true;
    }
    if (wObj.index === screenWallIndex && !isTransparentScr) {
      if (Math.abs(u - scrU) < (scrW + pw) * 0.5 + 0.04 && Math.abs(v - scrY) < (scrH + ph) * 0.5 + 0.04) return true;
    }
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      if (op.wallIndex !== wObj.index) continue;
      if (Math.abs(op.u - u) < (op.width + pw) * 0.5 + 0.06 && Math.abs(op.v - v) < (op.height + ph) * 0.5 + 0.06) return true;
    }
    if (wallSpeakerConflict(wObj, u, v, pw, ph)) return true;
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (p.kind === 'basstrap') {
        if (Math.abs(v - p.center[1]) >= (hh + p.h * 0.5 + 0.015)) continue;
        const extraBaffle = (baffleOff > 0 && (p.prevWallIndex === screenWallIndex || p.nextWallIndex === screenWallIndex)) ? (baffleOff + 0.02) : 0;
        if (p.nextWallIndex === wObj.index && (u - hw) < (-wObj.length * 0.5 + TRAP_LEG + extraBaffle + 0.04)) return true;
        if (p.prevWallIndex === wObj.index && (u + hw) > (wObj.length * 0.5 - TRAP_LEG - extraBaffle - 0.04)) return true;
        const dx = (wObj.mid.x + wObj.tangent.x * u) - p.center[0];
        const dz = (wObj.mid.z + wObj.tangent.z * u) - p.center[2];
        if (Math.hypot(dx, dz) < 0.34 + hw) return true;
      } else if (p.wallIndex === wObj.index) {
        const delta = sub([wObj.mid.x + wObj.tangent.x * u, v, wObj.mid.z + wObj.tangent.z * u], p.center);
        if (Math.abs(dot(delta, p.uVec)) < (p.w + pw) * 0.5 + 0.018 && Math.abs(delta[1]) < (p.h + ph) * 0.5 + 0.018) return true;
      }
    }
    return false;
  };

  // Геометрические метрики стен: видимость из MLP и дистанция до слушателей
  const distToSeg2D = (px, pz, a, b) => closestPointOnSegmentXZ(px, pz, a, b).dist;
  const isPointVisibleFromMlp = (pt, ignoreWallIdx = -1) =>
    !isSegmentBlockedByWalls(mlpPt, [pt[0], mlpPt[1], pt[2]], walls, ignoreWallIdx);

  const wallMeta = walls.map(wObj => {
    const dotScr = wObj.normal.x * scrWall.normal.x + wObj.normal.z * scrWall.normal.z;
    const minListenerDist = Math.min(...listenerPts.map(lp => distToSeg2D(lp[0], lp[2], wObj.p0, wObj.p1)));
    const projU = Math.max(-wObj.length * 0.45, Math.min(wObj.length * 0.45,
      (mlpPt[0] - wObj.mid.x) * wObj.tangent.x + (mlpPt[2] - wObj.mid.z) * wObj.tangent.z));
    const visPt = [
      wObj.mid.x + wObj.tangent.x * projU + wObj.normal.x * 0.03,
      mlpPt[1],
      wObj.mid.z + wObj.tangent.z * projU + wObj.normal.z * 0.03
    ];
    const visibleFromMlp = isPointVisibleFromMlp(visPt, wObj.index);
    const zoneCenterX = (mlpPt[0] + scrWall.mid.x) * 0.5;
    const zoneCenterZ = (mlpPt[2] + scrWall.mid.z) * 0.5;
    const distToZone = distToSeg2D(zoneCenterX, zoneCenterZ, wObj.p0, wObj.p1);
    return { wObj, dotScr, minListenerDist, visibleFromMlp, distToZone, projU };
  });

  // 2. Реальные ранние отражения (с проверкой окклюзии и без near_wall)
  const wallBounceHits = [];
  const reflectPointAcrossWall = (pt, wObj) => {
    const dx = pt[0] - wObj.p0.x;
    const dz = pt[2] - wObj.p0.z;
    const signedD = dx * wObj.normal.x + dz * wObj.normal.z;
    return [pt[0] - 2 * signedD * wObj.normal.x, pt[1], pt[2] - 2 * signedD * wObj.normal.z];
  };

  const getChannelTier = (cid, seatIdx, wIdx, rearWallIdx) => {
    if (seatIdx === 0) {
      if (cid === 'L' || cid === 'R') return wIdx === rearWallIdx ? 35 : 100;
      if (cid === 'C') return wIdx === rearWallIdx ? 32 : 88;
      if (cid === 'Lw' || cid === 'Rw') return 76;
      if (wIdx === screenWallIndex) return 68;
      if (cid === 'Lss' || cid === 'Rss' || cid === 'Ls' || cid === 'Rs') return 54;
      if (cid === 'Lrs' || cid === 'Rrs') return 46;
      return 28; // height Atmos
    }
    if (cid === 'L' || cid === 'R' || cid === 'C') return 60;
    if (cid === 'Lw' || cid === 'Rw') return 44;
    return 20;
  };

  const rearWallCandidates = wallMeta
    .filter(m => m.wObj.index !== screenWallIndex && m.dotScr <= -0.35)
    .sort((a, b) => (Number(b.visibleFromMlp) - Number(a.visibleFromMlp)) || (a.dotScr - b.dotScr) || (a.minListenerDist - b.minListenerDist));
  const rearWallMeta = rearWallCandidates[0] || wallMeta.slice().sort((a, b) => a.dotScr - b.dotScr)[0];
  const rearWall = rearWallMeta ? rearWallMeta.wObj : walls[Math.floor(n / 2)];
  const rearWallIdx = rearWall ? rearWall.index : -1;

  spkEntries.forEach(s => {
    const spec = DOLBY_SPECS[s.id];
    if (!spec || spec.role === 'sub') return;
    const src = [s.x, s.y, s.z];
    listenerPts.forEach((dst, seatIdx) => {
      const dDirect = Math.max(0.2, dist(src, dst));
      const axisVec = [(dst[0] - src[0]) / dDirect, (dst[1] - src[1]) / dDirect, (dst[2] - src[2]) / dDirect];
      walls.forEach(wObj => {
        const wallAlpha4 = getWallPhysicsForWall(wObj, cfg).alpha[4];
        if (cfg.baffleWall && wObj.index === screenWallIndex) return;
        const dSrc = (src[0] - wObj.p0.x) * wObj.normal.x + (src[2] - wObj.p0.z) * wObj.normal.z;
        const dDst = (dst[0] - wObj.p0.x) * wObj.normal.x + (dst[2] - wObj.p0.z) * wObj.normal.z;
        if (dSrc <= 0 || dDst <= 0) return;
        if (dSrc < NEAR_WALL_DIST) return; // граничное near_wall — панель не тратим

        const mirrored = reflectPointAcrossWall(src, wObj);
        const den = (dst[0] - mirrored[0]) * wObj.normal.x + (dst[2] - mirrored[2]) * wObj.normal.z;
        if (Math.abs(den) < 1e-5) return;
        const num = (wObj.p0.x - mirrored[0]) * wObj.normal.x + (wObj.p0.z - mirrored[2]) * wObj.normal.z;
        const t = num / den;
        if (t <= 0 || t >= 1) return;
        const bx = mirrored[0] + t * (dst[0] - mirrored[0]);
        const by = mirrored[1] + t * (dst[1] - mirrored[1]);
        const bz = mirrored[2] + t * (dst[2] - mirrored[2]);
        if (by <= -H / 2 + 0.04 || by >= H / 2 - 0.04) return;
        const u = (bx - wObj.mid.x) * wObj.tangent.x + (bz - wObj.mid.z) * wObj.tangent.z;
        if (Math.abs(u) > wObj.length * 0.5) return;

        const bounce = [bx, by, bz];
        const dBounce = dist(src, bounce);
        if (dBounce < 0.35) return;
        if (isSegmentBlockedByWalls(src, bounce, walls, wObj.index) || isSegmentBlockedByWalls(bounce, dst, walls, wObj.index)) return;

        const pathLen = dBounce + dist(bounce, dst);
        const delayMs = ((pathLen - dDirect) / C_SOUND) * 1000;
        const rayVec = [(bx - src[0]) / dBounce, (by - src[1]) / dBounce, (bz - src[2]) / dBounce];
        const cosTheta = Math.max(-1, Math.min(1, dot(axisVec, rayVec)));
        const rawDb = 20 * Math.log10(dDirect / pathLen) + 20 * Math.log10(Math.max(0.25, 0.62 + 0.38 * cosTheta)) + 10 * Math.log10(Math.max(0.03, 1 - wallAlpha4));
        const tier = getChannelTier(s.id, seatIdx, wObj.index, rearWallIdx);
        wallBounceHits.push({ wObj, u, v: by, pt: bounce, cid: s.id, seatIdx, tier, rawDb, delayMs });
      });
    });
  });
  wallBounceHits.sort((a, b) => (b.tier - a.tier) || (b.rawDb - a.rawDb));

  // 3. Диффузоры QRD: СТРОГО на расстоянии >= 1.5 м в плане XZ от каждого слушателя
  let placedDiff = 0;
  const rearRowY = cfg.seatingRows === 2 ? Math.min(H / 2 - 0.45, mlpPt[1] + 0.32) : mlpPt[1];
  const isQrdFarEnoughXZ = (cx, cz) =>
    listenerPts.every(lp => Math.hypot(cx - lp[0], cz - lp[2]) >= 1.50);

  const placeQrdGridOnWall = (wObj, centerU, yList, maxToPlace) => {
    let added = 0;
    const cols = Math.min(maxToPlace, Math.max(1, Math.floor((wObj.length - 0.7) / 0.64)));
    const maxU = Math.max(0, wObj.length * 0.5 - 0.44);
    const gridHalfSpan = ((cols - 1) * 0.64) * 0.5;
    const clampedCenterU = gridHalfSpan <= maxU
      ? Math.max(-maxU + gridHalfSpan, Math.min(maxU - gridHalfSpan, centerU))
      : 0;
    for (let r = 0; r < yList.length && added < maxToPlace; r++) {
      const vy = yList[r];
      if (vy - 0.30 < -H / 2 + 0.05 || vy + 0.30 > H / 2 - 0.05) continue;
      for (let c = 0; c < cols && added < maxToPlace; c++) {
        const u = clampedCenterU + (c - (cols - 1) / 2) * 0.64;
        if (Math.abs(u) > maxU) continue;
        const cx = wObj.mid.x + wObj.tangent.x * u + wObj.normal.x * 0.02;
        const cz = wObj.mid.z + wObj.tangent.z * u + wObj.normal.z * 0.02;
        if (!isQrdFarEnoughXZ(cx, cz)) continue;
        if (!collidesPolyWall(wObj, u, vy, 0.60, 0.60, 0.16)) {
          panels.push({
            panelId: `rear_qrd_w${wObj.index}_r${r}_c${c}`,
            zoneRole: 'rear_qrd',
            zoneLabel: `Тыловой диффузор QRD (Стена #${wObj.index + 1})`,
            kind: 'diffuser',
            matType: 'diffuser',
            wall: `wall_${wObj.index}`,
            wallIndex: wObj.index,
            center: [cx, vy, cz],
            uVec: [wObj.tangent.x, 0, wObj.tangent.z],
            vVec: [0, 1, 0],
            normal: [wObj.normal.x, 0, wObj.normal.z],
            w: 0.60,
            h: 0.60
          });
          added++;
        }
      }
    }
    return added;
  };

  if (diffusers > 0) {
    const qrdWallOrder = wallMeta
      .filter(m => m.wObj.index !== screenWallIndex && m.minListenerDist >= 1.50)
      .sort((a, b) => (Number(b.visibleFromMlp) - Number(a.visibleFromMlp)) || (a.dotScr - b.dotScr) || (a.distToZone - b.distToZone));

    for (let i = 0; i < qrdWallOrder.length && placedDiff < diffusers; i++) {
      const m = qrdWallOrder[i];
      const rw = m.wObj;
      const cols = Math.min(diffusers - placedDiff, Math.max(1, Math.floor((rw.length - 0.7) / 0.64)));
      const rows = Math.ceil((diffusers - placedDiff) / cols);
      const baseY = Math.max(-H / 2 + 0.55, Math.min(H / 2 - 0.55, mlpPt[1] + 0.2));
      const yList = [];
      for (let r = 0; r < rows; r++) yList.push(baseY + (r - (rows - 1) / 2) * 0.64);
      placedDiff += placeQrdGridOnWall(rw, m.projU, yList, diffusers - placedDiff);
    }
  }

  // 4. Стеновые поглотители: сначала реальные непокрытые отражения, добор — только в последнюю очередь
  let placedWall = 0;
  const WALL_FMTS = [{ w: 0.60, h: 1.20 }];
  if (sizePrefs.wallHoriz !== false) WALL_FMTS.push({ w: 1.20, h: 0.60 });
  if (sizePrefs.wallMini !== false) WALL_FMTS.push({ w: 0.60, h: 0.60 });

  const tryPlaceOnWall = (wObj, targetU, targetV, requireCover = false, zoneMeta = {}) => {
    if (placedWall >= wallPanels) return false;
    const wKey = `wall_${wObj.index}`;
    const uncoveredOnWall = wallBounceHits.filter(h =>
      h.wObj.index === wObj.index && !checkPanelHit(h.pt, wKey, panels, 0.04)
    );

    for (let f = 0; f < WALL_FMTS.length; f++) {
      const { w: pw, h: ph } = WALL_FMTS[f];
      const hw = pw * 0.5, hh = ph * 0.5;
      const duList = [0, 0.16, -0.16, 0.32, -0.32, 0.48, -0.48];
      const dvList = [0, 0.14, -0.14, 0.28, -0.28, 0.42, -0.42, 0.54, -0.54];
      let best = null;
      let bestScore = -Infinity;

      for (let oi = 0; oi < duList.length; oi++) {
        const u = targetU + duList[oi];
        for (let vi = 0; vi < dvList.length; vi++) {
          const v = Math.max(-H / 2 + hh + 0.05, Math.min(H / 2 - hh - 0.05, targetV + dvList[vi]));
          if (collidesPolyWall(wObj, u, v, pw, ph, 0.12)) continue;
          const coversTarget = Math.abs(u - targetU) <= hw + 0.015 && Math.abs(v - targetV) <= hh + 0.015;
          if (requireCover && !coversTarget) continue;
          let hitCount = 0;
          for (let k = 0; k < uncoveredOnWall.length; k++) {
            if (Math.abs(uncoveredOnWall[k].u - u) <= hw + 0.02 && Math.abs(uncoveredOnWall[k].v - v) <= hh + 0.02) {
              hitCount++;
            }
          }
          const score = (coversTarget ? 100 : 0) + hitCount * 12 - Math.hypot(u - targetU, v - targetV) * 0.6;
          if (score > bestScore) {
            bestScore = score;
            best = { u, v, pw, ph };
          }
        }
      }

      if (best) {
        panels.push({
          panelId: zoneMeta.panelId,
          zoneRole: zoneMeta.zoneRole || 'reflection',
          zoneLabel: zoneMeta.zoneLabel,
          isPrimaryRefl: Boolean(zoneMeta.isPrimaryRefl),
          kind: 'wall',
          matType: wallType,
          wall: wKey,
          wallIndex: wObj.index,
          center: [
            wObj.mid.x + wObj.tangent.x * best.u + wObj.normal.x * 0.003,
            best.v,
            wObj.mid.z + wObj.tangent.z * best.u + wObj.normal.z * 0.003
          ],
          uVec: [wObj.tangent.x, 0, wObj.tangent.z],
          vVec: [0, 1, 0],
          normal: [wObj.normal.x, 0, wObj.normal.z],
          w: best.pw,
          h: best.ph
        });
        placedWall++;
        return true;
      }
    }
    return false;
  };

  // Шаг 4А: закрытие всех реальных ранних отражений (сначала строго с накрытием точки отражения)
  for (let i = 0; i < wallBounceHits.length && placedWall < wallPanels; i++) {
    const h = wallBounceHits[i];
    if (!checkPanelHit(h.pt, `wall_${h.wObj.index}`, panels, 0.04)) {
      const meta = {
        panelId: `wall_${h.wObj.index}_refl_${h.cid}_s${h.seatIdx}`,
        zoneRole: h.wObj.index === screenWallIndex ? 'sbir' : 'reflection',
        isPrimaryRefl: h.tier >= 75
      };
      if (!tryPlaceOnWall(h.wObj, h.u, h.v, true, meta)) {
        tryPlaceOnWall(h.wObj, h.u, h.v, false, meta);
      }
    }
  }

  // Шаг 4Б: SBIR на экранной стене за L/R/C (если нет Baffle Wall и АС отодвинуты >= 0.40 м от стены)
  if (!cfg.baffleWall && placedWall < wallPanels) {
    ['L', 'R', 'C'].forEach(cid => {
      if (placedWall >= wallPanels) return;
      const s = spkMap[cid];
      if (!s) return;
      const dWall = (s.x - scrWall.p0.x) * scrWall.normal.x + (s.z - scrWall.p0.z) * scrWall.normal.z;
      if (dWall < NEAR_WALL_DIST || dWall > 1.85) return;
      const su = (s.x - scrWall.mid.x) * scrWall.tangent.x + (s.z - scrWall.mid.z) * scrWall.tangent.z;
      tryPlaceOnWall(scrWall, su, s.y, false, {
        panelId: `wall_${scrWall.index}_sbir_${cid}`,
        zoneRole: 'sbir',
        isPrimaryRefl: true
      });
    });
  }

  // Шаг 4В: поглотитель за головами слушателей на близком тылу (< 1.8 м)
  if (rearWallMeta && rearWallMeta.minListenerDist < 1.80 && placedWall < wallPanels) {
    [0, -0.68, 0.68].forEach((du, idx) => {
      if (placedWall < wallPanels) {
        tryPlaceOnWall(rearWallMeta.wObj, rearWallMeta.projU + du, rearRowY, false, {
          panelId: `wall_${rearWallMeta.wObj.index}_rear_${idx}`,
          zoneRole: 'rear_abs',
          isPrimaryRefl: true
        });
      }
    });
  }

  // Шаг 4Г: остаточный добор — сначала видимые из MLP стены кинозала, и только потом скрытая ниша
  const wallFillOrder = wallMeta
    .filter(m => !(cfg.baffleWall && m.wObj.index === screenWallIndex))
    .sort((a, b) => (Number(b.visibleFromMlp) - Number(a.visibleFromMlp)) || (a.distToZone - b.distToZone));

  for (let pass = 0; pass < 3 && placedWall < wallPanels; pass++) {
    for (let wi = 0; wi < wallFillOrder.length && placedWall < wallPanels; wi++) {
      const m = wallFillOrder[wi];
      const wObj = m.wObj;
      const steps = Math.max(1, Math.floor((wObj.length - 0.6) / 0.85));
      // Сортируем слоты вдоль стены по близости к проекции MLP/зоне прослушивания
      const uSlots = [];
      for (let s = 0; s < steps; s++) {
        uSlots.push((s - (steps - 1) / 2) * 0.82);
      }
      uSlots.sort((ua, ub) => Math.abs(ua - m.projU) - Math.abs(ub - m.projU));
      const vLvl = pass === 0 ? mlpPt[1] : (pass === 1 ? Math.min(H / 2 - 0.45, mlpPt[1] + 0.55) : Math.max(-H / 2 + 0.45, mlpPt[1] - 0.45));
      for (let s = 0; s < uSlots.length && placedWall < wallPanels; s++) {
        tryPlaceOnWall(wObj, uSlots[s], vLvl, false, {
          panelId: `wall_${wObj.index}_fill_p${pass}_s${s}`,
          zoneRole: wObj.index === screenWallIndex ? 'sbir' : 'fill',
          isPrimaryRefl: false
        });
      }
    }
  }

  // 5. Потолочные облака: сначала ранние отражения, обходя корпуса height-колонок
  let placedClouds = 0;
  const heightSpks = spkEntries.filter(s => DOLBY_SPECS[s.id]?.role === 'height');
  const prioMode = cfg.panelPriority || state.panelPriority || 'walls';
  const collidesPolyCeiling = (cx, cz, cw, ch) => {
    const hw = cw * 0.5, hh = ch * 0.5;
    const pad = prioMode === 'ceiling' ? 0.06 : 0.19;
    const checkPts = [
      [cx - hw - pad, cz - hh - pad], [cx + hw + pad, cz - hh - pad],
      [cx + hw + pad, cz + hh + pad], [cx - hw - pad, cz + hh + pad],
      [cx, cz - hh - pad], [cx, cz + hh + pad],
      [cx - hw - pad, cz], [cx + hw + pad, cz],
      [cx, cz]
    ];
    for (let k = 0; k < checkPts.length; k++) {
      if (!pointInPolygonXZ(checkPts[k][0], checkPts[k][1], poly)) return true;
    }
    for (let i = 0; i < heightSpks.length; i++) {
      const hs = heightSpks[i];
      const dx = Math.max(0, Math.abs(hs.x - cx) - hw);
      const dz = Math.max(0, Math.abs(hs.z - cz) - hh);
      if (Math.hypot(dx, dz) < 0.45) return true;
    }
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (p.wall === 'ceiling') {
        if (Math.abs(p.center[0] - cx) < (p.w + cw) * 0.5 + 0.018 && Math.abs(p.center[2] - cz) < (p.h + ch) * 0.5 + 0.018) {
          return true;
        }
      } else if (p.kind === 'basstrap' && p.center[1] + p.h * 0.5 > H / 2 - 0.30) {
        if (Math.hypot(p.center[0] - cx, p.center[2] - cz) < Math.hypot(hw, hh) + 0.36) return true;
      } else if (prioMode !== 'ceiling' && p.center[1] + p.h * 0.5 > H / 2 - 0.30) {
        const wObj = Number.isInteger(p.wallIndex) ? walls[p.wallIndex] : null;
        if (wObj) {
          const dWall = (cx - wObj.p0.x) * wObj.normal.x + (cz - wObj.p0.z) * wObj.normal.z;
          const uCloud = (cx - p.center[0]) * wObj.tangent.x + (cz - p.center[2]) * wObj.tangent.z;
          const pDepth = p.kind === 'diffuser' ? 0.16 : 0.13;
          const cloudSpanAlong = Math.abs(wObj.tangent.x) * hw + Math.abs(wObj.tangent.z) * hh;
          const cloudSpanPerp = Math.abs(wObj.normal.x) * hw + Math.abs(wObj.normal.z) * hh;
          if (dWall < cloudSpanPerp + pDepth + 0.02 && Math.abs(uCloud) < p.w * 0.5 + cloudSpanAlong + 0.02) {
            return true;
          }
        }
      }
    }
    return false;
  };

  if (clouds > 0) {
    const placedCloudsList = [];
    const CLOUD_TIERS = [[{ w: 1.20, h: 1.20 }]];
    if (sizePrefs.cloudCompact !== false) {
      CLOUD_TIERS.push([{ w: 1.20, h: 0.60 }, { w: 0.60, h: 1.20 }]);
      CLOUD_TIERS.push([{ w: 0.60, h: 0.60 }]);
    }

    const tryPlacePolyCloud = (tx, tz, requireCover = false, zoneMeta = {}) => {
      if (placedClouds >= clouds) return false;
      if (checkPanelHit([tx, H / 2, tz], 'ceiling', placedCloudsList, 0.04)) return false;

      for (let tIdx = 0; tIdx < CLOUD_TIERS.length; tIdx++) {
        const tier = CLOUD_TIERS[tIdx];
        let best = null;
        let bestDist = Infinity;

        tier.forEach(({ w: cw, h: ch }) => {
          const hw = cw * 0.5, hh = ch * 0.5;
          const cands = [[tx, tz]];
          [0.16, 0.32, 0.48, 0.64].forEach(d => {
            cands.push([tx, tz + d], [tx, tz - d], [tx + d, tz], [tx - d, tz]);
          });
          heightSpks.forEach(hs => {
            const offX = hw + 0.455, offZ = hh + 0.455;
            [hs.x - offX, hs.x + offX].forEach(nx => { if (Math.abs(nx - tx) <= hw + 0.15) cands.push([nx, tz]); });
            [hs.z - offZ, hs.z + offZ].forEach(nz => { if (Math.abs(nz - tz) <= hh + 0.15) cands.push([tx, nz]); });
          });

          cands.forEach(([nx, nz]) => {
            if (collidesPolyCeiling(nx, nz, cw, ch)) return;
            const covers = Math.abs(nx - tx) <= hw + 0.04 && Math.abs(nz - tz) <= hh + 0.04;
            if (requireCover && !covers) return;
            const dShift = Math.hypot(nx - tx, nz - tz);
            if (dShift < bestDist) {
              bestDist = dShift;
              best = { nx, nz, cw, ch };
            }
          });
        });

        if (best) {
          const obj = {
            panelId: zoneMeta.panelId || `cloud_${placedClouds}`,
            zoneRole: 'cloud',
            isPrimaryRefl: Boolean(zoneMeta.isPrimaryRefl),
            kind: 'cloud',
            matType: 'cloud',
            wall: 'ceiling',
            center: [best.nx, H / 2 - 0.18, best.nz],
            uVec: [1, 0, 0],
            vVec: [0, 0, 1],
            normal: [0, -1, 0],
            w: best.cw,
            h: best.ch
          };
          panels.push(obj);
          placedCloudsList.push(obj);
          placedClouds++;
          return true;
        }
      }
      return false;
    };

    // 5А: сначала закрываем реальные потолочные отражения (от L/R/C -> сурраунды)
    const ceilOrder = ['L', 'R', 'C', 'Lw', 'Rw', 'Lss', 'Rss', 'Ls', 'Rs', 'Lrs', 'Rrs'];
    for (let sIdx = 0; sIdx < listenerPts.length && placedClouds < clouds; sIdx++) {
      const dst = listenerPts[sIdx];
      for (let ci = 0; ci < ceilOrder.length && placedClouds < clouds; ci++) {
        const s = spkMap[ceilOrder[ci]];
        if (!s) continue;
        const src = [s.x, s.y, s.z];
        const bounce = computeImageBounce(src, dst, 1, H / 2);
        if (!bounce) continue;
        if (!pointInPolygonXZ(bounce[0], bounce[2], poly)) continue;
        if (isSegmentBlockedByWalls(src, bounce, walls) || isSegmentBlockedByWalls(bounce, dst, walls)) continue;
        tryPlacePolyCloud(bounce[0], bounce[2], true, {
          panelId: `cloud_refl_${s.id}_s${sIdx}`,
          isPrimaryRefl: sIdx === 0 && ['L', 'R', 'C'].includes(s.id)
        });
      }
    }

    // 5Б: остаточный добор — сортировка по видимости из MLP и близости к центру зоны кинотеатра
    if (placedClouds < clouds) {
      const zoneX = (mlpPt[0] + scrWall.mid.x) * 0.5;
      const zoneZ = (mlpPt[2] + scrWall.mid.z) * 0.5;
      const gridCandidates = [];
      const step = 1.26;
      for (let x = geom.bounds.minX + 0.72; x <= geom.bounds.maxX - 0.72; x += step) {
        for (let z = geom.bounds.minZ + 0.72; z <= geom.bounds.maxZ - 0.72; z += step) {
          if (!pointInPolygonXZ(x, z, poly)) continue;
          const visible = isPointVisibleFromMlp([x, mlpPt[1], z]);
          const distZone = Math.hypot(x - zoneX, z - zoneZ);
          gridCandidates.push({ x, z, visible, distZone });
        }
      }
      gridCandidates.sort((a, b) => (Number(b.visible) - Number(a.visible)) || (a.distZone - b.distZone));
      for (let i = 0; i < gridCandidates.length && placedClouds < clouds; i++) {
        tryPlacePolyCloud(gridCandidates[i].x, gridCandidates[i].z, false, {
          panelId: `cloud_fill_${i}`,
          isPrimaryRefl: false
        });
      }
    }
  }

  // 6. Поздние рассеиватели: СТРОГО на расстоянии >= 1.5 м по горизонтали XZ от всех мест прослушивания
  let placedLate = 0;
  if (lateDiffusers > 0) {
    const isFarFromEars = pt => listenerPts.every(lp => Math.hypot(pt[0] - lp[0], pt[2] - lp[2]) >= 1.50);
    const lateHits = wallBounceHits
      .filter(h => h.wObj.index !== screenWallIndex && h.delayMs >= 12 && h.delayMs <= 40 && isFarFromEars(h.pt))
      .sort((a, b) => b.rawDb - a.rawDb);

    const tryPlaceLateOnWall = (wObj, targetU, targetV) => {
      if (placedLate >= lateDiffusers) return false;
      const wKey = `wall_${wObj.index}`;
      if (checkPanelHit([wObj.mid.x + wObj.tangent.x * targetU, targetV, wObj.mid.z + wObj.tangent.z * targetU], wKey, panels, 0.04)) return false;
      const offsets = [0, 0.24, -0.24, 0.44, -0.44];
      for (let o = 0; o < offsets.length; o++) {
        const u = targetU + offsets[o];
        let vy = Math.max(-H / 2 + 0.55, Math.min(H / 2 - 0.55, targetV));
        const cx = wObj.mid.x + wObj.tangent.x * u + wObj.normal.x * 0.02;
        const cz = wObj.mid.z + wObj.tangent.z * u + wObj.normal.z * 0.02;
        const hitsCeilingCloud = vy + 0.30 > H / 2 - 0.28 && panels.some(c => {
          if (c.wall !== 'ceiling') return false;
          const dWall = (c.center[0] - wObj.p0.x) * wObj.normal.x + (c.center[2] - wObj.p0.z) * wObj.normal.z;
          const uDiff = (c.center[0] - cx) * wObj.tangent.x + (c.center[2] - cz) * wObj.tangent.z;
          const cAlong = Math.abs(wObj.tangent.x) * c.w * 0.5 + Math.abs(wObj.tangent.z) * c.h * 0.5;
          const cPerp = Math.abs(wObj.normal.x) * c.w * 0.5 + Math.abs(wObj.normal.z) * c.h * 0.5;
          return dWall < cPerp + 0.18 && Math.abs(uDiff) < 0.30 + cAlong + 0.018;
        });
        if (hitsCeilingCloud) vy = Math.max(-H / 2 + 0.55, H / 2 - 0.58);
        if (isFarFromEars([cx, vy, cz]) && !collidesPolyWall(wObj, u, vy, 0.60, 0.60, 0.16)) {
          panels.push({
            panelId: `late_diff_w${wObj.index}_${placedLate}`,
            zoneRole: 'late_diff',
            kind: 'diffuser',
            matType: 'diffuser',
            lateRole: true,
            wall: wKey,
            wallIndex: wObj.index,
            center: [cx, vy, cz],
            uVec: [wObj.tangent.x, 0, wObj.tangent.z],
            vVec: [0, 1, 0],
            normal: [wObj.normal.x, 0, wObj.normal.z],
            w: 0.60,
            h: 0.60
          });
          placedLate++;
          return true;
        }
      }
      return false;
    };

    for (let i = 0; i < lateHits.length && placedLate < lateDiffusers; i++) {
      tryPlaceLateOnWall(lateHits[i].wObj, lateHits[i].u, lateHits[i].v);
    }

    const lateFillOrder = wallMeta
      .filter(m => m.wObj.index !== screenWallIndex && m.minListenerDist >= 1.5)
      .sort((a, b) => (Number(b.visibleFromMlp) - Number(a.visibleFromMlp)) || (a.dotScr - b.dotScr) || (a.distToZone - b.distToZone));

    for (let wi = 0; wi < lateFillOrder.length && placedLate < lateDiffusers; wi++) {
      const wObj = lateFillOrder[wi].wObj;
      const steps = Math.max(1, Math.floor((wObj.length - 0.7) / 0.68));
      const vy = Math.max(-H / 2 + 0.55, Math.min(H / 2 - 0.55, mlpPt[1] + 0.25));
      for (let s = 0; s < steps && placedLate < lateDiffusers; s++) {
        const u = (s - (steps - 1) / 2) * 0.66;
        tryPlaceLateOnWall(wObj, u, vy);
      }
    }
  }

  // Пост-согласование стеновых панелей и облаков при приоритете «Потолок↑»
  if (prioMode === 'ceiling') {
    const cloudList = panels.filter(p => p.wall === 'ceiling');
    panels.forEach(p => {
      if (p.wall === 'ceiling' || p.kind === 'basstrap') return;
      const topY = p.center[1] + p.h * 0.5;
      if (topY <= H / 2 - 0.25) return;
      const wObj = Number.isInteger(p.wallIndex) ? walls[p.wallIndex] : null;
      if (!wObj) return;
      const pDepth = p.kind === 'diffuser' ? 0.16 : 0.13;
      const hitsCloud = cloudList.some(c => {
        const dWall = (c.center[0] - wObj.p0.x) * wObj.normal.x + (c.center[2] - wObj.p0.z) * wObj.normal.z;
        const uDiff = (c.center[0] - p.center[0]) * wObj.tangent.x + (c.center[2] - p.center[2]) * wObj.tangent.z;
        const cAlong = Math.abs(wObj.tangent.x) * c.w * 0.5 + Math.abs(wObj.tangent.z) * c.h * 0.5;
        const cPerp = Math.abs(wObj.normal.x) * c.w * 0.5 + Math.abs(wObj.normal.z) * c.h * 0.5;
        return dWall < cPerp + pDepth + 0.02 && Math.abs(uDiff) < p.w * 0.5 + cAlong + 0.02;
      });
      if (hitsCloud) {
        const shiftDown = topY - (H / 2 - 0.26);
        const minCenterY = -H / 2 + p.h * 0.5 + 0.03;
        const uCur = (p.center[0] - wObj.mid.x) * wObj.tangent.x + (p.center[2] - wObj.mid.z) * wObj.tangent.z;
        const nextY = p.center[1] - shiftDown;
        const hw = p.w * 0.5, hh = p.h * 0.5;
        const hitsOtherPanelBelow = panels.some(other => {
          if (other === p) return false;
          if (other.kind === 'basstrap') {
            if (Math.abs(nextY - other.center[1]) >= hh + other.h * 0.5 + 0.018) return false;
            const extraBaffle = (baffleOff > 0 && (other.prevWallIndex === screenWallIndex || other.nextWallIndex === screenWallIndex)) ? (baffleOff + 0.02) : 0;
            if (other.nextWallIndex === wObj.index && (uCur - hw) < (-wObj.length * 0.5 + TRAP_LEG + extraBaffle + 0.04)) return true;
            if (other.prevWallIndex === wObj.index && (uCur + hw) > (wObj.length * 0.5 - TRAP_LEG - extraBaffle - 0.04)) return true;
            return Math.hypot(p.center[0] - other.center[0], p.center[2] - other.center[2]) < 0.34 + hw;
          }
          if (other.wallIndex !== wObj.index) return false;
          const ou = (other.center[0] - wObj.mid.x) * wObj.tangent.x + (other.center[2] - wObj.mid.z) * wObj.tangent.z;
          return Math.abs(ou - uCur) < (other.w + p.w) * 0.5 + 0.018 && Math.abs(other.center[1] - nextY) < (other.h + p.h) * 0.5 + 0.018;
        });
        const blockedBelow =
          hitsOtherPanelBelow ||
          (wObj.index === screenWallIndex && !isTransparentScr && Math.abs(uCur - scrU) < (scrW + p.w) * 0.5 + 0.04 && Math.abs(nextY - scrY) < (scrH + p.h) * 0.5 + 0.04) ||
          openings.some(op => op.wallIndex === wObj.index && Math.abs(op.u - uCur) < (op.width + p.w) * 0.5 + 0.06 && Math.abs(op.v - nextY) < (op.height + p.h) * 0.5 + 0.06) ||
          wallSpeakerConflict(wObj, uCur, nextY, p.w, p.h);

        if (!blockedBelow && nextY >= minCenterY) {
          p.center[1] = Number(nextY.toFixed(4));
        } else {
          const maxTop = H / 2 - 0.26;
          const newH = Math.max(0.24, maxTop - (p.center[1] - p.h * 0.5));
          p.center[1] = Number(((p.center[1] - p.h * 0.5) + newH * 0.5).toFixed(4));
          p.h = Number(newH.toFixed(4));
        }
      }
    });
  }

  const finalized = finalizePanelModelsAndOverrides(panels, cfg).filter(p => !p.hidden);
  return syncAutoPanelModelsAfterCollision(finalized, cfg);
}

function build3DPanelLayout(cfg) {
  if (cfg.roomShapeMode === 'polygon' && Array.isArray(cfg.polygon) && cfg.polygon.length >= 3) {
    return buildPolygon3DPanelLayout(cfg);
  }
  const { L, W, H, wallBase, wallType, wallPanels, lateDiffusers = 0, clouds, traps, diffusers } = cfg;
  const panels = [];
  const openings = normalizeOpenings(cfg);
  const mlpObj = cfg.mlp || state.mlp;
  const spkMap = cfg.speakers || state.speakers;
  const spkEntries = Object.values(spkMap);
  const mlpPt = [mlpObj.x, mlpObj.y, mlpObj.z];
  const listenerPts = getListenerPoints(cfg, mlpPt);
  const wAlpha4 = getCombinedWallProps(cfg.structureMaterial || wallBase, cfg.finishMaterial || 'paint').alpha[4];
  const cAlpha4 = 0.05;

  const baffleOff = cfg.baffleWall ? 0.17 : 0;

  const isCornerBlockedByOpening = (cIdx, yBot, yTop) => {
    const isFront = cIdx < 2;
    const isLeft = (cIdx % 2) === 0;
    const endWall = isFront ? 'front' : 'rear';
    const sideWall = isLeft ? 'left' : 'right';
    const trapSpan = 0.47;
    const frontShift = isFront ? baffleOff : 0;
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      if (op.vMax <= yBot + 0.02 || op.vMin >= yTop - 0.02) continue;
      if (op.wall === sideWall) {
        const xMin = op.center[0] - op.width * 0.5;
        const xMax = op.center[0] + op.width * 0.5;
        const hitU = isFront ? (xMin < -L / 2 + frontShift + trapSpan) : (xMax > L / 2 - trapSpan);
        if (hitU) return true;
      } else if (op.wall === endWall) {
        const zMin = op.center[2] - op.width * 0.5;
        const zMax = op.center[2] + op.width * 0.5;
        const hitU = isLeft ? (zMin < -W / 2 + trapSpan) : (zMax > W / 2 - trapSpan);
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
    [-L / 2 + baffleOff + 0.24, -W / 2 + 0.24], [-L / 2 + baffleOff + 0.24, W / 2 - 0.24],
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
    panels.push({ panelId: `trap_corner_${cIdx}_t${stack}`, zoneRole: 'trap', kind: 'basstrap', matType: 'basstrap', wall: 'corner', center: [corners[cIdx][0], py, corners[cIdx][1]], w: 0.44, h: trapH });
  }

  buildManualPanelItems(cfg, getActiveRoomGeometry(cfg), openings, panels).forEach(item => panels.push(item));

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
  const uvToCenter = (wall, u, v, offset = 0.003) => {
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
      mNeg = baffleOff + (hasTrapAt(true,  isLeft, cv, halfH) ? (0.46 + halfW) : (halfW + 0.04));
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
      const [opU, opV] = wallToUV(wall, op.center);
      if (Math.abs(opU - u) < (op.width + w) * 0.5 + 0.06 && Math.abs(opV - v) < (op.height + h) * 0.5 + 0.06) {
        return true;
      }
    }
    if (wallSpeakerConflict(wall, u, v, w, h)) return true;
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (p.wall !== wall) continue;
      const [pu, pv] = wallToUV(wall, p.center);
      if (Math.abs(pu - u) < (p.w + w) * 0.5 + 0.018 && Math.abs(pv - v) < (p.h + h) * 0.5 + 0.018) return true;
    }
    return false;
  };

  const prioMode = cfg.panelPriority || state.panelPriority || 'walls';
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
        if (Math.abs(p.center[0] - cx) < (p.w + w) * 0.5 + 0.018 && Math.abs(p.center[2] - cz) < (p.h + h) * 0.5 + 0.018) return true;
      } else if (p.kind === 'basstrap' && p.center[1] + p.h * 0.5 > H / 2 - 0.30) {
        const inFront = p.center[0] < 0, inLeft = p.center[2] < 0;
        const xLim = inFront ? (-L / 2 + baffleOff + 0.48) : (L / 2 - 0.48);
        const zLim = inLeft ? (-W / 2 + 0.48) : (W / 2 - 0.48);
        if ((inFront ? (cx - hw < xLim) : (cx + hw > xLim)) && (inLeft ? (cz - hh < zLim) : (cz + hh > zLim))) return true;
      } else if (prioMode !== 'ceiling' && p.center[1] + p.h * 0.5 > H / 2 - 0.30) {
        const wallDepthHint = p.kind === 'diffuser' ? 0.16 : 0.14;
        if (p.wall === 'left' && cz - hh < -W / 2 + wallDepthHint + 0.02 && Math.abs(p.center[0] - cx) < p.w * 0.5 + hw + 0.018) return true;
        if (p.wall === 'right' && cz + hh > W / 2 - wallDepthHint - 0.02 && Math.abs(p.center[0] - cx) < p.w * 0.5 + hw + 0.018) return true;
        if (p.wall === 'front' && cx - hw < -L / 2 + baffleOff + wallDepthHint + 0.02 && Math.abs(p.center[2] - cz) < p.w * 0.5 + hh + 0.018) return true;
        if (p.wall === 'rear' && cx + hw > L / 2 - wallDepthHint - 0.02 && Math.abs(p.center[2] - cz) < p.w * 0.5 + hh + 0.018) return true;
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
      const yCandidates = [];
      for (let r = 0; r < rows; r++) {
        yCandidates.push(Math.max(-H / 2 + 0.36, Math.min(H / 2 - 0.36, baseY + (r - (rows - 1) / 2) * 0.64)));
      }
      // Дополнительные уровни по высоте, если часть столбцов перекрыта дверью/окном
      yCandidates.push(Math.min(H / 2 - 0.36, baseY + 0.64), Math.max(-H / 2 + 0.36, baseY - 0.64));

      for (let r = 0; r < yCandidates.length && placedDiff < diffusers; r++) {
        const dy = yCandidates[r];
        if (rearTooClose && Math.abs(dy - rearRowY) < 0.55) continue;
        const mL = hasTrapAt(false, true, dy, 0.30) ? 0.76 : 0.34;
        const mR = hasTrapAt(false, false, dy, 0.30) ? 0.76 : 0.34;
        const rowMaxCols = Math.max(1, Math.floor((W - mL - mR) / 0.64) + 1);
        const rowCount = Math.min(cols, rowMaxCols, diffusers - placedDiff);
        const spanZ = (rowCount - 1) * 0.64;
        const minZ = -W / 2 + mL;
        const maxZ = W / 2 - mR;
        const minBaseZ = minZ + spanZ * 0.5;
        const maxBaseZ = maxZ - spanZ * 0.5;
        const baseZ = minBaseZ <= maxBaseZ ? Math.max(minBaseZ, Math.min(maxBaseZ, rearCenterZ)) : (minZ + maxZ) * 0.5;

        const zSlots = [];
        for (let c = 0; c < rowCount; c++) {
          zSlots.push(Math.max(minZ, Math.min(maxZ, baseZ + (c - (rowCount - 1) / 2) * 0.64)));
        }
        // Свободные слоты на всей ширине тыльной стены (для обхода дверей/окон)
        for (let z = minZ; z <= maxZ + 1e-4; z += 0.64) {
          if (!zSlots.some(ez => Math.abs(ez - z) < 0.32)) zSlots.push(z);
        }

        let rowAdded = 0;
        for (let c = 0; c < zSlots.length && rowAdded < rowCount && placedDiff < diffusers; c++) {
          const dz = zSlots[c];
          const farFromListeners = listenerPts.every(
            lp => Math.hypot((L / 2 - 0.003) - lp[0], dy - lp[1], dz - lp[2]) >= 1.50
          );
          if (farFromListeners && !collidesWall('rear', dz, dy, 0.60, 0.60)) {
            panels.push({ panelId: `rear_qrd_r${r}_c${c}`, zoneRole: 'rear_qrd', zoneLabel: 'Тыловой диффузор QRD', kind: 'diffuser', matType: 'diffuser', wall: 'rear', center: [L / 2 - 0.003, dy, dz], uVec: [0, 0, 1], vVec: [0, 1, 0], w: 0.60, h: 0.60 });
            placedDiff++;
            rowAdded++;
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
    const addWallPanel = (wall, u, v, w = 0.60, h = 1.20, zoneMeta = {}) => {
      const uVec = (wall === 'left' || wall === 'right') ? [1, 0, 0] : [0, 0, 1];
      const obj = {
        panelId: zoneMeta.panelId,
        zoneRole: zoneMeta.zoneRole || 'reflection',
        zoneLabel: zoneMeta.zoneLabel,
        isPrimaryRefl: Boolean(zoneMeta.isPrimaryRefl),
        kind: 'wall', matType: wallType, wall,
        center: uvToCenter(wall, u, v), uVec, vVec: [0, 1, 0], w, h
      };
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
                groups.push({ type: 'single', seatIdx: k, rawDb: Math.max(hA.rawDb, hB.rawDb), items: [{ cid: `${cA}_${cB}`, seatIdx: k, wall: wA, pt: [(hA.pt[0] + hB.pt[0]) * 0.5, (hA.pt[1] + hB.pt[1]) * 0.5, (hA.pt[2] + hB.pt[2]) * 0.5] }] });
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
    const mkGroupMeta = (it, zoneMeta, idxFallback) => ({
      panelId: `wall_${it.wall}_${zoneMeta.zoneRole || 'refl'}_${it.cid || idxFallback}_s${it.seatIdx ?? 0}`,
      zoneRole: zoneMeta.zoneRole || 'reflection',
      isPrimaryRefl: Boolean(zoneMeta.isPrimaryRefl)
    });
    const executeWallGroups = (groups, zoneMeta = {}) => {
      for (let i = 0; i < groups.length && placedWallSet.length < wallPanels; i++) {
        const g = groups[i];
        const rem = wallPanels - placedWallSet.length;
        if (g.type === 'pair') {
          if (rem < 2) { deferredPairs.push({ ...g, _zoneMeta: zoneMeta }); continue; }
          const rA = resolveWallPlacement(g.items[0].wall, g.items[0].pt);
          if (!rA) {
            if (Math.abs(mlpPt[2]) >= 0.12) {
              const rBOnly = resolveWallPlacement(g.items[1].wall, g.items[1].pt);
              if (rBOnly) addWallPanel(rBOnly.wall, rBOnly.u, rBOnly.v, rBOnly.w, rBOnly.h, mkGroupMeta(g.items[1], zoneMeta, i));
            }
            continue;
          }
          addWallPanel(rA.wall, rA.u, rA.v, rA.w, rA.h, mkGroupMeta(g.items[0], zoneMeta, i));
          const rB = resolveWallPlacement(g.items[1].wall, g.items[1].pt);
          if (rB) addWallPanel(rB.wall, rB.u, rB.v, rB.w, rB.h, mkGroupMeta(g.items[1], zoneMeta, i));
          else if (Math.abs(mlpPt[2]) < 0.12) { panels.pop(); placedWallSet.pop(); deferredPairs.push({ ...g, _zoneMeta: zoneMeta }); }
        } else {
          const r = resolveWallPlacement(g.items[0].wall, g.items[0].pt);
          if (r) addWallPanel(r.wall, r.u, r.v, r.w, r.h, mkGroupMeta(g.items[0], zoneMeta, i));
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
      addWallPanel(rA.wall, rA.u, rA.v, rA.w, rA.h, { panelId: `wall_front_sbir_${cA}`, zoneRole: 'sbir', isPrimaryRefl: true });
      const rB = tryResolve(sB);
      if (rB) addWallPanel(rB.wall, rB.u, rB.v, rB.w, rB.h, { panelId: `wall_front_sbir_${cB}`, zoneRole: 'sbir', isPrimaryRefl: true });
      else { panels.pop(); placedWallSet.pop(); }
    };

    // Шаг А: Первые боковые отражения для 1-го ряда (L/R -> C -> Lw/Rw)
    executeWallGroups(buildWallGroups([['L', 'R']], ['left', 'right'], 0), { zoneRole: 'reflection', isPrimaryRefl: true });
    executeWallGroups(buildWallGroups(['C'], ['left', 'right'], 0), { zoneRole: 'reflection', isPrimaryRefl: true });
    executeWallGroups(buildWallGroups([['Lw', 'Rw']], ['left', 'right'], 0), { zoneRole: 'reflection', isPrimaryRefl: false });

    // Шаг Б: Фронтальная стена (только если НЕТ Baffle Wall)
    if (!cfg.baffleWall && placedWallSet.length < wallPanels) {
      // 1) SBIR прямо по осям L/R/C при ручном отодвигании АС от передней стены
      placeFrontSbirForPair('L', 'R');
      if (spkMap.C && (spkMap.C.x + L / 2) >= 0.35 && placedWallSet.length < wallPanels) {
        const rC = resolveWallPlacement('front', [-L / 2 + 0.04, spkMap.C.y, spkMap.C.z]);
        if (rC) addWallPanel(rC.wall, rC.u, rC.v, rC.w, rC.h, { panelId: 'wall_front_sbir_C', zoneRole: 'sbir', isPrimaryRefl: true });
      }
      // 2) Ранние отражения от тыла и сурраундов на фронтальную стену (1-й ряд)
      executeWallGroups(buildWallGroups([['Lrs', 'Rrs'], ['Ls', 'Rs'], ['Lss', 'Rss']], ['front'], 0), { zoneRole: 'sbir', isPrimaryRefl: true });
    }

    // Шаг В: Тыльные поглотители (при <1.8 м на уровне ушей, при >=1.8 м — по бокам от QRD)
    executeWallGroups(buildWallGroups(['C'], ['rear']), { zoneRole: 'rear_abs', isPrimaryRefl: true });
    executeWallGroups(buildWallGroups([['L', 'R'], ['Lw', 'Rw']], ['rear']), { zoneRole: 'rear_abs', isPrimaryRefl: true });

    // Шаг Г: 2-й ряд боковых (если есть), сурраунды и высоты Atmos
    executeWallGroups(buildWallGroups([['L', 'R'], 'C', ['Lw', 'Rw']], ['left', 'right']), { zoneRole: 'reflection', isPrimaryRefl: false });
    executeWallGroups(buildWallGroups([['Lss', 'Rss'], ['Ls', 'Rs'], ['Lrs', 'Rrs']], ['left', 'right', 'rear']), { zoneRole: 'reflection', isPrimaryRefl: false });
    executeWallGroups(buildWallGroups([['TFL', 'TFR'], ['TRL', 'TRR'], ['TML', 'TMR']], cfg.baffleWall ? ['left', 'right', 'rear'] : ['left', 'right', 'rear', 'front']), { zoneRole: 'reflection', isPrimaryRefl: false });

    // Шаг Д: Доп. слой SBIR по бокам от L/R на фронте (если нет Baffle Wall и есть разрешённый формат)
    if (!cfg.baffleWall && placedWallSet.length < wallPanels && WALL_FORMATS.length > 0) {
      const sbirFmt = WALL_FORMATS[0];
      const offStep = sbirFmt.w + 0.04;
      ['L', 'R', 'C'].forEach(cid => {
        const s = spkMap[cid];
        if (!s) return;
        [-offStep, offStep].forEach((off, oi) => {
          if (placedWallSet.length >= wallPanels) return;
          const [u, v] = clampWallUV('front', s.z + off, s.y, sbirFmt.w, sbirFmt.h);
          if (!collidesWall('front', u, v, sbirFmt.w, sbirFmt.h)) {
            addWallPanel('front', u, v, sbirFmt.w, sbirFmt.h, { panelId: `wall_front_sbir_${cid}_side_${oi}`, zoneRole: 'sbir', isPrimaryRefl: true });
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
            if (r) addWallPanel(r.wall, r.u, r.v, r.w, r.h, mkGroupMeta(it, g._zoneMeta || { zoneRole: 'reflection' }, i));
          }
        });
      }
      const remWallHits = ['left', 'right', 'rear', ...(cfg.baffleWall ? [] : ['front'])]
        .flatMap(wName => (wallHitsCache[wName] || []).map(h => ({ wall: wName, ...h })))
        .sort((a, b) => b.rawDb - a.rawDb);
      for (let i = 0; i < remWallHits.length && placedWallSet.length < wallPanels; i++) {
        const r = resolveWallPlacement(remWallHits[i].wall, remWallHits[i].pt);
        if (r) addWallPanel(r.wall, r.u, r.v, r.w, r.h, { panelId: `wall_${r.wall}_rem_${i}`, zoneRole: r.wall === 'front' ? 'sbir' : (r.wall === 'rear' ? 'rear_abs' : 'reflection'), isPrimaryRefl: false });
      }

      // 2) Только оставшиеся сверх всех лучей панели раскладываем по симметричной сетке разрешённым форматом
      if ((wallPanels - placedWallSet.length) % 2 === 1) {
        let placedOdd = false;
        for (let i = 0; i < singlePool.length && placedWallSet.length < wallPanels; i++) {
          if (!collidesWall(singlePool[i].wall, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h)) {
            const sw = singlePool[i].wall;
            addWallPanel(sw, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h, { panelId: `wall_${sw}_fill_s_${i}`, zoneRole: sw === 'front' ? 'sbir' : 'fill', isPrimaryRefl: false });
            placedOdd = true;
            break;
          }
        }
        if (!placedOdd) {
          for (let i = 0; i < pairPool.length && placedWallSet.length < wallPanels; i++) {
            const freeCells = pairPool[i].cells.filter(c => !collidesWall(c.wall, c.u, c.v, gridFmt.w, gridFmt.h));
            if (freeCells.length > 0) {
              const pickIdx = freeCells.length === 2 ? pickBalancedSideIndex(
                uvToCenter(freeCells[0].wall, freeCells[0].u, freeCells[0].v),
                uvToCenter(freeCells[1].wall, freeCells[1].u, freeCells[1].v),
                panels
              ) : 0;
              const c = freeCells[pickIdx];
              addWallPanel(c.wall, c.u, c.v, gridFmt.w, gridFmt.h, { panelId: `wall_${c.wall}_fill_odd_${i}`, zoneRole: c.wall === 'front' ? 'sbir' : 'fill', isPrimaryRefl: false });
              break;
            }
          }
        }
      }
      for (let i = 0; i < pairPool.length && (wallPanels - placedWallSet.length) >= 2; i++) {
        const [c0, c1] = pairPool[i].cells;
        if (!collidesWall(c0.wall, c0.u, c0.v, gridFmt.w, gridFmt.h) && !collidesWall(c1.wall, c1.u, c1.v, gridFmt.w, gridFmt.h)) {
          addWallPanel(c0.wall, c0.u, c0.v, gridFmt.w, gridFmt.h, { panelId: `wall_${c0.wall}_fill_p_${i}_0`, zoneRole: c0.wall === 'front' ? 'sbir' : 'fill', isPrimaryRefl: false });
          addWallPanel(c1.wall, c1.u, c1.v, gridFmt.w, gridFmt.h, { panelId: `wall_${c1.wall}_fill_p_${i}_1`, zoneRole: c1.wall === 'front' ? 'sbir' : 'fill', isPrimaryRefl: false });
        }
      }
      for (let i = 0; i < singlePool.length && placedWallSet.length < wallPanels; i++) {
        if (!collidesWall(singlePool[i].wall, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h)) {
          const sw = singlePool[i].wall;
          addWallPanel(sw, singlePool[i].u, singlePool[i].v, gridFmt.w, gridFmt.h, { panelId: `wall_${sw}_fill_e_${i}`, zoneRole: sw === 'front' ? 'sbir' : 'fill', isPrimaryRefl: false });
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
    const addCloud = (cx, cz, cw = 1.20, ch = 1.20, isPrimaryRefl = false) => {
      const obj = {
        panelId: `cloud_${placedClouds.length}`,
        zoneRole: 'cloud',
        isPrimaryRefl,
        kind: 'cloud', matType: 'cloud', wall: 'ceiling',
        center: [cx, H / 2 - 0.18, cz], uVec: [1, 0, 0], vVec: [0, 0, 1], w: cw, h: ch
      };
      panels.push(obj);
      placedClouds.push(obj);
    };
    const CLOUD_TIERS = [[{ w: 1.20, h: 1.20 }]];
    if (sizePrefs.cloudCompact !== false) {
      CLOUD_TIERS.push([{ w: 1.20, h: 0.60 }, { w: 0.60, h: 1.20 }]);
      CLOUD_TIERS.push([{ w: 0.60, h: 0.60 }]);
    }
    const tryPlaceCloud = (tx, tz, force = false, isPrimaryRefl = false) => {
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
        if (best) { addCloud(best.nx, best.nz, best.cw, best.ch, isPrimaryRefl); return true; }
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
          const prim = sIdx === 0 && ci <= 1;
          if (needA && needB) {
            const midX = (bA[0] + bB[0]) * 0.5, midZ = (bA[2] + bB[2]) * 0.5;
            if (rem === 1 || Math.abs(bA[2] - bB[2]) < 0.75) tryPlaceCloud(midX, midZ, true, prim);
            else if (Math.abs(bA[2] - bB[2]) <= 2.35 && W >= 2.8 && rem >= 2) {
              if (!(tryPlaceCloud(midX, midZ - 0.62, true, prim) && tryPlaceCloud(midX, midZ + 0.62, true, prim))) tryPlaceCloud(midX, midZ, true, prim);
            } else if (rem >= 2) { tryPlaceCloud(bA[0], bA[2], false, prim); tryPlaceCloud(bB[0], bB[2], false, prim); }
            else tryPlaceCloud(midX, midZ, true, prim);
          } else {
            if (needA) tryPlaceCloud(bA[0], bA[2], false, prim);
            if (needB) tryPlaceCloud(bB[0], bB[2], false, prim);
          }
        } else {
          const hList = evalChannelWall(item, 'ceiling');
          if (sIdx < hList.length) tryPlaceCloud(hList[sIdx].pt[0], hList[sIdx].pt[2], false, sIdx === 0 && ci <= 1);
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
      panels.push({ panelId: `late_diff_${pl.wall}_${placedLate}`, zoneRole: 'late_diff', kind: 'diffuser', matType: 'diffuser', lateRole: true, wall: pl.wall, center: pl.center, uVec: pl.uVec, vVec: pl.vVec, w: 0.60, h: 0.60 });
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

  finalizePanelModelsAndOverrides(panels, cfg);
  const resolved = resolvePanelCollisions(panels, cfg, prioMode).filter(p => !p.hidden);
  return syncAutoPanelModelsAfterCollision(resolved, cfg);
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
    if (p.isManual) {
      if (prioMode === 'ceiling') return isCloud ? 360 : 340;
      return isCloud ? 340 : 360;
    }
    if (prioMode === 'ceiling') {
      if (isCloud) return 300;
      if (p.kind === 'diffuser') return 200;
      return 100;
    }
    if (p.kind === 'diffuser') return 300;
    if (isCloud) return 100;
    return 200;
  };

  const openings = normalizeOpenings(cfg);
  const { scrW, scrH, scrY, isTv } = getScreenDimensions(cfg);
  const isTransparentScr = Boolean(cfg.atScreen && !isTv);
  const spkMap = cfg.speakers || state.speakers || {};
  const spkEntries = Object.values(spkMap);
  const heightSpks = spkEntries.filter(s => DOLBY_SPECS[s.id] && DOLBY_SPECS[s.id].role === 'height');
  const mlpObj = cfg.mlp || state.mlp;
  const spkC = spkMap.C;
  const desiredScrZ = spkC ? (mlpObj.z * 0.65 + spkC.z * 0.35) : mlpObj.z;
  const maxScrOff = Math.max(0, W / 2 - 0.25 - scrW * 0.5);
  const scrZ = Math.max(-maxScrOff, Math.min(maxScrOff, desiredScrZ));

  const violatesForbiddenZone = it => {
    if (it.isTrap) return false;
    if (it.isCloud) {
      for (let i = 0; i < heightSpks.length; i++) {
        const hs = heightSpks[i];
        const dx = Math.max(0, Math.abs(hs.z - it.pos.x) - it.halfX);
        const dz = Math.max(0, Math.abs(hs.x - it.pos.z) - it.halfZ);
        if (Math.hypot(dx, dz) < 0.42) return true;
      }
      return false;
    }
    const uCoord = (it.wall === 'left' || it.wall === 'right') ? it.pos.z : it.pos.x;
    const vCoord = it.pos.y;
    if (it.wall === 'front' && !isTransparentScr) {
      if (Math.abs(uCoord - scrZ) < (scrW + it.w) * 0.5 + 0.02 && Math.abs(vCoord - scrY) < (scrH + it.h) * 0.5 + 0.02) {
        return true;
      }
    }
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      if (op.wall !== it.wall) continue;
      const opU = (it.wall === 'left' || it.wall === 'right') ? op.center[0] : op.center[2];
      if (Math.abs(opU - uCoord) < (op.width + it.w) * 0.5 + 0.04 && Math.abs(op.v - vCoord) < (op.height + it.h) * 0.5 + 0.04) {
        return true;
      }
    }
    for (let i = 0; i < spkEntries.length; i++) {
      const s = spkEntries[i];
      const spec = DOLBY_SPECS[s.id];
      if (!spec || spec.role === 'height') continue;
      const dPerp = it.wall === 'left' ? (s.z + W / 2) : (it.wall === 'right' ? (W / 2 - s.z) : (it.wall === 'front' ? (s.x + L / 2) : (L / 2 - s.x)));
      if (dPerp >= 0.35) continue;
      const su = (it.wall === 'left' || it.wall === 'right') ? s.x : s.z;
      const dx = Math.max(0, Math.abs(su - uCoord) - it.w * 0.5);
      const dy = Math.max(0, Math.abs(s.y - vCoord) - it.h * 0.5);
      if (Math.hypot(dx, dy) < (spec.role === 'sub' ? 0.34 : 0.26)) return true;
    }
    return false;
  };

  const items = rawPanels.map((p, idx) => {
    if (p.kind === 'basstrap') {
      const isFront = p.center[0] < 0;
      const isLeft = p.center[2] < 0;
      const cornerX = isLeft ? -W / 2 + 0.015 : W / 2 - 0.015;
      const cornerZ = isFront ? (-L / 2 + baffleOff + 0.015) : (L / 2 - 0.015);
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

    const depth = p.thicknessMm
      ? Math.max(0.02, p.thicknessMm / 1000)
      : (p.kind === 'diffuser'
        ? 0.125
        : (isCloud ? 0.06 : (p.matType === 'broadband' ? 0.095 : (p.matType === 'perforated' ? 0.045 : 0.024))));
    const airGap = !isCloud ? Math.max(0, (p.airGapMm || 0) / 1000) : 0;

    return {
      raw: p,
      idx,
      isTrap: false,
      isManual: Boolean(p.isManual),
      isCloud,
      wall,
      prio: getPanelPrio(p),
      u, v, n,
      w: p.w,
      h: p.h,
      depth,
      airGap,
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
    const effDepth = it.depth + (it.airGap || 0);

    if (it.wall === 'left') {
      it.minX = it.pos.x; it.maxX = it.pos.x + effDepth;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z - it.halfZ; it.maxZ = it.pos.z + it.halfZ;
    } else if (it.wall === 'right') {
      it.minX = it.pos.x - effDepth; it.maxX = it.pos.x;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z - it.halfZ; it.maxZ = it.pos.z + it.halfZ;
    } else if (it.wall === 'front') {
      it.minX = it.pos.x - it.halfX; it.maxX = it.pos.x + it.halfX;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z; it.maxZ = it.pos.z + effDepth;
    } else if (it.wall === 'rear') {
      it.minX = it.pos.x - it.halfX; it.maxX = it.pos.x + it.halfX;
      it.minY = it.pos.y - it.halfY; it.maxY = it.pos.y + it.halfY;
      it.minZ = it.pos.z - effDepth; it.maxZ = it.pos.z;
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

  const tryMoveOrTrim = (it, axis, delta, allowTrim, blockers = null) => {
    const prevPos = { ...it.pos };
    const prevW = it.w;
    const prevH = it.h;
    it.pos[axis] += delta;
    clampItem(it);
    const hitsBlocker = blockers
      ? blockers.some(blk => blk !== it && !blk.isTrap && getOverlap(blk, it))
      : false;
    if (!violatesForbiddenZone(it) && !hitsBlocker) {
      return Math.abs(it.pos[axis] - prevPos[axis]);
    }
    // Если сдвиг загнал панель на окно/дверь/экран/АС/другую панель — откатываем и подрезаем на месте
    it.pos = prevPos;
    it.w = prevW;
    it.h = prevH;
    clampItem(it);
    if (allowTrim) {
      trimEdge(it, axis, Math.abs(delta), -Math.sign(delta) || 1);
    }
    return 0;
  };

  items.sort((a, b) => (b.prio - a.prio) || (a.idx - b.idx));
  items.forEach(clampItem);

  const PASSES = 6;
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
              const dir = b.pos.y >= a.pos.y ? 1 : -1;
              const prevY = b.pos.y;
              b.pos.y += dir * oy;
              clampItem(b);
              const moved = Math.abs(b.pos.y - prevY);
              if (allowTrim && moved < oy - 0.003) {
                trimEdge(b, 'y', oy - moved, -dir);
              }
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
              const moved = tryMoveOrTrim(b, 'z', a.sZ * pen, false);
              if (allowTrim && moved < pen * 0.9) trimEdge(b, 'z', pen - moved, -a.sZ);
            } else if (b.wall === 'front' || b.wall === 'rear') {
              const moved = tryMoveOrTrim(b, 'x', a.sX * pen, false);
              if (allowTrim && moved < pen * 0.9) trimEdge(b, 'x', pen - moved, -a.sX);
            } else if (b.isCloud) {
              if (prioMode === 'ceiling' && a.maxY > H / 2 - 0.35) {
                const cutY = Math.max(0, a.maxY - (b.minY - GAP));
                if (cutY > 0.002) trimEdge(a, 'y', cutY, 1);
              } else {
                const axis = dx <= dz ? 'x' : 'z';
                const sDir = dx <= dz ? a.sX : a.sZ;
                const moved = tryMoveOrTrim(b, axis, sDir * pen, false);
                if (allowTrim && moved < pen * 0.9) {
                  trimEdge(b, axis, pen - moved, -sDir);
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
            const movedY = tryMoveOrTrim(wallItem, 'y', -ov.oy, false);
            if (allowTrim && movedY < ov.oy - 0.003) trimEdge(wallItem, 'y', ov.oy - movedY, 1);
          } else if (wallItem.wall === 'left' || wallItem.wall === 'right') {
            const dirX = wallItem.wall === 'left' ? 1 : -1;
            const movedX = tryMoveOrTrim(cloudItem, 'x', dirX * ov.ox, false);
            if (allowTrim && movedX < ov.ox - 0.003) trimEdge(cloudItem, 'x', ov.ox - movedX, -dirX);
          } else {
            const dirZ = wallItem.wall === 'front' ? 1 : -1;
            const movedZ = tryMoveOrTrim(cloudItem, 'z', dirZ * ov.oz, false);
            if (allowTrim && movedZ < ov.oz - 0.003) trimEdge(cloudItem, 'z', ov.oz - movedZ, -dirZ);
          }
          continue;
        }

        if (a.isCloud && b.isCloud) {
          const dx = b.pos.x >= a.pos.x ? 1 : -1;
          const dz = b.pos.z >= a.pos.z ? 1 : -1;
          if (ov.ox <= ov.oz) {
            const movedX = tryMoveOrTrim(b, 'x', dx * ov.ox, false);
            const rem = ov.ox - movedX;
            if (rem > 0.003) {
              const movedZ = tryMoveOrTrim(b, 'z', dz * ov.oz, false);
              if (allowTrim && movedZ < ov.oz - 0.003) trimEdge(b, 'x', rem, -dx);
            }
          } else {
            const movedZ = tryMoveOrTrim(b, 'z', dz * ov.oz, false);
            const rem = ov.oz - movedZ;
            if (rem > 0.003) {
              const movedX = tryMoveOrTrim(b, 'x', dx * ov.ox, false);
              if (allowTrim && movedX < ov.ox - 0.003) trimEdge(b, 'z', rem, -dz);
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
            const moved = tryMoveOrTrim(b, horizAxis, dirH * penH, false);
            const rem = penH - moved;
            if (allowTrim && rem > 0.003) trimEdge(b, horizAxis, rem, -dirH);
          } else {
            const moved = tryMoveOrTrim(b, 'y', dirY * ov.oy, false);
            const rem = ov.oy - moved;
            if (allowTrim && rem > 0.003) trimEdge(b, 'y', rem, -dirY);
          }
          continue;
        }

        const earlier = items.slice(0, j);
        if (b.wall === 'left' || b.wall === 'right') {
          const awayZ = a.wall === 'front' ? 1 : -1;
          const moved = tryMoveOrTrim(b, 'z', awayZ * ov.oz, false, earlier);
          const rem = ov.oz - moved;
          if (allowTrim && rem > 0.003) trimEdge(b, 'z', rem, -awayZ);
        } else {
          const awayX = a.wall === 'left' ? 1 : -1;
          const moved = tryMoveOrTrim(b, 'x', awayX * ov.ox, false, earlier);
          const rem = ov.ox - moved;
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

  if (cfg.roomShapeMode === 'polygon' && Array.isArray(cfg.polygon) && cfg.polygon.length >= 3) {
    const geom = getActiveRoomGeometry(cfg);
    const scrWall = geom.walls[geom.screenWallIndex] || geom.walls[0];
    const tx = scrWall.tangent.x, tz = scrWall.tangent.z;
    const nx = scrWall.normal.x, nz = scrWall.normal.z;

    [-0.55, 0.55].forEach(lat => {
      const px = mlpPt[0] + tx * lat;
      const pz = mlpPt[2] + tz * lat;
      if (pointInPolygonXZ(px, pz, geom.poly)) pts.push([px, mlpPt[1], pz]);
    });
    if (cfg.seatingRows === 2) {
      const r2Raw = { x: mlpPt[0] + nx * 1.25, z: mlpPt[2] + nz * 1.25 };
      const r2Base = clampPointToPolygonXZ(r2Raw, geom.poly, 0.42);
      const r2y = Math.min(H / 2 - 0.45, mlpPt[1] + 0.32);
      [0, -0.55, 0.55].forEach(lat => {
        const px = r2Base.x + tx * lat;
        const pz = r2Base.z + tz * lat;
        if (pointInPolygonXZ(px, pz, geom.poly)) pts.push([px, r2y, pz]);
      });
    }
    return pts;
  }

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

function evaluateDolbyChannel(spk, mlp, maxDist, listenerFrame = null) {
  const spec = DOLBY_SPECS[spk.id];
  const dx = spk.x - mlp.x;
  const dy = spk.y - mlp.y;
  const dz = spk.z - mlp.z;
  const d = Math.hypot(dx, dy, dz);
  let fwd, right;
  if (listenerFrame) {
    fwd = dx * listenerFrame.fwd.x + dz * listenerFrame.fwd.z;
    right = dx * listenerFrame.right.x + dz * listenerFrame.right.z;
  } else {
    fwd = -dx;
    right = dz;
  }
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

/* ==========================================================================
   4.5 2D-FDTD HELMHOLTZ WEB WORKER (ДЛЯ ПРОИЗВОЛЬНОГО ПОЛИГОНА)
   ========================================================================== */
let fdtdWorkerInstance = null;
let fdtdPendingKey = '';

function ensureFdtdWorker() {
  if (fdtdWorkerInstance || typeof Worker === 'undefined' || typeof Blob === 'undefined') return fdtdWorkerInstance;
  const workerSrc = `
    self.onmessage = function(e) {
      const { key, poly, bounds, mlp, subs, H, modalBins, trapDamping } = e.data;
      const dx = Math.max(0.10, Math.min(0.20, Math.max(bounds.L, bounds.W) / 48));
      const nx = Math.max(16, Math.ceil((bounds.maxX - bounds.minX) / dx) + 2);
      const nz = Math.max(16, Math.ceil((bounds.maxZ - bounds.minZ) / dx) + 2);
      const inside = new Uint8Array(nx * nz);
      const ptIn = (x, z) => {
        let c = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const xi = poly[i].x, zi = poly[i].z, xj = poly[j].x, zj = poly[j].z;
          if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) c = !c;
        }
        return c;
      };
      for (let ix = 0; ix < nx; ix++) {
        const wx = bounds.minX + (ix - 0.5) * dx;
        for (let iz = 0; iz < nz; iz++) {
          const wz = bounds.minZ + (iz - 0.5) * dx;
          inside[ix * nz + iz] = ptIn(wx, wz) ? 1 : 0;
        }
      }

      const c = 343.2;
      const dt = (dx / (c * Math.SQRT2)) * 0.92;
      const cfl2 = (c * dt / dx) ** 2;
      const steps = 680;
      const pPrev = new Float32Array(nx * nz);
      const pCurr = new Float32Array(nx * nz);
      const pNext = new Float32Array(nx * nz);
      const toCell = pt => {
        let cx = Math.max(1, Math.min(nx - 2, Math.round((pt.x - bounds.minX) / dx + 0.5)));
        let cz = Math.max(1, Math.min(nz - 2, Math.round((pt.z - bounds.minZ) / dx + 0.5)));
        if (inside[cx * nz + cz]) return [cx, cz];
        for (let r = 1; r <= 3; r++) {
          for (let ox = -r; ox <= r; ox++) {
            for (let oz = -r; oz <= r; oz++) {
              const tx = Math.max(1, Math.min(nx - 2, cx + ox));
              const tz = Math.max(1, Math.min(nz - 2, cz + oz));
              if (inside[tx * nz + tz]) return [tx, tz];
            }
          }
        }
        return [cx, cz];
      };
      const [mx, mz] = toCell(mlp);
      const subCells = (subs.length ? subs : [mlp]).map(toCell);
      const runIr = dampVal => {
        pPrev.fill(0);
        pCurr.fill(0);
        pNext.fill(0);
        const ir = new Float32Array(steps);
        for (let n = 0; n < steps; n++) {
          if (n < 16) {
            const pulse = Math.exp(-((n - 4) ** 2) / 6.0);
            for (let s = 0; s < subCells.length; s++) {
              const idx = subCells[s][0] * nz + subCells[s][1];
              if (inside[idx]) pCurr[idx] += pulse / subCells.length;
            }
          }
          for (let ix = 1; ix < nx - 1; ix++) {
            const row = ix * nz;
            for (let iz = 1; iz < nz - 1; iz++) {
              const id = row + iz;
              if (!inside[id]) continue;
              const pc = pCurr[id];
              const pL = inside[id - nz] ? pCurr[id - nz] : pc;
              const pR = inside[id + nz] ? pCurr[id + nz] : pc;
              const pD = inside[id - 1]  ? pCurr[id - 1]  : pc;
              const pU = inside[id + 1]  ? pCurr[id + 1]  : pc;
              pNext[id] = (2 * pc - pPrev[id] + cfl2 * (pL + pR + pD + pU - 4 * pc)) * dampVal;
            }
          }
          pPrev.set(pCurr);
          pCurr.set(pNext);
          ir[n] = pCurr[mx * nz + mz];
        }
        return ir;
      };

      const irTreated = runIr(0.9965 - trapDamping * 0.008);
      const irRaw = runIr(0.9965);

      const dftMag = (ir, omega) => {
        let re = 0, im = 0;
        for (let n = 0; n < steps; n++) {
          const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (steps - 1));
          re += ir[n] * w * Math.cos(omega * n);
          im -= ir[n] * w * Math.sin(omega * n);
        }
        return Math.hypot(re, im);
      };

      // DFT в целевых модальных полосах + добавка вертикальных мод по высоте H с учётом высоты Y сабвуферов и MLP
      const treated = [];
      const raw = [];
      const fVert = c / (2 * H);
      const mlpY = Number.isFinite(mlp?.y) ? mlp.y : (-H * 0.5 + 1.12);
      const mlpVert = Math.abs(Math.cos((Math.PI * (mlpY + H * 0.5)) / H));
      const subVertSum = subs.length
        ? subs.reduce((acc, s) => acc + Math.cos((Math.PI * ((Number.isFinite(s?.y) ? s.y : (-H * 0.5 + 0.28)) + H * 0.5)) / H), 0) / subs.length
        : 1.0;
      const vertCoupling = Math.max(0.08, mlpVert * Math.abs(subVertSum));
      for (let b = 0; b < modalBins.length; b++) {
        const fc = modalBins[b];
        const omega = 2 * Math.PI * fc * dt;
        const vertBoost = Math.exp(-(((fVert / fc) - 1) ** 2) / 0.03) * 4.5;
        const valT = Math.min(25, Math.max(1.8, 2.4 + dftMag(irTreated, omega) * 14.5 + vertBoost * vertCoupling * (1 - trapDamping * 0.7)));
        const valR = Math.min(26, Math.max(2.6, 2.6 + dftMag(irRaw, omega) * 14.5 + vertBoost));
        treated.push(Number(valT.toFixed(1)));
        raw.push(Number(valR.toFixed(1)));
      }
      self.postMessage({ key, treated, raw });
    };
  `;
  try {
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    fdtdWorkerInstance = new Worker(workerUrl);
    URL.revokeObjectURL(workerUrl);
    fdtdWorkerInstance.onmessage = ev => {
      const { key, treated, raw } = ev.data;
      state._fdtdModalCache = { key, treated, raw };
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('acoustic-fdtd-ready', { detail: { key } }));
      }
    };
    fdtdWorkerInstance.onerror = () => {
      fdtdWorkerInstance = null;
    };
  } catch (err) {
    fdtdWorkerInstance = null;
  }
  return fdtdWorkerInstance;
}

function isSegmentBlockedByWalls(pA, pB, walls, ignoreWallIndex = -1) {
  const a1 = { x: pA[0], z: pA[2] };
  const a2 = { x: pB[0], z: pB[2] };
  for (let i = 0; i < walls.length; i++) {
    if (i === ignoreWallIndex) continue;
    if (segmentsIntersect2D(a1, a2, walls[i].p0, walls[i].p1)) return true;
  }
  return false;
}

function runAcousticSimulation(cfg) {
  const { L, W, H, wallBase, floorBase, wallType, wallPanels, lateDiffusers = 0, clouds, traps, diffusers, seatingRows } = cfg;
  const geom = getActiveRoomGeometry(cfg);
  const { isPoly, poly, walls, screenWallIndex, areaFloor, perimeter } = geom;
  const S_floor = isPoly ? areaFloor : (L * W);
  const S_ceil = S_floor;
  const S_walls = isPoly ? (perimeter * H) : (2 * (L + W) * H);
  const V = S_floor * H;
  const S_total = 2 * S_floor + S_walls;

  const openings = normalizeOpenings(cfg);
  const S_openings = Math.min(S_walls * 0.75, openings.reduce((s, op) => s + op.area, 0));
  const panels3D = build3DPanelLayout(cfg);

  const wallProd = resolveCatalogProduct(cfg, 'wall_absorber', wallType);
  const cloudProd = resolveCatalogProduct(cfg, 'ceiling_cloud', 'cloud');
  const trapProd = resolveCatalogProduct(cfg, 'corner_trap', 'basstrap');
  const diffProd = resolveCatalogProduct(cfg, 'diffuser', 'diffuser');

  const defWallProps = getCombinedWallProps(cfg.structureMaterial || wallBase, cfg.finishMaterial || 'paint');
  const wCatMat = resolveCatalogBaseMaterial(cfg, 'wall', null);
  const hasCustomWallCat = Boolean(wCatMat?.catalogModel && (wCatMat.catalogModel.isEdited || wCatMat.catalogModel.isCustom));
  const wMat = hasCustomWallCat
    ? {
        ...defWallProps,
        rw: Math.max(defWallProps.rw, wCatMat.rw || defWallProps.rw),
        alpha: defWallProps.alpha.map((a, idx) => Math.max(a, wCatMat.alpha?.[idx] ?? a))
      }
    : defWallProps;
  const fMat = resolveCatalogBaseMaterial(cfg, 'floor', FLOOR_MATERIALS[floorBase]);
  const cMat = resolveCatalogBaseMaterial(cfg, 'ceiling', { name: 'ГКЛ потолок', alpha: [0.02, 0.04, 0.04, 0.04, 0.05, 0.05, 0.06, 0.06] });
  const ceilBaseAlpha = cMat.alpha;
  const seatAbs = seatingRows === 2
    ? [0.42, 0.65, 0.95, 1.25, 1.48, 1.58, 1.58, 1.52]
    : (seatingRows === 'solo'
      ? [0.10, 0.16, 0.24, 0.32, 0.38, 0.42, 0.42, 0.40]
      : [0.22, 0.36, 0.54, 0.72, 0.85, 0.92, 0.92, 0.88]);

  const maxWallArea = Math.max(0.5, (S_walls - S_openings) * 0.92);
  const maxCeilArea = S_ceil * 0.88;
  const placedWalls = panels3D.filter(p => p.kind === 'wall');
  const placedClouds = panels3D.filter(p => p.kind === 'cloud');
  const placedTraps = panels3D.filter(p => p.kind === 'basstrap');
  const placedWallDiffs = panels3D.filter(p => p.kind === 'diffuser' && p.wall !== 'ceiling');
  const placedCeilDiffs = panels3D.filter(p => p.kind === 'diffuser' && p.wall === 'ceiling');

  const placedWallArea = placedWalls.reduce((s, p) => s + p.w * p.h, 0);
  const placedCloudArea = placedClouds.reduce((s, p) => s + p.w * p.h, 0);
  const placedTrapArea = placedTraps.reduce((s, p) => s + trapProd.area * (p.h / 1.20), 0);
  const placedWallDiffArea = placedWallDiffs.reduce((s, p) => s + Math.max(diffProd.area, p.w * p.h), 0);
  const placedCeilDiffArea = placedCeilDiffs.reduce((s, p) => s + Math.max(diffProd.area, p.w * p.h), 0);

  const effTrapUnits = placedTraps.reduce((s, p) => s + (p.h < 0.9 ? 0.62 : 1.0), 0);
  const reqWallPanelArea = placedWallArea;
  const reqWallDiffuserArea = placedWallDiffArea;
  const reqTrapArea = placedTrapArea;
  const wallScale = (reqWallPanelArea + reqWallDiffuserArea + reqTrapArea) > maxWallArea
    ? maxWallArea / (reqWallPanelArea + reqWallDiffuserArea + reqTrapArea) : 1;

  const effWallPanelArea = reqWallPanelArea * wallScale;
  const effWallDiffuserArea = reqWallDiffuserArea * wallScale;
  const effTrapArea = reqTrapArea * wallScale;
  const effCloudArea = Math.min(maxCeilArea, placedCloudArea);
  const cloudScale = placedCloudArea > 0 ? effCloudArea / placedCloudArea : 1;
  const effCeilDiffuserArea = Math.min(Math.max(0, maxCeilArea - effCloudArea), placedCeilDiffArea);
  const ceilDiffScale = placedCeilDiffArea > 0 ? effCeilDiffuserArea / placedCeilDiffArea : 1;
  const effDiffuserArea = effWallDiffuserArea + effCeilDiffuserArea;

  const openAreaByWall = new Array(walls.length).fill(0);
  openings.forEach(op => { openAreaByWall[op.wallIndex] = (openAreaByWall[op.wallIndex] || 0) + op.area; });
  const rt60Raw = [];
  const rt60Treated = [];
  const S_wallsNet = Math.max(0, S_walls - S_openings);

  for (let b = 0; b < BANDS.length; b++) {
    let wallBaseAbs = 0;
    for (let wi = 0; wi < walls.length; wi++) {
      const wObj = walls[wi];
      const wPhys = getWallPhysicsForWall(wObj, cfg);
      const isGlobalMatch = wPhys.structureId === defWallProps.structureId && wPhys.finishId === defWallProps.finishId;
      const mat = isGlobalMatch ? wMat : wPhys;
      const netWArea = Math.max(0, wObj.length * H - openAreaByWall[wi]);
      wallBaseAbs += netWArea * mat.alpha[b];
    }
    const meanWallAlpha = S_wallsNet > 0 ? wallBaseAbs / S_wallsNet : wMat.alpha[b];

    let openAbsRaw = 0;
    let openAbsTrt = 0;
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      const rawSpec = op.subtype === 'window_curtain' ? OPENING_TYPES.window_std : op.spec;
      openAbsRaw += op.area * rawSpec.alpha[b];
      openAbsTrt += op.area * op.spec.alpha[b];
    }

    const A_raw = wallBaseAbs + openAbsRaw + S_floor * fMat.alpha[b] + S_ceil * ceilBaseAlpha[b] + seatAbs[b] * 0.55;
    const alphaRaw = Math.max(0.015, Math.min(0.95, A_raw / S_total));
    rt60Raw.push(Number(((0.161 * V) / (-S_total * Math.log(1 - alphaRaw) + 4 * AIR_M[b] * V)).toFixed(3)));

    const sumWallPanelsAbs = placedWalls.reduce((s, p) => s + (p.w * p.h) * (p.alpha?.[b] ?? wallProd.alpha[b]), 0) * wallScale;
    const sumWallDiffAbs = placedWallDiffs.reduce((s, p) => s + Math.max(diffProd.area, p.w * p.h) * (p.alpha?.[b] ?? diffProd.alpha[b]), 0) * wallScale;
    const sumTrapAbs = placedTraps.reduce((s, p) => s + (trapProd.area * (p.h / 1.20)) * (p.alpha?.[b] ?? trapProd.alpha[b]), 0) * wallScale;
    const sumCloudAbs = placedClouds.reduce((s, p) => s + (p.w * p.h) * (p.alpha?.[b] ?? cloudProd.alpha[b]), 0) * cloudScale;
    const sumCeilDiffAbs = placedCeilDiffs.reduce((s, p) => s + Math.max(diffProd.area, p.w * p.h) * (p.alpha?.[b] ?? diffProd.alpha[b]), 0) * ceilDiffScale;

    const uncovWalls = Math.max(0, S_wallsNet - effWallPanelArea - effWallDiffuserArea - effTrapArea * 0.55);
    const uncovCeil = Math.max(0, S_ceil - effCloudArea * 0.65 - effCeilDiffuserArea);
    const A_trt =
      uncovWalls * meanWallAlpha +
      openAbsTrt +
      S_floor * fMat.alpha[b] +
      uncovCeil * ceilBaseAlpha[b] +
      sumWallPanelsAbs +
      sumCloudAbs +
      sumTrapAbs +
      sumWallDiffAbs +
      sumCeilDiffAbs +
      seatAbs[b];
    const alphaTrt = Math.max(0.02, Math.min(0.95, A_trt / S_total));
    rt60Treated.push(Number(((0.161 * V) / (-S_total * Math.log(1 - alphaTrt) + 4 * AIR_M[b] * V)).toFixed(3)));
  }

  const baseRw = wMat.rw || 46;
  let rwEff = baseRw;
  if ((openings.length > 0 || isPoly) && S_walls > 0) {
    let tauSum = 0;
    for (let wi = 0; wi < walls.length; wi++) {
      const wObj = walls[wi];
      const wPhys = getWallPhysicsForWall(wObj, cfg);
      const isGlobalMatch = wPhys.structureId === defWallProps.structureId && wPhys.finishId === defWallProps.finishId;
      const mat = isGlobalMatch ? wMat : wPhys;
      const netWArea = Math.max(0, wObj.length * H - openAreaByWall[wi]);
      tauSum += netWArea * Math.pow(10, -0.1 * (mat.rw || baseRw));
    }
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

  const mlp = cfg.mlp || state.mlp;
  const spkMapSim = cfg.speakers || state.speakers || {};
  const subs = ['Sub1', 'Sub2'].filter(id => spkMapSim[id]).map(id => spkMapSim[id]);
  const modalBins = [31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250];
  const frameLfBonus = defWallProps.structureId === 'frame' ? 0.12 : (defWallProps.structureId === 'wood' ? 0.06 : 0);
  const trapDamping = Math.min(0.66, effTrapUnits * 0.092 + frameLfBonus);

  // Соответствие осей: nx -> X (L), ny -> Z (W), nz -> Y (H)
  const psi = (pt, m) =>
    Math.cos((m.nx * Math.PI * (pt.x - geom.bounds.minX)) / Math.max(0.5, geom.bounds.L)) *
    Math.cos((m.ny * Math.PI * (pt.z - geom.bounds.minZ)) / Math.max(0.5, geom.bounds.W)) *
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

  // Запуск 2D-FDTD Web Worker для полигональной комнаты (ДО расчёта bassUniformity)
  let modalMethodLabel = 'Аналитика (параллелепипед)';
  if (isPoly) {
    const subsForWorker = subs.map(s => ({ x: s.x, y: Number(s.y.toFixed(2)), z: s.z }));
    const fdtdKey = JSON.stringify({
      poly, H,
      mlp: { x: Number(mlp.x.toFixed(2)), y: Number(mlp.y.toFixed(2)), z: Number(mlp.z.toFixed(2)) },
      subs: subsForWorker,
      td: Number(trapDamping.toFixed(2))
    });
    if (state._fdtdModalCache && state._fdtdModalCache.key === fdtdKey) {
      modalRawCurve.splice(0, modalRawCurve.length, ...state._fdtdModalCache.raw);
      modalTreatedCurve.splice(0, modalTreatedCurve.length, ...state._fdtdModalCache.treated);
      modalMethodLabel = '2D-FDTD (Web Worker)';
    } else {
      modalMethodLabel = '2D-FDTD (расчёт...)';
      const w = ensureFdtdWorker();
      if (w && fdtdPendingKey !== fdtdKey) {
        fdtdPendingKey = fdtdKey;
        w.postMessage({
          key: fdtdKey,
          poly,
          bounds: geom.bounds,
          mlp: { x: mlp.x, y: mlp.y, z: mlp.z },
          subs: subsForWorker,
          H,
          modalBins,
          trapDamping
        });
      }
    }
  }

  // Оценка ровности баса в рабочем диапазоне сабвуферов и нижних мод (31.5–125 Гц)
  const activeBassBins = (cfg.compareRaw ? modalRawCurve : modalTreatedCurve).slice(0, 7);
  const meanLfe = activeBassBins.reduce((s, v) => s + v, 0) / activeBassBins.length;
  const ripple = activeBassBins.reduce((s, v) => s + Math.abs(v - meanLfe), 0) / activeBassBins.length;
  const peakExcess = activeBassBins.reduce((s, v) => s + Math.max(0, v - 9.0), 0) / activeBassBins.length;
  const nearCenterNull = !isPoly && (Math.abs(mlp.x) < L * 0.08 || Math.abs(mlp.z) > W * 0.35);
  const subBonus = cfg.compareRaw ? -4 : (subs.length === 2 ? 5 : -4);
  const bassUniformity = Math.round(Math.max(25, Math.min(98, 97 - ripple * 4.2 - peakExcess * 2.5 - (nearCenterNull ? 10 : 0) + subBonus)));

  const spkArr = Object.values(spkMapSim);
  const maxDist = spkArr.length > 0
    ? Math.max(...spkArr.map(s => dist([s.x, s.y, s.z], [mlp.x, mlp.y, mlp.z])))
    : 1.0;
  const listenerFrame = getListenerFrame(cfg);
  const channelEvaluations = spkArr.map(s => evaluateDolbyChannel(s, mlp, maxDist, listenerFrame));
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

    const recordRay = (wallKey, label, bounce, baseAlpha, dToWall, wallIndex = -1) => {
      const pathLen = dist(src, bounce) + dist(bounce, dst);
      const delayMs = ((pathLen - dDirect) / C_SOUND) * 1000;
      const distLossDb = 20 * Math.log10(dDirect / pathLen);
      const dBounce = Math.max(0.05, dist(src, bounce));
      const isNearBoundary = wallKey !== 'floor' && (dBounce < 0.35 || dToWall < NEAR_WALL_DIST);
      const rayVec = [(bounce[0] - src[0]) / dBounce, (bounce[1] - src[1]) / dBounce, (bounce[2] - src[2]) / dBounce];
      const cosTheta = Math.max(-1, Math.min(1, dot(axisVec, rayVec)));
      const dirLossDb = 20 * Math.log10(Math.max(0.25, 0.62 + 0.38 * cosTheta));

      const hitPanel = checkPanelHit(bounce, wallKey, panels3D);
      const hitOpening = !hitPanel ? checkOpeningHit(bounce, wallIndex >= 0 ? wallIndex : wallKey, openings, 0.02) : null;
      const isFrontChannel = ['L', 'C', 'R', 'Lw', 'Rw'].includes(spk.id);
      const isBaffleWallSurface = Boolean(cfg.baffleWall && ((wallIndex >= 0 && wallIndex === screenWallIndex) || wallKey === 'front'));
      const isBaffleFront = Boolean(isBaffleWallSurface && isFrontChannel);

      if (role === 'bed' && wallKey !== 'ceiling' && wallKey !== 'floor' && dToWall < NEAR_WALL_DIST && !isBaffleFront) {
        nearWallBedSet.add(spk.id);
      }

      let rawBaseAlpha = baseAlpha;
      if (hitOpening) rawBaseAlpha = (hitOpening.subtype === 'window_curtain' ? OPENING_TYPES.window_std : hitOpening.spec).alpha[4];
      const rawDb = Number(Math.max(-34, distLossDb + dirLossDb + 10 * Math.log10(Math.max(0.03, 1 - rawBaseAlpha))).toFixed(1));

      let effAlpha = baseAlpha;
      let status = 'uncovered';
      if (hitPanel) {
        if (hitPanel.kind === 'diffuser') {
          effAlpha = Math.max(0.85, hitPanel.alpha?.[4] ?? 0.88);
          status = 'diffused';
        } else if (Array.isArray(hitPanel.alpha)) {
          effAlpha = hitPanel.alpha[4];
          status = 'absorbed';
        } else if (hitPanel.kind === 'cloud') {
          effAlpha = cloudProd.alpha[4];
          status = 'absorbed';
        } else if (hitPanel.kind === 'wall') {
          effAlpha = wallProd.alpha[4];
          status = 'absorbed';
        } else {
          effAlpha = ACOUSTIC_PRODUCTS[hitPanel.matType].alpha[4];
          status = 'absorbed';
        }
      } else if (hitOpening) {
        effAlpha = hitOpening.spec.alpha[4];
        status = effAlpha >= 0.45 ? 'absorbed' : (isNearBoundary ? 'near_wall' : 'uncovered');
      } else if (isBaffleWallSurface) {
        effAlpha = 0.92;
        status = 'absorbed';
      } else if (wallKey === 'floor' && cfg.floorBase === 'carpet') {
        status = 'absorbed';
      } else if (isNearBoundary) {
        status = 'near_wall';
      }

      const trtDb = Number(Math.max(-34, distLossDb + dirLossDb + 10 * Math.log10(Math.max(0.015, 1 - effAlpha))).toFixed(1));
      const finalStatus = cfg.compareRaw ? 'uncovered' : status;
      const isNearWallRay = finalStatus === 'near_wall';

      if (wallKey !== 'floor' && !isNearWallRay) {
        allRaysTreatableTotal++;
        if (finalStatus !== 'uncovered') allRaysCovered++;
      }

      if (isPrimary) {
        const activePeak = cfg.compareRaw ? rawDb : trtDb;
        const prev = etcByWall[wallKey];
        if (!prev || activePeak > (cfg.compareRaw ? prev.rawDb : prev.trtDb)) {
          etcByWall[wallKey] = {
            wall: wallKey,
            label: `+${delayMs.toFixed(1)} мс (${label})`,
            delayMs, rawDb, trtDb,
            status: finalStatus,
            nearWall: isNearWallRay,
            colorPalette: RAY_STATUS_COLORS[finalStatus]
          };
        }
        if (wallKey !== 'floor' && !isNearWallRay) {
          const prevTrt = treatableEtcByWall[wallKey];
          if (!prevTrt || activePeak > (cfg.compareRaw ? prevTrt.rawDb : prevTrt.trtDb)) {
            treatableEtcByWall[wallKey] = { wall: wallKey, rawDb, trtDb };
          }
        }
      }

      const wRef = wallIndex >= 0 ? walls[wallIndex] : null;
      const surfaceType = wallKey === 'ceiling' ? 'ceiling' : (wallKey === 'floor' ? 'floor' : 'wall');
      const wallLocalU = wRef ? ((bounce[0] - wRef.mid.x) * wRef.tangent.x + (bounce[2] - wRef.mid.z) * wRef.tangent.z) : 0;
      const wallLocalY = bounce[1];
      const surfaceNormal = wRef
        ? [wRef.normal.x, 0, wRef.normal.z]
        : (surfaceType === 'ceiling' ? [0, -1, 0] : [0, 1, 0]);

      const rayObj = {
        reflectionId: `${spk.id}::${wallKey}`,
        channelId: spk.id, role, isPrimary, src, dst, bounce, pathLen,
        wall: wallKey, wallIndex, label, surfaceType, wallLocalU, wallLocalY, normal: surfaceNormal,
        delayMs, rawDb, trtDb,
        hitPanel, hitOpening, isNearWall: isNearWallRay,
        status: finalStatus, colorPalette: RAY_STATUS_COLORS[finalStatus]
      };
      allChannelRays.push(rayObj);
      if (isPrimary) rays.push(rayObj);
    };

    // Пол и потолок (с проверкой точки отражения внутри полигона и отсутствия перекрытия нишами)
    [
      { wallKey: 'ceiling', label: 'Потолок', val: H / 2, baseAlpha: ceilBaseAlpha[4] },
      { wallKey: 'floor',   label: 'Пол',     val: -H / 2, baseAlpha: fMat.alpha[4] }
    ].forEach(plane => {
      const bounce = computeImageBounce(src, dst, 1, plane.val);
      if (!bounce) return;
      if (isPoly) {
        if (!pointInPolygonXZ(bounce[0], bounce[2], poly)) return;
        if (isSegmentBlockedByWalls(src, bounce, walls) || isSegmentBlockedByWalls(bounce, dst, walls)) return;
      }
      recordRay(plane.wallKey, plane.label, bounce, plane.baseAlpha, Math.abs(src[1] - plane.val), -1);
    });

    // Все N стен (Image Source Method в 2D + проверка t in [0,1] и окклюзии в невыпуклом полигоне)
    if (isPoly) {
      walls.forEach(wObj => {
        const dSrc = (src[0] - wObj.p0.x) * wObj.normal.x + (src[2] - wObj.p0.z) * wObj.normal.z;
        const dDst = (dst[0] - wObj.p0.x) * wObj.normal.x + (dst[2] - wObj.p0.z) * wObj.normal.z;
        if (dSrc <= 0 || dDst <= 0) return;
        const mirX = src[0] - 2 * dSrc * wObj.normal.x;
        const mirZ = src[2] - 2 * dSrc * wObj.normal.z;
        const den = (dst[0] - mirX) * wObj.normal.x + (dst[2] - mirZ) * wObj.normal.z;
        if (Math.abs(den) < 1e-5) return;
        const t = ((wObj.p0.x - mirX) * wObj.normal.x + (wObj.p0.z - mirZ) * wObj.normal.z) / den;
        if (t <= 0 || t >= 1) return;
        const bx = mirX + t * (dst[0] - mirX);
        const by = src[1] + t * (dst[1] - src[1]);
        const bz = mirZ + t * (dst[2] - mirZ);
        if (by <= -H / 2 || by >= H / 2) return;
        const u = (bx - wObj.mid.x) * wObj.tangent.x + (bz - wObj.mid.z) * wObj.tangent.z;
        if (Math.abs(u) > wObj.length * 0.5) return;
        const bounce = [bx, by, bz];
        if (isSegmentBlockedByWalls(src, bounce, walls, wObj.index) || isSegmentBlockedByWalls(bounce, dst, walls, wObj.index)) return;
        const mat = getWallPhysicsForWall(wObj, cfg);
        recordRay(`wall_${wObj.index}`, `Стена #${wObj.index + 1}`, bounce, mat.alpha[4], dSrc, wObj.index);
      });
    } else {
      const rectWallDefs = [
        { label: 'Стена L', wall: 'left',  axis: 2, val: -W / 2, wIdx: 3 },
        { label: 'Стена R', wall: 'right', axis: 2, val:  W / 2, wIdx: 1 },
        { label: 'Фронт',   wall: 'front', axis: 0, val: -L / 2, wIdx: 0 },
        { label: 'Тыл',     wall: 'rear',  axis: 0, val:  L / 2, wIdx: 2 }
      ];
      rectWallDefs.forEach(def => {
        const bounce = computeImageBounce(src, dst, def.axis, def.val);
        if (!bounce) return;
        const mat = getWallPhysicsForWall(walls[def.wIdx], cfg);
        recordRay(def.wall, def.label, bounce, mat.alpha[4], Math.abs(src[def.axis] - def.val), def.wIdx);
      });
    }
  });

  const etcPoints = [
    { wall: 'direct', label: '0.0 мс (Прямой)', delayMs: 0, rawDb: 0, trtDb: 0, isDirect: true },
    ...Object.values(etcByWall)
  ];
  etcPoints.sort((a, b) => a.delayMs - b.delayMs);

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
    const scrWall = walls[screenWallIndex] || walls[0];
    const frontPanels = panels3D.filter(p => p.wall === 'front' || p.wallIndex === screenWallIndex);
    const lrSpks = ['L', 'R'].map(id => spkMapSim[id]).filter(Boolean);
    const hasSbirRisk = lrSpks.some(s => {
      const dWall = (s.x - scrWall.p0.x) * scrWall.normal.x + (s.z - scrWall.p0.z) * scrWall.normal.z;
      if (dWall < NEAR_WALL_DIST || dWall > 1.85) return false;
      if (cfg.compareRaw) return true;
      return !frontPanels.some(p => Math.hypot(p.center[0] - s.x, p.center[2] - s.z) <= 0.85);
    });
    if (hasSbirRisk) {
      diagnostics.push({ level: 'warn', text: `Риск SBIR-провала от экранной стены за L/R (без Baffle Wall) — добавьте панели за экран или включите Baffle Wall.` });
    }
  }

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
    const scrWall = walls[screenWallIndex] || walls[0];
    const spkC = state.speakers.C;
    const mlpAlong = (mlp.x - scrWall.mid.x) * scrWall.tangent.x + (mlp.z - scrWall.mid.z) * scrWall.tangent.z;
    const cAlong = spkC ? ((spkC.x - scrWall.mid.x) * scrWall.tangent.x + (spkC.z - scrWall.mid.z) * scrWall.tangent.z) : mlpAlong;
    const maxScrOff = Math.max(0, scrWall.length * 0.5 - 0.25 - scrW * 0.5);
    const scrU = Math.max(-maxScrOff, Math.min(maxScrOff, mlpAlong * 0.65 + cAlong * 0.35));

    let hasScreenConflict = false;
    let hasSpeakerConflict = false;
    let hasSwingConflict = false;
    const seatCenters = [
      [mlp.x, mlp.z],
      ...(cfg.seatingRows === 2 ? [[mlp.x + scrWall.normal.x * 1.25, mlp.z + scrWall.normal.z * 1.25]] : [])
    ];

    openings.forEach(op => {
      const wObj = walls[op.wallIndex] || scrWall;
      if (op.wallIndex === screenWallIndex) {
        if (cfg.baffleWall || (Math.abs(op.u - scrU) < (scrW + op.width) * 0.5 && Math.abs(op.v - scrY) < (scrH + op.height) * 0.5)) {
          hasScreenConflict = true;
        }
      }
      spkArr.forEach(s => {
        const dPerp = (s.x - wObj.p0.x) * wObj.normal.x + (s.z - wObj.p0.z) * wObj.normal.z;
        const su = (s.x - wObj.mid.x) * wObj.tangent.x + (s.z - wObj.mid.z) * wObj.tangent.z;
        if (dPerp >= -0.05 && dPerp < 0.42 && Math.abs(su - op.u) <= op.width * 0.5 + 0.12 && s.y >= op.vMin - 0.15 && s.y <= op.vMax + 0.15) {
          hasSpeakerConflict = true;
        }
        if (op.kind === 'door' && op.swing === 'in' && dPerp >= 0 && dPerp < op.width + 0.15 && Math.abs(su - op.u) <= op.width * 0.5 + 0.15) {
          hasSwingConflict = true;
        }
      });
      if (op.kind === 'door' && op.swing === 'in') {
        seatCenters.forEach(([sx, sz]) => {
          const dPerp = (sx - wObj.p0.x) * wObj.normal.x + (sz - wObj.p0.z) * wObj.normal.z;
          const su = (sx - wObj.mid.x) * wObj.tangent.x + (sz - wObj.mid.z) * wObj.tangent.z;
          if (dPerp >= 0 && dPerp < op.width + 0.42 && Math.abs(su - op.u) <= op.width * 0.5 + 0.55) {
            hasSwingConflict = true;
          }
        });
      }
    });

if (hasScreenConflict) diagnostics.push({ level: 'bad', text: `Конфликт на экранной стене: окно/дверь перекрываются экраном или конструкцией Baffle Wall.` });
    if (hasSpeakerConflict) diagnostics.push({ level: 'warn', text: `АС или сабвуфер перекрывает створ окна/двери — сместите проём или переставьте канал.` });
    if (hasSwingConflict) diagnostics.push({ level: 'warn', text: `Дверь открывается внутрь и задевает зону кресел или акустики — переключите открывание наружу.` });
  }

  return {
    V, S_floor, S_walls, S_wallsNet, S_ceil, S_total, S_openings, openings, rwEff, rwDrop,
    effWallPanelArea, effCloudArea, effTrapArea, effDiffuserArea, effTrapUnits,
    coveragePct: Math.round(((effWallPanelArea + effCloudArea + effDiffuserArea) / (Math.max(1, S_walls - S_openings) + S_ceil)) * 100),
    rt60Raw, rt60Treated, rtMidRaw, rtMidTreated,
    targetMin, targetMax, targetMidMin, targetMidMax,
    schroeder, inBolt, hasDimMatch,
    modes: modes.slice(0, 8),
    dominantAxial: modes.find(m => m.nonZero === 1) || modes[0],
    modalBins, modalRawCurve, modalTreatedCurve, bassUniformity,
    channelEvaluations, atmosCompliancePct, okCount, totalBedHeight: bedHeightEvals.length,
    panels3D, rays, allChannelRays, allRaysCovered, allRaysTreatableTotal, etcPoints, maxEtcPeak, diagnostics, geom, modalMethodLabel
  };
}