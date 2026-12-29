/* ==========================================================================
   THREE.JS REALISTIC 3D DOLBY ATMOS VIEWPORT
   PBR Materials • Procedural CanvasTextures • Soft Shadows • Theme Bridge
   ========================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const Viewport3D = (() => {
  const canvas = document.getElementById('acoustic3DCanvas');
  if (!canvas) {
    return { init: () => {}, resize: () => {}, triggerPulse: () => {}, syncScene: () => {}, updateTheme: () => {} };
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

  // Безопасный доступ к script-scoped const/function из acoustic-engine.js и app.js
  const getUIController = () => (typeof UIController !== 'undefined' ? UIController : window.UIController);
  const getThemeManager = () => (typeof ThemeManager !== 'undefined' ? ThemeManager : window.ThemeManager);

  // Координатный мост: acoustic-engine [-X=экран, +Y=верх, +Z=право] -> Three.js [-Z=экран, +Y=верх, +X=право]
  const toV3 = (pt, out = new THREE.Vector3()) => out.set(pt[2], pt[1], pt[0]);
  const nodeToV3 = (n, out = new THREE.Vector3()) => out.set(n.z, n.y, n.x);

  // Ресурсы ядра
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let pmremGen = null;
  let envRT = null;
  let resizeObserver = null;
  let visibilityObserver = null;

  // Свет и тема
  let ambientLight = null;
  let hemiLight = null;
  let keyLight = null;
  let fillLight = null;
  let rimLight = null;
  let screenGlowLight = null;
  let currentThemeCfg = null;
  let targetThemeCfg = null;
  let themeLerpT = 1;

  // Слои сцены
  const roomGroup = new THREE.Group();
  const panelsGroup = new THREE.Group();
  const speakersGroup = new THREE.Group();
  const raysGroup = new THREE.Group();
  const conesGroup = new THREE.Group();
  const modesGroup = new THREE.Group();
  const fxGroup = new THREE.Group();

  // Интерактив и анимация
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const dragHitPoint = new THREE.Vector3();

  let interactiveNodes = [];
  let interactivePanels = [];
  let interactiveReflectionPoints = [];
  let hoveredReflMeta = null;
  let reflectionClickCandidate = null;
  let speakerAnimEntries = [];
  let atmosSphere = null;
  let atmosHalo = null;
  let pulseMesh = null;
  let pulseActive = false;
  let pulseTime = 0;

  let dragNodeId = null;
  let activePointerId = null;
  let orbitClickCandidate = null;
  let panelClickCandidate = null;
  let camGoalPos = null;
  let camGoalTarget = null;
  let camAnimating = false;
  let zoomFactor = 1.0;

  const selectionHighlightGroup = new THREE.Group();

let qualityMode = 'hd'; // 'sd' | 'hd' | '4k'
  let hdEnabled = true;   // true для 'hd' и '4k'
  let is4k = false;       // true только для '4k'
  let panelPriority = 'walls'; // 'walls' | 'ceiling'
  let diffuserPixelsEnabled = true;
  let fogInstance = null;
  let lowPerfActiveUntil = 0;

  let atmosFpvActive = false;
  let savedCamBeforeFpv = null;
  const atmosLookTarget = new THREE.Vector3();
  const ATMOS_GLOW_COLOR = new THREE.Color(0xE879F9);

  let isVisible = true;
  let isTabVisible = !document.hidden;
  let rafId = null;
  let clock = new THREE.Clock();
  let elapsedAnim = 0;
  let syncGeneration = 0;
  let isInitialized = false;

  // Кэш переиспользуемых текстур, фото-текстур стен и общих геометрий
  const texCache = new Map();
  const photoTexCache = new Map(); // texId -> { rev, texture }
  const foamGeoCache = new Map();
  const sharedGeos = { hitSphere: null, reflHitSphere: null };
  let sharedReflHitMat = null;

  // Матрица рельефа 12×12 (0..4) и оттенки светлого бука по образцу Echoton Pixels
  const PIXELS_HEIGHT_MAP = [
    [3, 4, 4, 3, 3, 3, 4, 4, 3, 3, 3, 3],
    [3, 2, 3, 1, 3, 0, 3, 2, 2, 3, 0, 3],
    [3, 2, 0, 3, 2, 2, 1, 3, 2, 1, 1, 3],
    [3, 3, 1, 1, 3, 3, 2, 2, 2, 3, 3, 2],
    [2, 2, 2, 3, 2, 1, 2, 1, 1, 2, 2, 2],
    [2, 2, 1, 1, 2, 1, 1, 1, 1, 2, 1, 2],
    [2, 1, 2, 1, 3, 2, 2, 1, 1, 2, 2, 2],
    [2, 0, 1, 2, 3, 1, 1, 1, 1, 1, 0, 2],
    [3, 1, 2, 1, 2, 2, 2, 2, 2, 2, 2, 1],
    [2, 2, 0, 2, 0, 2, 1, 2, 2, 1, 1, 2],
    [2, 0, 2, 1, 2, 0, 1, 1, 2, 2, 0, 2],
    [3, 2, 1, 2, 3, 2, 2, 2, 1, 2, 3, 2]
  ];
  const PIXELS_DEPTHS = [0.018, 0.038, 0.062, 0.088, 0.116];
  // Неяркая тонировка поверх базового цвета QRD (0xD99B58): без пересвета и свечения
  const PIXELS_WOOD_TINTS = [0xFFFFFF, 0xF5EBE0, 0xEBDDCD, 0xFAF4EC, 0xDEC8B0];

  function showWebGLFallback() {
    const card = canvas.closest('.viewport-card') || canvas.parentElement;
    if (!card || card.querySelector('.webgl-fallback')) return;
    canvas.style.display = 'none';
    const fb = document.createElement('div');
    fb.className = 'webgl-fallback';
    fb.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;padding:2rem;text-align:center;color:var(--text-muted);font-size:0.9rem;';
    fb.innerHTML = '<div><strong style="display:block;color:var(--text-primary);margin-bottom:0.4rem;">3D-рендер WebGL2 недоступен</strong>Включите аппаратное ускорение в браузере. Акустические расчёты, графики и 2D-чертежи продолжают работать.</div>';
    card.appendChild(fb);
  }

  /* ------------------------------------------------------------------------
     A. ПРОЦЕДУРНЫЕ PBR-ТЕКСТУРЫ (CanvasTexture)
     ------------------------------------------------------------------------ */
  function getTexAnisotropy() {
    if (!is4k) return 4;
    return Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 16);
  }

  function makeCanvasTex(key, size, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
    const texSize = is4k ? Math.min(2048, size * 2) : size;
    const cacheKey = `${key}_${qualityMode}_${texSize}_${repeatX}_${repeatY}`;
    if (texCache.has(cacheKey)) return texCache.get(cacheKey);
    const c = document.createElement('canvas');
    c.width = texSize;
    c.height = texSize;
    const ctx = c.getContext('2d');
    drawFn(ctx, texSize);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = getTexAnisotropy();
    texCache.set(cacheKey, tex);
    return tex;
  }

  function getBumpTexture(kind, repeatX = 1, repeatY = 1) {
    if (!hdEnabled) return null;
    const isPanelKind = ['perforated', 'diffuser', 'slats', 'foam', 'fabric', 'cloud', 'basstrap', 'pet'].includes(kind);
    if (!is4k && !isPanelKind) return null;

    if (kind === 'floor_wood') {
      return makeCanvasTex('bump_wood', 512, (ctx, s) => {
        ctx.fillStyle = '#B8B8B8';
        ctx.fillRect(0, 0, s, s);
        const planks = 6;
        const pw = s / planks;
        for (let i = 0; i < planks; i++) {
          ctx.fillStyle = '#303030';
          ctx.fillRect(i * pw, 0, 3, s);
          const seamY = ((i * 173 + 80) % (s / 2)) * (s / 512);
          ctx.fillRect(i * pw, seamY, pw, 3);
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          for (let g = 0; g < 28; g++) {
            const gy = ((g * 29 + i * 47) % 512) * (s / 512);
            ctx.fillRect(i * pw + 4, gy, pw - 8, 2);
          }
        }
      }, repeatX, repeatY, false);
    }
    if (kind === 'wall_brick') {
      return makeCanvasTex('bump_brick', 256, (ctx, s) => {
        ctx.fillStyle = '#383838';
        ctx.fillRect(0, 0, s, s);
        const rows = 8, cols = 4;
        const bh = s / rows, bw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle = '#D8D8D8';
            ctx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
          }
        }
      }, 3, 2, false);
    }
    if (kind === 'wall_concrete' || kind === 'floor_carpet') {
      return makeCanvasTex(`bump_${kind}`, 256, (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 4500; i++) {
          const v = 90 + ((i * 37) % 95);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect((i * 59) % s, (i * 97) % s, 3, 2);
        }
      }, repeatX, repeatY, false);
    }
    if (kind === 'perforated') {
      return makeCanvasTex('bump_perf', 256, (ctx, s) => {
        ctx.fillStyle = '#E0E0E0';
        ctx.fillRect(0, 0, s, s);
        const step = s * (20 / 256);
        const start = s * (12 / 256);
        const rad = s * (4.4 / 256);
        for (let x = start; x < s; x += step) {
          for (let y = start; y < s; y += step) {
            ctx.fillStyle = '#606060';
            ctx.beginPath();
            ctx.arc(x, y, rad + 1.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0B0B0B';
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 4, false);
    }
    if (kind === 'diffuser' || kind === 'slats') {
      return makeCanvasTex('bump_oak', 256, (ctx, s) => {
        ctx.fillStyle = '#9C9C9C';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 140; i++) {
          const x = (i * 17) % s;
          ctx.fillStyle = i % 2 ? 'rgba(35,35,35,0.38)' : 'rgba(238,238,238,0.30)';
          ctx.fillRect(x, 0, 2 + (i % 3), s);
        }
      }, 1, 1, false);
    }
    if (kind === 'foam') {
      return makeCanvasTex('bump_foam_pores', 256, (ctx, s) => {
        ctx.fillStyle = '#7C7C7C';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 5200; i++) {
          const v = 50 + ((i * 43) % 140);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect((i * 67) % s, (i * 113) % s, 2, 2);
        }
      }, 3, 6, false);
    }
    return makeCanvasTex(`bump_fabric_${kind}`, 256, (ctx, s) => {
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, s, s);
      const step = 4;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const warp = ((x / step + y / step) % 2) === 0;
          ctx.fillStyle = warp ? '#C6C6C6' : '#585858';
          ctx.fillRect(x, y, step - 1, step - 1);
        }
      }
    }, 4, 6, false);
  }

  function getRoughnessTexture(kind) {
    if (!hdEnabled) return null;
    if (kind === 'perforated') {
      return makeCanvasTex('rough_perf', 256, (ctx, s) => {
        ctx.fillStyle = '#868686';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#FAFAFA';
        const step = s * (20 / 256);
        const start = s * (12 / 256);
        const rad = s * (4.3 / 256);
        for (let x = start; x < s; x += step) {
          for (let y = start; y < s; y += step) {
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 4, false);
    }
    if (kind === 'diffuser' || kind === 'slats') {
      return makeCanvasTex('rough_wood', 256, (ctx, s) => {
        ctx.fillStyle = '#929292';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = i % 2 ? '#787878' : '#ADADAD';
          ctx.fillRect((i * 19) % s, 0, 2, s);
        }
      }, 1, 1, false);
    }
    return makeCanvasTex(`rough_cloth_${kind}`, 256, (ctx, s) => {
      ctx.fillStyle = '#DEDEDE';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) {
        ctx.fillStyle = (y % 8 === 0) ? '#F0F0F0' : '#CCCCCC';
        ctx.fillRect(0, y, s, 2);
      }
    }, 4, 6, false);
  }

  function getFloorTexture(type, L, W) {
    if (type === 'hardwood') {
      return makeCanvasTex('floor_wood', 512, (ctx, s) => {
        ctx.fillStyle = '#8A6240';
        ctx.fillRect(0, 0, s, s);
        const planks = 6;
        const pw = s / planks;
        for (let i = 0; i < planks; i++) {
          const tone = 118 + ((i * 19) % 28);
          ctx.fillStyle = `rgb(${tone + 18}, ${tone - 14}, ${tone - 42})`;
          ctx.fillRect(i * pw + 1, 0, pw - 2, s);
          ctx.fillStyle = 'rgba(30, 15, 5, 0.14)';
          for (let g = 0; g < 18; g++) {
            const gy = (g * 29 + i * 47) % s;
            ctx.fillRect(i * pw + 3, gy, pw - 6, 1.5);
          }
          ctx.fillStyle = 'rgba(20, 10, 4, 0.45)';
          ctx.fillRect(i * pw, 0, 2, s);
          const seamY = ((i * 173 + 80) % s);
          ctx.fillRect(i * pw, seamY, pw, 2);
        }
      }, Math.max(1, Math.round(W * 0.9)), Math.max(1, Math.round(L * 0.9)));
    }
    // Ковролин кинотеатра
    return makeCanvasTex('floor_carpet', 256, (ctx, s) => {
      ctx.fillStyle = '#1C2230';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 4200; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        const v = 22 + ((i * 31) % 24);
        ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 14})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }, Math.max(2, Math.round(W * 1.6)), Math.max(2, Math.round(L * 1.6)));
  }

  function makeSeamlessTex(key, baseSize, drawFn, isColor = true) {
    // Базовое разрешение 512x512 в HD и 1024x1024 в 4K с максимальной анизотропией и бесшовным тайлом (repeat 1x1 под World-Space UV)
    return makeCanvasTex(key, baseSize, drawFn, 1, 1, isColor);
  }

  function hash2D(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  // Бесшовный периодический 2D-шум с периодом periodCells (левый край = правый, верх = низ)
  function periodicNoise2D(u, v, periodCells, seed = 0) {
    const x = u * periodCells;
    const y = v * periodCells;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const ix0 = ((x0 % periodCells) + periodCells) % periodCells;
    const iy0 = ((y0 % periodCells) + periodCells) % periodCells;
    const ix1 = (ix0 + 1) % periodCells;
    const iy1 = (iy0 + 1) % periodCells;
    const n00 = hash2D(ix0 + seed * 17, iy0 + seed * 31);
    const n10 = hash2D(ix1 + seed * 17, iy0 + seed * 31);
    const n01 = hash2D(ix0 + seed * 17, iy1 + seed * 31);
    const n11 = hash2D(ix1 + seed * 17, iy1 + seed * 31);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  }

  function getWallFinishTextures(finishId, isTinted = true) {
    const fId = normalizeWallFinishId(finishId, 'paint');
    const spec = WALL_FINISHES[fId] || WALL_FINISHES.paint;
    const baseSize = 512;

    if (fId === 'paint') {
      const map = makeSeamlessTex('fin_paint_map', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const stipple = periodicNoise2D(u, v, 64, 1) * 0.65 + periodicNoise2D(u, v, 128, 2) * 0.35;
            const roll = periodicNoise2D(u, v, 8, 3);
            const lum = Math.round(226 + stipple * 14 + roll * 6);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, true);
      const bumpMap = makeSeamlessTex('fin_paint_bump', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const n = periodicNoise2D(u, v, 72, 4) * 0.6 + periodicNoise2D(u, v, 144, 5) * 0.4;
            const lum = Math.round(108 + n * 48);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, false);
      const roughnessMap = makeSeamlessTex('fin_paint_rough', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const lum = Math.round(218 + periodicNoise2D(x / s, v, 48, 6) * 26);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, false);
      return { map, bumpMap, roughnessMap, bumpScale: 0.003, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
    }

    if (fId === 'plaster') {
      const map = makeSeamlessTex('fin_plaster_map', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const n1 = periodicNoise2D(u, v, 6, 10);
            const n2 = periodicNoise2D(u, v, 18, 11);
            const n3 = periodicNoise2D(u, v, 64, 12);
            const trowel = Math.sin((u * 4 + n1 * 1.4) * Math.PI * 2) * 0.5 + 0.5;
            const lum = Math.round(208 + n1 * 18 + n2 * 12 + trowel * 10 + n3 * 8);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, true);
      const bumpMap = makeSeamlessTex('fin_plaster_bump', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const ridge = periodicNoise2D(u, v, 8, 13) * 0.5 + periodicNoise2D(u, v, 32, 14) * 0.3 + periodicNoise2D(u, v, 96, 15) * 0.2;
            const lum = Math.round(78 + ridge * 112);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, false);
      const roughnessMap = makeSeamlessTex('fin_plaster_rough', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const lum = Math.round(182 + periodicNoise2D(x / s, v, 12, 16) * 58);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, false);
      return { map, bumpMap, roughnessMap, bumpScale: 0.009, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
    }

    if (fId === 'fabric') {
      const map = makeSeamlessTex('fin_fabric_map', baseSize, (ctx, s) => {
        ctx.fillStyle = '#DCDCDC';
        ctx.fillRect(0, 0, s, s);
        const thread = Math.max(4, Math.round(s / 64));
        for (let y = 0; y < s; y += thread) {
          for (let x = 0; x < s; x += thread) {
            const tx = (x / thread) % 2;
            const ty = (y / thread) % 2;
            const n = (hash2D(x, y) - 0.5) * 14;
            const base = (tx ^ ty) ? 236 : 210;
            const v = Math.max(170, Math.min(250, Math.round(base + n)));
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(x, y, thread - 1, thread - 1);
            ctx.fillStyle = 'rgba(0,0,0,0.08)';
            ctx.fillRect(x + thread - 1, y, 1, thread);
            ctx.fillRect(x, y + thread - 1, thread, 1);
          }
        }
      }, true);
      const bumpMap = makeSeamlessTex('fin_fabric_bump', baseSize, (ctx, s) => {
        ctx.fillStyle = '#484848';
        ctx.fillRect(0, 0, s, s);
        const thread = Math.max(4, Math.round(s / 64));
        for (let y = 0; y < s; y += thread) {
          for (let x = 0; x < s; x += thread) {
            const up = (((x / thread) + (y / thread)) % 2) === 0;
            ctx.fillStyle = up ? '#DCDCDC' : '#8A8A8A';
            ctx.fillRect(x, y, thread - 1, thread - 1);
          }
        }
      }, false);
      const roughnessMap = makeSeamlessTex('fin_fabric_rough', baseSize, (ctx, s) => {
        ctx.fillStyle = '#EBEBEB';
        ctx.fillRect(0, 0, s, s);
        const thread = Math.max(4, Math.round(s / 64));
        for (let y = 0; y < s; y += thread) {
          ctx.fillStyle = (y / thread) % 2 ? '#F6F6F6' : '#DADADA';
          ctx.fillRect(0, y, s, thread);
        }
      }, false);
      return { map, bumpMap, roughnessMap, bumpScale: 0.011, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
    }

    if (fId === 'wallpaper') {
      const map = makeSeamlessTex('fin_wallpaper_map', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const rib = Math.sin(u * Math.PI * 2 * 96) * 4;
            const fleece = periodicNoise2D(u, v, 48, 20) * 14;
            const seam = x < Math.max(1, Math.round(s / 512)) ? -22 : 0;
            const lum = Math.max(175, Math.min(248, Math.round(228 + rib + fleece + seam)));
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, true);
      const bumpMap = makeSeamlessTex('fin_wallpaper_bump', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const rib = Math.sin(u * Math.PI * 2 * 96) * 18;
            const fleece = periodicNoise2D(u, v, 48, 21) * 44;
            const seam = x < Math.max(1, Math.round(s / 512)) ? -55 : 0;
            const lum = Math.max(30, Math.min(230, Math.round(128 + rib + fleece + seam)));
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, false);
      const roughnessMap = makeSeamlessTex('fin_wallpaper_rough', baseSize, (ctx, s) => {
        ctx.fillStyle = '#D4D4D4';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#E6E6E6';
        for (let x = 0; x < s; x += Math.max(2, Math.round(s / 128))) ctx.fillRect(x, 0, 1, s);
      }, false);
      return { map, bumpMap, roughnessMap, bumpScale: 0.005, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
    }

    if (fId === 'brick_decor') {
      // Строго физический масштаб: 4 кирпича x 8 рядов на тайле 1.04 x 0.60 м (250x65 мм + шов 10 мм)
      const mapKey = isTinted ? 'fin_brick_painted_map' : 'fin_brick_natural_map';
      const map = makeSeamlessTex(mapKey, baseSize, (ctx, s) => {
        ctx.fillStyle = isTinted ? '#C2C2C2' : '#B5ADA3';
        ctx.fillRect(0, 0, s, s);
        const cols = 4, rows = 8;
        const bw = s / cols;
        const bh = s / rows;
        const jointX = Math.max(2, bw * (0.010 / 0.260));
        const jointY = Math.max(2, bh * (0.010 / 0.075));

        for (let r = 0; r < rows; r++) {
          const shift = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const cWrapped = ((c % cols) + cols) % cols;
            const h = hash2D(cWrapped * 7 + r * 13, r * 19 + 3);
            const bx = c * bw + shift + jointX * 0.5;
            const by = r * bh + jointY * 0.5;
            const w = bw - jointX;
            const hgt = bh - jointY;
            if (isTinted) {
              const lum = Math.round(220 + (h - 0.5) * 24);
              ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
            } else {
              const red = Math.round(146 + (h - 0.5) * 34);
              const grn = Math.round(80 + (h - 0.5) * 22);
              const blu = Math.round(60 + (h - 0.5) * 18);
              ctx.fillStyle = `rgb(${red},${grn},${blu})`;
            }
            ctx.fillRect(bx, by, w, hgt);

            // Микрофактура глины на кирпиче
            for (let p = 0; p < 28; p++) {
              const px = bx + hash2D(cWrapped + p, r * 5) * Math.max(1, w - 3);
              const py = by + hash2D(r + p * 3, cWrapped * 11) * Math.max(1, hgt - 2);
              ctx.fillStyle = p % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)';
              ctx.fillRect(px, py, 3, 2);
            }
          }
        }
      }, true);
      const bumpMap = makeSeamlessTex('fin_brick_bump', baseSize, (ctx, s) => {
        ctx.fillStyle = '#383838';
        ctx.fillRect(0, 0, s, s);
        const cols = 4, rows = 8;
        const bw = s / cols, bh = s / rows;
        const jointX = Math.max(2, bw * (0.010 / 0.260));
        const jointY = Math.max(2, bh * (0.010 / 0.075));
        for (let r = 0; r < rows; r++) {
          const shift = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const cWrapped = ((c % cols) + cols) % cols;
            const lum = Math.round(198 + hash2D(cWrapped, r) * 30);
            ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
            ctx.fillRect(c * bw + shift + jointX * 0.5, r * bh + jointY * 0.5, bw - jointX, bh - jointY);
          }
        }
      }, false);
      const roughnessMap = makeSeamlessTex('fin_brick_rough', baseSize, (ctx, s) => {
        ctx.fillStyle = '#ECECEC';
        ctx.fillRect(0, 0, s, s);
        const cols = 4, rows = 8;
        const bw = s / cols, bh = s / rows;
        for (let r = 0; r < rows; r++) {
          const shift = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle = '#CECECE';
            ctx.fillRect(c * bw + shift + 3, r * bh + 3, bw - 6, bh - 6);
          }
        }
      }, false);
      return { map, bumpMap, roughnessMap, bumpScale: 0.016, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
    }

    if (fId === 'arch_concrete') {
      // Архитектурный бетон: щит 1.20 x 0.60 м, швы опалубки и заглушки шпилек
      const mapKey = isTinted ? 'fin_aconc_tinted_map' : 'fin_aconc_nat_map';
      const map = makeSeamlessTex(mapKey, baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        const base = isTinted ? 214 : 138;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const u = x / s;
            const n = periodicNoise2D(u, v, 6, 30) * 16 + periodicNoise2D(u, v, 24, 31) * 10 + periodicNoise2D(u, v, 96, 32) * 8;
            const seam = (x < 2 || y < 2) ? -28 : 0;
            const lum = Math.max(85, Math.min(245, Math.round(base + n + seam)));
            const idx = (y * s + x) * 4;
            d[idx] = lum;
            d[idx + 1] = lum + (isTinted ? 0 : 2);
            d[idx + 2] = lum + (isTinted ? 0 : 6);
            d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        // 4 заглушки от шпилек опалубки
        const holes = [[0.14, 0.24], [0.86, 0.24], [0.14, 0.76], [0.86, 0.76]];
        holes.forEach(([hx, hy]) => {
          ctx.fillStyle = isTinted ? 'rgba(90,90,90,0.45)' : 'rgba(65,70,78,0.55)';
          ctx.beginPath();
          ctx.arc(hx * s, hy * s, s * 0.015, 0, Math.PI * 2);
          ctx.fill();
        });
      }, true);
      const bumpMap = makeSeamlessTex('fin_aconc_bump', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const seam = (x < 2 || y < 2) ? -55 : 0;
            const lum = Math.max(40, Math.round(135 + periodicNoise2D(x / s, v, 48, 33) * 35 + seam));
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        [[0.14, 0.24], [0.86, 0.24], [0.14, 0.76], [0.86, 0.76]].forEach(([hx, hy]) => {
          ctx.fillStyle = '#303030';
          ctx.beginPath();
          ctx.arc(hx * s, hy * s, s * 0.016, 0, Math.PI * 2);
          ctx.fill();
        });
      }, false);
      const roughnessMap = makeSeamlessTex('fin_aconc_rough', baseSize, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const d = img.data;
        for (let y = 0; y < s; y++) {
          const v = y / s;
          for (let x = 0; x < s; x++) {
            const lum = Math.round(165 + periodicNoise2D(x / s, v, 24, 34) * 52);
            const idx = (y * s + x) * 4;
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }, false);
      return { map, bumpMap, roughnessMap, bumpScale: 0.010, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
    }

    // wood_veneer — 3 шпонированные панели на тайле 0.90 x 1.20 м с вертикальными V-рустами
    const mapKey = isTinted ? 'fin_wood_tinted_map' : 'fin_wood_nat_map';
    const map = makeSeamlessTex(mapKey, baseSize, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      const d = img.data;
      const panels = 3;
      const pw = s / panels;
      for (let y = 0; y < s; y++) {
        const v = y / s;
        for (let x = 0; x < s; x++) {
          const pIdx = Math.floor(x / pw);
          const localX = x - pIdx * pw;
          const isGroove = localX < 2 || localX > pw - 2;
          const grain = Math.sin(((x / s) * 18 + periodicNoise2D(x / s, v, 4, pIdx + 40) * 1.8) * Math.PI * 2) * 0.5 + 0.5;
          const fiber = periodicNoise2D(x / s, v, 64, 45) * 0.25;
          const panelShift = ((pIdx % 3) - 1) * 8;
          const k = grain * 26 + fiber * 18 + panelShift - (isGroove ? 55 : 0);
          const idx = (y * s + x) * 4;
          if (isTinted) {
            const lum = Math.max(90, Math.min(245, Math.round(208 + k * 0.8)));
            d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum;
          } else {
            d[idx] = Math.max(40, Math.min(230, Math.round(148 + k)));
            d[idx + 1] = Math.max(25, Math.min(200, Math.round(104 + k * 0.78)));
            d[idx + 2] = Math.max(15, Math.min(170, Math.round(64 + k * 0.55)));
          }
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }, true);
    const bumpMap = makeSeamlessTex('fin_wood_bump', baseSize, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      const d = img.data;
      const pw = s / 3;
      for (let y = 0; y < s; y++) {
        const v = y / s;
        for (let x = 0; x < s; x++) {
          const localX = x % pw;
          const groove = (localX < 2 || localX > pw - 2) ? -80 : 0;
          const grain = Math.sin(((x / s) * 18 + periodicNoise2D(x / s, v, 4, 40) * 1.8) * Math.PI * 2) * 18;
          const lum = Math.max(20, Math.min(220, Math.round(138 + grain + groove)));
          const idx = (y * s + x) * 4;
          d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }, false);
    const roughnessMap = makeSeamlessTex('fin_wood_rough', baseSize, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      const d = img.data;
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const lum = Math.round(138 + periodicNoise2D(x / s, y / s, 16, 48) * 32);
          const idx = (y * s + x) * 4;
          d[idx] = lum; d[idx + 1] = lum; d[idx + 2] = lum; d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }, false);
    return { map, bumpMap, roughnessMap, bumpScale: 0.008, roughness: spec.roughness, metalness: spec.metalness, tileW: spec.tileW, tileH: spec.tileH };
  }

  function getPanelTexture(matType) {
    if (matType === 'tinted_neutral') {
      return makeCanvasTex('fabric_tinted_neutral', 256, (ctx, s) => {
        ctx.fillStyle = '#EFEFEF';
        ctx.fillRect(0, 0, s, s);
        const step = 4;
        for (let y = 0; y < s; y += step) {
          for (let x = 0; x < s; x += step) {
            const even = ((x / step + y / step) % 2) === 0;
            ctx.fillStyle = even ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)';
            ctx.fillRect(x, y, step - 1, step - 1);
          }
        }
      }, 4, 6);
    }
    if (matType === 'perforated_neutral') {
      return makeCanvasTex('panel_perf_neutral', 256, (ctx, s) => {
        ctx.fillStyle = '#EAEAEA';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        for (let y = 0; y < s; y += 6) ctx.fillRect(0, y, s, 1);
        ctx.fillStyle = '#12151B';
        for (let x = 12; x < s; x += 20) {
          for (let y = 12; y < s; y += 20) {
            ctx.beginPath();
            ctx.arc(x, y, 4.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 4);
    }
    if (matType === 'wood_neutral') {
      return makeCanvasTex('wood_neutral', 256, (ctx, s) => {
        ctx.fillStyle = '#E8E8E8';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 110; i++) {
          const x = (i * 17) % s;
          ctx.fillStyle = i % 2 ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.12)';
          ctx.fillRect(x, 0, 2 + (i % 3), s);
        }
      }, 1, 1);
    }
    if (matType === 'perforated') {
      return makeCanvasTex('panel_perf', 256, (ctx, s) => {
        ctx.fillStyle = '#C9A477';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = 'rgba(95, 62, 32, 0.16)';
        for (let y = 0; y < s; y += 6) ctx.fillRect(0, y, s, 1);
        ctx.fillStyle = '#12151B';
        for (let x = 12; x < s; x += 20) {
          for (let y = 12; y < s; y += 20) {
            ctx.beginPath();
            ctx.arc(x, y, 4.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 4);
    }
    if (matType === 'pet') {
      return makeCanvasTex('panel_pet', 256, (ctx, s) => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 3200; i++) {
          const v = 64 + ((i * 19) % 30);
          ctx.fillStyle = `rgb(${v},${v + 8},${v + 18})`;
          ctx.fillRect((i * 43) % s, (i * 89) % s, 2, 1.5);
        }
      }, 2, 3);
    }
    if (matType === 'diffuser' || matType === 'slats') {
      return makeCanvasTex('wood_oak', 256, (ctx, s) => {
        ctx.fillStyle = '#BA8752';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 110; i++) {
          const x = (i * 17) % s;
          ctx.fillStyle = i % 2 ? 'rgba(82, 46, 18, 0.18)' : 'rgba(232, 195, 142, 0.14)';
          ctx.fillRect(x, 0, 2 + (i % 3), s);
        }
      }, 1, 1);
    }
    if (matType === 'foam') {
      return makeCanvasTex('panel_foam', 256, (ctx, s) => {
        ctx.fillStyle = '#252A34';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 4200; i++) {
          const v = 30 + ((i * 23) % 24);
          ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
          ctx.fillRect((i * 53) % s, (i * 97) % s, 2, 2);
        }
      }, 3, 6);
    }
    // Рогожка / акустический текстиль (broadband / fabric / cloud / basstrap)
    return makeCanvasTex(`fabric_${matType}`, 256, (ctx, s) => {
      const base = matType === 'cloud' ? '#243B38' : (matType === 'basstrap' ? '#2A2242' : '#24374A');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      const step = 4;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const even = ((x / step + y / step) % 2) === 0;
          ctx.fillStyle = even ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.16)';
          ctx.fillRect(x, y, step - 1, step - 1);
        }
      }
    }, 4, 6);
  }

  function getChairTexture() {
    return makeCanvasTex('chair_velour', 256, (ctx, s) => {
      ctx.fillStyle = '#EAECEF';
      ctx.fillRect(0, 0, s, s);
      const step = 4;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const even = ((x / step + y / step) % 2) === 0;
          ctx.fillStyle = even ? 'rgba(255,255,255,0.22)' : 'rgba(30,41,59,0.12)';
          ctx.fillRect(x, y, step - 1, step - 1);
        }
      }
    }, 3, 3);
  }

  function getFoamPyramidGeometry(w, h, depth) {
    const key = `pyr_${w.toFixed(3)}_${h.toFixed(3)}_${depth.toFixed(3)}`;
    if (foamGeoCache.has(key)) return foamGeoCache.get(key);
    const cols = Math.max(4, Math.round(w / 0.06));
    const rows = Math.max(4, Math.round(h / 0.06));
    const cw = w / cols;
    const ch = h / rows;
    const z0 = Math.max(0.012, depth * 0.34);
    const z1 = Math.max(z0 + 0.02, depth);

    const pos = [];
    const uv = [];
    const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, ua, va, ub, vb, uc, vc) => {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      uv.push(ua, va, ub, vb, uc, vc);
    };

    for (let r = 0; r < rows; r++) {
      const y0 = -h * 0.5 + r * ch;
      const y1 = y0 + ch;
      const ym = (y0 + y1) * 0.5;
      const v0 = r / rows, v1 = (r + 1) / rows, vm = (v0 + v1) * 0.5;
      for (let c = 0; c < cols; c++) {
        const x0 = -w * 0.5 + c * cw;
        const x1 = x0 + cw;
        const xm = (x0 + x1) * 0.5;
        const u0 = c / cols, u1 = (c + 1) / cols, um = (u0 + u1) * 0.5;
        pushTri(x0, y0, z0, x1, y0, z0, xm, ym, z1, u0, v0, u1, v0, um, vm);
        pushTri(x1, y0, z0, x1, y1, z0, xm, ym, z1, u1, v0, u1, v1, um, vm);
        pushTri(x1, y1, z0, x0, y1, z0, xm, ym, z1, u1, v1, u0, v1, um, vm);
        pushTri(x0, y1, z0, x0, y0, z0, xm, ym, z1, u0, v1, u0, v0, um, vm);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    foamGeoCache.set(key, geo);
    return geo;
  }

  function getFoamWaveGeometry(w, h, depth) {
    const key = `wave_${w.toFixed(3)}_${h.toFixed(3)}_${depth.toFixed(3)}`;
    if (foamGeoCache.has(key)) return foamGeoCache.get(key);
    const segX = Math.max(28, Math.round(w * 64));
    const segY = 2;
    const zBase = Math.max(0.012, depth * 0.36);
    const amp = Math.max(0.016, depth - zBase);
    const geo = new THREE.PlaneGeometry(w, h, segX, segY);
    const posAttr = geo.attributes.position;
    const period = 0.085;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const wave = 0.5 + 0.5 * Math.sin(((px + w * 0.5) / period) * Math.PI * 2);
      posAttr.setZ(i, zBase + amp * wave);
    }
    geo.computeVertexNormals();
    foamGeoCache.set(key, geo);
    return geo;
  }

  function getScreenContentTex(isTv) {
    return makeCanvasTex(isTv ? 'tv_art' : 'proj_art', 512, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, '#091326');
      g.addColorStop(0.5, '#0F2B46');
      g.addColorStop(1, '#1A1138');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      const rg = ctx.createRadialGradient(s * 0.52, s * 0.44, 12, s * 0.52, s * 0.44, s * 0.48);
      rg.addColorStop(0, isTv ? 'rgba(0, 240, 255, 0.36)' : 'rgba(56, 189, 248, 0.22)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '700 22px Manrope, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isTv ? 'DOLBY VISION • ATMOS' : 'DOLBY ATMOS CINEMA', s * 0.5, s * 0.52);
    }, 1, 1);
  }

  function makeBadgeSprite(text, bgHex, borderHex, textHex = '#FFFFFF') {
    const scale = is4k ? 2 : 1;
    const c = document.createElement('canvas');
    c.width = 256 * scale;
    c.height = 80 * scale;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    ctx.font = '800 32px Manrope, sans-serif';
    const tw = Math.min(220, Math.max(76, ctx.measureText(text).width + 36));
    const x = (256 - tw) / 2, y = 14, h = 50, r = 16;

    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(x, y, tw, h, r);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, y + h / 2 + 1);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = getTexAnisotropy();
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    mat.userData.ownMap = true;
    const spr = new THREE.Sprite(mat);
    spr.renderOrder = 25;
    spr.scale.set(0.68, 0.215, 1);
    return spr;
  }

  /* ------------------------------------------------------------------------
     B. ТЕМА (Dark / Light / System) И СТУДИЙНЫЙ СВЕТ
     ------------------------------------------------------------------------ */
  function readThemePalette() {
    const tm = getThemeManager();
    const isDark = (tm?.getCurrentTheme?.() || document.documentElement.getAttribute('data-theme')) !== 'light';
    return isDark ? {
      isDark: true,
      bg: new THREE.Color('#060811'),
      fog: new THREE.Color('#060811'),
      hemiSky: new THREE.Color('#93C5FD'),
      hemiGround: new THREE.Color('#1E1B4B'),
      hemiInt: 0.72,
      keyColor: new THREE.Color('#FFF6EB'),
      keyInt: 1.55,
      fillColor: new THREE.Color('#38BDF8'),
      fillInt: 0.55,
      rimColor: new THREE.Color('#A855F7'),
      rimInt: 0.75,
      envInt: 0.65,
      wireHex: 0x00F0FF,
      wireOpacity: 0.34,
      gridMain: 0x26324A,
      gridSub: 0x151C2C,
      wallTint: 0x8BA3C7,
      rayBad: 0xF43F5E,      // непокрытое раннее отражение (алый)
      rayNearWall: 0xF59E0B, // близко к стене — допустимо (оранжевый)
      rayGood: 0x22D3EE,     // поглощено панелью/ковром (циан)
      rayDiff: 0xA78BFA,     // рассеяно диффузором QRD (фиолетовый)
      spkOk: '#00F0FF',
      spkHeight: '#A855F7',
      spkSub: '#8B5CF6',
      spkWarn: '#F59E0B',
      spkBad: '#FF4D6D',
      mlpColor: '#10B981'
    } : {
      isDark: false,
      bg: new THREE.Color('#EAEFF7'),
      fog: new THREE.Color('#EAEFF7'),
      hemiSky: new THREE.Color('#FFFFFF'),
      hemiGround: new THREE.Color('#CBD5E1'),
      hemiInt: 1.12,
      keyColor: new THREE.Color('#FFFBF5'),
      keyInt: 1.75,
      fillColor: new THREE.Color('#DBEAFE'),
      fillInt: 0.68,
      rimColor: new THREE.Color('#93C5FD'),
      rimInt: 0.52,
      envInt: 0.85,
      wireHex: 0x2563EB,
      wireOpacity: 0.42,
      gridMain: 0x94A3B8,
      gridSub: 0xCBD5E1,
      wallTint: 0xFFFFFF,
      rayBad: 0xDC2626,      // непокрытое раннее отражение (красный)
      rayNearWall: 0xD97706, // близко к стене — допустимо (оранжевый)
      rayGood: 0x0284C7,     // поглощено панелью/ковром (синий/циан)
      rayDiff: 0x7C3AED,     // рассеяно диффузором QRD (фиолетовый)
      spkOk: '#2563EB',
      spkHeight: '#7C3AED',
      spkSub: '#6D28D9',
      spkWarn: '#D97706',
      spkBad: '#E11D48',
      mlpColor: '#059669'
    };
  }

  function cloneThemePalette(pal) {
    return {
      ...pal,
      bg: pal.bg.clone(),
      fog: pal.fog.clone(),
      hemiSky: pal.hemiSky.clone(),
      hemiGround: pal.hemiGround.clone(),
      keyColor: pal.keyColor.clone(),
      fillColor: pal.fillColor.clone(),
      rimColor: pal.rimColor.clone()
    };
  }

  function updateTheme(immediate = false) {
    targetThemeCfg = readThemePalette();
    if (!currentThemeCfg || immediate || reducedMotion || !hdEnabled) {
      currentThemeCfg = cloneThemePalette(targetThemeCfg);
      themeLerpT = 1;
      applyThemeValues(currentThemeCfg);
    } else {
      // Обновляем дискретные поля (цвета каркаса, сетки, лучей, бейджей), не сбивая плавный lerp света и фона
      const { bg, fog, hemiSky, hemiGround, keyColor, fillColor, rimColor, hemiInt, keyInt, fillInt, rimInt, envInt } = currentThemeCfg;
      Object.assign(currentThemeCfg, targetThemeCfg, {
        bg, fog, hemiSky, hemiGround, keyColor, fillColor, rimColor, hemiInt, keyInt, fillInt, rimInt, envInt
      });
      themeLerpT = 0;
      wakeRender(600);
    }
    syncScene();
  }

  function markLowPerfActive(durationMs = 850) {
    lowPerfActiveUntil = Math.max(lowPerfActiveUntil, performance.now() + durationMs);
  }

  function wakeRender(durationMs = 500) {
    markLowPerfActive(durationMs);
    if (isInitialized) startLoop();
  }

  function disposeTexCache() {
    texCache.forEach(tex => tex.dispose());
    texCache.clear();
  }

  function disposePhotoTexCache(activeIdsSet = null) {
    photoTexCache.forEach((cached, id) => {
      if (!activeIdsSet || !activeIdsSet.has(id)) {
        cached.texture?.dispose?.();
        photoTexCache.delete(id);
      }
    });
  }

  function getWallPhotoTexture(wObj) {
    const texId = wObj?.photoTextureId;
    if (!texId) return null;
    const texStore = typeof window !== 'undefined' ? window.WallTextureStore : null;
    const entry = texStore?.getTexture?.(texId);
    if (!entry || !entry.objectUrl) return null;

    const existing = photoTexCache.get(texId);
    if (existing && existing.rev === entry.rev) {
      return existing.texture;
    }
    if (existing) {
      existing.texture?.dispose?.();
      photoTexCache.delete(texId);
    }

    const loader = new THREE.TextureLoader();
    const tex = loader.load(entry.objectUrl, () => {
      wakeRender(250);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = getTexAnisotropy();
    photoTexCache.set(texId, { rev: entry.rev, texture: tex });
    return tex;
  }

  function ensureEnvRT() {
    if (!renderer || envRT) return;
    pmremGen = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmremGen.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmremGen.dispose();
    pmremGen = null;
  }

  function createMat(params) {
    if (hdEnabled) {
      const { lowColor, lowEmissive, lowEmissiveIntensity, physical, clearcoat, clearcoatRoughness, ior, reflectivity, ...stdParams } = params;
      if (is4k && physical) {
        return new THREE.MeshPhysicalMaterial({
          ...stdParams,
          clearcoat: clearcoat ?? 0,
          clearcoatRoughness: clearcoatRoughness ?? 0.1,
          ior: ior ?? 1.5,
          reflectivity: reflectivity ?? 0.5
        });
      }
      return new THREE.MeshStandardMaterial(stdParams);
    }
    const fallbackColor = params.lowColor !== undefined
      ? params.lowColor
      : (params.color !== undefined ? params.color : 0x64748B);
    const fallbackEmissive = params.lowEmissive !== undefined
      ? params.lowEmissive
      : (params.emissive !== undefined ? params.emissive : 0x000000);
    const fallbackEmissiveInt = params.lowEmissiveIntensity !== undefined
      ? params.lowEmissiveIntensity
      : (params.emissiveIntensity !== undefined ? params.emissiveIntensity : 1);
    return new THREE.MeshLambertMaterial({
      color: fallbackColor,
      map: null,
      emissive: fallbackEmissive,
      emissiveMap: null,
      emissiveIntensity: fallbackEmissiveInt,
      transparent: Boolean(params.transparent),
      opacity: params.opacity !== undefined ? params.opacity : 1,
      side: params.side !== undefined ? params.side : THREE.FrontSide,
      depthWrite: params.depthWrite !== undefined ? params.depthWrite : true
    });
  }

  function addEdgeOutline(mesh, hex = 0x94A3B8, opacity = 0.45) {
    const edges = new THREE.EdgesGeometry(mesh.geometry);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
      color: hex,
      transparent: opacity < 1,
      opacity
    }));
    mesh.add(line);
    return line;
  }

  function applyThemeValues(cfg) {
    if (!scene) return;
    scene.background = cfg.bg;
    if (fogInstance) fogInstance.color.copy(cfg.fog);
    scene.environmentIntensity = hdEnabled ? (is4k ? cfg.envInt * 1.15 : cfg.envInt) : 0;
    if (ambientLight) {
      ambientLight.intensity = cfg.isDark ? 0.72 : 0.78;
    }
    if (hemiLight) {
      hemiLight.color.copy(cfg.hemiSky);
      hemiLight.groundColor.copy(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiInt;
    }
    if (keyLight) {
      keyLight.color.copy(cfg.keyColor);
      keyLight.intensity = hdEnabled ? cfg.keyInt : (cfg.isDark ? 1.05 : 1.08);
    }
    if (fillLight) {
      fillLight.color.copy(hdEnabled ? cfg.fillColor : new THREE.Color(cfg.isDark ? 0xE2E8F0 : 0xFFFFFF));
      fillLight.intensity = hdEnabled ? cfg.fillInt : (cfg.isDark ? 0.56 : 0.54);
    }
    if (rimLight) { rimLight.color.copy(cfg.rimColor); rimLight.intensity = cfg.rimInt; }
  }

  function applyQualitySettings() {
    if (!renderer || !scene) return;
    hdEnabled = qualityMode !== 'sd';
    is4k = qualityMode === '4k';

    renderer.shadowMap.enabled = hdEnabled;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMappingExposure = is4k ? 1.08 : 1.05;

    if (ambientLight) ambientLight.visible = !hdEnabled;
    if (hemiLight) hemiLight.visible = hdEnabled;
    if (keyLight) {
      keyLight.visible = true;
      keyLight.castShadow = hdEnabled;
      const maxTex = renderer.capabilities?.maxTextureSize || 4096;
      const targetShadowRes = is4k ? Math.min(4096, maxTex) : 1024;
      if (keyLight.shadow.mapSize.x !== targetShadowRes) {
        keyLight.shadow.mapSize.set(targetShadowRes, targetShadowRes);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }
      keyLight.shadow.radius = is4k ? 2.4 : 1.0;
      keyLight.shadow.bias = is4k ? -0.00035 : -0.0008;
      keyLight.shadow.normalBias = is4k ? 0.015 : 0;
    }
    if (fillLight) fillLight.visible = true;
    if (rimLight) rimLight.visible = hdEnabled;
    if (screenGlowLight) screenGlowLight.visible = hdEnabled;

    // Сбрасываем кэш текстур, чтобы при переключении SD / HD / 4K перегенерировать bump и разрешение
    disposeTexCache();

    if (hdEnabled) {
      ensureEnvRT();
      scene.environment = envRT?.texture || null;
      scene.fog = fogInstance;
      renderer.shadowMap.needsUpdate = true;
    } else {
      scene.environment = null;
      scene.fog = null;
      if (envRT) {
        envRT.dispose();
        envRT = null;
      }
    }

    if (atmosHalo) atmosHalo.visible = hdEnabled;
    applyThemeValues(currentThemeCfg || readThemePalette());
    resize();
    wakeRender(500);
  }

  const QUALITY_META = {
    sd: { label: 'SD', title: 'SD — схематичный режим (минимальная нагрузка)' },
    hd: { label: 'HD', title: 'HD — сбалансированный PBR и мягкие тени' },
    '4k': { label: '4K', title: '4K — максимальное качество (суперсэмплинг, тени 4096px, bump-карты)' }
  };

  function syncHdUI() {
    const hdBtn = document.getElementById('hdQualityBtn');
    if (hdBtn) {
      const meta = QUALITY_META[qualityMode] || QUALITY_META.hd;
      const lbl = hdBtn.querySelector('.hud-quality-label');
      if (lbl) lbl.textContent = meta.label;
      hdBtn.dataset.quality = qualityMode;
      hdBtn.classList.toggle('is-active', qualityMode !== 'sd');
      hdBtn.classList.toggle('is-4k', qualityMode === '4k');
      hdBtn.title = meta.title;
      hdBtn.setAttribute('aria-label', `Качество 3D-графики: ${meta.label}`);
    }
    const menu = document.getElementById('hdQualityMenu');
    if (menu) {
      menu.querySelectorAll('[data-quality-opt]').forEach(opt => {
        const active = opt.dataset.qualityOpt === qualityMode;
        opt.classList.toggle('is-selected', active);
        opt.setAttribute('aria-selected', String(active));
      });
    }
  }

  function setQualityMode(mode) {
    const next = (mode === 'sd' || mode === 'hd' || mode === '4k') ? mode : 'hd';
    qualityMode = next;
    hdEnabled = next !== 'sd';
    is4k = next === '4k';
    if (typeof state !== 'undefined') {
      state.qualityMode = qualityMode;
      state.hdQuality = hdEnabled;
    }
    try {
      localStorage.setItem('atmos3d_quality', qualityMode);
      localStorage.setItem('atmos3d_hd', String(hdEnabled));
    } catch (_) {}
    applyQualitySettings();
    syncHdUI();
    syncScene();
  }

  function syncPanelPriorityUI() {
    const prioBtn = document.getElementById('panelPriorityBtn');
    if (!prioBtn) return;
    const isCeiling = panelPriority === 'ceiling';
    const lbl = prioBtn.querySelector('.hud-prio-label');
    if (lbl) lbl.textContent = isCeiling ? 'Потолок↑' : 'Стены↑';
    prioBtn.classList.toggle('is-active', isCeiling);
    prioBtn.setAttribute('aria-pressed', String(isCeiling));
    const panelsOff = typeof state !== 'undefined' && (!state.layers?.panels || state.compareRaw);
    prioBtn.classList.toggle('is-dimmed', Boolean(panelsOff));
    prioBtn.title = isCeiling
      ? 'Приоритет стыковки: потолочные облака остаются на месте, стеновые панели сдвигаются вниз (нажмите для переключения)'
      : 'Приоритет стыковки: стеновые панели остаются на месте, потолочные облака сдвигаются от стен (нажмите для переключения)';
  }

  function setPanelPriority(nextPriority) {
    panelPriority = nextPriority === 'ceiling' ? 'ceiling' : 'walls';
    if (typeof state !== 'undefined') state.panelPriority = panelPriority;
    syncPanelPriorityUI();
    triggerRecalculateAndSync(false);
  }

  /* ------------------------------------------------------------------------
     C. ОЧИСТКА РЕСУРСОВ GPU (dispose)
     ------------------------------------------------------------------------ */
  function disposeGroup(group) {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const obj = group.children[i];
      obj.traverse(child => {
        if (child.geometry && !child.userData.sharedGeo) {
          child.geometry.dispose();
        }
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach(m => {
            if (m.userData?.ownMap && m.map) m.map.dispose();
            if (!m.userData?.sharedMat) m.dispose();
          });
        }
        if (child.isInstancedMesh && typeof child.dispose === 'function') {
          child.dispose();
        }
      });
      group.remove(obj);
    }
  }

  /* ------------------------------------------------------------------------
     D. ПОСТРОЕНИЕ РЕАЛИСТИЧНЫХ ОБЪЁМОВ СЦЕНЫ
     ------------------------------------------------------------------------ */
  function resolveInwardNormalThree(posThree, uThree, vThree, explicitNormalEng = null, isCeiling = false) {
    const n = new THREE.Vector3().crossVectors(uThree, vThree).normalize();
    let flip = false;

    if (Array.isArray(explicitNormalEng) && explicitNormalEng.length >= 3) {
      const targetN = toV3(explicitNormalEng).normalize();
      flip = n.dot(targetN) < 0;
    } else if (isCeiling || Math.abs(n.y) > 0.7) {
      flip = n.y > 0;
    } else if (state.roomShapeMode === 'polygon' && Array.isArray(state.polygon) && state.polygon.length >= 3) {
      // В полигоне проверяем точку с шагом вдоль +n и -n в плоскости XZ (engine: x=Z_three, z=X_three)
      const eps = 0.08;
      const inPlus = pointInPolygonXZ(posThree.z + n.z * eps, posThree.x + n.x * eps, state.polygon);
      const inMinus = pointInPolygonXZ(posThree.z - n.z * eps, posThree.x - n.x * eps, state.polygon);
      if (!inPlus && inMinus) flip = true;
    } else {
      const toCenter = new THREE.Vector3(-posThree.x, 0, -posThree.z);
      if (n.dot(toCenter) < 0) flip = true;
    }

    if (flip) {
      n.negate();
      uThree.negate();
    }
    return n;
  }

  function orientOnWall(obj, uVecEng, vVecEng, normalOrTarget = null, isCeiling = false) {
    const u = toV3(uVecEng).normalize();
    const v = toV3(vVecEng).normalize();
    const explicitNormal = Array.isArray(normalOrTarget) ? normalOrTarget : null;
    const n = resolveInwardNormalThree(obj.position, u, v, explicitNormal, isCeiling);
    const m = new THREE.Matrix4().makeBasis(u, v, n);
    obj.quaternion.setFromRotationMatrix(m);
  }

  function createPlanarPolygonSlab(poly, isCeiling = false) {
    const shape = new THREE.Shape();
    poly.forEach((pt, idx) => {
      const sx = pt.z;
      const sy = -pt.x;
      if (idx === 0) shape.moveTo(sx, sy);
      else shape.lineTo(sx, sy);
    });
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape, 1);
    geo.rotateX(-Math.PI / 2);

    // Мировая Planar UV (метры) чтобы паркет и ковролин не растягивались на полигонах
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    const uvScale = state.floorBase === 'hardwood' ? 0.9 : 1.6;
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) * uvScale;
      uv[i * 2 + 1] = pos.getZ(i) * uvScale;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

    if (isCeiling) {
      const index = geo.getIndex();
      if (index) {
        const arr = index.array;
        for (let i = 0; i < arr.length; i += 3) {
          const t = arr[i + 1];
          arr[i + 1] = arr[i + 2];
          arr[i + 2] = t;
        }
        index.needsUpdate = true;
      }
      geo.computeVertexNormals();
    }
    return geo;
  }

  function buildRoomShell(pal) {
    const geomInfo = getActiveRoomGeometry(state);
    const { isPoly, poly, walls, screenWallIndex, bounds } = geomInfo;
    const L = isPoly ? bounds.L : state.L;
    const W = isPoly ? bounds.W : state.W;
    const H = state.H;
    const hy = H / 2;
    const scrWall = walls[screenWallIndex] || walls[0];
    const scrAngleY = Math.atan2(scrWall.normal.z, scrWall.normal.x);

    // 1. Пол (в полигональном режиме — ShapeGeometry + Planar UV в метрах)
    const floorTex = hdEnabled ? getFloorTexture(state.floorBase, isPoly ? 1 : L, isPoly ? 1 : W) : null;
    const floorRepW = isPoly ? 1 : Math.max(1, Math.round(W * (state.floorBase === 'hardwood' ? 0.9 : 1.6)));
    const floorRepL = isPoly ? 1 : Math.max(1, Math.round(L * (state.floorBase === 'hardwood' ? 0.9 : 1.6)));
    const floorBump = is4k ? getBumpTexture(state.floorBase === 'hardwood' ? 'floor_wood' : 'floor_carpet', floorRepW, floorRepL) : null;
    const floorMat = createMat({
      map: floorTex,
      bumpMap: floorBump,
      bumpScale: state.floorBase === 'hardwood' ? 0.008 : 0.012,
      physical: state.floorBase === 'hardwood',
      clearcoat: 0.25,
      clearcoatRoughness: 0.34,
      lowColor: state.floorBase === 'hardwood'
        ? (pal.isDark ? 0x4A3828 : 0xD6C3AC)
        : (pal.isDark ? 0x131926 : 0xD5DDE8),
      roughness: state.floorBase === 'carpet' ? 0.94 : 0.42,
      metalness: 0.04
    });

    if (isPoly) {
      const shape = new THREE.Shape();
      poly.forEach((pt, idx) => {
        if (idx === 0) shape.moveTo(pt.z, -pt.x);
        else shape.lineTo(pt.z, -pt.x);
      });
      shape.closePath();
      const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.10, bevelEnabled: false });
      slabGeo.rotateX(-Math.PI / 2);
      slabGeo.translate(0, -0.10, 0);
      const pos = slabGeo.attributes.position;
      const uv = new Float32Array(pos.count * 2);
      const uvScale = state.floorBase === 'hardwood' ? 0.9 : 1.6;
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = pos.getX(i) * uvScale;
        uv[i * 2 + 1] = pos.getZ(i) * uvScale;
      }
      slabGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const floorMesh = new THREE.Mesh(slabGeo, floorMat);
      floorMesh.position.set(0, -hy, 0);
      floorMesh.receiveShadow = hdEnabled;
      roomGroup.add(floorMesh);

      const ceilMesh = new THREE.Mesh(
        createPlanarPolygonSlab(poly, true),
        new THREE.MeshBasicMaterial({
          color: pal.wallTint,
          transparent: true,
          opacity: pal.isDark ? 0.04 : 0.08,
          side: THREE.FrontSide,
          depthWrite: false
        })
      );
      ceilMesh.position.y = hy;
      roomGroup.add(ceilMesh);
    } else {
      const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.10, L + 0.16), floorMat);
      floorMesh.position.set(0, -hy - 0.05, 0);
      floorMesh.receiveShadow = hdEnabled;
      roomGroup.add(floorMesh);
    }

    // Сетка 1 м на полу (показывается в схематичном SD-режиме как масштабная подложка)
    if (!hdEnabled) {
      const gridSpan = Math.ceil(Math.max(L, W));
      const grid = new THREE.GridHelper(gridSpan, gridSpan, pal.gridMain, pal.gridSub);
      grid.position.set((bounds.minZ + bounds.maxZ) * 0.5, -hy + 0.003, (bounds.minX + bounds.maxX) * 0.5);
      grid.material.transparent = true;
      grid.material.opacity = pal.isDark ? 0.28 : 0.36;
      roomGroup.add(grid);
    }

    // 2. N архитектурных стен (Финишная отделка + World-Space UV + RAL + cutaway FrontSide)
    const showWallTextures = state.layers?.wallTextures !== false;
    const wallMatCache = new Map();

    const getTransparentWallMat = isGlass => {
      const key = `trans_${isGlass}_${hdEnabled}_${pal.isDark}`;
      if (wallMatCache.has(key)) return wallMatCache.get(key);
      const m = hdEnabled
        ? createMat({
            color: isGlass ? 0x67E8F9 : pal.wallTint,
            transparent: true,
            opacity: isGlass ? 0.22 : (pal.isDark ? 0.13 : 0.22),
            roughness: isGlass ? 0.04 : 0.85,
            metalness: 0.02,
            envMapIntensity: is4k ? 0.55 : 0.35,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        : new THREE.MeshBasicMaterial({
            color: isGlass ? 0x67E8F9 : pal.wallTint,
            transparent: true,
            opacity: isGlass ? 0.14 : (pal.isDark ? 0.08 : 0.14),
            side: THREE.DoubleSide,
            depthWrite: false
          });
      wallMatCache.set(key, m);
      return m;
    };

    const getTexturedWallMat = wObj => {
      const app = resolveWallAppearance(wObj, state);
      const colorHex = app.isTinted ? app.effectiveHex : '#FFFFFF';
      const key = `tex_${app.finishId}_${app.isTinted ? colorHex : 'nat'}_${qualityMode}_${pal.isDark}`;
      if (wallMatCache.has(key)) return { mat: wallMatCache.get(key), app };

      const pbr = hdEnabled ? getWallFinishTextures(app.finishId, app.isTinted) : null;
      const tintColor = new THREE.Color(colorHex);
      const sdColor = new THREE.Color(app.effectiveHex);

      const m = hdEnabled
        ? createMat({
            color: tintColor,
            map: pbr.map,
            bumpMap: pbr.bumpMap,
            bumpScale: pbr.bumpScale,
            roughnessMap: pbr.roughnessMap,
            roughness: pbr.roughness,
            metalness: pbr.metalness,
            envMapIntensity: is4k ? 0.48 : 0.32,
            side: THREE.FrontSide // Cutaway: ближние к камере стены скрыты, внутренние и все стены в FPV видны
          })
        : createMat({
            color: sdColor,
            lowColor: sdColor,
            side: THREE.FrontSide
          });
      wallMatCache.set(key, m);
      return { mat: m, app };
    };

    const createWallGeoWithOpenings = (wallLen, wallH, wallOpenings, tileW, tileH) => {
      const halfW = wallLen * 0.5;
      const halfH = wallH * 0.5;
      let geo;
      if (wallOpenings && wallOpenings.length > 0) {
        const wallShape = new THREE.Shape();
        wallShape.moveTo(-halfW, -halfH);
        wallShape.lineTo(halfW, -halfH);
        wallShape.lineTo(halfW, halfH);
        wallShape.lineTo(-halfW, halfH);
        wallShape.closePath();

        const holeBoxes = [];
        wallOpenings.forEach(op => {
          const x0 = Math.max(-halfW + 0.004, op.uMin);
          const x1 = Math.min(halfW - 0.004, op.uMax);
          const y0 = Math.max(-halfH + 0.004, op.vMin);
          const y1 = Math.min(halfH - 0.004, op.vMax);
          if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
          if (holeBoxes.some(b => x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0)) return;
          holeBoxes.push({ x0, x1, y0, y1 });

          const holePath = new THREE.Path();
          holePath.moveTo(x0, y0);
          holePath.lineTo(x0, y1);
          holePath.lineTo(x1, y1);
          holePath.lineTo(x1, y0);
          holePath.closePath();
          wallShape.holes.push(holePath);
        });
        geo = new THREE.ShapeGeometry(wallShape, 1);
      } else {
        geo = new THREE.PlaneGeometry(wallLen, wallH);
      }

      // World-Space UV в метрах: единый физический масштаб отделки на стене любой длины
      const posAttr = geo.attributes.position;
      const uvArr = new Float32Array(posAttr.count * 2);
      const tw = Math.max(0.1, tileW || 0.6);
      const th = Math.max(0.1, tileH || 0.6);
      for (let i = 0; i < posAttr.count; i++) {
        uvArr[i * 2] = (posAttr.getX(i) + halfW) / tw;
        uvArr[i * 2 + 1] = (posAttr.getY(i) + halfH) / th;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      return geo;
    };

    const activePhotoIds = new Set([
      ...walls.map(w => w.photoTextureId),
      state.ceilingPhotoTextureId,
      ...(state.simResult?.panels3D || []).map(p => p.printTextureId),
      ...Object.values(state.panelOverrides || {}).map(o => o?.printTextureId),
      ...(state.manualPanels || []).map(mp => mp?.printTextureId)
    ].filter(Boolean));
    disposePhotoTexCache(activePhotoIds);

    const showWallPhotos = state.layers?.wallPhotos !== false;

    // Фото-текстура потолка (для ориентирования по люстрам и светильникам)
    const ceilPhotoTex = (showWallPhotos && state.ceilingPhotoTextureId)
      ? getWallPhotoTexture({ photoTextureId: state.ceilingPhotoTextureId })
      : null;
    if (ceilPhotoTex) {
      const ceilPhotoGeo = createPlanarPolygonSlab(poly, true);
      const cPos = ceilPhotoGeo.attributes.position;
      const cUv = new Float32Array(cPos.count * 2);
      const spanW = Math.max(0.01, bounds.W);
      const spanL = Math.max(0.01, bounds.L);
      for (let i = 0; i < cPos.count; i++) {
        cUv[i * 2] = (cPos.getX(i) - bounds.minZ) / spanW;
        cUv[i * 2 + 1] = 1 - (cPos.getZ(i) - bounds.minX) / spanL;
      }
      ceilPhotoGeo.setAttribute('uv', new THREE.BufferAttribute(cUv, 2));

      // Внутренняя сторона потолка (взгляд снизу / из зала / с MLP)
      const ceilInnerMat = hdEnabled
        ? createMat({
            color: 0xFFFFFF,
            map: ceilPhotoTex,
            roughness: 0.85,
            metalness: 0.02,
            envMapIntensity: 0.22,
            side: THREE.FrontSide
          })
        : new THREE.MeshBasicMaterial({
            color: 0xFFFFFF,
            map: ceilPhotoTex,
            side: THREE.FrontSide
          });
      const ceilInnerMesh = new THREE.Mesh(ceilPhotoGeo, ceilInnerMat);
      ceilInnerMesh.position.y = hy - 0.003;
      ceilInnerMesh.receiveShadow = hdEnabled;
      ceilInnerMesh.userData = { isPhotoCeiling: true };
      roomGroup.add(ceilInnerMesh);

      // Полупрозрачный слой при взгляде сверху («План сверху» / «Изометрия») для расстановки облаков вокруг люстр
      if (state.ceilingPhotoSeeThrough !== false) {
        const ceilTopMat = new THREE.MeshBasicMaterial({
          color: 0xFFFFFF,
          map: ceilPhotoTex,
          transparent: true,
          opacity: pal.isDark ? 0.24 : 0.28,
          depthWrite: false,
          side: THREE.BackSide
        });
        const ceilTopMesh = new THREE.Mesh(ceilPhotoGeo, ceilTopMat);
        ceilTopMesh.userData = { sharedGeo: true, isPhotoCeilingOverlay: true };
        ceilTopMesh.position.y = hy - 0.001;
        ceilTopMesh.renderOrder = 2;
        roomGroup.add(ceilTopMesh);
      }
    }

    const edgePts = [];
    walls.forEach(wObj => {
      const wallAngleY = Math.atan2(wObj.normal.z, wObj.normal.x);
      const wallOpenings = (state.simResult?.openings || []).filter(op => op.wallIndex === wObj.index);
      let mat, wGeo;
      if (showWallTextures) {
        const res = getTexturedWallMat(wObj);
        mat = res.mat;
        wGeo = createWallGeoWithOpenings(wObj.length, H, wallOpenings, res.app.finish.tileW, res.app.finish.tileH);
      } else {
        mat = getTransparentWallMat(wObj.materialId === 'glass');
        wGeo = new THREE.PlaneGeometry(wObj.length, H);
      }
      const wm = new THREE.Mesh(wGeo, mat);
      wm.position.set(wObj.mid.z, 0, wObj.mid.x);
      wm.rotation.y = wallAngleY;
      wm.castShadow = false; // Куллированные внешние стены не должны перекрывать свет от keyLight
      wm.receiveShadow = hdEnabled;
      wm.userData = { wallIndex: wObj.index };
      roomGroup.add(wm);

      // Фото-текстура строго на внутренней поверхности стены (с реальными вырезами под окна и двери)
      const photoTex = showWallPhotos ? getWallPhotoTexture(wObj) : null;
      if (photoTex) {
        const wallOpenings = (state.simResult?.openings || []).filter(op => op.wallIndex === wObj.index);
        const halfW = wObj.length * 0.5;
        let photoGeo;

        if (wallOpenings.length > 0) {
          const wallShape = new THREE.Shape();
          wallShape.moveTo(-halfW, -hy);
          wallShape.lineTo(halfW, -hy);
          wallShape.lineTo(halfW, hy);
          wallShape.lineTo(-halfW, hy);
          wallShape.closePath();

          const holeBoxes = [];
          wallOpenings.forEach(op => {
            const x0 = Math.max(-halfW + 0.004, op.uMin);
            const x1 = Math.min(halfW - 0.004, op.uMax);
            const y0 = Math.max(-hy + 0.004, op.vMin);
            const y1 = Math.min(hy - 0.004, op.vMax);
            if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
            if (holeBoxes.some(b => x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0)) return;
            holeBoxes.push({ x0, x1, y0, y1 });

            const holePath = new THREE.Path();
            holePath.moveTo(x0, y0);
            holePath.lineTo(x0, y1);
            holePath.lineTo(x1, y1);
            holePath.lineTo(x1, y0);
            holePath.closePath();
            wallShape.holes.push(holePath);
          });

          photoGeo = new THREE.ShapeGeometry(wallShape, 1);
          const posAttr = photoGeo.attributes.position;
          const uvArr = new Float32Array(posAttr.count * 2);
          for (let i = 0; i < posAttr.count; i++) {
            uvArr[i * 2] = (posAttr.getX(i) + halfW) / Math.max(0.01, wObj.length);
            uvArr[i * 2 + 1] = (posAttr.getY(i) + hy) / Math.max(0.01, H);
          }
          photoGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        } else {
          photoGeo = new THREE.PlaneGeometry(wObj.length, H);
        }

        const photoMat = hdEnabled
          ? createMat({
              color: 0xFFFFFF,
              map: photoTex,
              roughness: 0.78,
              metalness: 0.02,
              envMapIntensity: 0.25,
              side: THREE.FrontSide
            })
          : new THREE.MeshBasicMaterial({
              color: 0xFFFFFF,
              map: photoTex,
              side: THREE.FrontSide
            });
        // Совместим photoMat с cleanup в disposeGroup (текстурой владеет photoTexCache, поэтому ownMap не ставим)
        const photoMesh = new THREE.Mesh(photoGeo, photoMat);
        // Минимальный внутренний сдвиг 3 мм внутрь зала исключает Z-fighting со стеной
        photoMesh.position.set(
          wObj.mid.z + wObj.normal.z * 0.003,
          0,
          wObj.mid.x + wObj.normal.x * 0.003
        );
        photoMesh.rotation.y = wallAngleY;
        photoMesh.receiveShadow = hdEnabled;
        photoMesh.userData = { wallIndex: wObj.index, isPhotoWall: true };
        roomGroup.add(photoMesh);
      }

      edgePts.push(
        new THREE.Vector3(wObj.p0.z, -hy, wObj.p0.x), new THREE.Vector3(wObj.p1.z, -hy, wObj.p1.x),
        new THREE.Vector3(wObj.p0.z,  hy, wObj.p0.x), new THREE.Vector3(wObj.p1.z,  hy, wObj.p1.x),
        new THREE.Vector3(wObj.p0.z, -hy, wObj.p0.x), new THREE.Vector3(wObj.p0.z,  hy, wObj.p0.x)
      );
    });

    const wire = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(edgePts),
      new THREE.LineBasicMaterial({ color: pal.wireHex, transparent: true, opacity: pal.wireOpacity })
    );
    roomGroup.add(wire);

    // 3. Baffle Wall вдоль экранной стены (под углом screenWall)
    if (state.baffleWall) {
      const bwMat = createMat({ color: 0x161B26, roughness: 0.85, metalness: 0.08 });
      let trimLeft = 0.07;
      let trimRight = 0.07;
      if (isPoly) {
        const prevW = walls[(screenWallIndex - 1 + walls.length) % walls.length];
        const nextW = walls[(screenWallIndex + 1) % walls.length];
        const dotL = (-prevW.tangent.x * scrWall.tangent.x) + (-prevW.tangent.z * scrWall.tangent.z);
        const dotR = (nextW.tangent.x * -scrWall.tangent.x) + (nextW.tangent.z * -scrWall.tangent.z);
        if (dotL > 0.05) trimLeft = Math.min(scrWall.length * 0.28, 0.17 / Math.max(0.35, Math.tan(Math.acos(Math.min(0.95, dotL)))) + 0.05);
        if (dotR > 0.05) trimRight = Math.min(scrWall.length * 0.28, 0.17 / Math.max(0.35, Math.tan(Math.acos(Math.min(0.95, dotR)))) + 0.05);
      }
      const bwLen = Math.max(0.6, scrWall.length - trimLeft - trimRight);
      const bwShift = (trimLeft - trimRight) * 0.5;
      const bw = new THREE.Mesh(new THREE.BoxGeometry(bwLen, H - 0.08, 0.16), bwMat);
      bw.position.set(
        scrWall.mid.z + scrWall.tangent.z * bwShift + scrWall.normal.z * 0.09,
        0,
        scrWall.mid.x + scrWall.tangent.x * bwShift + scrWall.normal.x * 0.09
      );
      bw.rotation.y = scrAngleY;
      bw.castShadow = true;
      bw.receiveShadow = true;
      roomGroup.add(bw);
    }

    // 4. Экран или OLED-ТВ на выбранной стене screenWallIndex
    const { scrW, scrH, scrY, isTv } = getScreenDimensions(state);
    const effectiveAt = Boolean(state.atScreen && !isTv);
    const spkC = state.speakers.C;
    const mlpAlong = (state.mlp.x - scrWall.mid.x) * scrWall.tangent.x + (state.mlp.z - scrWall.mid.z) * scrWall.tangent.z;
    const cAlong = spkC ? ((spkC.x - scrWall.mid.x) * scrWall.tangent.x + (spkC.z - scrWall.mid.z) * scrWall.tangent.z) : mlpAlong;
    const maxScrOff = Math.max(0, scrWall.length * 0.5 - 0.25 - scrW * 0.5);
    const scrU = Math.max(-maxScrOff, Math.min(maxScrOff, mlpAlong * 0.65 + cAlong * 0.35));
    const scrInset = state.baffleWall ? (isTv ? 0.19 : 0.28) : (effectiveAt ? 0.42 : 0.06);

    const scrGroup = new THREE.Group();
    scrGroup.position.set(
      scrWall.mid.z + scrWall.tangent.z * scrU + scrWall.normal.z * scrInset,
      scrY,
      scrWall.mid.x + scrWall.tangent.x * scrU + scrWall.normal.x * scrInset
    );
    scrGroup.rotation.y = scrAngleY;

    const frameDepth = isTv ? 0.035 : 0.045;
    if (hdEnabled) {
      const frameMat = createMat({ color: isTv ? 0x1E293B : 0x0B0D12, roughness: isTv ? 0.35 : 0.92, metalness: isTv ? 0.6 : 0.05 });
      const frameThick = isTv ? 0.032 : 0.065;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(scrW + frameThick * 2, frameThick, frameDepth), frameMat);
      topBar.position.set(0, scrH / 2 + frameThick / 2, 0);
      const botBar = topBar.clone();
      botBar.position.set(0, -scrH / 2 - frameThick / 2, 0);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, scrH, frameDepth), frameMat);
      leftBar.position.set(-scrW / 2 - frameThick / 2, 0, 0);
      const rightBar = leftBar.clone();
      rightBar.position.set(scrW / 2 + frameThick / 2, 0, 0);
      scrGroup.add(topBar, botBar, leftBar, rightBar);
    }

    const scrTex = hdEnabled ? getScreenContentTex(isTv) : null;
    const scrMat = hdEnabled
      ? createMat({
          map: scrTex,
          physical: isTv,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          emissive: new THREE.Color(isTv ? 0x1E3A5F : 0x0C2338),
          emissiveMap: scrTex,
          emissiveIntensity: pal.isDark ? 0.72 : 0.28,
          roughness: isTv ? 0.10 : 0.65,
          metalness: isTv ? 0.2 : 0.02,
          transparent: effectiveAt,
          opacity: effectiveAt ? 0.62 : 0.98,
          side: THREE.DoubleSide
        })
      : new THREE.MeshBasicMaterial({
          color: isTv ? 0x1E3A5F : 0x132A45,
          transparent: effectiveAt,
          opacity: effectiveAt ? 0.55 : 0.92,
          side: THREE.DoubleSide
        });
    const scrSurface = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrH), scrMat);
    scrSurface.position.z = frameDepth * 0.3;
    if (!hdEnabled) addEdgeOutline(scrSurface, pal.wireHex, 0.75);
    scrGroup.add(scrSurface);

    const scrLabel = makeBadgeSprite(
      isTv ? `ТВ ${state.screenDiag}"` : `ЭКРАН ${state.screenDiag}"${effectiveAt ? ' (AT)' : ''}`,
      pal.isDark ? 'rgba(9, 14, 28, 0.86)' : 'rgba(255, 255, 255, 0.92)',
      isTv ? '#94A3B8' : (pal.isDark ? '#00F0FF' : '#2563EB'),
      pal.isDark ? '#F3F4F6' : '#111827'
    );
    scrLabel.position.set(0, scrH / 2 + 0.22, 0.04);
    scrGroup.add(scrLabel);
    roomGroup.add(scrGroup);

    if (screenGlowLight) {
      screenGlowLight.position.set(
        scrGroup.position.x + scrWall.normal.z * 0.25,
        scrY,
        scrGroup.position.z + scrWall.normal.x * 0.25
      );
      screenGlowLight.intensity = pal.isDark ? 0.65 : 0.15;
    }

    // 5. Окна, шторы блэкаут и двери
    (state.simResult?.openings || []).forEach(op => {
      const opGroup = new THREE.Group();
      toV3(op.center, opGroup.position);
      orientOnWall(opGroup, op.uVec, op.vVec, op.normal || null, false);

      const frameM = createMat({
        color: op.kind === 'door' ? 0x5C3D2E : 0x334155,
        roughness: 0.55,
        metalness: 0.15
      });

      const ft = 0.055;
      const fd = 0.09;
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(op.width, ft, fd), frameM);
      fTop.position.set(0, op.height / 2 - ft / 2, 0);
      const fLeft = new THREE.Mesh(new THREE.BoxGeometry(ft, op.height, fd), frameM);
      fLeft.position.set(-op.width / 2 + ft / 2, 0, 0);
      const fRight = fLeft.clone();
      fRight.position.set(op.width / 2 - ft / 2, 0, 0);
      opGroup.add(fTop, fLeft, fRight);

      if (op.kind === 'window') {
        const fBot = fTop.clone();
        fBot.position.set(0, -op.height / 2 + ft / 2, 0);
        opGroup.add(fBot);
        if (hdEnabled) {
          const sill = new THREE.Mesh(new THREE.BoxGeometry(op.width + 0.08, 0.035, 0.16), frameM);
          sill.position.set(0, -op.height / 2, 0.05);
          opGroup.add(sill);
        }

        const glassMat = hdEnabled
          ? createMat({
              color: 0xBAE6FD,
              physical: true,
              clearcoat: 1.0,
              clearcoatRoughness: 0.03,
              ior: 1.52,
              reflectivity: 0.92,
              transparent: true,
              opacity: 0.28,
              roughness: 0.04,
              metalness: 0.08
            })
          : new THREE.MeshBasicMaterial({
              color: 0xBAE6FD,
              transparent: true,
              opacity: 0.22
            });
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(op.width - ft * 2, op.height - ft * 2), glassMat);
        opGroup.add(glass);

        if (op.subtype === 'window_curtain') {
          const segW = is4k ? Math.max(48, Math.round(op.width * 48)) : (hdEnabled ? Math.max(24, Math.round(op.width * 24)) : 1);
          const segH = is4k ? 4 : (hdEnabled ? 2 : 1);
          const cGeo = new THREE.PlaneGeometry(op.width + 0.14, op.height + 0.12, segW, segH);
          if (hdEnabled) {
            const posAttr = cGeo.attributes.position;
            for (let i = 0; i < posAttr.count; i++) {
              const px = posAttr.getX(i);
              posAttr.setZ(i, Math.sin((px / (op.width + 0.14)) * Math.PI * 12) * 0.038 + 0.065);
            }
            cGeo.computeVertexNormals();
          }
          const cMat = createMat({
            color: 0x3B235A,
            bumpMap: is4k ? getBumpTexture('fabric_curtain') : null,
            bumpScale: 0.006,
            roughness: 0.92,
            metalness: 0.02,
            side: THREE.DoubleSide
          });
          const curtain = new THREE.Mesh(cGeo, cMat);
          curtain.castShadow = hdEnabled;
          if (!hdEnabled) curtain.position.z = 0.04;
          opGroup.add(curtain);

          if (hdEnabled) {
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, op.width + 0.24, is4k ? 24 : 12), frameM);
            rod.rotation.z = Math.PI / 2;
            rod.position.set(0, op.height / 2 + 0.07, 0.08);
            opGroup.add(rod);
          }
        }
      } else {
        // Дверь с полотном и дугой открывания
        const leafW = op.width - ft * 2;
        const leafH = op.height - ft;
        const doorLeafMat = createMat({
          color: op.subtype === 'door_acoustic' ? 0x6B442E : 0xA47551,
          roughness: 0.58,
          metalness: 0.05
        });
        const pivot = new THREE.Group();
        pivot.position.set(-leafW / 2, -ft * 0.5, 0);
        const swingAngle = op.swing === 'in' ? -0.52 : 0.45;
        pivot.rotation.y = swingAngle;

        const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.045), doorLeafMat);
        leaf.position.set(leafW / 2, 0, 0);
        leaf.castShadow = hdEnabled;
        pivot.add(leaf);

        if (hdEnabled) {
          const handleMat = createMat({ color: 0xCBD5E1, metalness: 0.85, roughness: 0.25 });
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.09), handleMat);
          handle.position.set(leafW - 0.09, -0.05, 0);
          pivot.add(handle);
        }
        opGroup.add(pivot);

        // Дуга открывания на полу
        const arcPts = [];
        const arcSteps = is4k ? 36 : (hdEnabled ? 18 : 8);
        const arcDir = op.swing === 'in' ? 1 : -1;
        for (let s = 0; s <= arcSteps; s++) {
          const a = (s / arcSteps) * (Math.PI * 0.5);
          arcPts.push(new THREE.Vector3(-leafW / 2 + leafW * Math.cos(a), -op.height / 2 + 0.012, arcDir * leafW * Math.sin(a)));
        }
        const arcLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(arcPts),
          new THREE.LineBasicMaterial({ color: 0xFB923C, transparent: true, opacity: 0.78 })
        );
        opGroup.add(arcLine);
      }

      roomGroup.add(opGroup);
    });

    // 6. Посадочные места (развёрнуты лицом к экранной стене и проверены по полигону)
    const mlp = state.mlp;
    const chairTex = hdEnabled ? getChairTexture() : null;
    const chairBump = is4k ? getBumpTexture('fabric_chair') : null;
    const seatMat = createMat({
      color: pal.isDark ? 0x3D4450 : 0x474E5B,
      lowColor: pal.isDark ? 0x6F7784 : 0x68707D,
      lowEmissive: pal.isDark ? 0x181C24 : 0x12161E,
      lowEmissiveIntensity: pal.isDark ? 0.20 : 0.12,
      map: chairTex,
      bumpMap: chairBump,
      bumpScale: 0.004,
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.14
    });
    const headMat = createMat({
      color: pal.isDark ? 0x4B5361 : 0x555E6D,
      lowColor: pal.isDark ? 0x838C9A : 0x7B8492,
      lowEmissive: pal.isDark ? 0x1B202A : 0x141820,
      lowEmissiveIntensity: pal.isDark ? 0.20 : 0.12,
      map: chairTex,
      bumpMap: chairBump,
      bumpScale: 0.004,
      roughness: 0.91,
      metalness: 0.0,
      envMapIntensity: 0.16
    });
    const armMat = createMat({
      color: pal.isDark ? 0x2B303A : 0x333944,
      lowColor: pal.isDark ? 0x4B525E : 0x474E5A,
      lowEmissive: pal.isDark ? 0x11151C : 0x0E1218,
      lowEmissiveIntensity: pal.isDark ? 0.18 : 0.10,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.12
    });

    const buildChair = (cx, cy, cz) => {
      const ch = new THREE.Group();
      ch.position.set(cz, cy - 0.56, cx);
      ch.rotation.y = scrAngleY;
      if (!hdEnabled) {
        const edgeHex = pal.isDark ? 0xCBD5E1 : 0x334155;
        const edgeOp = pal.isDark ? 0.34 : 0.46;
        const seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.30, 0.56), seatMat);
        seatBox.position.set(0, 0.17, -0.01);
        const backBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.54, 0.16), seatMat);
        backBox.position.set(0, 0.52, 0.22);
        const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.14), headMat);
        headBox.position.set(0, 0.84, 0.23);
        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.32, 0.58), armMat);
        armL.position.set(-0.31, 0.28, 0.02);
        const armR = armL.clone();
        armR.position.set(0.31, 0.28, 0.02);
        [seatBox, backBox, headBox, armL, armR].forEach(m => addEdgeOutline(m, edgeHex, edgeOp));
        ch.add(seatBox, backBox, headBox, armL, armR);
        roomGroup.add(ch);
        return;
      }
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.56), armMat);
      base.position.set(0, 0.12, 0);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.58), seatMat);
      cushion.position.set(0, 0.27, -0.02);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.16), seatMat);
      back.position.set(0, 0.54, 0.24);
      back.rotation.x = 0.14;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.14), headMat);
      head.position.set(0, 0.86, 0.28);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.60), armMat);
      armL.position.set(-0.31, 0.32, 0.02);
      const armR = armL.clone();
      armR.position.set(0.31, 0.32, 0.02);
      ch.add(base, cushion, back, head, armL, armR);
      ch.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      roomGroup.add(ch);
    };

    const drawRow = (rx, ry, rz) => {
      const offs = state.seatingRows === 'solo' ? [0] : [-0.72, 0, 0.72];
      offs.forEach(lat => {
        const sx = rx + scrWall.tangent.x * lat;
        const sz = rz + scrWall.tangent.z * lat;
        if (!isPoly || pointInPolygonXZ(sx, sz, poly)) {
          if (isPoly || Math.abs(sz) <= W / 2 - 0.24) buildChair(sx, ry, sz);
        }
      });
    };

    drawRow(mlp.x, mlp.y, mlp.z);
    if (state.seatingRows === 2) {
      const r2Raw = { x: mlp.x + scrWall.normal.x * 1.25, z: mlp.z + scrWall.normal.z * 1.25 };
      const r2Clamped = isPoly
        ? clampPointToPolygonXZ(r2Raw, poly, 0.62)
        : { x: Math.min(L / 2 - 0.61, r2Raw.x), z: r2Raw.z };
      let podW = Math.min(W - 0.5, 2.45);
      let podCenterX = r2Clamped.x;
      let podCenterZ = r2Clamped.z;

      if (isPoly) {
        let dL = Infinity;
        let dR = Infinity;
        [-0.56, 0, 0.56].forEach(dn => {
          const px = r2Clamped.x + scrWall.normal.x * dn;
          const pz = r2Clamped.z + scrWall.normal.z * dn;
          if (!pointInPolygonXZ(px, pz, poly)) return;
          dL = Math.min(dL, Math.max(0.02, rayPolygonDistance2D(px, pz, -scrWall.tangent.x, -scrWall.tangent.z, poly) - 0.08));
          dR = Math.min(dR, Math.max(0.02, rayPolygonDistance2D(px, pz,  scrWall.tangent.x,  scrWall.tangent.z, poly) - 0.08));
        });
        if (!Number.isFinite(dL)) dL = 0.4;
        if (!Number.isFinite(dR)) dR = 0.4;
        podW = Math.max(0.75, Math.min(2.45, dL + dR));
        const halfP = podW * 0.5;
        let podLatOffset = 0;
        if (dL + dR <= podW) podLatOffset = (dR - dL) * 0.5;
        else if (dL < halfP) podLatOffset = halfP - dL;
        else if (dR < halfP) podLatOffset = dR - halfP;
        podCenterX = r2Clamped.x + scrWall.tangent.x * podLatOffset;
        podCenterZ = r2Clamped.z + scrWall.tangent.z * podLatOffset;
      } else {
        const maxPodZ = Math.max(0, W / 2 - podW * 0.5 - 0.06);
        podCenterZ = Math.max(-maxPodZ, Math.min(maxPodZ, r2Clamped.z));
      }

      const podMat = createMat({
        color: pal.isDark ? 0x3D4450 : 0x474E5B,
        lowColor: pal.isDark ? 0x6F7784 : 0x68707D,
        lowEmissive: pal.isDark ? 0x181C24 : 0x12161E,
        lowEmissiveIntensity: pal.isDark ? 0.20 : 0.12,
        map: chairTex,
        bumpMap: chairBump,
        bumpScale: 0.004,
        roughness: 0.93,
        metalness: 0.0,
        envMapIntensity: 0.14
      });
      const pod = new THREE.Mesh(new THREE.BoxGeometry(podW, 0.32, 1.18), podMat);
      pod.position.set(podCenterZ, -hy + 0.16, podCenterX);
      pod.rotation.y = scrAngleY;
      if (!hdEnabled) {
        addEdgeOutline(pod, pal.isDark ? 0xCBD5E1 : 0x334155, pal.isDark ? 0.34 : 0.46);
      }
      pod.castShadow = hdEnabled;
      pod.receiveShadow = hdEnabled;
      roomGroup.add(pod);

      const stepLed = new THREE.Mesh(
        new THREE.BoxGeometry(podW - 0.04, 0.018, 0.02),
        new THREE.MeshBasicMaterial({ color: pal.wireHex })
      );
      stepLed.position.set(
        podCenterZ - scrWall.normal.z * 0.59,
        -hy + 0.31,
        podCenterX - scrWall.normal.x * 0.59
      );
      stepLed.rotation.y = scrAngleY;
      roomGroup.add(stepLed);

      drawRow(r2Clamped.x, mlp.y + 0.32, r2Clamped.z);
    }
  }

  function updatePanelSelectionHighlight(meta = null) {
    disposeGroup(selectionHighlightGroup);
    if (!meta || !state.layers.panels || state.compareRaw) return;

    const pal = currentThemeCfg || readThemePalette();
    const hlColor = pal.isDark ? 0x00F0FF : 0x2563EB;

    const targetMesh = interactivePanels.find(m => {
      const pm = m.userData?.panelMeta;
      if (!pm) return false;
      return pm.panelId === meta.panelId || (pm.mergedPanelIds && pm.mergedPanelIds.includes(meta.panelId));
    });
    if (!targetMesh) return;

    targetMesh.updateWorldMatrix(true, false);
    const hlRoot = new THREE.Group();
    hlRoot.matrixAutoUpdate = false;
    hlRoot.matrix.copy(targetMesh.matrixWorld);

    const boxGeo = targetMesh.geometry.clone();
    const edges = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();

    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: hlColor, transparent: true, opacity: 0.96, depthTest: false })
    );
    line.scale.setScalar(1.025);
    line.renderOrder = 18;

    const glowShell = new THREE.Mesh(
      targetMesh.geometry.clone(),
      new THREE.MeshBasicMaterial({
        color: hlColor,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    glowShell.scale.setScalar(1.015);
    glowShell.renderOrder = 17;

    hlRoot.add(line, glowShell);
    selectionHighlightGroup.add(hlRoot);
  }

  function mapPanelsToRenderItems(resolvedPanels) {
    const { L, W, baffleWall } = state;
    const isPoly = state.roomShapeMode === 'polygon' && Array.isArray(state.polygon) && state.polygon.length >= 3;
    const baffleOff = baffleWall ? 0.17 : 0;
    const catApi = typeof window !== 'undefined' ? window.AcousticCatalog : null;

    return resolvedPanels.map(p => {
      if (p.kind === 'basstrap') {
        const renderStyle = p.renderStyle || 'trap';
        const model = p.modelId ? catApi?.getModelById?.(p.modelId) : null;
        const mWidthM = model?.dimensionsMm?.width ? model.dimensionsMm.width / 1000 : 0.45;
        const mDepthM = model?.dimensionsMm?.depth ? model.dimensionsMm.depth / 1000 : (p.thicknessMm ? p.thicknessMm / 1000 : 0.45);
        const isFlatVpr = mDepthM > 0.05 && mDepthM <= 0.22 && mWidthM >= 0.45;
        const trapLeg = isFlatVpr
          ? Number((mWidthM * 0.72).toFixed(3))
          : Math.max(0.28, Math.min(0.48, Math.min(mWidthM, mDepthM)));

        if (isPoly || (p.cornerPt && p.dirPrev && p.dirNext) || p.cornerAngleDeg !== undefined) {
          const anchor = p.cornerPt
            ? new THREE.Vector3(p.cornerPt[1], p.center[1], p.cornerPt[0])
            : new THREE.Vector3(p.center[2], p.center[1], p.center[0]);
          return {
            raw: p,
            panelId: p.panelId,
            renderStyle,
            isTrap: true,
            isPolyTrap: true,
            isCloud: false,
            isFlatVpr,
            trapLeg,
            trapWidth: mWidthM,
            trapDepth: mDepthM,
            wall: 'basstrap',
            cornerAngleDeg: p.cornerAngleDeg || 0,
            hasExactCorner: Boolean(p.cornerPt && p.dirPrev && p.dirNext),
            dirPrev: p.dirPrev || null,
            dirNext: p.dirNext || null,
            w: trapLeg,
            h: p.h,
            pos: anchor
          };
        }
        const isFront = p.center[0] < 0;
        const isLeft = p.center[2] < 0;
        const cornerX = isLeft ? -W / 2 + 0.015 : W / 2 - 0.015;
        const cornerZ = isFront ? (-L / 2 + baffleOff + 0.015) : (L / 2 - 0.015);
        return {
          raw: p,
          panelId: p.panelId,
          renderStyle,
          isTrap: true,
          isPolyTrap: false,
          isCloud: false,
          isFlatVpr,
          trapLeg,
          trapWidth: mWidthM,
          trapDepth: mDepthM,
          wall: 'basstrap',
          isFront,
          isLeft,
          w: trapLeg,
          h: p.h,
          pos: new THREE.Vector3(cornerX, p.center[1], cornerZ)
        };
      }

      const pos = toV3(p.center);
      const u = toV3(p.uVec).normalize();
      const v = toV3(p.vVec).normalize();
      const isCloud = p.kind === 'cloud' || p.wall === 'ceiling';
      const n = resolveInwardNormalThree(pos, u, v, p.normal || null, isCloud);
      let wall = 'ceiling';
      if (!isCloud && n.y >= -0.7) {
        if (p.wall && p.wall.startsWith('wall_')) wall = p.wall;
        else if (n.x > 0.7) wall = 'left';
        else if (n.x < -0.7) wall = 'right';
        else if (n.z > 0.7) wall = 'front';
        else wall = 'rear';
      }
      const depthFromModel = p.thicknessMm ? Math.max(0.022, p.thicknessMm / 1000) : null;
      const depth = depthFromModel || (p.kind === 'diffuser'
        ? (hdEnabled ? 0.125 : 0.08)
        : (isCloud ? 0.06 : (p.matType === 'broadband' ? 0.10 : (p.matType === 'perforated' ? 0.045 : 0.024))));
      const airGap = !isCloud ? Math.max(0, (p.airGapMm || 0) / 1000) : 0;

      return {
        raw: p,
        panelId: p.panelId,
        renderStyle: p.renderStyle || (p.kind === 'diffuser' ? 'qrd' : (isCloud ? 'cloud' : 'fabric')),
        qrdOrder: p.qrdOrder,
        isTrap: false,
        isCloud,
        wall,
        w: p.w,
        h: p.h,
        depth,
        airGap,
        pos
      };
    });
  }

  function prepareDiffuserRenderList(resolvedList) {
    const otherItems = [];
    const byWall = new Map();

    resolvedList.forEach(item => {
      if (item.isTrap || item.raw?.kind !== 'diffuser') {
        otherItems.push(item);
        return;
      }
      const wallKey = item.wall || 'rear';
      if (!byWall.has(wallKey)) byWall.set(wallKey, []);
      byWall.get(wallKey).push(item);
    });

    const diffuserItems = [];
    byWall.forEach((wallItems, wallKey) => {
      const pixelsOn = typeof state !== 'undefined' && state.allowedPanelSizes?.diffuserPixels !== false;
      const qrdCandidates = [];

      wallItems.forEach(it => {
        const style = it.renderStyle || 'qrd';
        if (style === 'skyline' || style === 'pixels') {
          diffuserItems.push({ ...it, diffStyle: style });
        } else if (!it.raw?.isOverridden && style === 'qrd' && it.raw?.lateRole && pixelsOn) {
          diffuserItems.push({ ...it, diffStyle: 'pixels' });
        } else if (wallKey === 'ceiling') {
          diffuserItems.push({ ...it, diffStyle: 'qrd' });
        } else {
          qrdCandidates.push(it);
        }
      });

      const qrdArea = qrdCandidates.reduce((sum, it) => sum + it.w * it.h, 0);
      const isLargeQrdZone = (qrdArea / 0.36) >= 1.8 || qrdCandidates.length >= 2;
      if (!isLargeQrdZone) {
        qrdCandidates.forEach(it => diffuserItems.push({ ...it, diffStyle: 'qrd' }));
        return;
      }

      if (qrdCandidates.length === 0) return;

      const refU = qrdCandidates[0]?.raw?.uVec || [0, 0, 1];
      const uDirX = refU[2];
      const uDirZ = refU[0];
      const projU = it => it.pos.x * uDirX + it.pos.z * uDirZ;
      const sorted = qrdCandidates.slice().sort((a, b) => {
        const du = projU(a) - projU(b);
        if (Math.abs(du) > 0.08) return du;
        return a.pos.y - b.pos.y;
      });

      const columns = [];
      sorted.forEach(it => {
        const lastCol = columns.find(col => {
          const top = col[col.length - 1];
          const sameXZ = Math.hypot(top.pos.x - it.pos.x, top.pos.z - it.pos.z) < 0.14;
          const sameW = Math.abs(top.w - it.w) < 0.14;
          const sameModel = top.raw?.modelId === it.raw?.modelId;
          const gapY = (it.pos.y - it.h * 0.5) - (top.pos.y + top.h * 0.5);
          return sameXZ && sameW && sameModel && gapY <= 0.24 && gapY >= -0.05;
        });
        if (lastCol) lastCol.push(it);
        else columns.push([it]);
      });

      columns.forEach(col => {
        if (col.length === 1) {
          diffuserItems.push({ ...col[0], diffStyle: 'qrd', mergedPanelIds: [col[0].panelId] });
          return;
        }
        const first = col[0];
        const minY = Math.min(...col.map(c => c.pos.y - c.h * 0.5));
        const maxY = Math.max(...col.map(c => c.pos.y + c.h * 0.5));
        const avgX = col.reduce((s, c) => s + c.pos.x, 0) / col.length;
        const avgZ = col.reduce((s, c) => s + c.pos.z, 0) / col.length;
        const maxW = Math.max(...col.map(c => c.w));
        const mergedPos = first.pos.clone();
        mergedPos.x = avgX;
        mergedPos.z = avgZ;
        mergedPos.y = (minY + maxY) * 0.5;

        diffuserItems.push({
          ...first,
          pos: mergedPos,
          w: maxW,
          h: maxY - minY,
          diffStyle: 'qrd',
          mergedPanelIds: col.map(c => c.panelId)
        });
      });
    });

    return [...otherItems, ...diffuserItems];
  }

  function buildAcousticPanels(pal) {
    interactivePanels = [];
    disposeGroup(selectionHighlightGroup);
    if (!state.layers.panels || state.compareRaw) return;
    const rawList = state.simResult?.panels3D || [];
    const resolvedList = prepareDiffuserRenderList(mapPanelsToRenderItems(rawList));

    const makePanelMeta = item => ({
      panelId: item.panelId || item.raw?.panelId,
      mergedPanelIds: item.mergedPanelIds || [item.panelId || item.raw?.panelId],
      zoneRole: item.raw?.zoneRole || 'reflection',
      zoneLabel: item.raw?.zoneLabel || 'Акустическая панель',
      modelId: item.raw?.modelId,
      modelName: item.raw?.modelName,
      thicknessMm: item.raw?.thicknessMm || Math.round((item.depth || 0.05) * 1000),
      recommendedThicknessMm: item.raw?.recommendedThicknessMm || 50,
      isOverridden: Boolean(item.raw?.isOverridden),
      kind: item.raw?.kind,
      renderStyle: item.diffStyle || item.renderStyle,
      customColorHex: item.raw?.customColorHex || null,
      customColorName: item.raw?.customColorName || null,
      edgeColorHex: item.raw?.edgeColorHex || null,
      edgeColorName: item.raw?.edgeColorName || null,
      printTextureId: item.raw?.printTextureId || null,
      printMeta: item.raw?.printMeta || null,
      w: item.w,
      h: item.h,
      wall: item.wall
    });

    let selectedMetaForHighlight = null;

    const makePrintFaceMat = printTex => (
      hdEnabled
        ? createMat({
            color: 0xFFFFFF,
            map: printTex,
            roughness: 0.72,
            metalness: 0.02,
            envMapIntensity: 0.25
          })
        : new THREE.MeshBasicMaterial({
            color: 0xFFFFFF,
            map: printTex
          })
    );

    const parseSafeColor = hex => {
      if (!hex || typeof hex !== 'string') return null;
      try { return new THREE.Color(hex); } catch (_) { return null; }
    };

    resolvedList.forEach(item => {
      const p = item.raw;
      const meta = makePanelMeta(item);
      const customHex = p.customColorHex || null;
      const customColor = parseSafeColor(customHex);
      const edgeHex = p.edgeColorHex || null;
      const edgeColor = parseSafeColor(edgeHex);
      const printTex = p.printTextureId ? getWallPhotoTexture({ photoTextureId: p.printTextureId }) : null;
      const isSelected = Boolean(
        state.selectedPanelId &&
        (meta.panelId === state.selectedPanelId || (meta.mergedPanelIds && meta.mergedPanelIds.includes(state.selectedPanelId)))
      );
      if (isSelected) selectedMetaForHighlight = meta;

      // =====================================================================
      // 9. УГЛОВЫЕ БАС-ЛОВУШКИ (trap / trap_slats)
      // =====================================================================
      if (item.isTrap) {
        const leg = item.trapLeg || 0.44;
        const tex = hdEnabled ? getPanelTexture(customColor ? 'tinted_neutral' : 'basstrap') : null;
        const mat = createMat({
          map: tex,
          bumpMap: is4k ? getBumpTexture('basstrap') : null,
          roughnessMap: hdEnabled ? getRoughnessTexture('basstrap') : null,
          bumpScale: 0.006,
          color: customColor || 0x7C5DFA,
          roughness: 0.88,
          metalness: 0.04
        });

        // Вариант 1: плоская резонансно-мембранная панель VPR (под 45° в углу)
        if (item.isFlatVpr) {
          const panelW = item.trapWidth || 0.60;
          const panelD = item.trapDepth || 0.14;
          const vprEdgeMat = edgeColor
            ? createMat({
                map: hdEnabled ? getPanelTexture('tinted_neutral') : null,
                color: edgeColor,
                roughness: 0.78,
                metalness: 0.08
              })
            : mat;
          const vprFrontMat = printTex ? makePrintFaceMat(printTex) : mat;
          const vprMat = (printTex || edgeColor)
            ? [vprEdgeMat, vprEdgeMat, vprEdgeMat, vprEdgeMat, vprFrontMat, vprEdgeMat]
            : mat;
          const vprMesh = new THREE.Mesh(new THREE.BoxGeometry(panelW, item.h, panelD), vprMat);
          vprMesh.castShadow = hdEnabled;
          vprMesh.receiveShadow = hdEnabled;
          if (!hdEnabled) addEdgeOutline(vprMesh, edgeColor || 0xA78BFA, 0.6);

          // Позиционируем по биссектрисе угла с отступом на толщину панели
          const bisX = item.hasExactCorner
            ? ((item.dirPrev[1] + item.dirNext[1]) * 0.5)
            : (item.isPolyTrap ? Math.sin(((item.cornerAngleDeg || 0) * Math.PI) / 180) : (item.isLeft ? 1 : -1));
          const bisZ = item.hasExactCorner
            ? ((item.dirPrev[0] + item.dirNext[0]) * 0.5)
            : (item.isPolyTrap ? Math.cos(((item.cornerAngleDeg || 0) * Math.PI) / 180) : (item.isFront ? 1 : -1));
          const bisLen = Math.hypot(bisX, bisZ) || 1;
          const ux = bisX / bisLen;
          const uz = bisZ / bisLen;
          const offsetAlongBis = panelW * 0.34 + panelD * 0.5;

          vprMesh.position.set(
            item.pos.x + ux * offsetAlongBis,
            item.pos.y,
            item.pos.z + uz * offsetAlongBis
          );
          vprMesh.rotation.y = Math.atan2(ux, uz);

          if (hdEnabled) {
            const plateMat = createMat({
              color: (edgeColor && customColor) ? customColor : 0x334155,
              metalness: 0.72,
              roughness: 0.32
            });
            const facePlate = new THREE.Mesh(
              new THREE.BoxGeometry(panelW - 0.04, item.h - 0.04, 0.008),
              plateMat
            );
            facePlate.position.z = panelD * 0.5 + 0.003;
            vprMesh.add(facePlate);
          }

          vprMesh.userData.panelMeta = meta;
          interactivePanels.push(vprMesh);
          panelsGroup.add(vprMesh);
          return;
        }

        // Вариант 2: треугольная угловая ловушка Суперчанк / ППУ с реальным плечом leg
        const shape = new THREE.Shape();
        let pA, pB;
        if (item.hasExactCorner) {
          const sx1 = item.dirPrev[1] * leg;
          const sy1 = -item.dirPrev[0] * leg;
          const sx2 = item.dirNext[1] * leg;
          const sy2 = -item.dirNext[0] * leg;
          shape.moveTo(0, 0);
          if (sx1 * sy2 - sy1 * sx2 >= 0) {
            shape.lineTo(sx1, sy1);
            shape.lineTo(sx2, sy2);
            pA = new THREE.Vector3(sx1, 0, -sy1);
            pB = new THREE.Vector3(sx2, 0, -sy2);
          } else {
            shape.lineTo(sx2, sy2);
            shape.lineTo(sx1, sy1);
            pA = new THREE.Vector3(sx2, 0, -sy2);
            pB = new THREE.Vector3(sx1, 0, -sy1);
          }
        } else {
          shape.moveTo(0, 0);
          shape.lineTo(leg, 0);
          shape.lineTo(0, leg);
          pA = new THREE.Vector3(leg, 0, 0);
          pB = new THREE.Vector3(0, 0, -leg);
        }
        shape.closePath();

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: item.h,
          bevelEnabled: hdEnabled,
          bevelSize: is4k ? 0.01 : 0.008,
          bevelThickness: is4k ? 0.01 : 0.008,
          bevelSegments: is4k ? 4 : 1
        });
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, -item.h / 2, 0);

        const trap = new THREE.Mesh(geo, mat);
        trap.castShadow = hdEnabled;
        trap.receiveShadow = hdEnabled;
        if (!hdEnabled) addEdgeOutline(trap, edgeColor || 0xA78BFA, 0.5);

        trap.position.copy(item.pos);
        if (item.hasExactCorner) {
          trap.rotation.y = 0;
        } else if (item.isPolyTrap) {
          trap.geometry.translate(-leg / 3, 0, leg / 3);
          trap.rotation.y = ((item.cornerAngleDeg || 0) * Math.PI) / 180 - Math.PI * 0.75;
        } else {
          if (item.isLeft && item.isFront) trap.rotation.y = -Math.PI / 2;
          else if (!item.isLeft && item.isFront) trap.rotation.y = Math.PI;
          else if (!item.isLeft && !item.isFront) trap.rotation.y = Math.PI / 2;
          else trap.rotation.y = 0;
        }

        if (hdEnabled) {
          // Верхняя и нижняя деревянные крышки бас-ловушки
          const capGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: false });
          capGeo.rotateX(-Math.PI / 2);
          const capMat = createMat({ color: edgeColor || 0x3D2C1E, roughness: 0.62, metalness: 0.06 });
          const topCap = new THREE.Mesh(capGeo, capMat);
          topCap.position.y = item.h * 0.5 - 0.002;
          const botCap = topCap.clone();
          botCap.position.y = -item.h * 0.5 - 0.014;
          trap.add(topCap, botCap);

          // Фронтальные деревянные рассеивающие ламели (trap_slats)
          if (item.renderStyle === 'trap_slats' && pA && pB) {
            const diag = pB.clone().sub(pA);
            const diagLen = diag.length();
            const mid = pA.clone().add(pB).multiplyScalar(0.5);
            const outN = mid.clone().setY(0).normalize();
            const slatCount = Math.max(5, Math.floor(diagLen / 0.048));
            const slatGeo = new THREE.BoxGeometry(0.026, item.h - 0.02, 0.018);
            const slatMat = createMat({
              map: getPanelTexture('diffuser'),
              bumpMap: getBumpTexture('slats'),
              color: 0xC68E54,
              roughness: 0.54
            });
            const slatInst = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
            slatInst.castShadow = true;
            const slatGroup = new THREE.Group();
            slatGroup.position.set(mid.x + outN.x * 0.012, 0, mid.z + outN.z * 0.012);
            const uDiag = diag.clone().normalize();
            const mBasis = new THREE.Matrix4().makeBasis(uDiag, new THREE.Vector3(0, 1, 0), outN);
            slatGroup.quaternion.setFromRotationMatrix(mBasis);

            const dummy = new THREE.Object3D();
            const step = (diagLen - 0.04) / slatCount;
            for (let s = 0; s < slatCount; s++) {
              dummy.position.set(-(diagLen - 0.04) * 0.5 + step * (s + 0.5), 0, 0);
              dummy.updateMatrix();
              slatInst.setMatrixAt(s, dummy.matrix);
            }
            slatInst.instanceMatrix.needsUpdate = true;
            slatGroup.add(slatInst);
            trap.add(slatGroup);
          }
        }

        if (printTex && pA && pB) {
          const diag = pB.clone().sub(pA);
          const diagLen = diag.length();
          const mid = pA.clone().add(pB).multiplyScalar(0.5);
          const outN = mid.clone().setY(0).normalize();
          const printPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(Math.max(0.1, diagLen - 0.03), Math.max(0.1, item.h - 0.03)),
            makePrintFaceMat(printTex)
          );
          printPlane.position.set(mid.x + outN.x * 0.014, 0, mid.z + outN.z * 0.014);
          const uDiag = diag.clone().normalize();
          const mBasis = new THREE.Matrix4().makeBasis(uDiag, new THREE.Vector3(0, 1, 0), outN);
          printPlane.quaternion.setFromRotationMatrix(mBasis);
          trap.add(printPlane);
        }

        trap.userData.panelMeta = meta;
        interactivePanels.push(trap);
        panelsGroup.add(trap);
        return;
      }

      const grp = new THREE.Group();
      grp.position.copy(item.pos);
      orientOnWall(grp, p.uVec, p.vVec, p.normal || null, item.isCloud);
      const depth = item.depth;

      // =====================================================================
      // 1–3. ДИФФУЗОРЫ (QRD В 3D-КОРОБЕ / SKYLINE 2D / PIXELS 2D)
      // =====================================================================
      if (p.kind === 'diffuser') {
        const diffStyle = item.diffStyle || item.renderStyle || 'qrd';

        if (!hdEnabled) {
          const diffD = Math.max(0.06, depth);
          const baseDiffMat = createMat({ color: customColor || (diffStyle === 'skyline' ? 0xCBD5E1 : 0xD99B58) });
          const edgeDiffMat = edgeColor ? createMat({ color: edgeColor }) : baseDiffMat;
          const frontDiffMat = printTex ? makePrintFaceMat(printTex) : baseDiffMat;
          const diffMat = (printTex || edgeColor)
            ? [edgeDiffMat, edgeDiffMat, edgeDiffMat, edgeDiffMat, frontDiffMat, edgeDiffMat]
            : baseDiffMat;
          const diffSimple = new THREE.Mesh(
            new THREE.BoxGeometry(item.w, item.h, diffD),
            diffMat
          );
          diffSimple.position.z = diffD * 0.5;
          addEdgeOutline(diffSimple, edgeColor || customColor || 0xF59E0B, 0.6);
          grp.add(diffSimple);
        } else if (diffStyle === 'pixels') {
          // 3. Пиксельный 2D-диффузор в деревянной рамке по периметру
          const frameT = 0.014;
          const backThick = 0.018;
          const rimD = 0.055;
          const innerW = Math.max(0.12, item.w - frameT * 2);
          const innerH = Math.max(0.12, item.h - frameT * 2);
          const cols = Math.max(6, Math.round(innerW / 0.05));
          const rows = Math.max(6, Math.round(innerH / 0.05));
          const cellW = innerW / cols;
          const cellH = innerH / rows;
          const seam = Math.min(0.0022, cellW * 0.045, cellH * 0.045);

          const woodTex = getPanelTexture(customColor ? 'wood_neutral' : 'diffuser');
          const frameWoodTex = getPanelTexture((edgeColor || customColor) ? 'wood_neutral' : 'diffuser');
          const defaultFrameColor = customColor ? customColor.clone().multiplyScalar(0.74) : 0x6E4726;
          const frameMat = createMat({
            map: frameWoodTex,
            color: edgeColor || defaultFrameColor,
            roughness: 0.62
          });
          const backPlate = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, backThick), frameMat);
          backPlate.position.z = backThick * 0.5;
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(item.w, frameT, rimD), frameMat);
          topBar.position.set(0, item.h * 0.5 - frameT * 0.5, rimD * 0.5);
          const botBar = topBar.clone();
          botBar.position.y = -item.h * 0.5 + frameT * 0.5;
          const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameT, innerH, rimD), frameMat);
          leftBar.position.set(-item.w * 0.5 + frameT * 0.5, 0, rimD * 0.5);
          const rightBar = leftBar.clone();
          rightBar.position.x = item.w * 0.5 - frameT * 0.5;
          grp.add(backPlate, topBar, botBar, leftBar, rightBar);

          const pixelMat = createMat({
            map: woodTex,
            bumpMap: getBumpTexture('diffuser'),
            roughnessMap: getRoughnessTexture('diffuser'),
            bumpScale: 0.005,
            color: customColor || 0xD99B58,
            roughness: 0.56,
            metalness: 0.04
          });
          const pixelGeo = new THREE.BoxGeometry(cellW - seam, cellH - seam, 1);
          const instMesh = new THREE.InstancedMesh(pixelGeo, pixelMat, rows * cols);
          instMesh.castShadow = true;
          instMesh.receiveShadow = true;

          const dummy = new THREE.Object3D();
          const tmpCol = new THREE.Color();
          let idx = 0;
          for (let r = 0; r < rows; r++) {
            const mapR = r % PIXELS_HEIGHT_MAP.length;
            const py = innerH * 0.5 - cellH * (r + 0.5);
            for (let c = 0; c < cols; c++) {
              const mapC = c % PIXELS_HEIGHT_MAP[0].length;
              const lvl = PIXELS_HEIGHT_MAP[mapR][mapC];
              const d = PIXELS_DEPTHS[lvl];
              const px = -innerW * 0.5 + cellW * (c + 0.5);
              dummy.position.set(px, py, backThick + d * 0.5);
              dummy.scale.set(1, 1, d);
              dummy.updateMatrix();
              instMesh.setMatrixAt(idx, dummy.matrix);
              tmpCol.setHex(PIXELS_WOOD_TINTS[(r * 37 + c * 17) % PIXELS_WOOD_TINTS.length]);
              instMesh.setColorAt(idx, tmpCol);
              idx++;
            }
          }
          instMesh.instanceMatrix.needsUpdate = true;
          if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
          grp.add(instMesh);
        } else if (diffStyle === 'skyline') {
          // 2. 2D Skyline диффузор (матрица квадратных столбиков разной высоты на щите)
          const backThick = 0.018;
          const margin = 0.010;
          const innerW = Math.max(0.12, item.w - margin * 2);
          const innerH = Math.max(0.12, item.h - margin * 2);
          const cols = Math.max(8, Math.round(innerW / 0.048));
          const rows = Math.max(8, Math.round(innerH / 0.048));
          const cellW = innerW / cols;
          const cellH = innerH / rows;
          const seam = Math.min(0.0025, cellW * 0.05);

          const defaultBaseColor = customColor ? customColor.clone().multiplyScalar(0.8) : 0x94A3B8;
          const baseMat = createMat({
            color: edgeColor || defaultBaseColor,
            roughness: 0.72
          });
          const backPlate = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, backThick), baseMat);
          backPlate.position.z = backThick * 0.5;
          backPlate.castShadow = true;
          backPlate.receiveShadow = true;
          grp.add(backPlate);

          const colMat = createMat({
            map: getPanelTexture(customColor ? 'wood_neutral' : 'diffuser'),
            bumpMap: getBumpTexture('diffuser'),
            color: customColor || 0xE2E8F0,
            roughness: 0.62,
            metalness: 0.02
          });
          const colGeo = new THREE.BoxGeometry(cellW - seam, cellH - seam, 1);
          const instSky = new THREE.InstancedMesh(colGeo, colMat, rows * cols);
          instSky.castShadow = true;
          instSky.receiveShadow = true;

          const dummy = new THREE.Object3D();
          const tmpCol = new THREE.Color();
          const maxColH = Math.max(0.08, depth - backThick);
          let idx = 0;
          for (let r = 0; r < rows; r++) {
            const py = innerH * 0.5 - cellH * (r + 0.5);
            for (let c = 0; c < cols; c++) {
              const seqVal = ((r * r + c * c) % 7) / 6; // 2D QRD N=7
              const hCol = 0.015 + seqVal * maxColH;
              const px = -innerW * 0.5 + cellW * (c + 0.5);
              dummy.position.set(px, py, backThick + hCol * 0.5);
              dummy.scale.set(1, 1, hCol);
              dummy.updateMatrix();
              instSky.setMatrixAt(idx, dummy.matrix);
              const shade = 0.86 + seqVal * 0.14;
              tmpCol.setRGB(shade, shade, shade);
              instSky.setColorAt(idx, tmpCol);
              idx++;
            }
          }
          instSky.instanceMatrix.needsUpdate = true;
          if (instSky.instanceColor) instSky.instanceColor.needsUpdate = true;
          grp.add(instSky);
        } else {
          // 1. 1D ДИФФУЗОР ШРЁДЕРА (QRD) В РЕАЛЬНОМ 3D-КОРОБЕ:
          //    Периметральная коробка полной глубины + задняя стенка + разделительные перегородки + колодцы s_n = n^2 mod N
          const totalDepth = Math.max(0.11, depth);
          const boxWallT = 0.016;
          const backT = 0.014;
          const finT = 0.008;
          const orderN = item.qrdOrder === 13 ? 13 : 7;
          const wellDepthCap = Math.max(0.06, totalDepth - backT);

          const woodTex = getPanelTexture(customColor ? 'wood_neutral' : 'diffuser');
          const boxWoodTex = getPanelTexture((edgeColor || customColor) ? 'wood_neutral' : 'diffuser');
          const woodBump = getBumpTexture('diffuser');
          const woodRough = getRoughnessTexture('diffuser');
          const defaultBoxColor = customColor ? customColor.clone().multiplyScalar(0.84) : 0xB87E45;
          const boxWoodMat = createMat({
            map: boxWoodTex,
            bumpMap: woodBump,
            roughnessMap: woodRough,
            bumpScale: 0.005,
            color: edgeColor || defaultBoxColor,
            roughness: 0.55,
            metalness: 0.04
          });
          const wellWoodMat = createMat({
            map: woodTex,
            bumpMap: woodBump,
            roughnessMap: woodRough,
            bumpScale: 0.005,
            color: customColor || 0xDFAA6E,
            roughness: 0.58,
            metalness: 0.03
          });

          const innerW = Math.max(0.14, item.w - boxWallT * 2);
          const innerH = Math.max(0.14, item.h - boxWallT * 2);

          // Задняя стенка и 4 стенки обрамляющего короба на полную глубину totalDepth
          const backPlate = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, backT), boxWoodMat);
          backPlate.position.z = backT * 0.5;
          const topWall = new THREE.Mesh(new THREE.BoxGeometry(item.w, boxWallT, totalDepth), boxWoodMat);
          topWall.position.set(0, item.h * 0.5 - boxWallT * 0.5, totalDepth * 0.5);
          const botWall = topWall.clone();
          botWall.position.y = -item.h * 0.5 + boxWallT * 0.5;
          const leftWall = new THREE.Mesh(new THREE.BoxGeometry(boxWallT, innerH, totalDepth), boxWoodMat);
          leftWall.position.set(-item.w * 0.5 + boxWallT * 0.5, 0, totalDepth * 0.5);
          const rightWall = leftWall.clone();
          rightWall.position.x = item.w * 0.5 - boxWallT * 0.5;

          [backPlate, topWall, botWall, leftWall, rightWall].forEach(m => {
            m.castShadow = true;
            m.receiveShadow = true;
            grp.add(m);
          });

          // Сплошной 1D-диффузор Шрёдера (вертикальные колодцы и перегородки без горизонтальной перемычки посередине)

          const sections = Math.max(1, Math.round(item.w / 0.6));
          const totalWells = orderN * sections;
          const cellPitch = innerW / totalWells;
          const wellW = Math.max(0.012, cellPitch - finT);

          // Перегородки на полную глубину короба (totalWells - 1) через InstancedMesh
          if (totalWells > 1) {
            const finGeo = new THREE.BoxGeometry(finT, innerH, totalDepth - backT);
            const finInst = new THREE.InstancedMesh(finGeo, boxWoodMat, totalWells - 1);
            finInst.castShadow = true;
            finInst.receiveShadow = true;
            const dFin = new THREE.Object3D();
            for (let f = 0; f < totalWells - 1; f++) {
              const fx = -innerW * 0.5 + cellPitch * (f + 1);
              dFin.position.set(fx, 0, backT + (totalDepth - backT) * 0.5);
              dFin.updateMatrix();
              finInst.setMatrixAt(f, dFin.matrix);
            }
            finInst.instanceMatrix.needsUpdate = true;
            grp.add(finInst);
          }

          // Ячейки-колодцы разной глубины по математической последовательности s_n = n^2 mod N
          const seq = [];
          for (let n = 0; n < orderN; n++) seq.push((n * n) % orderN);
          const maxSeq = Math.max(1, ...seq);
          const wellGeo = new THREE.BoxGeometry(wellW, innerH, 1);
          const wellInst = new THREE.InstancedMesh(wellGeo, wellWoodMat, totalWells);
          wellInst.castShadow = true;
          wellInst.receiveShadow = true;

          const dWell = new THREE.Object3D();
          const tmpCol = new THREE.Color();
          for (let wIdx = 0; wIdx < totalWells; wIdx++) {
            const sVal = seq[wIdx % orderN];
            // Чем больше s_n -> тем глубже воздушная полость (меньше выступ дна от задней стенки)
            const airCavity = (sVal / maxSeq) * (wellDepthCap * 0.84);
            const blockThick = Math.max(0.012, wellDepthCap - airCavity);
            const wx = -innerW * 0.5 + cellPitch * (wIdx + 0.5);
            dWell.position.set(wx, 0, backT + blockThick * 0.5);
            dWell.scale.set(1, 1, blockThick);
            dWell.updateMatrix();
            wellInst.setMatrixAt(wIdx, dWell.matrix);

            const tone = 0.84 + (blockThick / wellDepthCap) * 0.16;
            tmpCol.setRGB(tone, tone * 0.98, tone * 0.94);
            wellInst.setColorAt(wIdx, tmpCol);
          }
          wellInst.instanceMatrix.needsUpdate = true;
          if (wellInst.instanceColor) wellInst.instanceColor.needsUpdate = true;
          grp.add(wellInst);
        }
        if (hdEnabled && printTex) {
          const printOverlay = new THREE.Mesh(
            new THREE.PlaneGeometry(Math.max(0.08, item.w - 0.02), Math.max(0.08, item.h - 0.02)),
            makePrintFaceMat(printTex)
          );
          printOverlay.position.z = Math.max(0.11, depth) + 0.002;
          grp.add(printOverlay);
        }
      } else {
        // ===================================================================
        // 4–8. ПОГЛОЩАЮЩИЕ ПАНЕЛИ И ПОТОЛОЧНЫЕ ОБЛАКА (50/100/150 мм, Slats, Perforated, Foam)
        // ===================================================================
        const rStyle = item.renderStyle || (p.kind === 'cloud' ? 'cloud' : 'fabric');
        const defaultFaceColor = p.kind === 'cloud'
          ? 0x10B981
          : (rStyle === 'perforated' ? 0xE5C396 : (rStyle === 'slats' ? 0xC68E54 : (rStyle.startsWith('foam') ? 0x334155 : (p.matType === 'pet' ? 0x64748B : 0x38BDF8))));
        const faceColor = customColor || defaultFaceColor;

        if (!hdEnabled) {
          const baseSimpleMat = createMat({ color: faceColor });
          const sideSimpleMat = edgeColor ? createMat({ color: edgeColor }) : baseSimpleMat;
          const frontSimpleMat = printTex ? makePrintFaceMat(printTex) : baseSimpleMat;
          const simpleMat = (printTex || edgeColor)
            ? [sideSimpleMat, sideSimpleMat, sideSimpleMat, sideSimpleMat, frontSimpleMat, sideSimpleMat]
            : baseSimpleMat;
          const simplePanel = new THREE.Mesh(
            new THREE.BoxGeometry(item.w, item.h, depth),
            simpleMat
          );
          simplePanel.position.z = depth * 0.5;
          addEdgeOutline(simplePanel, edgeColor || faceColor, 0.65);
          grp.add(simplePanel);
        } else if (rStyle === 'slats') {
          // 6. Реечная панель на тёмном акустическом войлоке
          const feltD = Math.max(0.012, depth * 0.36);
          const slatD = Math.max(0.014, depth - feltD);
          const feltMat = createMat({
            map: getPanelTexture(edgeColor ? 'tinted_neutral' : 'pet'),
            bumpMap: getBumpTexture('pet'),
            color: edgeColor || 0x1E242D,
            roughness: 0.94
          });
          const feltBase = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, feltD), feltMat);
          feltBase.position.z = feltD * 0.5;
          feltBase.castShadow = true;
          feltBase.receiveShadow = true;
          grp.add(feltBase);

          const slatCount = Math.max(6, Math.round(item.w / 0.044));
          const pitch = (item.w - 0.016) / slatCount;
          const slatW = pitch * 0.62;
          const slatGeo = new THREE.BoxGeometry(slatW, item.h - 0.008, slatD);
          const slatMat = createMat({
            map: getPanelTexture(customColor ? 'wood_neutral' : 'slats'),
            bumpMap: getBumpTexture('slats'),
            roughnessMap: getRoughnessTexture('slats'),
            color: customColor || 0xC89158,
            roughness: 0.54
          });
          const slatInst = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
          slatInst.castShadow = true;
          slatInst.receiveShadow = true;
          const dummy = new THREE.Object3D();
          for (let i = 0; i < slatCount; i++) {
            dummy.position.set(-(item.w - 0.016) * 0.5 + pitch * (i + 0.5), 0, feltD + slatD * 0.5);
            dummy.updateMatrix();
            slatInst.setMatrixAt(i, dummy.matrix);
          }
          slatInst.instanceMatrix.needsUpdate = true;
          grp.add(slatInst);
          if (printTex) {
            const printOverlay = new THREE.Mesh(
              new THREE.PlaneGeometry(Math.max(0.08, item.w - 0.016), Math.max(0.08, item.h - 0.016)),
              makePrintFaceMat(printTex)
            );
            printOverlay.position.z = depth + 0.002;
            grp.add(printOverlay);
          }
        } else if (rStyle === 'foam_pyramid' || rStyle === 'foam_wave') {
          // 7. Акустический поролон: Пирамида или Волна (кэшированная BufferGeometry)
          const baseD = Math.max(0.012, depth * 0.35);
          const foamMat = createMat({
            map: getPanelTexture(customColor ? 'tinted_neutral' : 'foam'),
            bumpMap: getBumpTexture('foam'),
            color: customColor || 0x2B313D,
            roughness: 0.95,
            metalness: 0.01
          });
          const baseSlabMat = edgeColor
            ? createMat({
                map: getPanelTexture('tinted_neutral'),
                bumpMap: getBumpTexture('foam'),
                color: edgeColor,
                roughness: 0.95,
                metalness: 0.01
              })
            : foamMat;
          const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, baseD), baseSlabMat);
          baseSlab.position.z = baseD * 0.5;
          baseSlab.castShadow = true;
          baseSlab.receiveShadow = true;

          const reliefGeo = rStyle === 'foam_pyramid'
            ? getFoamPyramidGeometry(item.w, item.h, depth)
            : getFoamWaveGeometry(item.w, item.h, depth);
          const reliefMesh = new THREE.Mesh(reliefGeo, foamMat);
          reliefMesh.userData.sharedGeo = true;
          reliefMesh.castShadow = true;
          reliefMesh.receiveShadow = true;
          grp.add(baseSlab, reliefMesh);
          if (printTex) {
            const printOverlay = new THREE.Mesh(
              new THREE.PlaneGeometry(Math.max(0.08, item.w - 0.016), Math.max(0.08, item.h - 0.016)),
              makePrintFaceMat(printTex)
            );
            printOverlay.position.z = depth + 0.002;
            grp.add(printOverlay);
          }
        } else {
          // 4, 5, 8. Тканевые (50/100/150 мм), перфорированные МДФ и потолочные облака
          const texKind = rStyle === 'perforated' ? 'perforated' : (p.matType || 'broadband');
          const texKey = customColor
            ? (rStyle === 'perforated' ? 'perforated_neutral' : 'tinted_neutral')
            : texKind;
          const tex = getPanelTexture(texKey);
          const bodyMat = createMat({
            map: tex,
            bumpMap: getBumpTexture(texKind),
            roughnessMap: getRoughnessTexture(texKind),
            bumpScale: rStyle === 'perforated' ? 0.014 : 0.007,
            color: faceColor,
            roughness: rStyle === 'perforated' ? 0.46 : 0.90,
            metalness: 0.03
          });
          const isDiyWood = Boolean(p.modelId && p.modelId.includes('diy'));
          const defaultRimColor = customColor
            ? customColor.clone().multiplyScalar(0.72)
            : (rStyle === 'perforated' ? 0x2A2018 : (isDiyWood ? 0x6B4F35 : 0x1E2430));
          const rimMat = createMat({
            color: edgeColor || defaultRimColor,
            roughness: isDiyWood ? 0.78 : 0.72,
            metalness: isDiyWood ? 0.05 : 0.14
          });

          const mountClearance = 0.0035;
          const airGap = p.kind !== 'cloud' ? (item.airGap || 0) : 0;
          const bodyZ0 = mountClearance + airGap;
          let rimStartZ = bodyZ0;

          if (airGap > 0.005) {
            // Реальный воздушный зазор (например, 50 мм) на 4 дистанционных Z-планках, упирающихся в стену
            const bracketMat = createMat({
              color: 0x334155,
              roughness: 0.48,
              metalness: 0.45,
              polygonOffset: true,
              polygonOffsetFactor: 1,
              polygonOffsetUnits: 1
            });
            const brLen = airGap;
            const brGeo = new THREE.BoxGeometry(0.045, 0.075, brLen);
            const bx = Math.max(0.04, item.w * 0.5 - 0.09);
            const by = Math.max(0.04, item.h * 0.5 - 0.14);
            [[-bx, -by], [bx, -by], [-bx, by], [bx, by]].forEach(([px, py]) => {
              const br = new THREE.Mesh(brGeo, bracketMat);
              br.position.set(px, py, mountClearance + brLen * 0.5);
              br.castShadow = true;
              grp.add(br);
            });
          } else if (depth >= 0.095 && p.kind !== 'cloud') {
            // Для 100/150 мм без airGap: тыльная опорная рама разнесена по Z с rim (нет общей грани в z=0!)
            const cleatDepth = 0.018;
            const standOffMat = createMat({
              color: 0x0F172A,
              roughness: 0.65,
              metalness: 0.3,
              polygonOffset: true,
              polygonOffsetFactor: 1,
              polygonOffsetUnits: 1
            });
            const standOff = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(0.08, item.w - 0.08), Math.max(0.08, item.h - 0.08), cleatDepth),
              standOffMat
            );
            standOff.position.z = mountClearance + cleatDepth * 0.5;
            standOff.castShadow = true;
            standOff.receiveShadow = true;
            grp.add(standOff);
            // rim начинается на 16 мм впереди тыльной плоскости standOff (заходит на него на 2 мм без совпадения граней)
            rimStartZ = mountClearance + cleatDepth - 0.002;
          }

          const rimEndZ = bodyZ0 + depth * 0.88;
          const rimDepth = Math.max(0.016, rimEndZ - rimStartZ);
          const rim = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, rimDepth), rimMat);
          rim.position.z = rimStartZ + rimDepth * 0.5;
          rim.castShadow = true;
          rim.receiveShadow = true;

          const faceMat = printTex
            ? [bodyMat, bodyMat, bodyMat, bodyMat, makePrintFaceMat(printTex), bodyMat]
            : bodyMat;
          const face = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(0.06, item.w - 0.024), Math.max(0.06, item.h - 0.024), depth * 0.24),
            faceMat
          );
          face.position.z = bodyZ0 + depth * 0.88;
          face.castShadow = true;
          face.receiveShadow = true;

          grp.add(rim, face);

          if (p.kind === 'cloud') {
            // 8. 4 стальных тросика подвеса + потолочные анкер-розетки на уровне потолка
            const dropLen = Math.max(0.04, state.H / 2 - item.pos.y);
            const wireMat = createMat({ color: 0xCBD5E1, metalness: 0.88, roughness: 0.22 });
            const wireGeo = new THREE.CylinderGeometry(0.0045, 0.0045, dropLen, is4k ? 12 : 6);
            const capGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10);
            const ox = item.w * 0.4, oy = item.h * 0.4;
            [[-ox, -oy], [ox, -oy], [-ox, oy], [ox, oy]].forEach(([wx, wy]) => {
              const cable = new THREE.Mesh(wireGeo, wireMat);
              cable.rotation.x = Math.PI / 2;
              cable.position.set(wx, wy, -dropLen / 2);
              const cap = new THREE.Mesh(capGeo, wireMat);
              cap.rotation.x = Math.PI / 2;
              cap.position.set(wx, wy, -dropLen);
              grp.add(cable, cap);
            });
          }
        }
      }

      // Невидимый hit-объём по габаритам панели (с учётом airGap) для Raycasting и подсветки рамкой
      const hitDepth = Math.max(0.04, depth + (p.kind !== 'cloud' ? (item.airGap || 0) : 0) + 0.004);
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(item.w, item.h, hitDepth),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.z = hitDepth * 0.5;
      hitBox.userData.panelMeta = meta;
      grp.add(hitBox);
      interactivePanels.push(hitBox);

      panelsGroup.add(grp);
    });

    if (selectedMetaForHighlight) {
      updatePanelSelectionHighlight(selectedMetaForHighlight);
    }
  }

  function buildSpeakersAndMlp(pal) {
    interactiveNodes = [];
    speakerAnimEntries = [];

    const sim = state.simResult;
    const spkEvals = {};
    (sim?.channelEvaluations || []).forEach(ev => { spkEvals[ev.id] = ev; });

    const mlpPos = nodeToV3(state.mlp);
    const hy = state.H / 2;

    if (!sharedGeos.hitSphere) {
      sharedGeos.hitSphere = new THREE.SphereGeometry(0.26, 8, 6);
    }
    const segCyl = is4k ? 48 : (hdEnabled ? 20 : 8);
    const segRing = is4k ? 64 : (hdEnabled ? 28 : 12);

    // 1. Узел MLP (стойка измерительного микрофона + кольцо Sweet Spot)
    const mlpGroup = new THREE.Group();
    mlpGroup.position.copy(mlpPos);
    const isMlpSel = state.selectedNodeId === 'MLP';

    const ringGeo = new THREE.RingGeometry(0.14, isMlpSel ? 0.21 : 0.18, segRing);
    const ringMat = new THREE.MeshBasicMaterial({ color: pal.mlpColor, side: THREE.DoubleSide, transparent: true, opacity: isMlpSel ? 0.95 : 0.68 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    mlpGroup.add(ring);

    const micStandMat = createMat({ color: 0x94A3B8, metalness: 0.8, roughness: 0.25 });
    const standLen = Math.max(0.2, mlpPos.y + hy);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, standLen, is4k ? 20 : (hdEnabled ? 10 : 5)), micStandMat);
    pole.position.y = -standLen / 2;
    const micCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.14, is4k ? 24 : (hdEnabled ? 12 : 6)), createMat({ color: pal.mlpColor, emissive: pal.mlpColor, emissiveIntensity: 0.45 }));
    micCap.position.y = 0.04;
    mlpGroup.add(pole, micCap);

    // Невидимая сфера для комфортного попадания курсором/пальцем (общая геометрия)
    const hitMlp = new THREE.Mesh(sharedGeos.hitSphere, new THREE.MeshBasicMaterial({ visible: false }));
    hitMlp.userData = { nodeId: 'MLP', role: 'mlp', sharedGeo: true };
    mlpGroup.add(hitMlp);
    interactiveNodes.push(hitMlp);

    const mlpLbl = makeBadgeSprite('MLP', 'rgba(6, 78, 59, 0.88)', pal.mlpColor, '#ECFDF5');
    mlpLbl.position.y = 0.34;
    mlpGroup.add(mlpLbl);
    speakersGroup.add(mlpGroup);

    // 2. Колонки и сабвуферы
    const cabMat = createMat({ color: 0x161922, roughness: 0.42, metalness: 0.25 });
    const coneMat = createMat({ color: 0x262C3A, roughness: 0.55, metalness: 0.2 });
    const domeMat = createMat({ color: 0xE2E8F0, roughness: 0.25, metalness: 0.8 });

    Object.values(state.speakers).forEach(spk => {
      const spec = DOLBY_SPECS[spk.id];
      const ev = spkEvals[spk.id];
      const role = spec?.role || 'bed';
      const isSel = state.selectedNodeId === spk.id;

      let statusHex = role === 'sub' ? pal.spkSub : (role === 'height' ? pal.spkHeight : pal.spkOk);
      if (ev?.status === 'warn') statusHex = pal.spkWarn;
      if (ev?.status === 'bad') statusHex = pal.spkBad;

      const spkGrp = new THREE.Group();
      nodeToV3(spk, spkGrp.position);

      const baseColor = new THREE.Color(statusHex);
      const baseIntensity = isSel ? 1.2 : 0.55;
      const ledMat = createMat({
        color: baseColor,
        emissive: baseColor.clone(),
        emissiveIntensity: baseIntensity,
        roughness: 0.25
      });

      if (role === 'sub') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.44), cabMat);
        box.castShadow = hdEnabled;
        box.receiveShadow = hdEnabled;
        if (!hdEnabled) addEdgeOutline(box, baseColor.getHex(), 0.65);
        const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, segCyl), coneMat);
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(0, 0.02, 0.215);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, is4k ? 16 : (hdEnabled ? 8 : 4), segRing), ledMat);
        trim.position.set(0, 0.02, 0.228);
        spkGrp.lookAt(mlpPos.x, spkGrp.position.y, mlpPos.z);
        spkGrp.add(box, woofer, trim);

        const subStandH = spkGrp.position.y + hy - 0.23;
        if (subStandH > 0.04) {
          const subStand = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.045, subStandH, is4k ? 20 : (hdEnabled ? 10 : 6)),
            cabMat
          );
          subStand.position.set(spkGrp.position.x, -hy + subStandH / 2, spkGrp.position.z);
          subStand.castShadow = hdEnabled;
          speakersGroup.add(subStand);
        }
      } else if (role === 'height') {
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.09, segCyl), cabMat);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.012, is4k ? 16 : (hdEnabled ? 8 : 4), segRing), ledMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.046;
        spkGrp.add(housing, rim);
        if (hdEnabled) {
          const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.015, segCyl), coneMat);
          grille.position.y = -0.045;
          spkGrp.add(grille);
        }
        const dropH = Math.max(0.05, hy - spkGrp.position.y);
        const mountStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, dropH, is4k ? 16 : (hdEnabled ? 8 : 4)), cabMat);
        mountStem.position.y = dropH / 2;
        spkGrp.add(mountStem);
      } else {
        const w = spk.id === 'C' ? 0.42 : 0.22;
        const h = spk.id === 'C' ? 0.20 : 0.36;
        const d = 0.24;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cabMat);
        body.castShadow = hdEnabled;
        body.receiveShadow = hdEnabled;
        if (!hdEnabled) addEdgeOutline(body, baseColor.getHex(), 0.65);

        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.014, 0.014), ledMat);
        ledStrip.position.set(0, -h / 2 + 0.016, d / 2 + 0.006);
        spkGrp.add(body, ledStrip);

        if (hdEnabled) {
          const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, segCyl), coneMat);
          woofer.rotation.x = Math.PI / 2;
          woofer.position.set(spk.id === 'C' ? -0.10 : 0, spk.id === 'C' ? 0 : -0.055, d / 2 + 0.004);
          const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, is4k ? 32 : 16), domeMat);
          tweeter.rotation.x = Math.PI / 2;
          tweeter.position.set(0, spk.id === 'C' ? 0 : 0.09, d / 2 + 0.005);
          spkGrp.add(woofer, tweeter);
          if (spk.id === 'C') {
            const w2 = woofer.clone();
            w2.position.x = 0.10;
            spkGrp.add(w2);
          }
        }
        spkGrp.lookAt(mlpPos.x, spkGrp.position.y, mlpPos.z);

        const standH = Math.max(0.08, spkGrp.position.y + hy - h / 2);
        if (standH > 0.14) {
          const standWorld = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, standH, is4k ? 20 : (hdEnabled ? 10 : 4)), cabMat);
          standWorld.position.set(spkGrp.position.x, -hy + standH / 2, spkGrp.position.z);
          standWorld.castShadow = hdEnabled;
          speakersGroup.add(standWorld);
        }
      }

      if (isSel) {
        const selRing = new THREE.Mesh(
          new THREE.RingGeometry(0.24, 0.28, segRing),
          new THREE.MeshBasicMaterial({ color: statusHex, side: THREE.DoubleSide })
        );
        selRing.rotation.x = -Math.PI / 2;
        selRing.position.y = role === 'height' ? -0.08 : -0.22;
        spkGrp.add(selRing);
      }

      const hitSpk = new THREE.Mesh(sharedGeos.hitSphere, new THREE.MeshBasicMaterial({ visible: false }));
      hitSpk.userData = { nodeId: spk.id, role, sharedGeo: true };
      spkGrp.add(hitSpk);
      interactiveNodes.push(hitSpk);

      const badge = makeBadgeSprite(spk.id, pal.isDark ? 'rgba(9, 11, 20, 0.86)' : 'rgba(255, 255, 255, 0.94)', statusHex, pal.isDark ? '#F3F4F6' : '#111827');
      badge.position.set(0, role === 'height' ? -0.24 : 0.31, 0);
      spkGrp.add(badge);

      // Световой ореол и кольцо отклика на подлёт объекта Atmos (работает и в HD, и без HD)
      const glowColor = pal.isDark ? 0xD946EF : 0x9333EA;
      const glowAura = new THREE.Mesh(
        new THREE.SphereGeometry(role === 'sub' ? 0.42 : 0.34, is4k ? 28 : (hdEnabled ? 16 : 10), is4k ? 20 : (hdEnabled ? 12 : 8)),
        new THREE.MeshBasicMaterial({
          color: glowColor,
          transparent: true,
          opacity: 0,
          depthWrite: false
        })
      );
      glowAura.visible = false;

      const glowRing = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.35, is4k ? 48 : (hdEnabled ? 28 : 16)),
        new THREE.MeshBasicMaterial({
          color: ATMOS_GLOW_COLOR,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = role === 'height' ? -0.06 : -0.18;
      glowRing.visible = false;

      spkGrp.add(glowAura, glowRing);
      speakersGroup.add(spkGrp);

      speakerAnimEntries.push({
        id: spk.id,
        pos: spkGrp.position.clone(),
        spkGrp,
        ledMat,
        baseColor,
        baseIntensity,
        glowAura,
        glowRing,
        maxAuraOpacity: pal.isDark ? 0.34 : 0.24
      });
    });
  }

  function resetSpeakerAtmosGlow() {
    speakerAnimEntries.forEach(entry => {
      entry.ledMat.color.copy(entry.baseColor);
      entry.ledMat.emissive.copy(entry.baseColor);
      entry.ledMat.emissiveIntensity = entry.baseIntensity;
      entry.spkGrp.scale.setScalar(1);
      if (entry.glowAura) {
        entry.glowAura.visible = false;
        entry.glowAura.material.opacity = 0;
      }
      if (entry.glowRing) {
        entry.glowRing.visible = false;
        entry.glowRing.material.opacity = 0;
      }
    });
  }

  function buildRaysConesModes(pal) {
    interactiveReflectionPoints = [];
    hoveredReflMeta = null;
    const sim = state.simResult;
    if (!sim) return;

    if (!sharedGeos.reflHitSphere) {
      sharedGeos.reflHitSphere = new THREE.SphereGeometry(0.13, 8, 6);
    }
    if (!sharedReflHitMat) {
      sharedReflHitMat = new THREE.MeshBasicMaterial({ visible: false });
      sharedReflHitMat.userData.sharedMat = true;
    }

    // 1. Лучи первых отражений и интерактивные точки падения на стены/потолок
    if (state.layers.rays) {
      const list = state.layers.allRays ? (sim.allChannelRays || sim.rays) : sim.rays;
      list.forEach(ray => {
        let col = pal.rayGood;
        if (ray.status === 'uncovered') col = pal.rayBad;
        else if (ray.status === 'near_wall') col = pal.rayNearWall;
        else if (ray.status === 'diffused') col = pal.rayDiff;

        const isSel = !state.layers.allRays || ray.channelId === state.selectedNodeId || (state.selectedNodeId === 'MLP' && ray.isPrimary);
        const pts = [toV3(ray.src), toV3(ray.bounce), toV3(ray.dst)];
        const lineOpacity = isSel
          ? (ray.status === 'absorbed' ? 0.56 : (ray.status === 'near_wall' ? 0.84 : 0.92))
          : (ray.status === 'uncovered' ? 0.45 : (ray.status === 'near_wall' ? 0.34 : 0.16));

        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({
            color: col,
            transparent: true,
            opacity: lineOpacity
          })
        );
        raysGroup.add(line);

        const isManualCovered = Boolean(ray.hitPanel && ray.hitPanel.isManual);
        const dotRadius = ray.status === 'uncovered' ? 0.055 : (ray.status === 'near_wall' ? 0.044 : 0.038);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(dotRadius, is4k ? 18 : (hdEnabled ? 12 : 6), is4k ? 14 : (hdEnabled ? 10 : 5)),
          new THREE.MeshBasicMaterial({
            color: isManualCovered ? 0x10B981 : col,
            transparent: isManualCovered,
            opacity: isManualCovered ? 0.88 : 1.0
          })
        );
        dot.position.copy(pts[1]);
        dot.renderOrder = 14;
        raysGroup.add(dot);

        // Обводка для погашенных вручную или выделенных точек отражения
        const reflectionId = ray.reflectionId || `${ray.channelId}::${ray.wall}`;
        const isReflSelected = state.selectedReflectionId === reflectionId;
        if (isManualCovered || isReflSelected) {
          const ringColor = isReflSelected ? (pal.isDark ? 0xFFFFFF : 0x111827) : 0x10B981;
          const ringMesh = new THREE.Mesh(
            new THREE.RingGeometry(isReflSelected ? 0.085 : 0.056, isReflSelected ? 0.115 : 0.075, 24),
            new THREE.MeshBasicMaterial({
              color: ringColor,
              transparent: true,
              opacity: isReflSelected ? 0.95 : 0.55,
              side: THREE.DoubleSide,
              depthTest: !isReflSelected
            })
          );
          ringMesh.position.copy(pts[1]);
          if (Array.isArray(ray.normal)) {
            const nV = toV3(ray.normal).normalize();
            ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nV);
            ringMesh.position.addScaledVector(nV, 0.012);
          }
          ringMesh.renderOrder = isReflSelected ? 19 : 13;
          raysGroup.add(ringMesh);
        }

        // Невидимый хитбокс точки отражения для точного клика без перекрытия стеной сзади
        const hitMesh = new THREE.Mesh(sharedGeos.reflHitSphere, sharedReflHitMat);
        hitMesh.position.copy(pts[1]);
        hitMesh.userData = {
          sharedGeo: true,
          reflectionMeta: {
            type: 'reflectionPoint',
            reflectionId,
            channelId: ray.channelId,
            channelLabel: DOLBY_SPECS[ray.channelId]?.label || ray.channelId,
            wall: ray.wall,
            wallIndex: ray.wallIndex,
            wallLabel: ray.label,
            surfaceType: ray.surfaceType || (ray.wall === 'ceiling' ? 'ceiling' : (ray.wall === 'floor' ? 'floor' : 'wall')),
            pointEngine: [...ray.bounce],
            point3D: pts[1].clone(),
            wallLocalU: ray.wallLocalU ?? 0,
            wallLocalY: ray.wallLocalY ?? ray.bounce[1],
            normal: ray.normal ? [...ray.normal] : null,
            delayMs: ray.delayMs,
            pathLen: ray.pathLen || 0,
            rawDb: ray.rawDb,
            trtDb: ray.trtDb,
            status: ray.status,
            isTreated: ray.status === 'absorbed' || ray.status === 'diffused',
            hitPanel: ray.hitPanel || null,
            dotMesh: dot
          }
        };
        raysGroup.add(hitMesh);
        interactiveReflectionPoints.push(hitMesh);
      });
    }

    // 2. Конусы направленности и оси к MLP
    if (state.layers.cones) {
      const mlpPos = nodeToV3(state.mlp);
      const evMap = {};
      sim.channelEvaluations.forEach(e => { evMap[e.id] = e; });

      Object.values(state.speakers).forEach(spk => {
        const ev = evMap[spk.id];
        if (!ev || ev.role === 'sub') return;
        const isSel = state.selectedNodeId === spk.id;
        if (!isSel && ev.role === 'bed') return;

        const spkPos = nodeToV3(spk);
        const col = ev.status === 'ok' ? pal.spkHeight : (ev.status === 'warn' ? pal.spkWarn : pal.spkBad);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([spkPos, mlpPos]);
        const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({
          color: col,
          dashSize: 0.14,
          gapSize: 0.09,
          transparent: true,
          opacity: isSel ? 0.85 : 0.35
        }));
        line.computeLineDistances();
        conesGroup.add(line);

        if (isSel) {
          const distM = spkPos.distanceTo(mlpPos);
          const coneGeo = new THREE.ConeGeometry(Math.min(1.1, distM * 0.28), distM * 0.82, is4k ? 48 : (hdEnabled ? 24 : 10), 1, true);
          coneGeo.translate(0, -distM * 0.41, 0);
          coneGeo.rotateX(-Math.PI / 2);
          const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.10,
            side: THREE.DoubleSide,
            depthWrite: false
          }));
          cone.position.copy(spkPos);
          cone.lookAt(mlpPos);
          conesGroup.add(cone);
        }
      });
    }

    // 3. Тепловая карта мод НЧ на полу (с маскированием по полигону)
    if (state.layers.modes && sim.dominantAxial) {
      const m = sim.dominantAxial;
      const geomInfo = sim.geom || getActiveRoomGeometry(state);
      const b = geomInfo.bounds;
      const mapW = Math.max(1, b.W - 0.06);
      const mapL = Math.max(1, b.L - 0.06);
      const trapUnits = sim.effTrapUnits ?? state.traps;
      const relief = state.compareRaw ? 1.0 : Math.max(0.38, 1 - trapUnits * 0.075);

      const res = is4k ? 128 : (hdEnabled ? 64 : 24);
      const c = document.createElement('canvas');
      c.width = res;
      c.height = res;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(res, res);
      for (let py = 0; py < res; py++) {
        const v = py / (res - 1);
        const worldX = b.minX + v * b.L;
        for (let px = 0; px < res; px++) {
          const u = px / (res - 1);
          const worldZ = b.minZ + u * b.W;
          const idx = (py * res + px) * 4;
          if (geomInfo.isPoly && !pointInPolygonXZ(worldX, worldZ, geomInfo.poly)) {
            img.data[idx + 3] = 0;
            continue;
          }
          const pressure = Math.abs(Math.cos(m.nx * Math.PI * v) * Math.cos(m.ny * Math.PI * u));
          const intensity = Math.max(0, (pressure - 0.22) / 0.78) * relief;
          img.data[idx] = intensity > 0.55 ? 255 : 124;
          img.data[idx + 1] = intensity > 0.55 ? 77 : 58;
          img.data[idx + 2] = intensity > 0.55 ? 109 : 237;
          img.data[idx + 3] = Math.round(intensity * (pal.isDark ? 155 : 135));
        }
      }
      ctx.putImageData(img, 0, 0);
      const modeTex = new THREE.CanvasTexture(c);
      modeTex.colorSpace = THREE.SRGBColorSpace;
      const modeMat = new THREE.MeshBasicMaterial({ map: modeTex, transparent: true, depthWrite: false });
      const modePlane = new THREE.Mesh(new THREE.PlaneGeometry(mapW, mapL), modeMat);
      modePlane.rotation.x = -Math.PI / 2;
      modePlane.position.set((b.minZ + b.maxZ) * 0.5, -state.H / 2 + 0.015, (b.minX + b.maxX) * 0.5);
      modeMat.userData.ownMap = true;
      modesGroup.add(modePlane);
    }
  }

  function syncModeUI() {
    const isMoveMode = state.interactionMode === 'move';
    if (controls) {
      // Камера блокируется ТОЛЬКО на время перетаскивания объекта или FPV
      controls.enabled = !dragNodeId && !atmosFpvActive;
    }
    const moveBtn = document.getElementById('modeOrbitBtn');
    if (moveBtn) {
      const labelEl = moveBtn.querySelector('span');
      if (labelEl) {
        labelEl.textContent = 'Двигать объекты';
      } else {
        const textNode = Array.from(moveBtn.childNodes).find(
          n => n.nodeType === Node.TEXT_NODE && n.textContent.trim()
        );
        if (textNode) textNode.textContent = ' Двигать объекты';
        else if (!moveBtn.querySelector('svg')) moveBtn.textContent = 'Двигать объекты';
      }

      moveBtn.classList.toggle('is-active', isMoveMode);
      moveBtn.setAttribute('aria-pressed', String(isMoveMode));
      moveBtn.setAttribute('aria-label', 'Двигать объекты');
      moveBtn.title = isMoveMode
        ? 'Перемещение объектов активно: перетаскивайте колонки и MLP за маркер (пустое место вращает камеру)'
        : 'Нажмите, чтобы двигать колонки и MLP (сейчас включено только вращение камеры 360°)';
    }
    canvas.classList.toggle('is-move-mode', isMoveMode);
    if (!isMoveMode) canvas.classList.remove('is-hover-node');
  }

  function syncCompareUI() {
    const isRaw = Boolean(state.compareRaw);
    const compareBtn = document.getElementById('compareRawBtn');
    const compareLbl = document.getElementById('compareRawLabel');
    if (compareBtn) {
      compareBtn.classList.toggle('is-raw', isRaw);
      compareBtn.setAttribute('aria-pressed', String(isRaw));
    }
    if (compareLbl) {
      compareLbl.textContent = isRaw ? 'Голые стены' : 'С отделкой';
    }
  }

  function triggerRecalculateAndSync(needInspector = false) {
    const ui = getUIController();
    if (needInspector) ui?.syncInspector?.();
    const prevGen = syncGeneration;
    ui?.recalculate?.();
    if (syncGeneration === prevGen) {
      syncScene();
    }
  }

  function syncScene() {
    if (!isInitialized || !state.simResult) return;
    syncGeneration += 1;
    if (typeof state !== 'undefined') {
      panelPriority = state.panelPriority === 'ceiling' ? 'ceiling' : 'walls';
      diffuserPixelsEnabled = state.allowedPanelSizes?.diffuserPixels !== false;
    }
    const pal = currentThemeCfg || readThemePalette();

    disposeGroup(roomGroup);
    disposeGroup(panelsGroup);
    disposeGroup(speakersGroup);
    disposeGroup(raysGroup);
    disposeGroup(conesGroup);
    disposeGroup(modesGroup);

buildRoomShell(pal);
    buildAcousticPanels(pal);
    buildSpeakersAndMlp(pal);
    buildRaysConesModes(pal);
    if (keyLight && hdEnabled) {
      const ext = Math.max(7, Math.hypot(state.L, state.W) * 0.65);
      if (keyLight.shadow.camera.right !== ext) {
        keyLight.shadow.camera.left = -ext;
        keyLight.shadow.camera.right = ext;
        keyLight.shadow.camera.top = ext;
        keyLight.shadow.camera.bottom = -ext;
        keyLight.shadow.camera.updateProjectionMatrix();
      }
    }
    if (renderer && hdEnabled) {
      renderer.shadowMap.needsUpdate = true;
    }
    syncModeUI();
    syncCompareUI();
    syncPanelPriorityUI();
    const photosBtn = document.getElementById('wallPhotosLayerBtn');
    if (photosBtn) {
      const texStore = typeof window !== 'undefined' ? window.WallTextureStore : null;
      const geomInfo = getActiveRoomGeometry(state);
      const hasLoadedPhotos = Boolean(
        (state.ceilingPhotoTextureId && texStore?.getTexture?.(state.ceilingPhotoTextureId)) ||
        geomInfo.walls.some(w => w.photoTextureId && texStore?.getTexture?.(w.photoTextureId))
      );
      photosBtn.hidden = !hasLoadedPhotos;
      const active = state.layers?.wallPhotos !== false;
      photosBtn.classList.toggle('is-active', active);
      photosBtn.setAttribute('aria-pressed', String(active));
    }
    wakeRender(400);
  }

  /* ------------------------------------------------------------------------
     E. КАМЕРА, ПЕРЕТАСКИВАНИЕ И ИНТЕРАКТИВ HUD
     ------------------------------------------------------------------------ */
  function setCameraPreset(preset) {
    const geomInfo = getActiveRoomGeometry(state);
    const b = geomInfo.bounds;
    const cx = (b.minZ + b.maxZ) * 0.5;
    const cz = (b.minX + b.maxX) * 0.5;
    const diag = Math.hypot(b.L, b.W, state.H);
    const mlpPos = nodeToV3(state.mlp);
    const scrWall = geomInfo.walls[geomInfo.screenWallIndex] || geomInfo.walls[0];
    const goalTarget = new THREE.Vector3(cx, 0, cz);
    const goalPos = new THREE.Vector3();

    if (atmosFpvActive) setAtmosFpv(false);

    if (preset === 'iso') {
      goalPos.set(cx + diag * 0.74, diag * 0.58, cz + diag * 0.80);
    } else if (preset === 'top') {
      goalPos.set(cx, diag * 1.34, cz + 0.05);
    } else if (preset === 'side') {
      goalPos.set(cx + diag * 1.28, 0.06, cz);
    } else if (preset === 'sweet') {
      goalPos.set(
        mlpPos.x + scrWall.normal.z * 1.15,
        mlpPos.y + 0.35,
        mlpPos.z + scrWall.normal.x * 1.15
      );
      goalTarget.set(scrWall.mid.z, mlpPos.y - 0.08, scrWall.mid.x);
    }

    goalPos.sub(goalTarget).multiplyScalar(1 / zoomFactor).add(goalTarget);

    if (reducedMotion) {
      camera.position.copy(goalPos);
      controls.target.copy(goalTarget);
      controls.update();
      camAnimating = false;
      wakeRender(250);
    } else {
      camGoalPos = goalPos;
      camGoalTarget = goalTarget;
      camAnimating = true;
      wakeRender(900);
    }
  }

  const ATMOS_ORBIT_OMEGA = 0.85;
  const ATMOS_ORBIT_TURNS = 3;
  const ATMOS_ORBIT_DURATION = (ATMOS_ORBIT_TURNS * Math.PI * 2) / ATMOS_ORBIT_OMEGA;
  const ATMOS_TURN_HALF = 2.0;
  const ATMOS_TURN_DURATION = ATMOS_TURN_HALF * 2;
  const ATMOS_JOIN_ANG = 0.45;

  const _atmosP0 = new THREE.Vector3();
  const _atmosV0 = new THREE.Vector3();
  const _atmosP1 = new THREE.Vector3();
  const _atmosV1 = new THREE.Vector3();

  function evalAtmosOrbitState(ang, dir, outPos, outVel) {
    const rx = Math.min(state.W * 0.34, 1.7);
    const rz = Math.min(state.L * 0.34, 2.2);
    const maxY = state.H / 2 - 0.12;
    const rawY = state.mlp.y + 0.85 + Math.sin(ang * 2) * 0.52;

    if (outPos) {
      outPos.set(
        state.mlp.z + Math.sin(ang) * rx,
        Math.min(maxY, rawY),
        state.mlp.x - 0.45 + Math.cos(ang) * rz
      );
    }
    if (outVel) {
      outVel.set(
        dir * ATMOS_ORBIT_OMEGA * Math.cos(ang) * rx,
        dir * ATMOS_ORBIT_OMEGA * 2 * Math.cos(ang * 2) * 0.52,
        dir * ATMOS_ORBIT_OMEGA * -Math.sin(ang) * rz
      );
    }
  }

  function evalHermitePoint(p0, v0, p1, v1, localT, duration, out) {
    const s = Math.max(0, Math.min(1, localT / duration));
    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = (s3 - 2 * s2 + s) * duration;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = (s3 - s2) * duration;

    return out.set(
      h00 * p0.x + h10 * v0.x + h01 * p1.x + h11 * v1.x,
      h00 * p0.y + h10 * v0.y + h01 * p1.y + h11 * v1.y,
      h00 * p0.z + h10 * v0.z + h01 * p1.z + h11 * v1.z
    );
  }

  function evalAtmosTrajectory(tSec, out = new THREE.Vector3()) {
    const halfCycle = ATMOS_ORBIT_DURATION + ATMOS_TURN_DURATION;
    const fullCycle = halfCycle * 2;
    const cycleT = ((tSec % fullCycle) + fullCycle) % fullCycle;

    // Фаза 1: 3 оборота против часовой стрелки (CCW)
    if (cycleT < ATMOS_ORBIT_DURATION) {
      const ang = ATMOS_JOIN_ANG + cycleT * ATMOS_ORBIT_OMEGA;
      evalAtmosOrbitState(ang, 1, out, null);
      return out;
    }

    // Фаза 3: 3 оборота по часовой стрелке (CW)
    if (cycleT >= halfCycle && cycleT < halfCycle + ATMOS_ORBIT_DURATION) {
      const ang = -ATMOS_JOIN_ANG - (cycleT - halfCycle) * ATMOS_ORBIT_OMEGA;
      evalAtmosOrbitState(ang, -1, out, null);
      return out;
    }

    // Фазы 2 и 4: сход с орбиты -> подлёт к центру прослушивания MLP -> разворот на 180° -> выход на орбиту
    const isCcwToCw = cycleT < halfCycle;
    const turnT = isCcwToCw
      ? (cycleT - ATMOS_ORBIT_DURATION)
      : (cycleT - halfCycle - ATMOS_ORBIT_DURATION);

    const rx = Math.min(state.W * 0.34, 1.7);
    const turnSpeedX = Math.max(0.75, rx * ATMOS_ORBIT_OMEGA * 0.95);
    const mlpHeight = Math.min(state.H / 2 - 0.15, state.mlp.y + 0.42);

    if (isCcwToCw) {
      if (turnT < ATMOS_TURN_HALF) {
        evalAtmosOrbitState(ATMOS_JOIN_ANG, 1, _atmosP0, _atmosV0);
        _atmosP1.set(state.mlp.z, mlpHeight, state.mlp.x);
        _atmosV1.set(-turnSpeedX, 0, 0);
        return evalHermitePoint(_atmosP0, _atmosV0, _atmosP1, _atmosV1, turnT, ATMOS_TURN_HALF, out);
      }
      _atmosP0.set(state.mlp.z, mlpHeight, state.mlp.x);
      _atmosV0.set(-turnSpeedX, 0, 0);
      evalAtmosOrbitState(-ATMOS_JOIN_ANG, -1, _atmosP1, _atmosV1);
      return evalHermitePoint(_atmosP0, _atmosV0, _atmosP1, _atmosV1, turnT - ATMOS_TURN_HALF, ATMOS_TURN_HALF, out);
    }

    if (turnT < ATMOS_TURN_HALF) {
      evalAtmosOrbitState(-ATMOS_JOIN_ANG, -1, _atmosP0, _atmosV0);
      _atmosP1.set(state.mlp.z, mlpHeight, state.mlp.x);
      _atmosV1.set(turnSpeedX, 0, 0);
      return evalHermitePoint(_atmosP0, _atmosV0, _atmosP1, _atmosV1, turnT, ATMOS_TURN_HALF, out);
    }
    _atmosP0.set(state.mlp.z, mlpHeight, state.mlp.x);
    _atmosV0.set(turnSpeedX, 0, 0);
    evalAtmosOrbitState(ATMOS_JOIN_ANG, 1, _atmosP1, _atmosV1);
    return evalHermitePoint(_atmosP0, _atmosV0, _atmosP1, _atmosV1, turnT - ATMOS_TURN_HALF, ATMOS_TURN_HALF, out);
  }

  function setAtmosFpv(active) {
    const next = Boolean(active);
    if (next === atmosFpvActive) return;
    atmosFpvActive = next;
    if (typeof state !== 'undefined') state.atmosFpvActive = atmosFpvActive;

    if (atmosFpvActive) {
      if (!state.atmosObjectActive) {
        state.atmosObjectActive = true;
        const atmosBtn = document.getElementById('atmosObjectBtn');
        atmosBtn?.classList.add('is-active');
        atmosBtn?.setAttribute('aria-pressed', 'true');
      }
      savedCamBeforeFpv = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
        fov: camera.fov
      };
      camAnimating = false;
      dragNodeId = null;
      controls.enabled = false;
      camera.fov = 64;
      camera.updateProjectionMatrix();
    } else {
      if (atmosSphere) atmosSphere.visible = Boolean(state.atmosObjectActive);
      if (savedCamBeforeFpv) {
        camera.fov = savedCamBeforeFpv.fov;
        camera.updateProjectionMatrix();
        camera.position.copy(savedCamBeforeFpv.pos);
        controls.target.copy(savedCamBeforeFpv.target);
        savedCamBeforeFpv = null;
      }
      syncModeUI();
    }

    const fpvBtn = document.getElementById('atmosFpvBtn');
    fpvBtn?.classList.toggle('is-active', atmosFpvActive);
    fpvBtn?.setAttribute('aria-pressed', String(atmosFpvActive));
    wakeRender(500);
  }

  function applyZoomStep(mult) {
    if (atmosFpvActive) {
      camera.fov = Math.max(40, Math.min(90, camera.fov / mult));
      camera.updateProjectionMatrix();
      wakeRender(300);
      return;
    }
    zoomFactor = Math.max(0.45, Math.min(2.8, zoomFactor * mult));
    const offset = camera.position.clone().sub(controls.target);
    const targetDist = Math.max(1.8, Math.min(24, offset.length() / mult));
    offset.setLength(targetDist);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    wakeRender(400);
  }

  function setupInteraction() {
    const updatePointer = e => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getNodeById = id => (id === 'MLP' ? state.mlp : state.speakers[id]);

    const updateDragPlaneForNode = node => {
      if (!node) return;
      const isSideView = Math.abs(camera.position.y - controls.target.y) < 1.0 && Math.abs(camera.position.x) > Math.abs(camera.position.z);
      if (isSideView) {
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), nodeToV3(node));
      } else {
        dragPlane.set(new THREE.Vector3(0, 1, 0), -node.y);
      }
    };

    // capture: true — перехватываем pointerdown ДО OrbitControls только при попадании по объекту в комбинированном режиме
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const isOrbitOnly = state.interactionMode !== 'move';
      camAnimating = false;
      wakeRender(400);

      updatePointer(e);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(interactiveNodes, false);
      const reflHits = hits.length === 0 && state.layers.rays && !atmosFpvActive
        ? raycaster.intersectObjects(interactiveReflectionPoints, false)
        : [];
      const sortedReflHits = reflHits.slice().sort((a, b) => {
        const ua = a.object.userData.reflectionMeta?.status === 'uncovered' ? 0 : 1;
        const ub = b.object.userData.reflectionMeta?.status === 'uncovered' ? 0 : 1;
        return (ua - ub) || (a.distance - b.distance);
      });
      const panelHits = hits.length === 0 && sortedReflHits.length === 0 && state.layers.panels && !state.compareRaw && !atmosFpvActive
        ? raycaster.intersectObjects(interactivePanels, false)
        : [];

      reflectionClickCandidate = sortedReflHits.length > 0
        ? { meta: sortedReflHits[0].object.userData.reflectionMeta, x: e.clientX, y: e.clientY }
        : null;

      panelClickCandidate = !reflectionClickCandidate && panelHits.length > 0
        ? { meta: panelHits[0].object.userData.panelMeta, x: e.clientX, y: e.clientY }
        : (hits.length === 0 && !reflectionClickCandidate ? { meta: null, x: e.clientX, y: e.clientY } : null);

      if (isOrbitOnly) {
        dragNodeId = null;
        orbitClickCandidate = hits.length > 0
          ? { id: hits[0].object.userData.nodeId, x: e.clientX, y: e.clientY }
          : null;
        return;
      }

      if (atmosFpvActive || hits.length === 0) {
        dragNodeId = null;
        orbitClickCandidate = null;
        return;
      }

      panelClickCandidate = null;
      const targetId = hits[0].object.userData.nodeId;
      window.HistoryManager?.beginBatch?.();
      state.selectedNodeId = targetId;
      dragNodeId = targetId;
      activePointerId = e.pointerId;
      controls.enabled = false;
      canvas.classList.add('is-dragging-node');
      try { canvas.setPointerCapture?.(e.pointerId); } catch (_) {}

      updateDragPlaneForNode(getNodeById(targetId));
      triggerRecalculateAndSync(true);
      wakeRender(600);
    }, { capture: true });

    canvas.addEventListener('pointermove', e => {
      if (orbitClickCandidate) {
        const moveDist = Math.hypot(e.clientX - orbitClickCandidate.x, e.clientY - orbitClickCandidate.y);
        if (moveDist > 5) orbitClickCandidate = null;
      }
      if (reflectionClickCandidate) {
        const moveDist = Math.hypot(e.clientX - reflectionClickCandidate.x, e.clientY - reflectionClickCandidate.y);
        if (moveDist > 5) reflectionClickCandidate = null;
      }
      if (panelClickCandidate) {
        const moveDist = Math.hypot(e.clientX - panelClickCandidate.x, e.clientY - panelClickCandidate.y);
        if (moveDist > 5) panelClickCandidate = null;
      }

      updatePointer(e);
      raycaster.setFromCamera(pointerNDC, camera);

      if (!dragNodeId) {
        if (atmosFpvActive) {
          canvas.classList.remove('is-hover-node');
          if (hoveredReflMeta?.dotMesh) hoveredReflMeta.dotMesh.scale.setScalar(1);
          hoveredReflMeta = null;
          canvas.style.cursor = '';
          return;
        }

        const isOrbitOnly = state.interactionMode !== 'move';
        const nodeHits = !isOrbitOnly ? raycaster.intersectObjects(interactiveNodes, false) : [];
        canvas.classList.toggle('is-hover-node', nodeHits.length > 0);

        const reflHits = nodeHits.length === 0 && state.layers.rays
          ? raycaster.intersectObjects(interactiveReflectionPoints, false)
          : [];
        const nextHover = reflHits.length > 0 ? reflHits[0].object.userData.reflectionMeta : null;
        if (hoveredReflMeta !== nextHover) {
          if (hoveredReflMeta?.dotMesh) hoveredReflMeta.dotMesh.scale.setScalar(1);
          hoveredReflMeta = nextHover;
          if (hoveredReflMeta?.dotMesh) hoveredReflMeta.dotMesh.scale.setScalar(1.38);
          wakeRender(180);
        }

        if (nodeHits.length > 0) {
          canvas.style.cursor = '';
        } else if (nextHover) {
          canvas.style.cursor = 'pointer';
        } else {
          const panelHover = state.layers.panels && !state.compareRaw
            ? raycaster.intersectObjects(interactivePanels, false)
            : [];
          canvas.style.cursor = panelHover.length > 0 ? 'pointer' : '';
        }
        return;
      }

      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      e.preventDefault();

      if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
        const node = getNodeById(dragNodeId);
        if (!node) return;
        const role = dragNodeId === 'MLP' ? 'mlp' : (DOLBY_SPECS[dragNodeId]?.role || 'bed');
        const geomInfo = getActiveRoomGeometry(state);
        const clamped = clampNodeToRoom(
          { x: dragHitPoint.z, y: dragHitPoint.y, z: dragHitPoint.x },
          role,
          state.L,
          state.W,
          state.H,
          geomInfo.isPoly ? geomInfo.poly : null
        );
        Object.assign(node, clamped);
        const now = performance.now();
        if (!setupInteraction._lastDragSync || (now - setupInteraction._lastDragSync) >= 32) {
          setupInteraction._lastDragSync = now;
          triggerRecalculateAndSync(true);
        }
        wakeRender(400);
      }
    });

    const endDrag = e => {
      if (orbitClickCandidate && e?.type === 'pointerup') {
        const moveDist = Math.hypot(e.clientX - orbitClickCandidate.x, e.clientY - orbitClickCandidate.y);
        if (moveDist <= 5 && state.interactionMode !== 'move') {
          state.selectedNodeId = orbitClickCandidate.id;
          triggerRecalculateAndSync(true);
        }
        orbitClickCandidate = null;
      }

      if (reflectionClickCandidate && e?.type === 'pointerup') {
        const moveDist = Math.hypot(e.clientX - reflectionClickCandidate.x, e.clientY - reflectionClickCandidate.y);
        if (moveDist <= 5) {
          const reflMeta = reflectionClickCandidate.meta;
          state.selectedPanelId = null;
          state.selectedReflectionId = reflMeta.reflectionId;
          updatePanelSelectionHighlight(null);
          getUIController()?.selectReflectionPoint3D?.(reflMeta);
          syncScene();
          wakeRender(300);
        }
        reflectionClickCandidate = null;
        panelClickCandidate = null;
      }

      if (panelClickCandidate && e?.type === 'pointerup') {
        const moveDist = Math.hypot(e.clientX - panelClickCandidate.x, e.clientY - panelClickCandidate.y);
        if (moveDist <= 5) {
          const picked = panelClickCandidate.meta;
          if (picked) {
            state.selectedReflectionId = null;
            state.selectedPanelId = picked.panelId;
            updatePanelSelectionHighlight(picked);
            getUIController()?.selectPanel3D?.(picked);
            syncScene();
          } else if (state.selectedPanelId || state.selectedReflectionId) {
            state.selectedPanelId = null;
            state.selectedReflectionId = null;
            updatePanelSelectionHighlight(null);
            getUIController()?.closePanel3DInspector?.();
            syncScene();
          }
          wakeRender(300);
        }
        panelClickCandidate = null;
      }

      if (e?.pointerId !== undefined && activePointerId !== null && e.pointerId !== activePointerId) return;
      if (activePointerId !== null) {
        try {
          if (canvas.hasPointerCapture?.(activePointerId)) {
            canvas.releasePointerCapture(activePointerId);
          }
        } catch (_) {}
      }
      if (!dragNodeId) return;
      dragNodeId = null;
      activePointerId = null;
      canvas.classList.remove('is-dragging-node');
      setupInteraction._lastDragSync = 0;
      triggerRecalculateAndSync(true);
      syncModeUI();
      window.HistoryManager?.endBatch?.();
      wakeRender(300);
    };
    window.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('dblclick', e => {
      if (atmosFpvActive) return;
      updatePointer(e);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(interactiveNodes, false);
      if (hits.length === 0) return;
      const targetId = hits[0].object.userData.nodeId;
      if (!targetId || targetId === 'MLP') return;
      e.preventDefault();
      e.stopPropagation();
      dragNodeId = null;
      activePointerId = null;
      canvas.classList.remove('is-dragging-node');
      syncModeUI();
      getUIController()?.alignSpeakerToDolby?.(targetId);
    });

    // HUD привязки
    document.getElementById('zoomInBtn')?.addEventListener('click', () => applyZoomStep(1.18));
    document.getElementById('zoomOutBtn')?.addEventListener('click', () => applyZoomStep(1 / 1.18));
    document.getElementById('pulseTriggerBtn')?.addEventListener('click', triggerPulse);

    document.querySelectorAll('[data-cam]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-cam]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        setCameraPreset(btn.dataset.cam);
      });
    });

    // Кнопка-переключатель «Двигать объекты» (переключает 'orbit' <-> 'move')
    document.getElementById('modeOrbitBtn')?.addEventListener('click', () => {
      const nextMoveMode = state.interactionMode !== 'move';
      state.interactionMode = nextMoveMode ? 'move' : 'orbit';
      dragNodeId = null;
      activePointerId = null;
      canvas.classList.remove('is-dragging-node', 'is-hover-node');
      syncModeUI();
      getUIController()?.syncInspector?.();
      wakeRender(300);
    });

    const atmosBtn = document.getElementById('atmosObjectBtn');
    atmosBtn?.addEventListener('click', () => {
      state.atmosObjectActive = !state.atmosObjectActive;
      atmosBtn.classList.toggle('is-active', state.atmosObjectActive);
      atmosBtn.setAttribute('aria-pressed', String(state.atmosObjectActive));
      if (!state.atmosObjectActive) {
        if (atmosFpvActive) setAtmosFpv(false);
        if (atmosSphere) atmosSphere.visible = false;
        resetSpeakerAtmosGlow();
      } else if (atmosSphere) {
        atmosSphere.visible = !atmosFpvActive;
      }
      wakeRender(400);
    });

    let fpvBtn = document.getElementById('atmosFpvBtn');
    if (!fpvBtn && atmosBtn?.parentElement) {
      fpvBtn = document.createElement('button');
      fpvBtn.type = 'button';
      fpvBtn.id = 'atmosFpvBtn';
      fpvBtn.className = 'hud-btn hud-btn--atmos-fpv';
      fpvBtn.setAttribute('aria-pressed', 'false');
      fpvBtn.title = 'Вид от первого лица: камера летит вместе с объектом Atmos';
      fpvBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
      atmosBtn.insertAdjacentElement('afterend', fpvBtn);
    }
    fpvBtn?.addEventListener('click', () => setAtmosFpv(!atmosFpvActive));


    const viewportCard = canvas.closest('.viewport-card') || canvas.parentElement;

    document.querySelectorAll('[data-layer]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.layer;
        state.layers[key] = !state.layers[key];
        if (key === 'allRays' && state.layers.allRays && !state.layers.rays) {
          state.layers.rays = true;
        }
        if (key === 'wallTextures') {
          try { localStorage.setItem('acoustic_atmos_wall_textures_v1', state.layers.wallTextures ? '1' : '0'); } catch (_) {}
        }
        document.querySelectorAll('[data-layer]').forEach(b => {
          const k = b.dataset.layer;
          const on = Boolean(state.layers[k]);
          b.classList.toggle('is-active', on);
          if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(on));
        });
        syncPanelPriorityUI();
        syncScene();
        getUIController()?.syncInspector?.();
        getUIController()?.recalculate?.();
      });
    });

    // Переключатель приоритета стыковки панелей («Стены↑» / «Потолок↑») рядом с кнопкой слоя панелей
    const panelsLayerBtn = document.querySelector('[data-layer="panels"]');
    let prioBtn = document.getElementById('panelPriorityBtn');
    if (!prioBtn && panelsLayerBtn?.parentElement) {
      prioBtn = document.createElement('button');
      prioBtn.type = 'button';
      prioBtn.id = 'panelPriorityBtn';
      prioBtn.className = 'hud-btn hud-btn--priority';
      prioBtn.setAttribute('aria-pressed', 'false');
      prioBtn.innerHTML = '<span class="hud-prio-label">Стены↑</span>';
      panelsLayerBtn.insertAdjacentElement('afterend', prioBtn);
    }
    if (prioBtn) {
      prioBtn.addEventListener('click', () => {
        setPanelPriority(panelPriority === 'walls' ? 'ceiling' : 'walls');
      });
      syncPanelPriorityUI();
    }

    const pixelsCb = document.querySelector('[data-panel-size="diffuserPixels"]');
    if (pixelsCb) {
      diffuserPixelsEnabled = state?.allowedPanelSizes?.diffuserPixels !== false;
    }

    const compareBtn = document.getElementById('compareRawBtn');
    const compareLbl = document.getElementById('compareRawLabel');
    const compareTrigger = compareBtn || compareLbl;
    compareTrigger?.addEventListener('click', () => {
      state.compareRaw = !state.compareRaw;
      syncCompareUI();
      syncPanelPriorityUI();
      triggerRecalculateAndSync(true);
    });

    syncModeUI();
    syncCompareUI();

    // Выпадающий список качества графики (SD / HD / 4K) в стиле .hud-btn--hd
    const fsBtn = document.getElementById('fullscreen3DBtn');
    let hdBtn = document.getElementById('hdQualityBtn');
    if (!hdBtn && fsBtn?.parentElement) {
      hdBtn = document.createElement('button');
      hdBtn.type = 'button';
      hdBtn.id = 'hdQualityBtn';
      hdBtn.className = 'hud-btn hud-btn--hd';
      fsBtn.parentElement.insertBefore(hdBtn, fsBtn);
    }
    if (hdBtn && viewportCard) {
      hdBtn.classList.add('hud-btn--hd', 'hud-btn--quality');
      hdBtn.setAttribute('aria-haspopup', 'listbox');
      hdBtn.setAttribute('aria-expanded', 'false');
      hdBtn.innerHTML = '<span class="hud-quality-label">HD</span><svg class="hud-quality-chevron" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

      let qMenu = document.getElementById('hdQualityMenu');
      if (!qMenu) {
        qMenu = document.createElement('div');
        qMenu.id = 'hdQualityMenu';
        qMenu.className = 'hud-quality-menu';
        qMenu.setAttribute('role', 'listbox');
        qMenu.setAttribute('aria-label', 'Качество 3D-сцены');
        qMenu.hidden = true;
        qMenu.innerHTML = `
          <button type="button" class="hud-quality-opt" role="option" data-quality-opt="sd" aria-selected="false">
            <span class="hud-quality-opt-badge">SD</span>
            <span class="hud-quality-opt-desc">Низкое • схема</span>
          </button>
          <button type="button" class="hud-quality-opt" role="option" data-quality-opt="hd" aria-selected="false">
            <span class="hud-quality-opt-badge">HD</span>
            <span class="hud-quality-opt-desc">Сбалансированный</span>
          </button>
          <button type="button" class="hud-quality-opt" role="option" data-quality-opt="4k" aria-selected="false">
            <span class="hud-quality-opt-badge">4K</span>
            <span class="hud-quality-opt-desc">Макс. в браузере</span>
          </button>
        `;
        viewportCard.appendChild(qMenu);
      }

      const positionQualityMenu = () => {
        const cardRect = viewportCard.getBoundingClientRect();
        const btnRect = hdBtn.getBoundingClientRect();
        const top = Math.max(8, btnRect.bottom - cardRect.top + 6);
        const right = Math.max(8, cardRect.right - btnRect.right);
        qMenu.style.top = `${top}px`;
        qMenu.style.right = `${right}px`;
      };

      const setMenuOpen = open => {
        if (open) positionQualityMenu();
        qMenu.hidden = !open;
        hdBtn.classList.toggle('is-open', open);
        hdBtn.setAttribute('aria-expanded', String(open));
      };

      hdBtn.addEventListener('click', e => {
        e.stopPropagation();
        setMenuOpen(qMenu.hidden);
      });

      qMenu.addEventListener('click', e => {
        const opt = e.target.closest('[data-quality-opt]');
        if (!opt) return;
        setQualityMode(opt.dataset.qualityOpt);
        setMenuOpen(false);
        hdBtn.focus();
      });

      document.addEventListener('pointerdown', e => {
        if (!qMenu.hidden && !qMenu.contains(e.target) && !hdBtn.contains(e.target)) {
          setMenuOpen(false);
        }
      });

      document.addEventListener('keydown', e => {
        if (qMenu.hidden) return;
        if (e.key === 'Escape') {
          setMenuOpen(false);
          hdBtn.focus();
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const opts = Array.from(qMenu.querySelectorAll('[data-quality-opt]'));
          const curIdx = opts.findIndex(o => o.dataset.qualityOpt === qualityMode);
          const nextIdx = (curIdx + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
          setQualityMode(opts[nextIdx].dataset.qualityOpt);
        }
      });

      window.addEventListener('resize', () => {
        if (!qMenu.hidden) positionQualityMenu();
      });

      syncHdUI();
    }

    // Полноэкранный режим (компактная кнопка со стрелочками + Native / iOS CSS fallback)
    if (fsBtn && viewportCard) {
      const fsLabel = fsBtn.querySelector('.hud-fs-label');
      if (fsLabel) fsLabel.remove();
      fsBtn.classList.add('hud-btn--icon');

      const getNativeFsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
      const syncFsUi = () => {
        const isFs = getNativeFsEl() === viewportCard || viewportCard.classList.contains('is-fullscreen');
        fsBtn.classList.toggle('is-active', isFs);
        fsBtn.setAttribute('aria-pressed', String(isFs));
        const labelText = isFs ? 'Свернуть 3D-сцену' : 'Развернуть 3D-сцену на весь экран';
        fsBtn.title = labelText;
        fsBtn.setAttribute('aria-label', labelText);
        requestAnimationFrame(resize);
        setTimeout(resize, 120);
      };
      const exitCssFallback = () => {
        viewportCard.classList.remove('is-fullscreen');
        document.body.classList.remove('is-3d-fullscreen');
        syncFsUi();
      };
      fsBtn.addEventListener('click', async () => {
        if (getNativeFsEl() === viewportCard) {
          try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (_) {}
          syncFsUi();
          return;
        }
        if (viewportCard.classList.contains('is-fullscreen')) { exitCssFallback(); return; }
        const reqFs = viewportCard.requestFullscreen || viewportCard.webkitRequestFullscreen;
        if (typeof reqFs === 'function') {
          try {
            const res = reqFs.call(viewportCard);
            if (res?.then) await res;
            syncFsUi();
            return;
          } catch (_) {}
        }
        viewportCard.classList.add('is-fullscreen');
        document.body.classList.add('is-3d-fullscreen');
        syncFsUi();
      });
      document.addEventListener('fullscreenchange', syncFsUi);
      document.addEventListener('webkitfullscreenchange', syncFsUi);
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && viewportCard.classList.contains('is-fullscreen')) exitCssFallback();
      });
    }
  }

  /* ------------------------------------------------------------------------
     F. РЕНДЕР-ЦИКЛ И ЖИЗНЕННЫЙ ЦИКЛ
     ------------------------------------------------------------------------ */
  function triggerPulse() {
    pulseTime = elapsedAnim;
    pulseActive = true;
    if (pulseMesh) {
      const origin = state.speakers.C || Object.values(state.speakers)[0];
      if (origin) pulseMesh.position.copy(nodeToV3(origin));
      pulseMesh.visible = true;
      pulseMesh.scale.setScalar(0.1);
    }
    wakeRender(1800);
  }

  function resize() {
    if (!renderer || !camera) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    let targetPr = 0.65;
    if (qualityMode === 'hd') {
      targetPr = Math.min(dpr, 2);
    } else if (qualityMode === '4k') {
      const maxTex = renderer.capabilities?.maxTextureSize || 4096;
      const safeCapByGpu = Math.max(1, Math.floor(maxTex / Math.max(1, rect.width, rect.height)));
      targetPr = Math.min(
        Math.max(dpr, 2.5),
        Math.max(2, 3840 / Math.max(1, rect.width)),
        safeCapByGpu,
        3.5
      );
    }
    renderer.setPixelRatio(targetPr);
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    wakeRender(400);
  }

  function animate() {
    if (!isVisible || !isTabVisible) {
      rafId = null;
      return;
    }

    const now = performance.now();
    const isAnimatingNow = Boolean(
      state.atmosObjectActive ||
      pulseActive ||
      camAnimating ||
      dragNodeId ||
      themeLerpT < 1 ||
      now < lowPerfActiveUntil
    );

if (!isAnimatingNow) {
      // Пауза rAF в простое во всех режимах (HD и Low): 0% нагрузки на CPU/GPU до wakeRender()
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, clock.getDelta());
    elapsedAnim += dt;

    // Плавный переход темы
    if (themeLerpT < 1 && currentThemeCfg && targetThemeCfg) {
      themeLerpT = Math.min(1, themeLerpT + dt * 4.0);
      const a = Math.min(1, dt * 8.0);
      if (themeLerpT >= 1) {
        currentThemeCfg = cloneThemePalette(targetThemeCfg);
      } else {
        currentThemeCfg.bg.lerp(targetThemeCfg.bg, a);
        currentThemeCfg.fog.lerp(targetThemeCfg.fog, a);
        currentThemeCfg.hemiSky.lerp(targetThemeCfg.hemiSky, a);
        currentThemeCfg.hemiGround.lerp(targetThemeCfg.hemiGround, a);
        currentThemeCfg.keyColor.lerp(targetThemeCfg.keyColor, a);
        currentThemeCfg.fillColor.lerp(targetThemeCfg.fillColor, a);
        currentThemeCfg.rimColor.lerp(targetThemeCfg.rimColor, a);
        currentThemeCfg.hemiInt += (targetThemeCfg.hemiInt - currentThemeCfg.hemiInt) * a;
        currentThemeCfg.keyInt += (targetThemeCfg.keyInt - currentThemeCfg.keyInt) * a;
        currentThemeCfg.fillInt += (targetThemeCfg.fillInt - currentThemeCfg.fillInt) * a;
        currentThemeCfg.rimInt += (targetThemeCfg.rimInt - currentThemeCfg.rimInt) * a;
        currentThemeCfg.envInt += (targetThemeCfg.envInt - currentThemeCfg.envInt) * a;
      }
      applyThemeValues(currentThemeCfg);
    }

    // Плавный перелёт камеры к пресету
    if (!atmosFpvActive && camAnimating && camGoalPos && camGoalTarget) {
      const k = 1 - Math.exp(-7 * dt);
      camera.position.lerp(camGoalPos, k);
      controls.target.lerp(camGoalTarget, k);
      if (camera.position.distanceTo(camGoalPos) < 0.02) camAnimating = false;
    }

    // Движение 3D-объекта Dolby Atmos (3 круга CCW -> разворот у MLP -> 3 круга CW) + FPV-камера
    if (atmosSphere) {
      if (state.atmosObjectActive) {
        if (reducedMotion) {
          evalAtmosOrbitState(0.8, 1, atmosSphere.position, null);
        } else {
          evalAtmosTrajectory(elapsedAnim, atmosSphere.position);
        }

        if (atmosFpvActive) {
          atmosSphere.visible = false;
          if (reducedMotion) {
            evalAtmosOrbitState(0.96, 1, atmosLookTarget, null);
          } else {
            evalAtmosTrajectory(elapsedAnim + 0.18, atmosLookTarget);
          }
          camera.position.copy(atmosSphere.position);
          camera.lookAt(atmosLookTarget);
          controls.target.copy(atmosLookTarget);
        } else {
          atmosSphere.visible = true;
          if (atmosHalo) atmosHalo.scale.setScalar(1 + Math.sin(elapsedAnim * 4) * 0.12);
        }

        speakerAnimEntries.forEach(entry => {
          const d = entry.pos.distanceTo(atmosSphere.position);
          const p = d < 2.8 ? Math.max(0, 1 - d / 2.8) : 0;

          if (p > 0.01) {
            entry.ledMat.color.copy(entry.baseColor).lerp(ATMOS_GLOW_COLOR, Math.min(1, p * 1.15));
            if (entry.ledMat.emissive) {
              entry.ledMat.emissive.copy(entry.ledMat.color);
              entry.ledMat.emissiveIntensity = entry.baseIntensity + p * 2.6;
            }
            entry.spkGrp.scale.setScalar(1 + p * 0.08);
            if (entry.glowAura) {
              entry.glowAura.visible = true;
              entry.glowAura.material.opacity = p * entry.maxAuraOpacity;
              entry.glowAura.scale.setScalar(0.85 + p * 0.55);
            }
            if (entry.glowRing) {
              entry.glowRing.visible = true;
              entry.glowRing.material.opacity = Math.min(0.95, p * 0.95);
              entry.glowRing.scale.setScalar(0.9 + p * 0.45);
            }
          } else {
            entry.ledMat.color.copy(entry.baseColor);
            if (entry.ledMat.emissive) {
              entry.ledMat.emissive.copy(entry.baseColor);
              entry.ledMat.emissiveIntensity = entry.baseIntensity;
            }
            entry.spkGrp.scale.setScalar(1);
            if (entry.glowAura) entry.glowAura.visible = false;
            if (entry.glowRing) entry.glowRing.visible = false;
          }
        });
      } else {
        atmosSphere.visible = false;
      }
    }

    // Расходящаяся импульсная волна
    if (pulseActive && pulseMesh) {
      const age = elapsedAnim - pulseTime;
      if (age > 1.7) {
        pulseActive = false;
        pulseMesh.visible = false;
      } else {
        const radius = Math.max(0.1, age * Math.hypot(state.L, state.W) * 0.65);
        pulseMesh.scale.setScalar(radius);
        pulseMesh.material.opacity = Math.max(0, (1 - age / 1.7) * 0.8);
      }
    }

    if (!atmosFpvActive) {
      controls.update();
    }
    renderer.render(scene, camera);
  }

  function startLoop() {
    if (!rafId && isVisible && isTabVisible) {
      clock.getDelta();
      markLowPerfActive(500);
      rafId = requestAnimationFrame(animate);
    }
  }

  function init() {
    if (isInitialized) return;
    try {
      const savedQuality = localStorage.getItem('atmos3d_quality');
      if (savedQuality === 'sd' || savedQuality === 'hd' || savedQuality === '4k') {
        qualityMode = savedQuality;
      } else {
        const savedHd = localStorage.getItem('atmos3d_hd');
        if (savedHd !== null) qualityMode = savedHd === 'true' ? 'hd' : 'sd';
      }
      } catch (_) {}

    if (typeof state !== 'undefined') {
      if (state.qualityMode === 'sd' || state.qualityMode === 'hd' || state.qualityMode === '4k') {
        qualityMode = state.qualityMode;
      } else if (typeof state.hdQuality === 'boolean') {
        qualityMode = state.hdQuality ? 'hd' : 'sd';
      }
      state.qualityMode = qualityMode;
      state.hdQuality = qualityMode !== 'sd';
      panelPriority = state.panelPriority === 'ceiling' ? 'ceiling' : 'walls';
      state.panelPriority = panelPriority;
      diffuserPixelsEnabled = state.allowedPanelSizes?.diffuserPixels !== false;
    }
    hdEnabled = qualityMode !== 'sd';
    is4k = qualityMode === '4k';

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: is4k ? 'high-performance' : 'default'
      });
    } catch (_) {
      showWebGLFallback();
      return;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = is4k ? 1.08 : 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = hdEnabled;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(hdEnabled ? Math.min(window.devicePixelRatio || 1, is4k ? 3 : 2) : 0.65);

    scene = new THREE.Scene();
    fogInstance = new THREE.FogExp2(0x060811, 0.022);
    scene.fog = hdEnabled ? fogInstance : null;

    if (hdEnabled) {
      ensureEnvRT();
      scene.environment = envRT?.texture || null;
    }

    camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 80);
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.94;
    controls.addEventListener('start', () => wakeRender(700));
    controls.addEventListener('change', () => wakeRender(700));


    // Освещение (в HD: Key / Fill / Rim + Hemisphere + Glow экрана; без HD: Ambient + 2 Directional)
    ambientLight = new THREE.AmbientLight(0xFFFFFF, 0.6);
    hemiLight = new THREE.HemisphereLight(0x93C5FD, 0x1E1B4B, 0.72);
    keyLight = new THREE.DirectionalLight(0xFFF6EB, 1.55);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = hdEnabled;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0008;

    fillLight = new THREE.DirectionalLight(0x38BDF8, 0.55);
    fillLight.position.set(-6, 4, -5);
    rimLight = new THREE.DirectionalLight(0xA855F7, 0.75);
    rimLight.position.set(0, 5, 7);
    screenGlowLight = new THREE.PointLight(0x38BDF8, 0.65, 6, 1.8);

    scene.add(ambientLight, hemiLight, keyLight, fillLight, rimLight, screenGlowLight);
    scene.add(roomGroup, panelsGroup, speakersGroup, raysGroup, conesGroup, modesGroup, fxGroup, selectionHighlightGroup);
    applyQualitySettings();

    // 3D-объект Atmos и импульсная волна
    atmosSphere = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xFFFFFF })
    );
    atmosHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xA855F7, transparent: true, opacity: 0.35 })
    );
    atmosSphere.add(core, atmosHalo);
    fxGroup.add(atmosSphere);

    pulseMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.025, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x00F0FF, transparent: true, opacity: 0.75 })
    );
    pulseMesh.rotation.x = Math.PI / 2;
    pulseMesh.visible = false;
    fxGroup.add(pulseMesh);

    isInitialized = true;
    resize();
    setCameraPreset('iso');
    setupInteraction();
    updateTheme(true);

    // Энергосберегающее наблюдение за размером и видимостью
    const viewportCard = canvas.closest('.viewport-card') || canvas;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => resize());
      resizeObserver.observe(viewportCard);
      if (viewportCard !== canvas) resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      visibilityObserver = new IntersectionObserver(entries => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) startLoop();
      }, { threshold: 0.02 });
      visibilityObserver.observe(viewportCard);
    }

    document.addEventListener('visibilitychange', () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
    });

    window.addEventListener('wall-texture:changed', ev => {
      const changedId = ev?.detail?.id;
      if (!changedId) {
        if (ev?.detail?.action !== 'batch') disposePhotoTexCache(null);
      } else if (photoTexCache.has(changedId)) {
        photoTexCache.get(changedId)?.texture?.dispose?.();
        photoTexCache.delete(changedId);
      }
      if (isInitialized) syncScene();
    });

    startLoop();
  }

  function dispose() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    [roomGroup, panelsGroup, speakersGroup, raysGroup, conesGroup, modesGroup, fxGroup, selectionHighlightGroup].forEach(disposeGroup);
    foamGeoCache.forEach(g => g.dispose());
    foamGeoCache.clear();
    if (sharedGeos.hitSphere) {
      sharedGeos.hitSphere.dispose();
      sharedGeos.hitSphere = null;
    }
    if (sharedGeos.reflHitSphere) {
      sharedGeos.reflHitSphere.dispose();
      sharedGeos.reflHitSphere = null;
    }
    if (sharedReflHitMat) {
      sharedReflHitMat.dispose();
      sharedReflHitMat = null;
    }
    disposeTexCache();
    disposePhotoTexCache(null);
    if (envRT) {
      envRT.dispose();
      envRT = null;
    }
    controls?.dispose();
    renderer?.dispose();
    isInitialized = false;
  }

  return {
    init, resize, triggerPulse, syncScene, updateTheme, dispose,
    highlightPanel: meta => { updatePanelSelectionHighlight(meta); wakeRender(250); }
  };
})();

window.Viewport3D = Viewport3D;