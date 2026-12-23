/* ==========================================================================
   ACOUSTIC.LAB — Модуль геометрии (вид сверху), CV-трассировки, DPI и масштаба 1:N
   Используется модулем room-floorplan-importer.js
   ========================================================================== */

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

export const SHEET_FORMATS_MM = {
  A4: { label: 'A4 (210×297 мм)', short: 210, long: 297 },
  A3: { label: 'A3 (297×420 мм)', short: 297, long: 420 },
  A2: { label: 'A2 (420×594 мм)', short: 420, long: 594 },
  A1: { label: 'A1 (594×841 мм)', short: 594, long: 841 }
};

export const SCALE_RATIO_PRESETS = [20, 50, 75, 100, 150, 200];
export const DPI_PRESETS = [72, 96, 150, 300, 600];

/* --------------------------------------------------------------------------
   Бинарный парсер DPI из PNG (pHYs / eXIf) и JPEG (JFIF APP0 / EXIF APP1)
   -------------------------------------------------------------------------- */
function readAscii(view, offset, length) {
  let out = '';
  for (let i = 0; i < length && offset + i < view.byteLength; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

function parseTiffDpi(view, tiffStart) {
  if (tiffStart + 8 > view.byteLength) return null;
  const endianTag = view.getUint16(tiffStart, false);
  const le = endianTag === 0x4949;
  if (!le && endianTag !== 0x4d4d) return null;
  if (view.getUint16(tiffStart + 2, le) !== 0x002a) return null;

  const ifdRel = view.getUint32(tiffStart + 4, le);
  const ifdPos = tiffStart + ifdRel;
  if (ifdPos + 2 > view.byteLength) return null;

  const count = Math.min(256, view.getUint16(ifdPos, le));
  let xRes = null;
  let yRes = null;
  let resUnit = 2; // 2 = дюймы, 3 = сантиметры

  for (let i = 0; i < count; i++) {
    const entryPos = ifdPos + 2 + i * 12;
    if (entryPos + 12 > view.byteLength) break;
    const tag = view.getUint16(entryPos, le);
    const type = view.getUint16(entryPos + 2, le);
    const valCount = view.getUint32(entryPos + 4, le);

    if ((tag === 0x011a || tag === 0x011b) && type === 5 && valCount >= 1) {
      const valOff = tiffStart + view.getUint32(entryPos + 8, le);
      if (valOff + 8 <= view.byteLength) {
        const num = view.getUint32(valOff, le);
        const den = view.getUint32(valOff + 4, le);
        if (den > 0) {
          const val = num / den;
          if (tag === 0x011a) xRes = val;
          else yRes = val;
        }
      }
    } else if (tag === 0x0128 && type === 3 && valCount >= 1) {
      resUnit = view.getUint16(entryPos + 8, le);
    }
  }

  const mul = resUnit === 3 ? 2.54 : (resUnit === 2 ? 1 : 0);
  if (mul <= 0) return null;
  const dpiX = xRes ? xRes * mul : null;
  const dpiY = yRes ? yRes * mul : null;
  const raw = dpiX && dpiY ? (dpiX + dpiY) * 0.5 : (dpiX || dpiY);
  if (!raw || raw < 10 || raw > 4800) return null;
  return {
    dpi: Math.round(raw),
    dpiX: dpiX ? Math.round(dpiX) : Math.round(raw),
    dpiY: dpiY ? Math.round(dpiY) : Math.round(raw)
  };
}

export function parseImageDpiFromArrayBuffer(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) {
    return { dpi: null, source: 'none' };
  }
  const view = new DataView(buffer);

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    view.getUint32(0, false) === 0x89504e47 &&
    view.getUint32(4, false) === 0x0d0a1a0a
  ) {
    let pos = 8;
    let exifFallback = null;
    while (pos + 12 <= view.byteLength) {
      const len = view.getUint32(pos, false);
      const type = readAscii(view, pos + 4, 4);
      const dataStart = pos + 8;
      if (dataStart + len > view.byteLength) break;

      if (type === 'pHYs' && len >= 9) {
        const ppuX = view.getUint32(dataStart, false);
        const ppuY = view.getUint32(dataStart + 4, false);
        const unit = view.getUint8(dataStart + 8);
        if (unit === 1 && ppuX > 0 && ppuY > 0) {
          const dpiX = ppuX * 0.0254;
          const dpiY = ppuY * 0.0254;
          const mean = (dpiX + dpiY) * 0.5;
          if (mean >= 10 && mean <= 4800) {
            return {
              dpi: Math.round(mean),
              dpiX: Math.round(dpiX),
              dpiY: Math.round(dpiY),
              source: 'PNG pHYs'
            };
          }
        }
      } else if (type === 'eXIf' && len >= 8) {
        const parsed = parseTiffDpi(view, dataStart);
        if (parsed) exifFallback = { ...parsed, source: 'PNG eXIf' };
      } else if (type === 'IEND') {
        break;
      }
      pos += 12 + len;
    }
    if (exifFallback) return exifFallback;
    return { dpi: null, source: 'none' };
  }

  // JPEG: FF D8
  if (view.getUint16(0, false) === 0xffd8) {
    let pos = 2;
    let jfifFallback = null;
    let exifResult = null;

    while (pos + 4 <= view.byteLength) {
      if (view.getUint8(pos) !== 0xff) {
        pos++;
        continue;
      }
      while (pos < view.byteLength && view.getUint8(pos) === 0xff) pos++;
      if (pos >= view.byteLength) break;
      const marker = view.getUint8(pos);
      pos++;

      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (pos + 2 > view.byteLength) break;

      const segLen = view.getUint16(pos, false);
      if (segLen < 2 || pos + segLen > view.byteLength) break;

      if (marker === 0xe0 && segLen >= 16 && readAscii(view, pos + 2, 5) === 'JFIF\0') {
        const units = view.getUint8(pos + 9);
        const xDen = view.getUint16(pos + 10, false);
        const yDen = view.getUint16(pos + 12, false);
        const mul = units === 1 ? 1 : (units === 2 ? 2.54 : 0);
        if (mul > 0 && xDen > 1 && yDen > 1) {
          const dpiX = xDen * mul;
          const dpiY = yDen * mul;
          const mean = (dpiX + dpiY) * 0.5;
          if (mean >= 10 && mean <= 4800) {
            jfifFallback = {
              dpi: Math.round(mean),
              dpiX: Math.round(dpiX),
              dpiY: Math.round(dpiY),
              source: 'JPEG JFIF'
            };
          }
        }
      } else if (marker === 0xe1 && segLen >= 14 && readAscii(view, pos + 2, 6) === 'Exif\0\0') {
        const parsed = parseTiffDpi(view, pos + 8);
        if (parsed) {
          exifResult = { ...parsed, source: 'JPEG EXIF' };
          break;
        }
      }
      pos += segLen;
    }

    if (exifResult) return exifResult;
    if (jfifFallback) return jfifFallback;
  }

  return { dpi: null, source: 'none' };
}

/* --------------------------------------------------------------------------
   Расчёт архитектурного масштаба 1 : N
   -------------------------------------------------------------------------- */
export function resolveSheetWidthMm(sheetPreset, customWidthMm, imgWidth = 0, imgHeight = 0) {
  const fmt = SHEET_FORMATS_MM[sheetPreset];
  if (!fmt) return Math.max(20, Number(customWidthMm) || 420);
  if (imgWidth > 0 && imgHeight > 0 && imgHeight > imgWidth) return fmt.short;
  return fmt.long;
}

export function computeScaleMetersPerPixel(scaleState, naturalWidthPx = 1000) {
  const S = Math.max(1, Number(scaleState.ratioDenominator) || 100);
  if (scaleState.method === 'sheet') {
    const pxW = Math.max(32, Number(naturalWidthPx) || 1000);
    const sheetW = Math.max(20, Number(scaleState.sheetWidthMm) || 420);
    return ((sheetW / 1000) / pxW) * S;
  }
  const dpi = Math.max(10, Number(scaleState.dpi) || 96);
  return (0.0254 / dpi) * S;
}

export function computeEquivalentRatio(metersPerPixel, scaleState, naturalWidthPx = 1000) {
  const mpp = Math.max(1e-6, Number(metersPerPixel) || 0.01);
  if (scaleState.method === 'sheet') {
    const pxW = Math.max(32, Number(naturalWidthPx) || 1000);
    const sheetW = Math.max(20, Number(scaleState.sheetWidthMm) || 420);
    return (mpp * pxW) / (sheetW / 1000);
  }
  const dpi = Math.max(10, Number(scaleState.dpi) || 96);
  return (mpp * dpi) / 0.0254;
}

export function computeFittedDpi(metersPerPixel, ratioDenominator) {
  const mpp = Math.max(1e-6, Number(metersPerPixel) || 0.01);
  const S = Math.max(1, Number(ratioDenominator) || 100);
  return Math.max(10, Math.min(4800, (0.0254 * S) / mpp));
}

/* --------------------------------------------------------------------------
   Геометрические утилиты (План XZ)
   -------------------------------------------------------------------------- */
export function signedAreaXZ(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.z * b.x - b.z * a.x;
  }
  return 0.5 * s;
}

export function segmentsIntersect2D(a1, a2, b1, b2) {
  const ccw = (p1, p2, p3) => (p3.z - p1.z) * (p2.x - p1.x) - (p2.z - p1.z) * (p3.x - p1.x);
  const d1 = ccw(b1, b2, a1);
  const d2 = ccw(b1, b2, a2);
  const d3 = ccw(a1, a2, b1);
  const d4 = ccw(a1, a2, b2);
  return (
    ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
    ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))
  );
}

export function validatePoly2D(pts) {
  if (!Array.isArray(pts) || pts.length < 3) {
    return { valid: false, area: 0, perimeter: 0, spanX: 0, spanZ: 0, warning: '', reason: 'Минимум 3 вершины' };
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    if (Math.hypot(a2.x - a1.x, a2.z - a1.z) < 0.25) {
      return { valid: false, area: 0, perimeter: 0, spanX: 0, spanZ: 0, warning: '', reason: `Стена #${i + 1} короче 0.25 м` };
    }
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsIntersect2D(a1, a2, pts[j], pts[(j + 1) % n])) {
        return { valid: false, area: 0, perimeter: 0, spanX: 0, spanZ: 0, warning: '', reason: `Пересечение стен #${i + 1} и #${j + 1}` };
      }
    }
  }
  const area = Math.abs(signedAreaXZ(pts));
  const minX = Math.min(...pts.map(p => p.x));
  const maxX = Math.max(...pts.map(p => p.x));
  const minZ = Math.min(...pts.map(p => p.z));
  const maxZ = Math.max(...pts.map(p => p.z));
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;

  let perimeter = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    perimeter += Math.hypot(b.x - a.x, b.z - a.z);
  }

  let warning = '';
  const minDim = Math.min(spanX, spanZ);
  const maxDim = Math.max(spanX, spanZ);
  if (minDim < 1.0) warning = `Габарит ${minDim.toFixed(2)} м (< 1 м) — проверьте DPI или масштаб 1 : S`;
  else if (maxDim > 100.0) warning = `Габарит ${maxDim.toFixed(1)} м (> 100 м) — проверьте DPI или масштаб 1 : S`;

  if (area < 3.0) {
    return { valid: false, area, perimeter, spanX, spanZ, warning, reason: 'Площадь зала менее 3.0 м²' };
  }
  return { valid: true, area, perimeter, spanX, spanZ, warning, reason: 'Контур валиден' };
}

export function distToSegmentSq(px, pz, ax, az, bx, bz) {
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
   Computer Vision: Grayscale -> Otsu -> Морфология -> Flood-Fill -> Moore -> RDP
   -------------------------------------------------------------------------- */
export function computeOtsuThreshold(gray) {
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

export function dilateBinaryMask(mask, w, h, radius) {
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

export function floodFillInterior(wallsMask, w, h, seedX, seedY) {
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

export function mooreNeighborTrace(mask, w, h) {
  let sx = -1;
  let sy = -1;
  outer: for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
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

export function rdpOpen(pts, eps) {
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

export function rdpClosed(pts, eps) {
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

export function orthogonalizePolygon2D(pts, snapDeg = 9) {
  if (!Array.isArray(pts) || pts.length < 3) return pts;
  const n = pts.length;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (pts[i].x < minX) minX = pts[i].x;
    if (pts[i].x > maxX) maxX = pts[i].x;
    if (pts[i].y < minY) minY = pts[i].y;
    if (pts[i].y > maxY) maxY = pts[i].y;
  }
  const maxSnapShift = Math.max(12, Math.min(80, Math.hypot(maxX - minX, maxY - minY) * 0.06));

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
      if (Math.hypot(ix - pts[i].x, iy - pts[i].y) <= maxSnapShift) {
        res.push({ x: ix, y: iy });
      } else {
        res.push({ ...pts[i] });
      }
    }
  }

  // Защита от схлопывания рёбер и самопересечений после ортогонализации
  const asXZ = res.map(p => ({ x: p.x, z: p.y }));
  for (let i = 0; i < n; i++) {
    const a1 = asXZ[i];
    const a2 = asXZ[(i + 1) % n];
    if (Math.hypot(a2.x - a1.x, a2.z - a1.z) < 4) return pts;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsIntersect2D(a1, a2, asXZ[j], asXZ[(j + 1) % n])) return pts;
    }
  }
  return res;
}