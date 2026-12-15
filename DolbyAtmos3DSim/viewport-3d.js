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
  let speakerAnimEntries = [];
  let atmosSphere = null;
  let atmosHalo = null;
  let pulseMesh = null;
  let pulseActive = false;
  let pulseTime = 0;

  let dragNodeId = null;
  let activePointerId = null;
  let orbitClickCandidate = null;
  let camGoalPos = null;
  let camGoalTarget = null;
  let camAnimating = false;
  let zoomFactor = 1.0;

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

  // Кэш переиспользуемых текстур и общих геометрий
  const texCache = new Map();
  const sharedGeos = { hitSphere: null };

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
    if (!is4k) return null;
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
        ctx.fillStyle = '#D6D6D6';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#141414';
        const step = s * (20 / 256);
        const start = s * (12 / 256);
        const rad = s * (4.2 / 256);
        for (let x = start; x < s; x += step) {
          for (let y = start; y < s; y += step) {
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 4, false);
    }
    if (kind === 'diffuser') {
      return makeCanvasTex('bump_oak', 256, (ctx, s) => {
        ctx.fillStyle = '#9C9C9C';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 120; i++) {
          const x = (i * 17) % s;
          ctx.fillStyle = i % 2 ? 'rgba(40,40,40,0.35)' : 'rgba(235,235,235,0.28)';
          ctx.fillRect(x, 0, 2 + (i % 3), s);
        }
      }, 1, 1, false);
    }
    return makeCanvasTex(`bump_fabric_${kind}`, 256, (ctx, s) => {
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#BDBDBD';
      for (let y = 0; y < s; y += 4) ctx.fillRect(0, y, s, 1.5);
      ctx.fillStyle = '#585858';
      for (let x = 0; x < s; x += 4) ctx.fillRect(x, 0, 1.5, s);
    }, 2, 3, false);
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

  function getWallTexture(wallBase) {
    if (wallBase === 'brick') {
      return makeCanvasTex('wall_brick', 256, (ctx, s) => {
        ctx.fillStyle = '#9E624C';
        ctx.fillRect(0, 0, s, s);
        const rows = 8, cols = 4;
        const bh = s / rows, bw = s / cols;
        ctx.strokeStyle = 'rgba(215, 205, 195, 0.65)';
        ctx.lineWidth = 3;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (bw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const shade = ((r * 7 + c * 13) & 15) - 8;
            ctx.fillStyle = `rgb(${155 + shade}, ${92 + shade}, ${72 + shade})`;
            ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
          }
        }
      }, 3, 2);
    }
    if (wallBase === 'concrete') {
      return makeCanvasTex('wall_concrete', 256, (ctx, s) => {
        ctx.fillStyle = '#7E848E';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 2400; i++) {
          const v = 114 + ((i * 29) % 28);
          ctx.fillStyle = `rgba(${v},${v},${v + 4},0.35)`;
          ctx.fillRect((i * 59) % s, (i * 97) % s, 3, 2);
        }
      }, 2, 2);
    }
    return null;
  }

  function getPanelTexture(matType) {
    if (matType === 'perforated') {
      return makeCanvasTex('panel_perf', 256, (ctx, s) => {
        ctx.fillStyle = '#C9A477';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = 'rgba(95, 62, 32, 0.16)';
        for (let y = 0; y < s; y += 6) ctx.fillRect(0, y, s, 1);
        ctx.fillStyle = '#181B22';
        for (let x = 12; x < s; x += 20) {
          for (let y = 12; y < s; y += 20) {
            ctx.beginPath();
            ctx.arc(x, y, 4.2, 0, Math.PI * 2);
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
    if (matType === 'diffuser') {
      return makeCanvasTex('wood_oak', 256, (ctx, s) => {
        ctx.fillStyle = '#B88450';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 90; i++) {
          const x = (i * 17) % s;
          ctx.fillStyle = i % 2 ? 'rgba(90, 52, 22, 0.16)' : 'rgba(225, 185, 130, 0.12)';
          ctx.fillRect(x, 0, 2 + (i % 3), s);
        }
      }, 1, 1);
    }
    // Акустический трикотаж (broadband / cloud / basstrap)
    return makeCanvasTex(`fabric_${matType}`, 256, (ctx, s) => {
      const base = matType === 'cloud' ? '#243B38' : (matType === 'basstrap' ? '#2A2242' : '#1E2D3D');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let y = 0; y < s; y += 4) ctx.fillRect(0, y, s, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      for (let x = 0; x < s; x += 4) ctx.fillRect(x, 0, 1, s);
    }, 2, 3);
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
      const { lowColor, physical, clearcoat, clearcoatRoughness, ior, reflectivity, ...stdParams } = params;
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
    return new THREE.MeshLambertMaterial({
      color: fallbackColor,
      map: null,
      emissive: params.emissive !== undefined ? params.emissive : 0x000000,
      emissiveMap: null,
      emissiveIntensity: params.emissiveIntensity !== undefined ? params.emissiveIntensity : 1,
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
      ambientLight.intensity = cfg.isDark ? 0.55 : 0.72;
    }
    if (hemiLight) {
      hemiLight.color.copy(cfg.hemiSky);
      hemiLight.groundColor.copy(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiInt;
    }
    if (keyLight) {
      keyLight.color.copy(cfg.keyColor);
      keyLight.intensity = hdEnabled ? cfg.keyInt : (cfg.isDark ? 0.95 : 1.05);
    }
    if (fillLight) {
      fillLight.color.copy(hdEnabled ? cfg.fillColor : new THREE.Color(cfg.isDark ? 0xE2E8F0 : 0xFFFFFF));
      fillLight.intensity = hdEnabled ? cfg.fillInt : (cfg.isDark ? 0.45 : 0.50);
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
    try { localStorage.setItem('atmos3d_panel_priority', panelPriority); } catch (_) {}
    syncPanelPriorityUI();
    syncScene();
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
  function orientOnWall(obj, uVecEng, vVecEng, roomCenterTarget) {
    const u = toV3(uVecEng).normalize();
    const v = toV3(vVecEng).normalize();
    const n = new THREE.Vector3().crossVectors(u, v).normalize();
    // Нормаль (+Z локальной геометрии) должна смотреть внутрь зала
    const toCenter = roomCenterTarget.clone().sub(obj.position);
    if (n.dot(toCenter) < 0) {
      n.negate();
      u.negate();
    }
    const m = new THREE.Matrix4().makeBasis(u, v, n);
    obj.quaternion.setFromRotationMatrix(m);
  }

  function buildRoomShell(pal) {
    const { L, W, H } = state;
    const hy = H / 2;

    // 1. Пол (в HD/4K — с PBR-текстурой и bump-картой, в SD — плоский схематичный цвет)
    const floorTex = hdEnabled ? getFloorTexture(state.floorBase, L, W) : null;
    const floorRepW = Math.max(1, Math.round(W * (state.floorBase === 'hardwood' ? 0.9 : 1.6)));
    const floorRepL = Math.max(1, Math.round(L * (state.floorBase === 'hardwood' ? 0.9 : 1.6)));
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
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.10, L + 0.16), floorMat);
    floorMesh.position.set(0, -hy - 0.05, 0);
    floorMesh.receiveShadow = hdEnabled;
    roomGroup.add(floorMesh);

    // Сетка 1 м на полу (включается только при state.layers.grid === true)
    if (state.layers?.grid) {
      const grid = new THREE.GridHelper(Math.ceil(Math.max(L, W)), Math.ceil(Math.max(L, W)), pal.gridMain, pal.gridSub);
      grid.position.set(0, -hy + 0.003, 0);
      grid.scale.set(W / Math.ceil(Math.max(L, W)), 1, L / Math.ceil(Math.max(L, W)));
      grid.material.transparent = true;
      grid.material.opacity = pal.isDark ? 0.35 : 0.45;
      roomGroup.add(grid);
    }

    // 2. Полупрозрачные архитектурные стены + каркас рёбер
    const wallTex = hdEnabled ? getWallTexture(state.wallBase) : null;
    const wallBump = (is4k && (state.wallBase === 'brick' || state.wallBase === 'concrete'))
      ? getBumpTexture(`wall_${state.wallBase}`)
      : null;
    const wallMat = hdEnabled
      ? createMat({
          color: state.wallBase === 'glass' ? 0x67E8F9 : pal.wallTint,
          map: wallTex || null,
          bumpMap: wallBump,
          bumpScale: state.wallBase === 'brick' ? 0.014 : 0.007,
          physical: state.wallBase === 'glass',
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          ior: 1.5,
          reflectivity: 0.9,
          transparent: true,
          opacity: state.wallBase === 'glass' ? 0.22 : (pal.isDark ? 0.13 : 0.22),
          roughness: state.wallBase === 'glass' ? 0.04 : 0.85,
          metalness: 0.02,
          envMapIntensity: is4k ? 0.55 : 0.35,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      : new THREE.MeshBasicMaterial({
          color: state.wallBase === 'glass' ? 0x67E8F9 : pal.wallTint,
          transparent: true,
          opacity: state.wallBase === 'glass' ? 0.14 : (pal.isDark ? 0.08 : 0.14),
          side: THREE.DoubleSide,
          depthWrite: false
        });

    const wallSpecs = [
      { pos: [-W / 2, 0, 0], rotY: Math.PI / 2, w: L, h: H },   // left
      { pos: [ W / 2, 0, 0], rotY: -Math.PI / 2, w: L, h: H },  // right
      { pos: [0, 0, -L / 2], rotY: 0, w: W, h: H },             // front
      { pos: [0, 0,  L / 2], rotY: Math.PI, w: W, h: H }        // rear
    ];
    wallSpecs.forEach(ws => {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, ws.h), wallMat);
      wm.position.set(...ws.pos);
      wm.rotation.y = ws.rotY;
      wm.receiveShadow = hdEnabled;
      roomGroup.add(wm);
    });

    const roomBoxGeo = new THREE.BoxGeometry(W, H, L);
    const boxEdges = new THREE.EdgesGeometry(roomBoxGeo);
    roomBoxGeo.dispose();
    const wire = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({
      color: pal.wireHex,
      transparent: true,
      opacity: pal.wireOpacity
    }));
    roomGroup.add(wire);

    // 3. Baffle Wall за экраном
    if (state.baffleWall) {
      const bwMat = createMat({ color: 0x161B26, roughness: 0.85, metalness: 0.08 });
      const bw = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, H - 0.08, 0.16), bwMat);
      bw.position.set(0, 0, -L / 2 + 0.09);
      bw.castShadow = true;
      bw.receiveShadow = true;
      roomGroup.add(bw);
    }

    // 4. Экран или OLED-ТВ
    const { scrW, scrH, scrY, isTv } = getScreenDimensions(state);
    const effectiveAt = Boolean(state.atScreen && !isTv);
    const spkC = state.speakers.C;
    const desiredScrZ = spkC ? (state.mlp.z * 0.65 + spkC.z * 0.35) : state.mlp.z;
    const maxScrOff = Math.max(0, W / 2 - 0.25 - scrW * 0.5);
    const scrZ = Math.max(-maxScrOff, Math.min(maxScrOff, desiredScrZ));
    const scrZThree = -L / 2 + (state.baffleWall ? (isTv ? 0.19 : 0.28) : (effectiveAt ? 0.42 : 0.06));

    const scrGroup = new THREE.Group();
    scrGroup.position.set(scrZ, scrY, scrZThree);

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
      screenGlowLight.position.set(scrZ, scrY, scrZThree + 0.25);
      screenGlowLight.intensity = pal.isDark ? 0.65 : 0.15;
    }

    // 5. Окна, шторы блэкаут и двери
    (state.simResult?.openings || []).forEach(op => {
      const opGroup = new THREE.Group();
      toV3(op.center, opGroup.position);
      orientOnWall(opGroup, op.uVec, op.vVec, new THREE.Vector3(0, opGroup.position.y, 0));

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
        const swingAngle = op.swing === 'in' ? 0.52 : -0.45;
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

    // 6. Посадочные места (в HD — детализированные реклайнеры, в Low — 2-блочный силуэт с контуром)
    const mlp = state.mlp;
    const seatMat = createMat({ color: pal.isDark ? 0x1F2433 : 0x334155, roughness: 0.78, metalness: 0.06 });
    const armMat = createMat({ color: pal.isDark ? 0x161A26 : 0x1E293B, roughness: 0.68, metalness: 0.1 });

    const buildChair = (cx, cy, cz) => {
      const ch = new THREE.Group();
      ch.position.set(cz, cy - 0.56, cx);
      if (!hdEnabled) {
        const seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.58), seatMat);
        seatBox.position.set(0, 0.17, 0);
        const backBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.60, 0.16), armMat);
        backBox.position.set(0, 0.56, 0.22);
        addEdgeOutline(seatBox, pal.wireHex, 0.35);
        addEdgeOutline(backBox, pal.wireHex, 0.35);
        ch.add(seatBox, backBox);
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
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.14), seatMat);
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
      offs.forEach(oz => {
        const sz = rz + oz;
        if (Math.abs(sz) <= W / 2 - 0.24) buildChair(rx, ry, sz);
      });
    };

    drawRow(mlp.x, mlp.y, mlp.z);
    if (state.seatingRows === 2) {
      const r2x = Math.min(L / 2 - 0.55, mlp.x + 1.25);
      const podW = Math.min(W - 0.5, 2.45);
      const maxPodZ = Math.max(0, W / 2 - 0.25 - podW * 0.5);
      const podZ = Math.max(-maxPodZ, Math.min(maxPodZ, mlp.z));
      const podMat = createMat({ color: pal.isDark ? 0x151924 : 0x64748B, roughness: 0.88 });
      const pod = new THREE.Mesh(new THREE.BoxGeometry(podW, 0.32, 1.18), podMat);
      pod.position.set(podZ, -hy + 0.16, r2x);
      pod.castShadow = true;
      pod.receiveShadow = true;
      roomGroup.add(pod);

      // LED-кантик ступени подиума
      const stepLed = new THREE.Mesh(
        new THREE.BoxGeometry(podW - 0.04, 0.018, 0.02),
        new THREE.MeshBasicMaterial({ color: pal.wireHex })
      );
      stepLed.position.set(podZ, -hy + 0.31, r2x - 0.59);
      roomGroup.add(stepLed);

      drawRow(r2x, mlp.y + 0.32, mlp.z);
    }
  }

  function resolvePanelCollisions(rawPanels, prioMode) {
    const { L, W, H } = state;
    const GAP = 0.018;
    const WALL_MARGIN = 0.02;
    const TRAP_LEG = 0.44;
    const MIN_PANEL_DIM = 0.18;
    const baffleOff = state.baffleWall ? 0.17 : 0;

    const getTrapPrio = () => 400;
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
          prio: getTrapPrio(),
          isFront,
          isLeft,
          sX: isLeft ? 1 : -1,
          sZ: isFront ? 1 : -1,
          w: TRAP_LEG,
          h: p.h,
          pos: new THREE.Vector3(cornerX, p.center[1], cornerZ),
          minX: isLeft ? cornerX : cornerX - TRAP_LEG,
          maxX: isLeft ? cornerX + TRAP_LEG : cornerX,
          minY: p.center[1] - p.h / 2,
          maxY: p.center[1] + p.h / 2,
          minZ: isFront ? cornerZ : cornerZ - TRAP_LEG,
          maxZ: isFront ? cornerZ + TRAP_LEG : cornerZ
        };
      }

      const pos = toV3(p.center);
      const u = toV3(p.uVec).normalize();
      const v = toV3(p.vVec).normalize();
      const n = new THREE.Vector3().crossVectors(u, v).normalize();
      const target = new THREE.Vector3(0, p.wall === 'ceiling' ? 0 : pos.y, 0);
      if (n.dot(target.sub(pos)) < 0) {
        n.negate();
        u.negate();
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
        ? (hdEnabled ? 0.137 : 0.08)
        : (isCloud ? 0.06 : (p.matType === 'broadband' ? 0.095 : (p.matType === 'perforated' ? 0.045 : 0.024)));

      return {
        raw: p,
        idx,
        isTrap: false,
        isCloud,
        wall,
        prio: getPanelPrio(p),
        u,
        v,
        n,
        w: p.w,
        h: p.h,
        depth,
        pos,
        halfX: 0,
        halfY: 0,
        halfZ: 0,
        minX: 0, maxX: 0,
        minY: 0, maxY: 0,
        minZ: 0, maxZ: 0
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
        it.minX = it.pos.x;
        it.maxX = it.pos.x + it.depth;
        it.minY = it.pos.y - it.halfY;
        it.maxY = it.pos.y + it.halfY;
        it.minZ = it.pos.z - it.halfZ;
        it.maxZ = it.pos.z + it.halfZ;
      } else if (it.wall === 'right') {
        it.minX = it.pos.x - it.depth;
        it.maxX = it.pos.x;
        it.minY = it.pos.y - it.halfY;
        it.maxY = it.pos.y + it.halfY;
        it.minZ = it.pos.z - it.halfZ;
        it.maxZ = it.pos.z + it.halfZ;
      } else if (it.wall === 'front') {
        it.minX = it.pos.x - it.halfX;
        it.maxX = it.pos.x + it.halfX;
        it.minY = it.pos.y - it.halfY;
        it.maxY = it.pos.y + it.halfY;
        it.minZ = it.pos.z;
        it.maxZ = it.pos.z + it.depth;
      } else if (it.wall === 'rear') {
        it.minX = it.pos.x - it.halfX;
        it.maxX = it.pos.x + it.halfX;
        it.minY = it.pos.y - it.halfY;
        it.maxY = it.pos.y + it.halfY;
        it.minZ = it.pos.z - it.depth;
        it.maxZ = it.pos.z;
      } else {
        it.minX = it.pos.x - it.halfX;
        it.maxX = it.pos.x + it.halfX;
        it.minY = it.pos.y - it.depth;
        it.maxY = it.pos.y + 0.004;
        it.minZ = it.pos.z - it.halfZ;
        it.maxZ = it.pos.z + it.halfZ;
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

    // Подрезка одного края панели (collidingEdgeDir: +1 убираем с положительного края, -1 с отрицательного)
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

    // Сортируем по убыванию приоритета: элементы выше в списке не двигаются ради элементов ниже
    items.sort((a, b) => (b.prio - a.prio) || (a.idx - b.idx));
    items.forEach(clampItem);

    const PASSES = 4;
    for (let pass = 0; pass < PASSES; pass++) {
      const allowTrim = pass >= PASSES - 2;

      for (let j = 0; j < items.length; j++) {
        const b = items[j];
        for (let i = 0; i < j; i++) {
          const a = items[i];

          // 1. Конфликт с треугольной угловой бас-ловушкой
          if (a.isTrap && b.isTrap) {
            if (a.isFront === b.isFront && a.isLeft === b.isLeft) {
              const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + GAP;
              if (oy > 0.002) {
                const dirY = b.pos.y >= a.pos.y ? 1 : -1;
                b.pos.y += dirY * oy;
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
                if (allowTrim && Math.abs(b.pos.z - beforeZ) < pen * 0.9) {
                  trimEdge(b, 'z', pen - Math.abs(b.pos.z - beforeZ), -a.sZ);
                }
              } else if (b.wall === 'front' || b.wall === 'rear') {
                const beforeX = b.pos.x;
                b.pos.x += a.sX * pen;
                clampItem(b);
                if (allowTrim && Math.abs(b.pos.x - beforeX) < pen * 0.9) {
                  trimEdge(b, 'x', pen - Math.abs(b.pos.x - beforeX), -a.sX);
                }
              } else if (b.isCloud) {
                if (prioMode === 'ceiling' && a.maxY > H / 2 - 0.35) {
                  // При приоритете потолка укорачиваем верхнюю часть угловой ловушки под облако
                  const cutY = Math.max(0, a.maxY - (b.minY - GAP));
                  if (cutY > 0.002) trimEdge(a, 'y', cutY, 1);
                } else {
                  const beforeX = b.pos.x;
                  const beforeZ = b.pos.z;
                  if (dx <= dz) b.pos.x += a.sX * pen;
                  else b.pos.z += a.sZ * pen;
                  clampItem(b);
                  const moved = Math.abs(b.pos.x - beforeX) + Math.abs(b.pos.z - beforeZ);
                  if (allowTrim && moved < pen * 0.9) {
                    const rem = pen - moved;
                    if (dx <= dz) trimEdge(b, 'x', rem, -a.sX);
                    else trimEdge(b, 'z', rem, -a.sZ);
                  }
                }
              }
            }
            continue;
          }

          // 2. Любая пара плоских панелей (стены + потолок)
          const ov = getOverlap(a, b);
          if (!ov) continue;

          // 2a. Потолок vs Стена
          if (a.isCloud !== b.isCloud) {
            const wallItem = a.isCloud ? b : a;
            const cloudItem = a.isCloud ? a : b;

            if (prioMode === 'ceiling') {
              // Приоритет потолка: стеновая панель (b === wallItem) сдвигается вниз (-Y) под облако
              const beforeY = wallItem.pos.y;
              wallItem.pos.y -= ov.oy;
              clampItem(wallItem);
              const movedY = beforeY - wallItem.pos.y;
              if (allowTrim && movedY < ov.oy - 0.003) {
                trimEdge(wallItem, 'y', ov.oy - movedY, 1);
              }
            } else {
              // Приоритет стен: потолочное облако (b === cloudItem) сдвигается внутрь комнаты от стены
              if (wallItem.wall === 'left' || wallItem.wall === 'right') {
                const dirX = wallItem.wall === 'left' ? 1 : -1;
                const beforeX = cloudItem.pos.x;
                cloudItem.pos.x += dirX * ov.ox;
                clampItem(cloudItem);
                const movedX = Math.abs(cloudItem.pos.x - beforeX);
                if (allowTrim && movedX < ov.ox - 0.003) {
                  trimEdge(cloudItem, 'x', ov.ox - movedX, -dirX);
                }
              } else {
                const dirZ = wallItem.wall === 'front' ? 1 : -1;
                const beforeZ = cloudItem.pos.z;
                cloudItem.pos.z += dirZ * ov.oz;
                clampItem(cloudItem);
                const movedZ = Math.abs(cloudItem.pos.z - beforeZ);
                if (allowTrim && movedZ < ov.oz - 0.003) {
                  trimEdge(cloudItem, 'z', ov.oz - movedZ, -dirZ);
                }
              }
            }
            continue;
          }

          // 2b. Два потолочных облака на потолке
          if (a.isCloud && b.isCloud) {
            const dx = b.pos.x >= a.pos.x ? 1 : -1;
            const dz = b.pos.z >= a.pos.z ? 1 : -1;
            if (ov.ox <= ov.oz) {
              const bx = b.pos.x;
              b.pos.x += dx * ov.ox;
              clampItem(b);
              const rem = ov.ox - Math.abs(b.pos.x - bx);
              if (rem > 0.003) {
                const bz = b.pos.z;
                b.pos.z += dz * ov.oz;
                clampItem(b);
                if (allowTrim && Math.abs(b.pos.z - bz) < ov.oz - 0.003) {
                  trimEdge(b, 'x', rem, -dx);
                }
              }
            } else {
              const bz = b.pos.z;
              b.pos.z += dz * ov.oz;
              clampItem(b);
              const rem = ov.oz - Math.abs(b.pos.z - bz);
              if (rem > 0.003) {
                const bx = b.pos.x;
                b.pos.x += dx * ov.ox;
                clampItem(b);
                if (allowTrim && Math.abs(b.pos.x - bx) < ov.ox - 0.003) {
                  trimEdge(b, 'z', rem, -dz);
                }
              }
            }
            continue;
          }

          // 2c. Панели на одной и той же стене
          if (a.wall === b.wall) {
            const horizAxis = (b.wall === 'left' || b.wall === 'right') ? 'z' : 'x';
            const penH = horizAxis === 'z' ? ov.oz : ov.ox;
            const dirH = b.pos[horizAxis] >= a.pos[horizAxis] ? 1 : -1;
            const dirY = b.pos.y >= a.pos.y ? 1 : -1;

            if (penH <= ov.oy) {
              const prev = b.pos[horizAxis];
              b.pos[horizAxis] += dirH * penH;
              clampItem(b);
              const rem = penH - Math.abs(b.pos[horizAxis] - prev);
              if (allowTrim && rem > 0.003) trimEdge(b, horizAxis, rem, -dirH);
            } else {
              const prev = b.pos.y;
              b.pos.y += dirY * ov.oy;
              clampItem(b);
              const rem = ov.oy - Math.abs(b.pos.y - prev);
              if (allowTrim && rem > 0.003) trimEdge(b, 'y', rem, -dirY);
            }
            continue;
          }

          // 2d. Угловой стык смежных стен (left/right vs front/rear)
          if (b.wall === 'left' || b.wall === 'right') {
            const awayZ = a.wall === 'front' ? 1 : -1;
            const prevZ = b.pos.z;
            b.pos.z += awayZ * ov.oz;
            clampItem(b);
            const rem = ov.oz - Math.abs(b.pos.z - prevZ);
            if (allowTrim && rem > 0.003) trimEdge(b, 'z', rem, -awayZ);
          } else {
            const awayX = a.wall === 'left' ? 1 : -1;
            const prevX = b.pos.x;
            b.pos.x += awayX * ov.ox;
            clampItem(b);
            const rem = ov.ox - Math.abs(b.pos.x - prevX);
            if (allowTrim && rem > 0.003) trimEdge(b, 'x', rem, -awayX);
          }
        }
      }
    }

    return items;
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
      const totalArea = wallItems.reduce((sum, it) => sum + it.w * it.h, 0);
      const equivUnits = totalArea / 0.36; // 1 квадрат 600×600 мм = 0.36 м²
      // >= 6 квадратиков (3 ряда по 2) -> собираем вертикальный полосатый диффузор Шрёдера QRD;
      // < 6 квадратиков -> применяем Пиксельный акустический диффузор (если включён чекбокс)
      const isLargeQrdZone = equivUnits >= 5.5 || wallItems.length >= 6;

      if (!isLargeQrdZone || wallKey === 'ceiling') {
        wallItems.forEach(it => {
          const explicit = it.raw?.diffuserVariant || it.raw?.subtype || it.raw?.model;
          const pixelsOn = typeof state !== 'undefined' && state.allowedPanelSizes && typeof state.allowedPanelSizes.diffuserPixels === 'boolean'
            ? state.allowedPanelSizes.diffuserPixels
            : diffuserPixelsEnabled;
          const usePixels = explicit === 'qrd'
            ? false
            : (explicit === 'pixels' || explicit === 'echoton_pixels' ? true : pixelsOn);
          diffuserItems.push({ ...it, forceQrd: !usePixels, usePixels });
        });
        return;
      }

      // Объединяем квадраты одного вертикального столбца (например 3 ряда по 2 -> 2 высоких вертикальных QRD)
      const horizAxis = (wallKey === 'left' || wallKey === 'right') ? 'z' : 'x';
      const sorted = wallItems.slice().sort((a, b) => {
        const dh = a.pos[horizAxis] - b.pos[horizAxis];
        return Math.abs(dh) > 0.08 ? dh : (a.pos.y - b.pos.y);
      });

      const columns = [];
      sorted.forEach(it => {
        const lastCol = columns.find(col => {
          const top = col[col.length - 1];
          const sameH = Math.abs(top.pos[horizAxis] - it.pos[horizAxis]) < 0.14;
          const sameW = Math.abs(top.w - it.w) < 0.14;
          const gapY = (it.pos.y - it.h * 0.5) - (top.pos.y + top.h * 0.5);
          return sameH && sameW && gapY <= 0.24 && gapY >= -0.05;
        });
        if (lastCol) lastCol.push(it);
        else columns.push([it]);
      });

      columns.forEach(col => {
        if (col.length === 1) {
          diffuserItems.push({ ...col[0], forceQrd: true, usePixels: false });
          return;
        }
        const first = col[0];
        const minY = Math.min(...col.map(c => c.pos.y - c.h * 0.5));
        const maxY = Math.max(...col.map(c => c.pos.y + c.h * 0.5));
        const avgH = col.reduce((s, c) => s + c.pos[horizAxis], 0) / col.length;
        const maxW = Math.max(...col.map(c => c.w));
        const mergedPos = first.pos.clone();
        mergedPos[horizAxis] = avgH;
        mergedPos.y = (minY + maxY) * 0.5;

        diffuserItems.push({
          ...first,
          pos: mergedPos,
          w: maxW,
          h: maxY - minY,
          forceQrd: true,
          usePixels: false
        });
      });
    });

    return [...otherItems, ...diffuserItems];
  }

  function buildAcousticPanels(pal) {
    if (!state.layers.panels || state.compareRaw) return;
    const rawList = state.simResult?.panels3D || [];
    const activePrio = (typeof state.panelPriority === 'string' ? state.panelPriority : panelPriority) || 'walls';
    const resolvedList = prepareDiffuserRenderList(resolvePanelCollisions(rawList, activePrio));

    resolvedList.forEach(item => {
      const p = item.raw;
      if (item.isTrap) {
        // Треугольная угловая призма
        const leg = 0.44;
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(leg, 0);
        shape.lineTo(0, leg);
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

        const tex = hdEnabled ? getPanelTexture('basstrap') : null;
        const mat = createMat({
          map: tex,
          bumpMap: is4k ? getBumpTexture('basstrap') : null,
          bumpScale: 0.006,
          color: 0x7C5DFA,
          roughness: 0.88,
          metalness: 0.04
        });
        const trap = new THREE.Mesh(geo, mat);
        trap.castShadow = hdEnabled;
        trap.receiveShadow = hdEnabled;
        if (!hdEnabled) addEdgeOutline(trap, 0xA78BFA, 0.5);

        trap.position.copy(item.pos);

        // Разворот катетов вдоль стен
        if (item.isLeft && item.isFront) trap.rotation.y = -Math.PI / 2;
        else if (!item.isLeft && item.isFront) trap.rotation.y = Math.PI;
        else if (!item.isLeft && !item.isFront) trap.rotation.y = Math.PI / 2;
        else trap.rotation.y = 0;

        panelsGroup.add(trap);
        return;
      }

      const grp = new THREE.Group();
      grp.position.copy(item.pos);
      orientOnWall(grp, p.uVec, p.vVec, new THREE.Vector3(0, p.wall === 'ceiling' ? 0 : grp.position.y, 0));

      if (p.kind === 'diffuser') {
        const usePixels = Boolean(item.usePixels);

        if (!hdEnabled) {
          // В SD-режиме — гладкий материал без текстуры (map: null), как у остальных панелей
          const diffSimple = new THREE.Mesh(
            new THREE.BoxGeometry(item.w, item.h, 0.08),
            createMat({ color: 0xD99B58 })
          );
          diffSimple.position.z = 0.04;
          addEdgeOutline(diffSimple, 0xF59E0B, 0.6);
          grp.add(diffSimple);
        } else if (usePixels) {
          // Пиксельный 2D-диффузор Echoton Pixels с текстурой дерева как у QRD (1 InstancedMesh)
          const backThick = 0.018;
          const margin = 0.012;
          const innerW = Math.max(0.12, item.w - margin * 2);
          const innerH = Math.max(0.12, item.h - margin * 2);
          const cols = Math.max(6, Math.round(innerW / 0.05));
          const rows = Math.max(6, Math.round(innerH / 0.05));
          const cellW = innerW / cols;
          const cellH = innerH / rows;
          const seam = Math.min(0.0022, cellW * 0.045, cellH * 0.045);

          const frameMat = createMat({ color: 0x5E3E22, roughness: 0.65 });
          const backPlate = new THREE.Mesh(
            new THREE.BoxGeometry(item.w, item.h, backThick),
            frameMat
          );
          backPlate.position.z = backThick * 0.5;
          backPlate.castShadow = true;
          backPlate.receiveShadow = true;
          grp.add(backPlate);

          const woodTex = getPanelTexture('diffuser');
          const pixelMat = createMat({
            map: woodTex,
            bumpMap: is4k ? getBumpTexture('diffuser') : null,
            bumpScale: 0.005,
            color: 0xD99B58,
            roughness: 0.56,
            metalness: 0.04
          });
          const pixelGeo = new THREE.BoxGeometry(cellW - seam, cellH - seam, 1);
          const count = rows * cols;
          const instMesh = new THREE.InstancedMesh(pixelGeo, pixelMat, count);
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
              const depth = PIXELS_DEPTHS[lvl];
              const px = -innerW * 0.5 + cellW * (c + 0.5);

              dummy.position.set(px, py, backThick + depth * 0.5);
              dummy.scale.set(1, 1, depth);
              dummy.updateMatrix();
              instMesh.setMatrixAt(idx, dummy.matrix);

              const tintHex = PIXELS_WOOD_TINTS[(r * 37 + c * 17) % PIXELS_WOOD_TINTS.length];
              tmpCol.setHex(tintHex);
              instMesh.setColorAt(idx, tmpCol);
              idx++;
            }
          }
          instMesh.instanceMatrix.needsUpdate = true;
          if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
          grp.add(instMesh);
        } else {
          // Вертикальный полосатый диффузор Шрёдера QRD (при широкой панели разбивается на секции по 7 колодцев)
          const woodTex = getPanelTexture('diffuser');
          const woodMat = createMat({
            map: woodTex,
            bumpMap: is4k ? getBumpTexture('diffuser') : null,
            bumpScale: 0.005,
            color: 0xD99B58,
            roughness: 0.56,
            metalness: 0.04
          });
          const frameMat = createMat({ color: 0x5E3E22, roughness: 0.65 });

          const backPlate = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, 0.022), frameMat);
          backPlate.position.z = 0.011;
          backPlate.castShadow = true;
          backPlate.receiveShadow = true;
          grp.add(backPlate);

          const baseSeq = [0.025, 0.045, 0.115, 0.072, 0.072, 0.115, 0.045];
          const sections = Math.max(1, Math.round(item.w / 0.6));
          const totalWells = 7 * sections;
          const cellW = (item.w - 0.024) / totalWells;
          for (let idx = 0; idx < totalWells; idx++) {
            const depth = baseSeq[idx % 7];
            const well = new THREE.Mesh(new THREE.BoxGeometry(cellW - 0.008, item.h - 0.024, depth), woodMat);
            well.position.set(-item.w / 2 + 0.012 + cellW * (idx + 0.5), 0, 0.022 + depth / 2);
            well.castShadow = true;
            well.receiveShadow = true;
            grp.add(well);
          }
        }
      } else {
        // Стеновые панели и потолочные облака
        const depth = item.depth;
        const faceColor = p.kind === 'cloud'
          ? 0x10B981
          : (p.matType === 'perforated' ? 0xE5C396 : (p.matType === 'pet' ? 0x64748B : 0x38BDF8));

        if (!hdEnabled) {
          const simplePanel = new THREE.Mesh(
            new THREE.BoxGeometry(item.w, item.h, depth),
            createMat({ color: faceColor })
          );
          simplePanel.position.z = depth * 0.5;
          addEdgeOutline(simplePanel, faceColor, 0.65);
          grp.add(simplePanel);
        } else {
          const tex = getPanelTexture(p.matType);
          const bodyMat = createMat({
            map: tex,
            bumpMap: is4k ? getBumpTexture(p.matType) : null,
            bumpScale: p.matType === 'perforated' ? 0.012 : 0.006,
            color: faceColor,
            roughness: p.matType === 'perforated' ? 0.48 : 0.90,
            metalness: 0.03
          });
          const rimMat = createMat({ color: 0x1E2430, roughness: 0.72, metalness: 0.15 });

          const rim = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, depth), rimMat);
          rim.position.z = depth * 0.42;
          rim.castShadow = true;
          rim.receiveShadow = true;

          const face = new THREE.Mesh(new THREE.BoxGeometry(item.w - 0.024, item.h - 0.024, depth * 0.35), bodyMat);
          face.position.z = depth * 0.82;
          face.castShadow = true;
          face.receiveShadow = true;

          grp.add(rim, face);

          if (p.kind === 'cloud') {
            // 4 стальных тросика подвеса к потолку
            const dropLen = Math.max(0.04, state.H / 2 - item.pos.y);
            const wireMat = createMat({ color: 0x94A3B8, metalness: 0.85, roughness: 0.25 });
            const wireGeo = new THREE.CylinderGeometry(0.004, 0.004, dropLen, is4k ? 12 : 6);
            const ox = item.w * 0.4, oy = item.h * 0.4;
            [[-ox, -oy], [ox, -oy], [-ox, oy], [ox, oy]].forEach(([wx, wy]) => {
              const cable = new THREE.Mesh(wireGeo, wireMat);
              cable.rotation.x = Math.PI / 2;
              cable.position.set(wx, wy, -dropLen / 2);
              grp.add(cable);
            });
          }
        }
      }

      panelsGroup.add(grp);
    });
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
    const sim = state.simResult;
    if (!sim) return;

    // 1. Лучи первых отражений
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

        const dotRadius = ray.status === 'uncovered' ? 0.052 : (ray.status === 'near_wall' ? 0.044 : 0.036);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(dotRadius, is4k ? 18 : (hdEnabled ? 10 : 6), is4k ? 14 : (hdEnabled ? 10 : 5)),
          new THREE.MeshBasicMaterial({ color: col })
        );
        dot.position.copy(pts[1]);
        raysGroup.add(dot);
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

    // 3. Тепловая карта мод НЧ на полу
    if (state.layers.modes && sim.dominantAxial) {
      const m = sim.dominantAxial;
      const trapUnits = sim.effTrapUnits ?? state.traps;
      const relief = state.compareRaw ? 1.0 : Math.max(0.38, 1 - trapUnits * 0.075);

      const res = is4k ? 128 : (hdEnabled ? 64 : 24);
      const c = document.createElement('canvas');
      c.width = res;
      c.height = res;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(res, res);
      for (let py = 0; py < res; py++) {
        for (let px = 0; px < res; px++) {
          const u = px / (res - 1); // ширина W
          const v = py / (res - 1); // длина L
          const pressure = Math.abs(Math.cos(m.nx * Math.PI * v) * Math.cos(m.ny * Math.PI * u));
          const idx = (py * res + px) * 4;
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
      const modePlane = new THREE.Mesh(new THREE.PlaneGeometry(state.W - 0.08, state.L - 0.08), modeMat);
      modePlane.rotation.x = -Math.PI / 2;
      modePlane.position.set(0, -state.H / 2 + 0.015, 0);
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
    wakeRender(400);
  }

  /* ------------------------------------------------------------------------
     E. КАМЕРА, ПЕРЕТАСКИВАНИЕ И ИНТЕРАКТИВ HUD
     ------------------------------------------------------------------------ */
  function setCameraPreset(preset) {
    const diag = Math.hypot(state.L, state.W, state.H);
    const mlpPos = nodeToV3(state.mlp);
    const goalTarget = new THREE.Vector3(0, 0, 0);
    const goalPos = new THREE.Vector3();

    if (atmosFpvActive) setAtmosFpv(false);

    if (preset === 'iso') {
      goalPos.set(diag * 0.72, diag * 0.56, diag * 0.78);
    } else if (preset === 'top') {
      goalPos.set(0, diag * 1.32, 0.05);
    } else if (preset === 'side') {
      goalPos.set(diag * 1.28, 0.06, 0);
    } else if (preset === 'sweet') {
      goalPos.set(mlpPos.x, mlpPos.y + 0.35, Math.min(state.L / 2 - 0.25, mlpPos.z + 1.15));
      goalTarget.set(mlpPos.x, mlpPos.y - 0.08, -state.L / 2 + 0.4);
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

      if (isOrbitOnly) {
        // «Орбита 360°» активна: сдвиг объектов запрещён; короткий клик по объекту лишь выбирает его в инспекторе
        dragNodeId = null;
        orbitClickCandidate = hits.length > 0
          ? { id: hits[0].object.userData.nodeId, x: e.clientX, y: e.clientY }
          : null;
        return;
      }

      // Комбинированный режим («Орбита 360°» выключена):
      // мимо объектов (или в FPV) -> OrbitControls свободно вращает/зумит камеру
      if (atmosFpvActive || hits.length === 0) {
        dragNodeId = null;
        orbitClickCandidate = null;
        return;
      }

      // Попадание по колонке / MLP -> временно блокируем камеру на время перетаскивания
      const targetId = hits[0].object.userData.nodeId;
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
        if (moveDist > 6) orbitClickCandidate = null;
      }

      const isOrbitOnly = state.interactionMode !== 'move';
      if (!dragNodeId && isOrbitOnly) {
        canvas.classList.remove('is-hover-node');
        return;
      }

      updatePointer(e);
      raycaster.setFromCamera(pointerNDC, camera);

      if (!dragNodeId) {
        if (atmosFpvActive) {
          canvas.classList.remove('is-hover-node');
          return;
        }
        const hits = raycaster.intersectObjects(interactiveNodes, false);
        canvas.classList.toggle('is-hover-node', hits.length > 0);
        return;
      }

      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      e.preventDefault();

      if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
        const node = getNodeById(dragNodeId);
        if (!node) return;
        const role = dragNodeId === 'MLP' ? 'mlp' : (DOLBY_SPECS[dragNodeId]?.role || 'bed');
        const clamped = clampNodeToRoom(
          { x: dragHitPoint.z, y: dragHitPoint.y, z: dragHitPoint.x },
          role,
          state.L,
          state.W,
          state.H
        );
        Object.assign(node, clamped);
        triggerRecalculateAndSync(true);
        wakeRender(400);
      }
    });

    const endDrag = e => {
      if (orbitClickCandidate && e?.type === 'pointerup') {
        const moveDist = Math.hypot(e.clientX - orbitClickCandidate.x, e.clientY - orbitClickCandidate.y);
        if (moveDist <= 6 && state.interactionMode !== 'move') {
          state.selectedNodeId = orbitClickCandidate.id;
          triggerRecalculateAndSync(true);
        }
        orbitClickCandidate = null;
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
      syncModeUI();
      wakeRender(300);
    };
    window.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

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
        document.querySelectorAll('[data-layer]').forEach(b => {
          const k = b.dataset.layer;
          const on = Boolean(state.layers[k]);
          b.classList.toggle('is-active', on);
          if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(on));
        });
        syncPanelPriorityUI();
        syncScene();
        getUIController()?.syncInspector?.();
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
      if (typeof state !== 'undefined' && state.allowedPanelSizes) {
        state.allowedPanelSizes.diffuserPixels = diffuserPixelsEnabled;
      }
      pixelsCb.checked = diffuserPixelsEnabled;
      pixelsCb.closest('.panel-size-chip')?.classList.toggle('is-checked', diffuserPixelsEnabled);
      pixelsCb.addEventListener('change', () => {
        const nextVal = Boolean(pixelsCb.checked);
        diffuserPixelsEnabled = nextVal;
        pixelsCb.closest('.panel-size-chip')?.classList.toggle('is-checked', nextVal);
        if (typeof state !== 'undefined') {
          state.allowedPanelSizes = state.allowedPanelSizes || {};
          state.allowedPanelSizes.diffuserPixels = nextVal;
          state.panelSizes = state.panelSizes || {};
          state.panelSizes.diffuserPixels = nextVal;
        }
        try { localStorage.setItem('atmos3d_diffuser_pixels', String(nextVal)); } catch (_) {}
        const prevGen = syncGeneration;
        queueMicrotask(() => {
          if (syncGeneration === prevGen) syncScene();
        });
      });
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
      const savedPrio = localStorage.getItem('atmos3d_panel_priority');
      if (savedPrio === 'walls' || savedPrio === 'ceiling') panelPriority = savedPrio;
      const savedPixels = localStorage.getItem('atmos3d_diffuser_pixels');
      if (savedPixels !== null) diffuserPixelsEnabled = savedPixels === 'true';
    } catch (_) {}

    if (typeof state !== 'undefined') {
      if (state.qualityMode === 'sd' || state.qualityMode === 'hd' || state.qualityMode === '4k') {
        qualityMode = state.qualityMode;
      } else if (typeof state.hdQuality === 'boolean') {
        qualityMode = state.hdQuality ? 'hd' : 'sd';
      }
      state.qualityMode = qualityMode;
      state.hdQuality = qualityMode !== 'sd';
      if (state.panelPriority === 'walls' || state.panelPriority === 'ceiling') {
        panelPriority = state.panelPriority;
      } else {
        state.panelPriority = panelPriority;
      }
      if (typeof state.panelSizes?.diffuserPixels === 'boolean') {
        diffuserPixelsEnabled = state.panelSizes.diffuserPixels;
      } else {
        state.panelSizes = state.panelSizes || {};
        state.panelSizes.diffuserPixels = diffuserPixelsEnabled;
      }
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
    scene.add(roomGroup, panelsGroup, speakersGroup, raysGroup, conesGroup, modesGroup, fxGroup);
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

    startLoop();
  }

  function dispose() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    [roomGroup, panelsGroup, speakersGroup, raysGroup, conesGroup, modesGroup, fxGroup].forEach(disposeGroup);
    if (sharedGeos.hitSphere) {
      sharedGeos.hitSphere.dispose();
      sharedGeos.hitSphere = null;
    }
    disposeTexCache();
    if (envRT) {
      envRT.dispose();
      envRT = null;
    }
    controls?.dispose();
    renderer?.dispose();
    isInitialized = false;
  }

  return { init, resize, triggerPulse, syncScene, updateTheme, dispose };
})();

window.Viewport3D = Viewport3D;