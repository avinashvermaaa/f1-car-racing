/* =====================================================================
   f1gpbrowser — FORMULA GRAND PRIX
   3D F1-style racing game built on three.js (r128)
   Sections: 1 utils/track · 2 textures · 3 renderer · 4 car loft meshes
             5 track meshes · 6 audio · 7 input · 8 AI · 9 physics
             10 pit stop · 11 race flow · 12 HUD/minimap · 13 UI
   ===================================================================== */
'use strict';
/* ============================ 1. UTILS / TRACK ======================== */
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod = (x, n) => ((x % n) + n) % n;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fmtTime = t => { if (!(t > 0)) return '--:--.-'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

const HALF_W = 7.5;          // half road width (m)
const KERB_W = 1.2;          // kerb width
const PHYS_WALL = HALF_W + 3.2; // physical barrier limit
const START_S = 120;         // start / finish line position along track (same for every circuit)
const PIT = { in0: 150, in1: 178, out0: 278, out1: 306, box: 228, boxHalf: 9, fastD: 11.8, laneD: 17, laneHalf: 3.0, wallD: 9.0, maxD: 21, limit: 22.5 };
const GRID_N = 8;
// drive in the fast lane, pull out into the box bay only at your own box
function pitPathD(s, stop) { const t = clamp((s - stop + 8) / 6.5, 0, 1), u = clamp((s - stop - 1) / 7, 0, 1); return PIT.fastD + (PIT.laneD - PIT.fastD) * t * (1 - u); }
function pitBoxS(i) { return PIT.box + (i - 3.5) * 8; }   // each team has its own box along the pit lane

// ---- circuits: every track shares the same main-straight prefix so START_S / PIT / grid stay valid ----
const TRACK_DEFS = [
  {
    id: 'velocita', name: 'VELOCITÀ PARK', tag: 'CLASSIC GP', css: '#4fd06a',
    wp: [
      [-230, 0], [-110, 0], [20, 0], [120, 0],
      [180, 5], [222, 30], [242, 72], [244, 112],
      [240, 150], [218, 178], [184, 194], [140, 198],
      [96, 200], [62, 212], [38, 238], [30, 270],
      [26, 300], [6, 326], [-30, 338], [-70, 338],
      [-100, 332], [-128, 312], [-142, 280], [-146, 244],
      [-148, 216], [-164, 194], [-190, 182], [-222, 178],
      [-252, 172], [-278, 156], [-294, 128], [-298, 94],
      [-296, 60], [-290, 30], [-272, 8], [-248, 0]
    ],
    theme: {
      ground: 'grass', sky: 'day',
      fog: { color: 0xbfd6ee, near: 240, far: 1250 },
      hemi: { sky: 0xdcebff, ground: 0x5a7a4a, i: 0.92 },
      sun: { color: 0xfff1da, i: 0.95, pos: [90, 140, 50] },
      fill: { color: 0x9fc4ff, i: 0.28, pos: [-70, 50, -90] },
      sunDisc: 0xfff6d8,
      trees: { count: 150, seed: 4242, leaf: 0x2e6b3a, trunk: 0x5a4030, min: 0.7, span: 0.8 }
    }
  },
  {
    id: 'dune', name: 'DUNE HARBOR', tag: 'DESERT SPEEDWAY', css: '#ffc65a',
    wp: [
      [-230, 0], [-110, 0], [20, 0], [120, 0],
      [178, 3], [230, 14], [268, 44], [288, 90],
      [292, 145], [294, 205], [292, 262],
      [276, 306], [244, 338], [200, 352],
      [140, 354], [70, 352], [0, 354], [-70, 352], [-135, 350],
      [-195, 338], [-238, 310], [-256, 270],
      [-250, 232], [-222, 208], [-182, 200],
      [-140, 202], [-106, 190], [-90, 162],
      [-98, 132], [-126, 114], [-160, 96],
      [-200, 78], [-236, 58], [-258, 34], [-256, 14], [-242, 3]
    ],
    theme: {
      ground: 'sand', sky: 'sand',
      fog: { color: 0xf0dcb2, near: 300, far: 1550 },
      hemi: { sky: 0xfff4dc, ground: 0xb08a55, i: 1.0 },
      sun: { color: 0xffeec2, i: 1.06, pos: [120, 150, 40] },
      fill: { color: 0xa9c9ff, i: 0.22, pos: [-70, 50, -90] },
      sunDisc: 0xfff3c0,
      trees: { count: 46, seed: 7331, leaf: 0x6f8a3a, trunk: 0x8a6a45, min: 0.55, span: 0.55 }
    }
  },
  {
    id: 'alpine', name: 'ALPINE RIDGE', tag: 'TECHNICAL FOREST', css: '#59b7ff',
    wp: [
      [-230, 0], [-110, 0], [20, 0], [120, 0],
      [178, 3], [206, 0], [230, 6.4], [247.6, 24], [254, 48],
      [254, 86], [254, 125], [248.6, 145], [234, 159.6], [214, 165],
      [186, 165], [169, 160.4], [156.6, 148], [152, 131],
      [152, 92], [148.2, 78], [138, 67.8], [124, 64], [110, 67.8], [99.8, 78], [96, 92],
      [98, 122], [98, 150], [98, 180], [93.4, 197], [81, 209.4], [64, 214],
      [34, 214], [4, 214], [-11, 210], [-22, 199], [-26, 184],
      [-26, 140], [-30.6, 123], [-43, 110.6], [-60, 106],
      [-96, 100], [-136, 95], [-174, 88], [-208, 76], [-234, 58], [-252, 36], [-254, 16], [-240, 3]
    ],
    theme: {
      ground: 'alpine', sky: 'alpine',
      fog: { color: 0xc9dcee, near: 190, far: 1050 },
      hemi: { sky: 0xd8e8ff, ground: 0x3e5a3c, i: 0.88 },
      sun: { color: 0xfff4e0, i: 0.9, pos: [60, 150, 70] },
      fill: { color: 0x9fc0ff, i: 0.26, pos: [-70, 50, -90] },
      sunDisc: 0xffffff,
      trees: { count: 270, seed: 9001, leaf: 0x1f5233, trunk: 0x4a3324, min: 0.75, span: 0.9 }
    }
  },
  {
    id: 'harbor', name: 'HARBOR NIGHT', tag: 'STREET · DUSK', css: '#a98bff',
    wp: [
      [-230, 0], [-110, 0], [20, 0], [120, 0],
      [178, 3], [214, 0], [227, 3.5], [236.5, 13], [240, 26],
      [240, 60], [240, 100], [240, 135], [236.2, 149], [226, 159.2], [212, 163],
      [184, 163], [160, 163], [142, 150], [118, 148], [98, 161], [78, 163],
      [30, 163], [-20, 163], [-33, 166.5], [-42.5, 176], [-46, 189],
      [-46, 224], [-46, 262], [-46, 290], [-49.8, 304], [-60, 314.2], [-74, 318], [-88, 314.2], [-98.2, 304], [-102, 290],
      [-102, 230], [-105.8, 216], [-116, 205.8], [-130, 202],
      [-160, 196], [-192, 186], [-222, 166], [-246, 138], [-262, 102], [-270, 64], [-266, 34], [-252, 12], [-236, 1]
    ],
    theme: {
      ground: 'night', sky: 'night',
      fog: { color: 0x1d294a, near: 210, far: 1150 },
      hemi: { sky: 0xb5ccff, ground: 0x3e4c70, i: 1.08 },
      sun: { color: 0xe8f0ff, i: 1.15, pos: [80, 150, -60] },
      fill: { color: 0xffb882, i: 0.58, pos: [-90, 45, 80] },
      sunDisc: 0xe6eeff,
      trees: { count: 70, seed: 3131, leaf: 0x1e523c, trunk: 0x3a322c, min: 0.6, span: 0.7 }
    }
  }
];

// circuit length labels for the menu (km, rounded to 2 dp)
for (const def of TRACK_DEFS) {
  const c = new THREE.CatmullRomCurve3(def.wp.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
  def.km = (c.getLength() / 1000).toFixed(2);
}

function buildTrack(def) {
  const wp = def.wp.map(p => new THREE.Vector3(p[0], 0, p[1]));
  const curve = new THREE.CatmullRomCurve3(wp, true, 'centripetal');
  const N = 1500;
  const sp = curve.getSpacedPoints(N); sp.pop();
  const L = curve.getLength(), ds = L / N;
  const cx = new Float64Array(N), cz = new Float64Array(N), tx = new Float64Array(N), tz = new Float64Array(N),
    nx = new Float64Array(N), nz = new Float64Array(N), kappa = new Float64Array(N), kyaw = new Float64Array(N);
  for (let i = 0; i < N; i++) { cx[i] = sp[i].x; cz[i] = sp[i].z; }
  for (let i = 0; i < N; i++) {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    let dx = cx[b] - cx[a], dz = cz[b] - cz[a]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    tx[i] = dx; tz[i] = dz; nx[i] = dz; nz[i] = -dx; kyaw[i] = Math.atan2(dx, dz);
  }
  for (let i = 0; i < N; i++) {
    const a = (i - 2 + N) % N, b = (i + 2) % N;
    const y1 = Math.atan2(cx[i] - cx[a], cz[i] - cz[a]), y2 = Math.atan2(cx[b] - cx[i], cz[b] - cz[i]);
    let d = y2 - y1; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    kappa[i] = d / (ds * 4);
  }
  for (let it = 0; it < 2; it++) {
    const k2 = new Float64Array(N);
    for (let i = 0; i < N; i++) k2[i] = (kappa[(i - 2 + N) % N] + kappa[(i - 1 + N) % N] + kappa[i] + kappa[(i + 1) % N] + kappa[(i + 2) % N]) / 5;
    kappa.set(k2);
  }
  // ---- racing line: minimum-curvature elastic band inside track limits ----
  const lim = HALF_W - 1.35;
  let line = new Float64Array(N);
  for (let it = 0; it < 1600; it++) {
    let mx = 0;
    for (let i = 0; i < N; i++) {
      const ip = (i + 1) % N, im = (i + N - 1) % N;
      const ax = cx[im] + nx[im] * line[im], az = cz[im] + nz[im] * line[im];
      const bx = cx[ip] + nx[ip] * line[ip], bz = cz[ip] + nz[ip] * line[ip];
      const d = ((ax + bx) * .5 - cx[i]) * nx[i] + ((az + bz) * .5 - cz[i]) * nz[i];
      const nv = clamp(line[i] + (d - line[i]) * 1.5, -lim, lim);
      const ch = Math.abs(nv - line[i]); if (ch > mx) mx = ch; line[i] = nv;
    }
    if (it > 200 && mx < 2e-4) break;
  }
  for (let s = 0; s < 4; s++) {
    const l2 = new Float64Array(N);
    for (let i = 0; i < N; i++) l2[i] = (line[(i - 2 + N) % N] + 2 * line[(i - 1 + N) % N] + 3 * line[i] + 2 * line[(i + 1) % N] + line[(i + 2) % N]) / 9;
    line = l2;
  }
  // curvature of racing line
  const lx = new Float64Array(N), lz = new Float64Array(N), kl = new Float64Array(N);
  for (let i = 0; i < N; i++) { lx[i] = cx[i] + nx[i] * line[i]; lz[i] = cz[i] + nz[i] * line[i]; }
  for (let i = 0; i < N; i++) {
    const a = (i - 2 + N) % N, b = (i + 2) % N;
    const y1 = Math.atan2(lx[i] - lx[a], lz[i] - lz[a]), y2 = Math.atan2(lx[b] - lx[i], lz[b] - lz[i]);
    let d = y2 - y1; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; kl[i] = d / (ds * 4);
  }
  for (let it = 0; it < 3; it++) {
    const k2 = new Float64Array(N);
    for (let i = 0; i < N; i++) k2[i] = (kl[(i - 2 + N) % N] + kl[(i - 1 + N) % N] + kl[i] + kl[(i + 1) % N] + kl[(i + 2) % N]) / 5;
    kl.set(k2);
  }
  // ---- speed profile (m/s) for reference pace: v = sqrt(aLat / k), braking + traction passes ----
  const vTop = 86, aLat = 16.6, aBrk = 26, aAcc = 11;
  const vp = new Float64Array(N), vpAI = new Float64Array(N);
  for (let i = 0; i < N; i++) vp[i] = Math.min(vTop, Math.sqrt(aLat / Math.max(1e-4, Math.abs(kl[i]))));
  for (let pass = 0; pass < 3; pass++) for (let i = N - 1; i >= 0; i--) { const ip = (i + 1) % N; vp[i] = Math.min(vp[i], Math.sqrt(vp[ip] * vp[ip] + 2 * aBrk * ds)); }
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) { const im = (i + N - 1) % N; vp[i] = Math.min(vp[i], Math.sqrt(vp[im] * vp[im] + 2 * aAcc * ds)); }
  vpAI.set(vp);
  // ---- kerbs: inside at corners, outside on exits ----
  const kerbL = new Float32Array(N), kerbR = new Float32Array(N);
  // corner regions
  let regs = [], cur = null;
  for (let i = 0; i < N * 2; i++) {
    const j = i % N, on = Math.abs(kappa[j]) > 1 / 88;
    if (on) { if (!cur) cur = { a: i, b: i, sgn: Math.sign(kappa[j]) }; cur.b = i; }
    else if (cur) { regs.push(cur); cur = null; }
    if (i > N && !cur && regs.length) { /* regions gathered (2 laps for wrap) */ }
  }
  for (const r of regs) {
    const a = r.a - 9, b = r.b + 9;
    for (let i = a; i <= b; i++) { const j = mod(i, N); if (r.sgn > 0) kerbL[j] = 1; else kerbR[j] = 1; }
    for (let i = r.b - 5; i <= r.b + 26; i++) { const j = mod(i, N); if (r.sgn > 0) kerbR[j] = 1; else kerbL[j] = 1; }
  }
  // smooth the kerb ramps
  for (let pass = 0; pass < 2; pass++) for (const arr of [kerbL, kerbR]) { const c = new Float32Array(N); for (let i = 0; i < N; i++) c[i] = (arr[(i - 1 + N) % N] + 2 * arr[i] + arr[(i + 1) % N]) / 4; arr.set(c); }

  function sample(s, out) {
    const f = mod(s, L) / ds; const i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    out = out || {};
    out.x = cx[i] + (cx[j] - cx[i]) * t; out.z = cz[i] + (cz[j] - cz[i]) * t;
    out.tx = tx[i] + (tx[j] - tx[i]) * t; out.tz = tz[i] + (tz[j] - tz[i]) * t;
    out.nx = nx[i] + (nx[j] - nx[i]) * t; out.nz = nz[i] + (nz[j] - nz[i]) * t;
    const l = Math.hypot(out.tx, out.tz) || 1; out.tx /= l; out.tz /= l;
    const nl = Math.hypot(out.nx, out.nz) || 1; out.nx /= nl; out.nz /= nl;
    out.k = kappa[i] + (kappa[j] - kappa[i]) * t;
    out.yaw = Math.atan2(out.tx, out.tz);
    return out;
  }
  function lineAt(s) { const f = mod(s, L) / ds; const i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f); return line[i] + (line[j] - line[i]) * t; }
  function vpAt(s) { const f = mod(s, L) / ds; const i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f); return vp[i] + (vp[j] - vp[i]) * t; }
  function idxAt(s) { return Math.floor(mod(s, L) / ds) % N; }
  // local time step helpers for car motion
  function place(s, d, out) { // world position at arc position s, lateral offset d (+ = left)
    out = out || {};
    const f = mod(s, L) / ds; const i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    const ix = cx[i] + (cx[j] - cx[i]) * t, iz = cz[i] + (cz[j] - cz[i]) * t;
    const inx = nx[i] + (nx[j] - nx[i]) * t, inz = nz[i] + (nz[j] - nz[i]) * t;
    const l = Math.hypot(inx, inz) || 1;
    out.x = ix + inx / l * d; out.z = iz + inz / l * d;
    return out;
  }
  const bounds = (() => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, cx[i]); x1 = Math.max(x1, cx[i]); z0 = Math.min(z0, cz[i]); z1 = Math.max(z1, cz[i]); } return { x0, x1, z0, z1 }; })();
  return { def, id: def.id, name: def.name, N, L, ds, cx, cz, tx, tz, nx, nz, kappa, kyaw, line, kl, vp, vpAI, kerbL, kerbR, sample, lineAt, vpAt, idxAt, place, bounds, curve };
}
let TRACK = null, TRACK_IDX = 0;

/* --- track boundary logic (shared by player physics & AI) --- */
function trackLimits(s, d) {
  // returns {inPit:boolean, core:boolean, zone:boolean, dMin, dMax, wallHit}
  const ss = mod(s, TRACK.L);
  let inZone = ss >= PIT.in0 && ss <= PIT.out1;
  let core = ss >= PIT.in1 && ss <= PIT.out0;
  let dMin = -PHYS_WALL, dMax = PHYS_WALL, blockD = null;
  if (inZone) {
    if (ss < PIT.in1) { const t = smooth(PIT.in0, PIT.in1, ss); dMax = lerp(PHYS_WALL, PIT.maxD, t); }
    else if (ss > PIT.out0) { const t = 1 - smooth(PIT.out0, PIT.out1, ss); dMax = lerp(PHYS_WALL, PIT.maxD, t); }
    else { dMax = PIT.maxD; blockD = PIT.wallD; }
  }
  return { inZone, core, dMin, dMax, blockD };
}

/* ============================ 2. CANVAS TEXTURES ====================== */
const TEX = {};
(function buildTextures() {
  function cv(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); return c; }
  function tex(canvas, rx, ry) { const t = new THREE.CanvasTexture(canvas); t.wrapS = rx ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = ry ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; return t; }
  const R = mulberry32(1337);

  // ---------- asphalt (grain, patches, rubber marks, edge lines) ----------
  TEX.asphalt = (function () {
    const c = cv(512, 512, (x, w, h) => {
      x.fillStyle = '#3d4149'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) { // large tonal patches
        const px = R() * w, py = R() * h, r = 40 + R() * 130, dark = R() < .55;
        const g = x.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, dark ? 'rgba(18,20,26,.16)' : 'rgba(150,156,168,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
      }
      // tar seams / patch repairs
      for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(15,17,22,.25)'; x.fillRect(R() * w, R() * h, 30 + R() * 90, 3 + R() * 6); }
      x.strokeStyle = 'rgba(12,14,18,.35)'; x.lineWidth = 2;
      for (let i = 0; i < 4; i++) { let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (R() - .35) * 40; py += 14 + R() * 30; x.lineTo(px, py); } x.stroke(); }
      // aggregate grain
      for (let i = 0; i < 24000; i++) {
        const v = 30 + R() * 110 | 0, a = .12 + R() * .3;
        x.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 8) + ',' + a + ')';
        x.fillRect(R() * w | 0, R() * h | 0, R() < .25 ? 2 : 1, R() < .25 ? 2 : 1);
      }
      // rubber skid marks (along v = vertical), wrapped
      for (let i = 0; i < 34; i++) {
        const px = R() * w, py = R() * h, len = 24 + R() * 150, wd = 1.5 + R() * 4.5, a = .05 + R() * .13, curve = (R() - .5) * .07;
        for (const off of [0, -h]) {
          const g = x.createLinearGradient(0, py + off, 0, py + off + len);
          g.addColorStop(0, 'rgba(8,9,12,0)'); g.addColorStop(.25, 'rgba(8,9,12,' + a + ')'); g.addColorStop(.75, 'rgba(8,9,12,' + a + ')'); g.addColorStop(1, 'rgba(8,9,12,0)');
          x.strokeStyle = g; x.lineWidth = wd; x.lineCap = 'round';
          x.beginPath(); x.moveTo(px, py + off); x.quadraticCurveTo(px + curve * len * 2, py + off + len * .5, px + curve * len, py + off + len); x.stroke();
        }
      }
      // edge lines (white, slightly worn)
      x.fillStyle = 'rgba(236,238,238,.94)'; x.fillRect(9, 0, 8, h); x.fillRect(w - 17, 0, 8, h);
      for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(61,65,73,' + (.05 + R() * .22) + ')'; x.fillRect(9 + R() * 8, R() * h, 1 + R() * 2, 1 + R() * 4); x.fillRect(w - 17 + R() * 8, R() * h, 1 + R() * 2, 1 + R() * 4); }
    });
    return tex(c, true, true);
  })();

  // ---------- kerbs: red/white blocks ----------
  TEX.kerb = (function () {
    const c = cv(128, 64, (x, w, h) => {
      x.fillStyle = '#efefef'; x.fillRect(0, 0, w, h / 2);
      x.fillStyle = '#e21b26'; x.fillRect(0, h / 2, w, h / 2);
      for (let i = 0; i < 900; i++) { x.fillStyle = R() < .5 ? 'rgba(0,0,0,' + R() * .16 + ')' : 'rgba(255,255,255,' + R() * .14 + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1 + R() * 2, 1 + R() * 2); }
      const g = x.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.16, 'rgba(0,0,0,0)'); g.addColorStop(.84, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, w, 2); x.fillRect(0, h / 2 - 1, w, 2); x.fillRect(0, h - 2, w, 2);
    });
    return tex(c, false, true);
  })();

  // ---------- rubbered racing line ribbon (transparent) ----------
  TEX.rubber = (function () {
    const c = cv(128, 256, (x, w, h) => {
      for (let i = 0; i < 90; i++) {
        const px = w * .5 + (R() + R() + R() - 1.5) * w * .42, a = .05 + R() * .14, wd = 1 + R() * 5;
        x.fillStyle = 'rgba(6,7,10,' + a + ')'; x.fillRect(px, 0, wd, h);
      }
      for (let i = 0; i < 500; i++) { x.fillStyle = 'rgba(10,10,14,' + R() * .2 + ')'; x.fillRect(R() * w, R() * h, 1 + R() * 2, 3 + R() * 12); }
      x.globalCompositeOperation = 'destination-in';
      const g = x.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.22, 'rgba(0,0,0,.9)'); g.addColorStop(.5, 'rgba(0,0,0,1)'); g.addColorStop(.78, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    return tex(c, false, true);
  })();

  // ---------- sponsor boards ----------
  const SPONSORS = [
    ['VELOCITA', '#d81e2c', '#ffffff', '#ffd23f'], ['APEX ENERGY', '#0c1220', '#ffd23f', '#ff3b46'],
    ['NITROX', '#06304a', '#25e0ff', '#e8fbff'], ['QUANTUM', '#143c22', '#8dff5a', '#ffffff'],
    ['TURBINE', '#ffd23f', '#14101f', '#e0242f'], ['F1GP BANK', '#1a2a6c', '#ffffff', '#25e0ff'],
    ['AEROLUX', '#f0f0f0', '#e0242f', '#14101f'], ['STRATOS', '#ff7a00', '#14101f', '#ffffff'],
    ['KINETIC', '#5a1ea8', '#ffffff', '#ffd23f'], ['ORBIT OIL', '#0a0d14', '#ff7a1a', '#ffffff'],
    ['HELIX TYRES', '#e0242f', '#ffd23f', '#ffffff'], ['NOVA AIR', '#00a6b8', '#ffffff', '#06304a']
  ];
  TEX.sponsor = (function () {
    const c = cv(2048, 128, (x, w, h) => {
      x.fillStyle = '#0b0e16'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const [nm, bg, fg, ac] = SPONSORS[i], px = i * 256;
        x.fillStyle = bg; x.fillRect(px + 3, 8, 250, h - 22);
        // diagonal accent
        x.fillStyle = ac; x.beginPath(); x.moveTo(px + 3, h - 14); x.lineTo(px + 3, h - 46); x.lineTo(px + 62, h - 14); x.fill();
        x.beginPath(); x.moveTo(px + 253, 8); x.lineTo(px + 253, 38); x.lineTo(px + 205, 8); x.fill();
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = '900 ' + (nm.length > 9 ? 31 : 38) + 'px "Arial Black", Impact, Arial, sans-serif';
        x.fillText(nm, px + 128, h / 2 - 3);
        x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(px + 3, 8, 250, 3);
      }
      x.fillStyle = '#1b202c'; x.fillRect(0, 0, w, 8); x.fillRect(0, h - 14, w, 14);
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, 8, w, 2);
    });
    return tex(c, true, false);
  })();

  // ---------- grass ----------
  TEX.grass = (function () {
    const c = cv(256, 256, (x, w, h) => {
      x.fillStyle = '#3f7c36'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,190,.045)' : 'rgba(0,20,0,.05)'; x.fillRect(i * 32, 0, 32, h); }
      for (let i = 0; i < 9000; i++) { const g = 90 + R() * 70 | 0; x.fillStyle = 'rgba(' + (g * .45 | 0) + ',' + g + ',' + (g * .36 | 0) + ',' + (.1 + R() * .25) + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1 + (R() < .3 ? 1 : 0), 1 + (R() < .2 ? 1 : 0)); }
      for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(240,240,180,.07)'; x.fillRect(R() * w, R() * h, 1, 2 + R() * 3); }
    });
    return tex(c, true, true);
  })();

  // ---------- pit lane asphalt ----------
  TEX.pit = (function () {
    const c = cv(512, 512, (x, w, h) => {
      x.fillStyle = '#474c58'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { const px = R() * w, py = R() * h, r = 30 + R() * 120; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, R() < .5 ? 'rgba(15,17,24,.18)' : 'rgba(170,180,200,.09)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
      for (let i = 0; i < 17000; i++) { const v = 40 + R() * 110 | 0; x.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 10) + ',' + (.1 + R() * .25) + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1, 1); }
      x.fillStyle = 'rgba(240,240,235,.85)'; x.fillRect(26, 0, 7, h); // lane line near track side
      x.fillStyle = 'rgba(255,210,63,.9)'; x.fillRect(w - 34, 0, 6, h);   // yellow line near garages
      for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(71,76,88,' + (.1 + R() * .3) + ')'; x.fillRect(26 + R() * 7, R() * h, 2, 2 + R() * 5); }
    });
    return tex(c, false, true);
  })();

  // ---------- garage facade ----------
  TEX.garage = (function () {
    const c = cv(2048, 256, (x, w, h) => {
      x.fillStyle = '#121826'; x.fillRect(0, 0, w, h);
      const names = ['ROSSA', 'AZZURRO', 'PAPAYA', 'VERDE', 'ARGENT', 'ROSA', 'BIANCO', 'ORO'];
      const cols = ['#e0242f', '#2a6df0', '#ff8a1f', '#19b45f', '#cfd6e2', '#ff5aa8', '#f4f4f4', '#ffc400'];
      for (let i = 0; i < 8; i++) {
        const px = i * 256, col = cols[i], dark = (i === 4 || i === 6) ? '#111' : '#fff';
        // opening
        const g = x.createLinearGradient(0, 70, 0, h); g.addColorStop(0, '#05070c'); g.addColorStop(.7, '#1a2233'); g.addColorStop(1, '#2a3347');
        x.fillStyle = g; x.fillRect(px + 22, 78, 212, h - 78);
        // header
        x.fillStyle = col; x.fillRect(px, 0, 256, 56);
        x.fillStyle = dark; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 30px "Arial Black", Arial, sans-serif';
        x.fillText(names[i], px + 128, 30);
        // side pillars
        x.fillStyle = col; x.fillRect(px, 56, 22, h - 56); x.fillRect(px + 234, 56, 22, h - 56);
        // pit equipment inside
        const g2 = x.createLinearGradient(0, 150, 0, 256); g2.addColorStop(0, 'rgba(37,224,255,.25)'); g2.addColorStop(1, 'rgba(37,224,255,0)');
        x.fillStyle = g2; x.fillRect(px + 40, 150, 176, 80);
        // timing screen
        x.fillStyle = '#0a1220'; x.fillRect(px + 60, 90, 136, 44); x.fillStyle = col; x.fillRect(px + 66, 96, 124, 4);
        x.fillStyle = '#8fa6c8'; for (let k = 0; k < 4; k++) x.fillRect(px + 70, 106 + k * 7, 60 + (k * 37) % 50, 3);
        // floor strip
        x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(px + 22, 232, 212, 4);
      }
    });
    return tex(c, false, false);
  })();

  // ---------- pit wall banner ----------
  TEX.pitwall = (function () {
    const c = cv(1024, 64, (x, w, h) => {
      x.fillStyle = '#161c2b'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e0242f'; x.fillRect(0, 0, w, 8);
      x.fillStyle = '#25e0ff'; x.fillRect(0, h - 8, w, 8);
      x.font = '900 30px "Arial Black", Arial, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
      const items = ['F1GPBROWSER', 'PIT WALL', 'VELOCITA', 'PIT WALL', 'NITROX', 'PIT WALL', 'QUANTUM', 'PIT WALL'];
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#9fb3d4' : '#ffd23f'; x.fillText(items[i], i * 128 + 64, 34); }
      x.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 1; i < 8; i++) x.fillRect(i * 128 - 1, 8, 2, h - 16);
    });
    return tex(c, true, false);
  })();

  // ---------- grandstand crowd ----------
  TEX.crowd = (function () {
    const c = cv(512, 128, (x, w, h) => {
      x.fillStyle = '#182338'; x.fillRect(0, 0, w, h);
      const cols = ['#e0242f', '#ffd23f', '#25e0ff', '#ffffff', '#ff7a1a', '#2ee66b', '#ff5aa8', '#9aa7c2'];
      for (let r = 0; r < 7; r++) for (let i = 0; i < 128; i++) {
        if (R() < .12) continue; x.fillStyle = cols[(R() * cols.length) | 0]; x.globalAlpha = .55 + R() * .4;
        x.fillRect(i * 4 + (r % 2) * 2, 26 + r * 13, 3, 7);
      }
      x.globalAlpha = 1; x.fillStyle = '#0d1322'; x.fillRect(0, 0, w, 20); x.fillStyle = '#ffd23f'; x.fillRect(0, 18, w, 3);
      x.fillStyle = '#e0242f'; for (let i = 0; i < 16; i++) x.fillRect(i * 32, 0, 16, 6);
    });
    return tex(c, true, false);
  })();

  // ---------- start grid markings ----------
  TEX.gridBox = (function () {
    const c = cv(128, 160, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(240,240,235,.9)'; x.lineWidth = 9; x.lineCap = 'square';
      const m = 12, l = 34;
      x.beginPath();
      x.moveTo(m, m + l); x.lineTo(m, m); x.lineTo(m + l, m);
      x.moveTo(w - m - l, m); x.lineTo(w - m, m); x.lineTo(w - m, m + l);
      x.moveTo(w - m, h - m - l); x.lineTo(w - m, h - m); x.lineTo(w - m - l, h - m);
      x.moveTo(m + l, h - m); x.lineTo(m, h - m); x.lineTo(m, h - m - l);
      x.stroke();
      for (let i = 0; i < 30; i++) { x.clearRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); }
    });
    return tex(c, false, false);
  })();

  // ---------- start/finish chequered line ----------
  TEX.checker = (function () {
    const c = cv(256, 64, (x, w, h) => {
      const s = 16; for (let j = 0; j < h / s; j++) for (let i = 0; i < w / s; i++) { x.fillStyle = (i + j) % 2 ? '#f4f4f2' : '#121318'; x.fillRect(i * s, j * s, s, s); }
      for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(70,74,82,' + R() * .5 + ')'; x.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 2); }
    });
    return tex(c, false, false);
  })();

  // ---------- skid marks decal for corner entries ----------
  TEX.skid = (function () {
    const c = cv(128, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      for (const off of [-18, 16]) {
        x.strokeStyle = 'rgba(8,9,12,.55)'; x.lineWidth = 9; x.lineCap = 'round';
        x.beginPath(); x.moveTo(w / 2 + off + (R() - .5) * 14, 12); x.bezierCurveTo(w / 2 + off - 20, 44, w / 2 + off + 22, 84, w / 2 + off + (R() - .5) * 16, 118); x.stroke();
        x.strokeStyle = 'rgba(8,9,12,.3)'; x.lineWidth = 4;
        x.beginPath(); x.moveTo(w / 2 + off * 1.5 + 10, 20); x.bezierCurveTo(w / 2 + off - 8, 50, w / 2 + off + 34, 80, w / 2 + off * 1.4 + 14, 112); x.stroke();
      }
      x.globalCompositeOperation = 'destination-in';
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.2, '#000'); g.addColorStop(.8, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    return tex(c, false, false);
  })();

  // ---------- wheel (high-res realistic F1 slick tyre + sidewall branding + forged rim) ----------
  const _wheelTexCache = {};
  TEX.wheelFor = function (ringHex) {
    const key = (ringHex >>> 0).toString(16).padStart(6, '0');
    if (_wheelTexCache[key]) return _wheelTexCache[key];
    const col = '#' + key;
    const c = cv(512, 512, (x, w, h) => {
      const cx = w / 2, cy = h / 2;
      // base dark matte tyre rubber
      x.fillStyle = '#111216'; x.fillRect(0, 0, w, h);
      x.translate(cx, cy);
      // radial rubber sidewall gradient (darker near bead, subtle sheen on bulge)
      const sg = x.createRadialGradient(0, 0, 118, 0, 0, 250);
      sg.addColorStop(0, '#0a0b0f');
      sg.addColorStop(0.28, '#1b1d23');
      sg.addColorStop(0.62, '#22252d');
      sg.addColorStop(0.86, '#15171c');
      sg.addColorStop(1, '#0d0e12');
      x.fillStyle = sg; x.beginPath(); x.arc(0, 0, 254, 0, TAU); x.fill();
      // fine rubber grain & concentric molding rings
      for (let i = 0; i < 420; i++) {
        const a = R() * TAU, rr = 148 + R() * 98;
        x.fillStyle = R() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)';
        x.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, 2, 2);
      }
      x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2;
      for (const rr of [162, 178, 224, 238]) { x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.stroke(); }
      // subtle compound colour sidewall ring
      x.strokeStyle = col; x.lineWidth = 10; x.globalAlpha = 0.92;
      x.beginPath(); x.arc(0, 0, 198, 0, TAU); x.stroke();
      // curved sidewall stencil branding arcs (inspired by real F1 slicks)
      x.lineCap = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'italic 900 32px "Arial Black", Impact, Arial, sans-serif';
      const drawArcText = (str, rArc, startAng, step) => {
        for (let i = 0; i < str.length; i++) {
          const a = startAng + i * step;
          x.save(); x.rotate(a); x.translate(0, -rArc);
          x.fillStyle = col; x.fillText(str[i], 0, 0);
          x.restore();
        }
      };
      drawArcText('F1GP SLICK', 216, -0.52, 0.115);
      drawArcText('F1GP SLICK', 216, Math.PI - 0.52, 0.115);
      x.globalAlpha = 1;
      // outer metallic rim flange lip (matches selected tyre colour)
      const lg = x.createRadialGradient(0, 0, 126, 0, 0, 152);
      lg.addColorStop(0, '#090a0d');
      lg.addColorStop(0.35, col);
      lg.addColorStop(0.75, col);
      lg.addColorStop(1, '#14161c');
      x.fillStyle = lg; x.beginPath(); x.arc(0, 0, 152, 0, TAU); x.fill();
      // machined rim lip rivets
      x.fillStyle = 'rgba(0,0,0,.55)';
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU;
        x.beginPath(); x.arc(Math.cos(a) * 141, Math.sin(a) * 141, 2.5, 0, TAU); x.fill();
      }
      // deep recessed concave forged rim well
      const wg = x.createRadialGradient(-10, -10, 8, 0, 0, 130);
      wg.addColorStop(0, '#1e222b');
      wg.addColorStop(0.55, '#0c0e13');
      wg.addColorStop(1, '#07080b');
      x.fillStyle = wg; x.beginPath(); x.arc(0, 0, 128, 0, TAU); x.fill();
      // 7 sculpted Y / twin forged spokes tinted in selected colour + dark face
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU;
        x.save(); x.rotate(a);
        // soft dark spoke body
        x.fillStyle = '#181b22';
        x.beginPath();
        x.moveTo(-11, -34); x.lineTo(-22, -124); x.lineTo(-10, -126); x.lineTo(0, -68);
        x.lineTo(10, -126); x.lineTo(22, -124); x.lineTo(11, -34); x.closePath();
        x.fill();
        // metallic coloured edge highlight on each spoke
        x.strokeStyle = col; x.lineWidth = 4; x.globalAlpha = 0.85;
        x.beginPath(); x.moveTo(-9, -38); x.lineTo(-16, -122); x.stroke();
        x.beginPath(); x.moveTo(9, -38); x.lineTo(16, -122); x.stroke();
        x.globalAlpha = 1;
        x.restore();
      }
      // center-lock hub collar & machined nut
      x.fillStyle = '#161920'; x.beginPath(); x.arc(0, 0, 44, 0, TAU); x.fill();
      x.strokeStyle = '#9aa3b2'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 34, 0, TAU); x.stroke();
      x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 26, 0, TAU); x.stroke();
      x.fillStyle = '#cfd6e2'; x.beginPath(); x.arc(0, 0, 18, 0, TAU); x.fill();
      x.fillStyle = '#12141a'; x.beginPath(); x.arc(0, 0, 11, 0, TAU); x.fill();
    });
    const t = tex(c, false, false);
    t.anisotropy = 4;
    _wheelTexCache[key] = t;
    return t;
  };
  TEX.wheel = TEX.wheelFor(0xe0242f);

  // ---------- pit entry chevron / arrow road decal ----------
  TEX.pitArrow = (function () {
    const c = cv(128, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = '#ffd23f'; x.lineWidth = 10; x.lineCap = 'round'; x.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        const y = 55 + i * 72;
        x.beginPath(); x.moveTo(22, y + 36); x.lineTo(w / 2, y); x.lineTo(w - 22, y + 36); x.stroke();
      }
    });
    return tex(c, false, true);
  })();

  // ---------- dotted slip-road blend line ----------
  TEX.pitDash = (function () {
    const c = cv(64, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.92)';
      x.fillRect(14, 8, 36, 56);
    });
    return tex(c, false, true);
  })();

  // ---------- painted PIT IN / PIT EXIT road label ----------
  TEX.makeRoadLabel = function (text, bgCol, fgCol) {
    const c = cv(256, 128, (x, w, h) => {
      x.fillStyle = bgCol; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = fgCol; x.font = '900 46px "Arial Black", Arial, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, w / 2, h / 2 + 2);
    });
    return tex(c, false, false);
  };

  // ---------- blob shadow ----------
  TEX.shadow = (function () {
    const c = cv(128, 128, (x, w, h) => {
      const g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.55, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    return tex(c, false, false);
  })();

  // ---------- paint textures per team (512x512 modern diagonal F1 aero livery) ----------
  TEX.paint = function (primary, secondary, accent, num, name) {
    const c = cv(512, 512, (x, w, h) => {
      // base primary coat
      x.fillStyle = primary; x.fillRect(0, 0, w, h);
      // subtle dark carbon lower skirt bands
      x.fillStyle = 'rgba(10,12,18,.52)';
      x.fillRect(0, 0, w, h * .09); x.fillRect(0, h * .91, w, h * .09);
      // aggressive diagonal aero sidepod slashes (both flanks)
      for (const flip of [false, true]) {
        x.save();
        if (flip) { x.translate(0, h); x.scale(1, -1); }
        // main sweeping wedge
        x.fillStyle = secondary;
        x.beginPath(); x.moveTo(0, h * .12); x.lineTo(w * .74, h * .16); x.lineTo(w * .56, h * .28); x.lineTo(0, h * .27); x.closePath(); x.fill();
        // sharp racing pinstripe accent above & below wedge
        x.strokeStyle = accent; x.lineWidth = 6;
        x.beginPath(); x.moveTo(0, h * .285); x.lineTo(w * .62, h * .29); x.lineTo(w * .88, h * .17); x.stroke();
        // secondary speed chevron near rear intake
        x.fillStyle = 'rgba(255,255,255,.16)';
        x.beginPath(); x.moveTo(w * .14, h * .12); x.lineTo(w * .24, h * .12); x.lineTo(w * .12, h * .28); x.lineTo(w * .02, h * .28); x.closePath(); x.fill();
        x.restore();
      }
      // top spine racing stripe with thin accent edges
      x.fillStyle = secondary; x.fillRect(0, h * .472, w, h * .056);
      x.fillStyle = accent; x.fillRect(0, h * .464, w, h * .01); x.fillRect(0, h * .526, w, h * .01);
      // nose aero chevrons
      x.fillStyle = accent; x.fillRect(w * .89, 0, w * .038, h);
      x.fillStyle = secondary; x.fillRect(w * .855, 0, w * .024, h);
      // number roundels on both flanks (+X flank flipped horizontally so numbers read forward)
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(w * .69, h * .215, 25, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#12141c'; x.font = '900 29px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(num), w * .69, h * .215 + 2);
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(w * .69, h * .785, 25, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.stroke();
      x.save(); x.translate(w * .69, h * .785 + 2); x.scale(-1, 1);
      x.fillStyle = '#12141c'; x.font = '900 29px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(num), 0, 0);
      x.restore();
      // real F1 team branding along both flanks (flip +X flank so text never mirrors)
      const brandLabel = String(name || 'F1GP').toUpperCase();
      const bFont = brandLabel.length > 10 ? 29 : brandLabel.length > 7 ? 35 : 41;
      x.fillStyle = '#ffffff';
      x.font = 'italic 900 ' + bFont + 'px "Arial Black", Impact, Arial, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 5;
      x.fillText(brandLabel, w * .36, h * .215);
      x.save(); x.translate(w * .36, h * .785); x.scale(-1, 1);
      x.fillText(brandLabel, 0, 0);
      x.restore();
      // lower flank sponsor marks
      x.shadowBlur = 0;
      x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '900 20px Arial, sans-serif';
      x.save(); x.translate(w * .32, h * .952); x.scale(-1, 1); x.fillText(brandLabel.slice(0, 12), 0, 0); x.restore();
      x.fillText('F1GPBROWSER', w * .32, h * .048);
      // metallic gloss sheen
      const g = x.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(.25, 'rgba(255,255,255,0)');
      g.addColorStop(.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    const t = tex(c, false, false); t.anisotropy = 4; return t;
  };
})();

// ---------- per-circuit ground + sky textures ----------
function makeGroundTex(kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), w = 256, h = 256;
  const R = mulberry32(kind === 'sand' ? 5150 : kind === 'alpine' ? 6260 : kind === 'night' ? 7370 : 1337);
  if (kind === 'sand') {
    x.fillStyle = '#c9a063'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { // wind ripples
      const y0 = R() * h, amp = 3 + R() * 6, wl = 24 + R() * 40, a = .05 + R() * .08;
      x.strokeStyle = R() < .5 ? 'rgba(255,228,170,' + a + ')' : 'rgba(120,84,40,' + a + ')'; x.lineWidth = 2 + R() * 4;
      x.beginPath(); for (let px = 0; px <= w; px += 8) { const py = y0 + Math.sin(px / wl * TAU + i) * amp; if (px === 0) x.moveTo(px, py); else x.lineTo(px, py); } x.stroke();
    }
    for (let i = 0; i < 9000; i++) { const g = 150 + R() * 90 | 0; x.fillStyle = 'rgba(' + g + ',' + (g * .78 | 0) + ',' + (g * .48 | 0) + ',' + (.1 + R() * .22) + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1 + (R() < .25 ? 1 : 0), 1); }
  } else if (kind === 'alpine') {
    x.fillStyle = '#35692f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? 'rgba(200,230,150,.035)' : 'rgba(0,22,8,.07)'; x.fillRect(i * 18, 0, 18, h); }
    for (let i = 0; i < 70; i++) { const px = R() * w, py = R() * h, r = 10 + R() * 26; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, R() < .45 ? 'rgba(92,72,40,.22)' : 'rgba(40,110,50,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    for (let i = 0; i < 12000; i++) { const g = 70 + R() * 70 | 0; x.fillStyle = 'rgba(' + (g * .42 | 0) + ',' + g + ',' + (g * .34 | 0) + ',' + (.1 + R() * .28) + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1 + (R() < .3 ? 1 : 0), 1 + (R() < .25 ? 1 : 0)); }
    for (let i = 0; i < 34; i++) { x.fillStyle = 'rgba(180,220,150,.07)'; x.fillRect(R() * w, R() * h, 1, 2 + R() * 4); }
  } else if (kind === 'night') {
    x.fillStyle = '#1a2238'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(8,10,20,.5)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); }
    for (let i = 0; i < 50; i++) { const px = R() * w, py = R() * h, r = 20 + R() * 60; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, R() < .5 ? 'rgba(6,8,16,.3)' : 'rgba(90,110,160,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    for (let i = 0; i < 13000; i++) { const v = 30 + R() * 90 | 0; x.fillStyle = 'rgba(' + v + ',' + (v + 6) + ',' + (v + 22) + ',' + (.12 + R() * .3) + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1, 1); }
  } else {
    x.fillStyle = '#3f7c36'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,190,.045)' : 'rgba(0,20,0,.05)'; x.fillRect(i * 32, 0, 32, h); }
    for (let i = 0; i < 9000; i++) { const g = 90 + R() * 70 | 0; x.fillStyle = 'rgba(' + (g * .45 | 0) + ',' + g + ',' + (g * .36 | 0) + ',' + (.1 + R() * .25) + ')'; x.fillRect(R() * w | 0, R() * h | 0, 1 + (R() < .3 ? 1 : 0), 1 + (R() < .2 ? 1 : 0)); }
    for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(240,240,180,.07)'; x.fillRect(R() * w, R() * h, 1, 2 + R() * 3); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function makeSkyTex(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), w = 512, h = 256;
  const R = mulberry32(2024 + kind.length * 131);
  const grad = stops => { const g = x.createLinearGradient(0, 0, 0, h); for (const s of stops) g.addColorStop(s[0], s[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const clouds = (n, alpha, tint) => {
    for (let i = 0; i < n; i++) {
      const px = R() * w, py = 22 + R() * 80, r = 9 + R() * 24;
      const cg = x.createRadialGradient(px, py, 0, px, py, r); cg.addColorStop(0, 'rgba(' + tint + ',' + (alpha * (.45 + R() * .55)) + ')'); cg.addColorStop(1, 'rgba(' + tint + ',0)');
      x.fillStyle = cg; x.save(); x.translate(px, py); x.scale(2.3, .52); x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.restore();
    }
  };
  if (kind === 'sand') {
    grad([[0, '#1d63c8'], [.26, '#4a94e2'], [.4, '#9cc9f0'], [.48, '#f6e7c2'], [.54, '#eed9a8'], [.7, '#e2c489'], [1, '#cfae74']]);
    clouds(10, .16, '255,250,235');
    const g = x.createLinearGradient(0, h * .42, 0, h * .5); g.addColorStop(0, 'rgba(255,244,214,0)'); g.addColorStop(1, 'rgba(255,244,214,.5)'); x.fillStyle = g; x.fillRect(0, h * .42, w, h * .08);
  } else if (kind === 'alpine') {
    grad([[0, '#0f3a8c'], [.24, '#3274cc'], [.38, '#86bde9'], [.47, '#d7e8f7'], [.52, '#c2d3e2'], [.6, '#a8bccd'], [1, '#8ea3b8']]);
    clouds(30, .28, '255,255,255');
    // distant snow-capped mountain ridge peeking over the horizon
    for (const layer of [{ col: '#5f7d9c', base: .485, amp: .085, sd: 71, snow: false }, { col: '#3c5a78', base: .5, amp: .07, sd: 133, snow: true }]) {
      const RM = mulberry32(layer.sd); x.fillStyle = layer.col; x.beginPath(); x.moveTo(0, h * .56);
      let px = 0; const pts = [];
      while (px <= w + 16) { const hgt = (layer.base - RM() * layer.amp * (.4 + .6 * Math.abs(Math.sin(px * .011 + layer.sd)))) * h; pts.push([px, hgt]); px += 10 + RM() * 20; }
      for (const p of pts) x.lineTo(p[0], p[1]); x.lineTo(w, h * .56); x.closePath(); x.fill();
      if (layer.snow) { x.fillStyle = 'rgba(240,247,255,.85)'; for (const p of pts) { if (p[1] < h * (.5 - layer.amp * .42)) { x.beginPath(); x.moveTo(p[0] - 7, p[1] + 9); x.lineTo(p[0], p[1]); x.lineTo(p[0] + 7, p[1] + 9); x.lineTo(p[0] + 2, p[1] + 6); x.closePath(); x.fill(); } } }
    }
  } else if (kind === 'night') {
    grad([[0, '#030616'], [.24, '#091338'], [.38, '#152a63'], [.47, '#2f4688'], [.52, '#26386e'], [.6, '#141d3f'], [1, '#0a1024']]);
    for (let i = 0; i < 190; i++) { const px = R() * w, py = R() * h * .44, r = R() < .9 ? .6 + R() * .9 : 1.4 + R() * 1.1; x.fillStyle = 'rgba(' + (200 + R() * 55 | 0) + ',' + (210 + R() * 45 | 0) + ',255,' + (.35 + R() * .6) + ')'; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); }
    const mx = w * .72, my = h * .36; const mg = x.createRadialGradient(mx, my, 2, mx, my, 56); mg.addColorStop(0, 'rgba(215,226,255,.55)'); mg.addColorStop(.25, 'rgba(170,190,255,.22)'); mg.addColorStop(1, 'rgba(120,150,255,0)'); x.fillStyle = mg; x.fillRect(mx - 60, my - 60, 120, 120);
    x.fillStyle = '#e6edff'; x.beginPath(); x.arc(mx, my, 9, 0, TAU); x.fill();
    const cg = x.createLinearGradient(0, h * .4, 0, h * .52); cg.addColorStop(0, 'rgba(255,150,80,0)'); cg.addColorStop(.8, 'rgba(255,150,80,.22)'); cg.addColorStop(1, 'rgba(255,170,100,.05)'); x.fillStyle = cg; x.fillRect(0, h * .4, w, h * .12);
    clouds(7, .07, '150,170,230');
  } else {
    grad([[0, '#1c55b8'], [.26, '#3f86dd'], [.42, '#8fc4f2'], [.5, '#dcecfb'], [.56, '#c3d6e8'], [1, '#93a9bf']]);
    clouds(34, .3, '255,255,255');
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/* ============================ 3. RENDERER / SCENES ==================== */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
renderer.autoClear = false;
let PR = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(PR);
const scene = new THREE.Scene();   // world + rivals
const pscene = new THREE.Scene();  // player car only (drawn sharp, after blur pass)
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 3600);
camera.position.set(0, 4, -10);

scene.fog = new THREE.Fog(0xbfd6ee, 240, 1250);
const LIGHTRIG = [];
function addLights(s) {
  const hemi = new THREE.HemisphereLight(0xdcebff, 0x5a7a4a, 0.92); s.add(hemi);
  const d = new THREE.DirectionalLight(0xfff1da, 0.95); d.position.set(90, 140, 50); s.add(d);
  const d2 = new THREE.DirectionalLight(0x9fc4ff, 0.28); d2.position.set(-70, 50, -90); s.add(d2);
  LIGHTRIG.push({ hemi, d, d2 });
}
addLights(scene); addLights(pscene);

// sky dome + sun/moon disc
const SKY = (function () {
  const g = new THREE.SphereGeometry(2200, 24, 16);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
  const dome = new THREE.Mesh(g, mat); dome.position.y = -160; dome.renderOrder = -10; scene.add(dome);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(70, 24), sunMat);
  sun.position.set(700, 520, -1500); sun.lookAt(0, 0, 0); scene.add(sun);
  return { mat, sunMat, sun };
})();

// apply a circuit's atmosphere (fog, lights, sky, sun)
function applyTheme(t) {
  scene.fog.color.setHex(t.fog.color); scene.fog.near = t.fog.near; scene.fog.far = t.fog.far;
  for (const r of LIGHTRIG) {
    r.hemi.color.setHex(t.hemi.sky); r.hemi.groundColor.setHex(t.hemi.ground); r.hemi.intensity = t.hemi.i;
    r.d.color.setHex(t.sun.color); r.d.intensity = t.sun.i; r.d.position.set(t.sun.pos[0], t.sun.pos[1], t.sun.pos[2]);
    r.d2.color.setHex(t.fill.color); r.d2.intensity = t.fill.i; r.d2.position.set(t.fill.pos[0], t.fill.pos[1], t.fill.pos[2]);
  }
  if (SKY.mat.map) SKY.mat.map.dispose();
  SKY.mat.map = makeSkyTex(t.sky); SKY.mat.needsUpdate = true;
  SKY.sunMat.color.setHex(t.sunDisc);
  if (t.sky === 'night') SKY.sun.position.set(-520, 640, 900); else SKY.sun.position.set(700, 520, -1500);
  SKY.sun.lookAt(0, 0, 0);
}

// motion-blur render target + radial blur pass
const bufSize = new THREE.Vector2();
renderer.getDrawingBufferSize(bufSize);
const rt = new THREE.WebGLRenderTarget(bufSize.x, bufSize.y, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false });
const blurScene = new THREE.Scene();
const blurCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blurMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: rt.texture }, uStrength: { value: 0 }, uCenter: { value: new THREE.Vector2(.5, .47) }, uTint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: [
    'varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uStrength; uniform vec2 uCenter; uniform vec3 uTint;',
    'void main(){',
    '  vec2 dir = vUv - uCenter;',
    '  float aspect = 1.78;',
    '  vec3 col = vec3(0.0); float tot = 0.0;',
    '  for(int i=0;i<14;i++){',
    '    float t = float(i)/13.0;',
    '    float w = 1.0 - 0.55*t;',
    '    vec2 uv = vUv - dir * (t*t) * uStrength;',
    '    // slight chromatic split for a high-speed lens feel',
    '    vec3 s;',
    '    s.r = texture2D(tDiffuse, uv - dir * uStrength * 0.035 * t).r;',
    '    s.g = texture2D(tDiffuse, uv).g;',
    '    s.b = texture2D(tDiffuse, uv + dir * uStrength * 0.035 * t).b;',
    '    col += s * w; tot += w;',
    '  }',
    '  gl_FragColor = vec4(col / tot * uTint, 1.0);',
    '}'
  ].join('\n'),
  depthTest: false, depthWrite: false
});
blurScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat));

let VW = 1, VH = 1;
function resize() {
  VW = window.innerWidth; VH = window.innerHeight;
  PR = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(PR); renderer.setSize(VW, VH, false);
  renderer.getDrawingBufferSize(bufSize);
  rt.setSize(bufSize.x, bufSize.y);
  camera.aspect = VW / VH; camera.updateProjectionMatrix();
  blurMat.uniforms.uCenter.value.set(.5, .47);
}
window.addEventListener('resize', resize);
resize();

/* ============================ 4. LOFTED F1 CAR MESHES ================ */
const hex = c => '#' + ('000000' + c.toString(16)).slice(-6);

function superRing(st, k, M) {
  const a = -Math.PI / 2 + k / M * TAU;
  const c = Math.cos(a), s = Math.sin(a), e = st.e || 0.8;
  let x, y;
  if (s >= 0) { x = st.wT * Math.sign(c) * Math.pow(Math.abs(c), e); y = st.yMid + st.hT * Math.pow(s, e); }
  else { x = st.wB * Math.sign(c) * Math.pow(Math.abs(c), e); y = st.yMid - st.hB * Math.pow(-s, e); }
  return [(st.xc || 0) + x, y];
}
function stn(z, wT, wB, yb, yt, e, xc) { return { z, wT, wB, yb, yt, e: e || .8, xc: xc || 0, yMid: (yb + yt) / 2, hT: (yt - yb) / 2, hB: (yt - yb) / 2 }; }
function loftGeo(stations, M, opts) {
  opts = opts || {};
  const pos = [], uv = [], idx = [], n = stations.length, side = opts.side || 1;
  for (let i = 0; i < n; i++) {
    const st = stations[i];
    for (let k = 0; k < M; k++) { const p = superRing(st, k, M); pos.push(p[0] * side, p[1], st.z); uv.push(opts.uFn ? opts.uFn(st, i, n) : i / (n - 1), k / M); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < M; k++) {
    const a = i * M + k, b = i * M + (k + 1) % M, c = (i + 1) * M + k, d = (i + 1) * M + (k + 1) % M;
    if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  if (opts.capStart !== false) {
    const ci = pos.length / 3, st = stations[0]; pos.push((st.xc || 0) * side, st.yMid, st.z); uv.push(uv[0] + .01, .5);
    for (let k = 0; k < M; k++) idx.push(ci, (k + 1) % M, k);
  }
  if (opts.capEnd !== false) {
    const ci = pos.length / 3, st = stations[n - 1]; pos.push((st.xc || 0) * side, st.yMid, st.z); uv.push(1, .5);
    const base = (n - 1) * M; for (let k = 0; k < M; k++) idx.push(ci, base + k, base + (k + 1) % M);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (side < 0) { /* geometry normals recomputed for mirrored topology via winding swap above */ }
  return g;
}
function wingGeo(span, chord, thick, aoa, camber, spanSeg) {
  spanSeg = spanSeg || 8; const nc = 6, ring = [];
  const yAt = c => (0.5 - c) * chord * Math.tan(aoa) + camber * 4 * c * (1 - c);
  const thAt = c => thick * Math.pow(Math.max(0, 4 * c * (1 - c)), 0.7) + 0.006;
  for (let j = 0; j <= nc; j++) { const c = j / nc; ring.push([(c - 0.5) * chord, yAt(c) + thAt(c) * .5]); }
  for (let j = nc - 1; j >= 1; j--) { const c = j / nc; ring.push([(c - 0.5) * chord, yAt(c) - thAt(c) * .5]); }
  const M = ring.length, pos = [], uv = [], idx = [];
  for (let i = 0; i <= spanSeg; i++) { const t = i / spanSeg, x = -span / 2 + span * t; for (let k = 0; k < M; k++) { pos.push(x, ring[k][1], ring[k][0]); uv.push(t, k / M); } }
  for (let i = 0; i < spanSeg; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M, c = (i + 1) * M + k, d = (i + 1) * M + (k + 1) % M; idx.push(a, c, b, b, c, d); }
  for (const e of [0, spanSeg]) {
    const ci = pos.length / 3; let cy = 0, cz = 0; for (let k = 0; k < M; k++) { cy += ring[k][1]; cz += ring[k][0]; } cy /= M; cz /= M;
    pos.push(e === 0 ? -span / 2 : span / 2, cy, cz); uv.push(e === 0 ? 0 : 1, .5);
    const base = e * M; for (let k = 0; k < M; k++) { if (e === 0) idx.push(ci, base + k, base + (k + 1) % M); else idx.push(ci, base + (k + 1) % M, base + k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const _v0 = new THREE.Vector3(), _v1 = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function rodMesh(a, b, r, mat) {
  _v0.set(a[0], a[1], a[2]); _v1.set(b[0], b[1], b[2]);
  const len = _v0.distanceTo(_v1);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6, 1), mat);
  m.position.copy(_v0).add(_v1).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(_up, _v1.clone().sub(_v0).normalize());
  return m;
}
const WHEEL_TREAD = new THREE.MeshPhongMaterial({ color: 0x16181e, shininess: 24, specular: 0x3f4552 });
const WHEEL_SIDE = new THREE.MeshPhongMaterial({ map: TEX.wheel, shininess: 18, specular: 0x2c3038 });
const WHEEL_RIM_CACHE = {};
function makeTyreGeo(width) {
  const key = width.toFixed(3);
  if (WHEEL_RIM_CACHE[key]) return WHEEL_RIM_CACHE[key];
  const hw = width * 0.5;
  // rounded modern F1 slick cross-section profile (kept inside ±hw*0.95 so sidewall & 3D spokes never clip)
  const pts = [
    new THREE.Vector2(0.18, -hw * 0.86),
    new THREE.Vector2(0.24, -hw * 0.92),
    new THREE.Vector2(0.305, -hw * 0.95),
    new THREE.Vector2(0.342, -hw * 0.89),
    new THREE.Vector2(0.358, -hw * 0.68),
    new THREE.Vector2(0.362, 0),
    new THREE.Vector2(0.358, hw * 0.68),
    new THREE.Vector2(0.342, hw * 0.89),
    new THREE.Vector2(0.305, hw * 0.95),
    new THREE.Vector2(0.24, hw * 0.92),
    new THREE.Vector2(0.18, hw * 0.86)
  ];
  const g = new THREE.LatheGeometry(pts, 28);
  g.rotateZ(Math.PI / 2);
  g.computeVertexNormals();
  WHEEL_RIM_CACHE[key] = g;
  return g;
}
function makeWheel(width, sideMat, rimMat) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);
  // rounded bulged F1 slick rubber carcass
  const tyreMesh = new THREE.Mesh(makeTyreGeo(width), WHEEL_TREAD);
  spin.add(tyreMesh);
  const hw = width * 0.5;
  const sideGeo = new THREE.CircleGeometry(0.325, 28);
  const lipGeo = new THREE.TorusGeometry(0.212, 0.016, 8, 28);
  const spokeGeo = new THREE.BoxGeometry(0.018, 0.175, 0.032);
  const nutGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.045, 12);
  nutGeo.rotateZ(Math.PI / 2);
  const nutMat = new THREE.MeshPhongMaterial({ color: 0xd0d7e2, shininess: 90, specular: 0xffffff });
  const sm = sideMat || WHEEL_SIDE;
  const rm = rimMat || new THREE.MeshPhongMaterial({ color: 0xe0242f, shininess: 95, specular: 0xffffff });
  for (const sgn of [-1, 1]) {
    // high-res sidewall + compound stencil disc proud of the rubber bulge
    const face = new THREE.Mesh(sideGeo, sm);
    face.position.x = sgn * (hw * 0.96);
    face.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
    spin.add(face);
    // real 3D metallic coloured rim flange ring
    const lip = new THREE.Mesh(lipGeo, rm);
    lip.position.x = sgn * (hw * 0.99);
    lip.rotation.y = Math.PI / 2;
    spin.add(lip);
    // 7 real 3D coloured spokes inside the rim well (update instantaneously when colour changes)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const sp = new THREE.Mesh(spokeGeo, rm);
      sp.position.set(sgn * (hw * 0.985), Math.cos(a) * 0.115, Math.sin(a) * 0.115);
      sp.rotation.x = a;
      spin.add(sp);
    }
    // protruding machined center-lock wheel nut
    const nut = new THREE.Mesh(nutGeo, nutMat);
    nut.position.x = sgn * (hw * 1.005);
    spin.add(nut);
  }
  pivot.userData.mesh = spin;
  pivot.userData.rimMat = rm;
  pivot.userData.sideMat = sm;
  return pivot;
}
/* -------- animated red LED dot-matrix pixel rear wing nameplate -------- */
const PIXEL_FONT_5 = {
  A: ['01110', '10001', '11111', '10001', '10001'], B: ['11110', '10001', '11110', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '01111'], D: ['11110', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '11110', '10000', '11111'], F: ['11111', '10000', '11110', '10000', '10000'],
  G: ['01111', '10000', '10111', '10001', '01110'], H: ['10001', '10001', '11111', '10001', '10001'],
  I: ['111', '010', '010', '010', '111'], J: ['00111', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '11100', '10010', '10001'], L: ['10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10001', '10001'], N: ['10001', '11001', '10101', '10011', '10001'],
  O: ['01110', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '11110', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10010', '01101'], R: ['11110', '10001', '11110', '10010', '10001'],
  S: ['01111', '10000', '01110', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '01110'], V: ['10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10101', '11011', '10001'], X: ['10001', '01010', '00100', '01010', '10001'],
  Y: ['10001', '01010', '00100', '00100', '00100'], Z: ['11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10011', '10101', '11001', '01110'], '1': ['010', '110', '010', '010', '111'],
  '2': ['01110', '10001', '00110', '01000', '11111'], '3': ['11110', '00001', '01110', '00001', '11110'],
  '4': ['10010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '11110'],
  '6': ['01110', '10000', '11110', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '00100'],
  '8': ['01110', '10001', '01110', '10001', '01110'], '9': ['01110', '10001', '01111', '00001', '01110'],
  '.': ['0', '0', '0', '0', '1'], '-': ['000', '000', '111', '000', '000'],
  '>': ['100', '010', '001', '010', '100'], ' ': ['00', '00', '00', '00', '00']
};
function buildPixelCols(str) {
  const txt = ((str || 'YOU').slice(0, 12).toUpperCase() + '  >  ');
  const cols = [];
  for (const ch of txt) {
    const g = PIXEL_FONT_5[ch] || PIXEL_FONT_5[' '];
    const cw = g[0].length;
    for (let cx = 0; cx < cw; cx++) {
      let colBits = 0;
      for (let cy = 0; cy < 5; cy++) if (g[cy][cx] === '1') colBits |= (1 << cy);
      cols.push(colBits);
    }
    cols.push(0); // 1-pixel spacer
  }
  return cols;
}
function drawPixelPlate(state, scrollCol, time) {
  const { ctx, w, h, cols, tex } = state;
  const ROWS = 5, COLS = 25;
  // dark sleek housing bezel
  ctx.fillStyle = '#18060b'; ctx.fillRect(0, 0, w, h);
  // glowing crimson-red rounded LED panel (matching reference badge)
  const bg = ctx.createRadialGradient(w * 0.34, h * 0.16, 4, w * 0.5, h * 0.5, w * 0.62);
  bg.addColorStop(0, '#ff4572');
  bg.addColorStop(0.38, '#f01544');
  bg.addColorStop(1, '#a8062a');
  ctx.fillStyle = bg;
  ctx.fillRect(6, 5, w - 12, h - 10);
  // subtle top bevel shine
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(10, 6, w - 20, 4);
  const padX = 12, padY = 10;
  const cellW = (w - padX * 2) / COLS;
  const cellH = (h - padY * 2) / ROWS;
  const dot = Math.min(cellW, cellH) * 0.7;
  const pulse = 0.92 + 0.08 * Math.sin(time * 7);
  const len = cols.length;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const bit = cols[(scrollCol + c) % len] & (1 << r);
      const px = padX + c * cellW + (cellW - dot) * 0.5;
      const py = padY + r * cellH + (cellH - dot) * 0.5;
      if (bit) {
        ctx.shadowColor = 'rgba(255,130,170,.95)';
        ctx.shadowBlur = 7;
        ctx.fillStyle = pulse > 0.94 ? '#ffffff' : '#ffeef2';
        ctx.fillRect(px, py, dot, dot);
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,220,232,.20)';
        ctx.fillRect(px + dot * 0.08, py + dot * 0.08, dot * 0.84, dot * 0.84);
      }
    }
  }
  ctx.shadowBlur = 0;
  tex.needsUpdate = true;
}
function makeNamePlateTex(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  const state = { canvas: c, ctx: c.getContext('2d'), w: 256, h: 64, tex: t, cols: buildPixelCols(text), text: text || 'YOU', acc: 0, lastCol: -1 };
  drawPixelPlate(state, 0, 0);
  t.userData = state;
  return t;
}
let _npTimer = 0;
function updateNamePlates(dt) {
  if (!G.cars || !G.cars.length) return;
  _npTimer += dt;
  if (_npTimer < 0.085) return; // crisp ~12 FPS LED matrix marquee tick
  const step = _npTimer; _npTimer = 0;
  for (const car of G.cars) {
    const np = car.mesh && car.mesh.userData && car.mesh.userData.namePlate;
    if (!np || !np.visible || !np.material.map || !np.material.map.userData) continue;
    const st = np.material.map.userData;
    st.acc += step * 6.5;
    const col = Math.floor(st.acc) % st.cols.length;
    if (col !== st.lastCol) {
      st.lastCol = col;
      drawPixelPlate(st, col, G.time);
    }
  }
}
function setCarTyreColor(mesh, ringHex) {
  if (!mesh || !mesh.userData) return;
  const col = (ringHex !== undefined && ringHex !== null && !isNaN(+ringHex)) ? (+ringHex >>> 0) : 0xe0242f;
  const tex = TEX.wheelFor(col);
  if (mesh.userData.wheelSideMat) {
    mesh.userData.wheelSideMat.map = tex;
    mesh.userData.wheelSideMat.needsUpdate = true;
  }
  if (mesh.userData.wheelRimMat) {
    mesh.userData.wheelRimMat.color.setHex(col);
    mesh.userData.wheelRimMat.needsUpdate = true;
  }
  if (Array.isArray(mesh.userData.wheels)) {
    for (const pv of mesh.userData.wheels) {
      if (pv.userData && pv.userData.rimMat) {
        pv.userData.rimMat.color.setHex(col);
        pv.userData.rimMat.needsUpdate = true;
      }
      if (pv.userData && pv.userData.sideMat) {
        pv.userData.sideMat.map = tex;
        pv.userData.sideMat.needsUpdate = true;
      }
    }
  }
}
function setCarNamePlate(mesh, name, team) {
  if (!mesh || !mesh.userData || !mesh.userData.namePlate) return;
  const np = mesh.userData.namePlate;
  if (!name) { np.visible = false; return; }
  if (np.material.map) np.material.map.dispose();
  np.material.map = makeNamePlateTex(name, '#0b101b', '#ffffff');
  np.material.needsUpdate = true;
  np.visible = true;
}

const BODY_ST = [
  [-2.32, .16, .20, .24, .56], [-2.05, .28, .32, .16, .68], [-1.55, .36, .44, .14, .84], [-1.00, .42, .52, .14, .96],
  [-0.45, .46, .56, .14, .82], [0.10, .42, .52, .14, .60], [0.75, .32, .40, .14, .48], [1.40, .24, .28, .15, .42],
  [2.00, .16, .18, .16, .355], [2.50, .105, .12, .165, .30], [2.86, .055, .065, .18, .25]
].map(a => stn(a[0], a[1], a[2], a[3], a[4], .8));
const AIRBOX_ST = [
  [-2.05, .06, .07, .52, .70], [-1.55, .13, .14, .66, .92], [-0.95, .18, .20, .74, 1.06], [-0.45, .20, .22, .78, 1.12], [-0.10, .15, .17, .80, 1.04]
].map(a => stn(a[0], a[1], a[2], a[3], a[4], .8));
const POD_ST = [
  [-2.05, .16, .05, .06, .20, .28], [-1.70, .28, .12, .14, .17, .32], [-1.25, .44, .20, .22, .12, .42], [-0.75, .56, .26, .28, .10, .52],
  [-0.20, .62, .28, .30, .11, .60], [0.30, .64, .25, .27, .17, .60], [0.62, .61, .19, .21, .25, .565]
].map(a => stn(a[0], a[1], a[2], a[3], a[4], .85, a[5]));
const FLOOR_ST = [[-2.15, .42], [-1.5, .68], [-.4, .80], [.6, .76], [1.35, .5]].map(a => stn(a[0], a[1], a[1], .055, .10, .25));
const COCKPIT_ST = [[-0.20, .30, .34, .48, .62], [.25, .31, .36, .48, .635], [.85, .26, .30, .46, .60]].map(a => stn(a[0], a[1], a[2], a[3], a[4], .7));

// shared lofted geometries (same for every team)
const GEO = {
  body: loftGeo(BODY_ST, 18, { capStart: true, capEnd: true }),
  airbox: loftGeo(AIRBOX_ST, 14, { capStart: true, capEnd: true }),
  podR: loftGeo(POD_ST, 14, { side: 1 }), podL: loftGeo(POD_ST, 14, { side: -1 }),
  floor: loftGeo(FLOOR_ST, 10, {}), cockpit: loftGeo(COCKPIT_ST, 12, {}),
  wingFMain: wingGeo(1.9, .40, .05, .14, .015), wingFFlap: wingGeo(1.86, .22, .04, .45, .012),
  wingRMain: wingGeo(1.06, .34, .055, .32, .02), wingRFlap: wingGeo(1.06, .24, .045, .72, .016, 8),
  wingBeam: wingGeo(.86, .16, .035, .3, .01, 6),
  helmet: new THREE.SphereGeometry(.17, 14, 10), visor: new THREE.SphereGeometry(.145, 12, 8),
  halo: new THREE.TorusGeometry(.33, .032, 6, 22), shadow: new THREE.PlaneGeometry(3.0, 6.4),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 8)
};

function buildCar(team) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const paint = new THREE.MeshPhongMaterial({ map: TEX.paint(hex(team.col), hex(team.col2), hex(team.accent), team.num, team.name), shininess: 80, specular: 0x707070, side: THREE.DoubleSide });
  const mat2 = new THREE.MeshPhongMaterial({ color: team.col2, shininess: 60, specular: 0x555555, side: THREE.DoubleSide });
  const matA = new THREE.MeshPhongMaterial({ color: team.accent, shininess: 60, specular: 0x555555, side: THREE.DoubleSide });
  const carbon = new THREE.MeshPhongMaterial({ color: 0x14161c, shininess: 35, specular: 0x2a2d36, side: THREE.DoubleSide });
  const matte = new THREE.MeshLambertMaterial({ color: 0x0c0d11, side: THREE.DoubleSide });
  const add = (geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz; if (sx) m.scale.set(sx, sy, sz); tilt.add(m); return m; };

  // main lofted body, airbox, sidepods, floor, cockpit
  add(GEO.body, paint, 0, 0, 0); add(GEO.airbox, paint, 0, 0, 0);
  add(GEO.podR, paint, 0, 0, 0); add(GEO.podL, paint, 0, 0, 0);
  add(GEO.floor, carbon, 0, 0, 0); add(GEO.cockpit, matte, 0, 0, 0);
  add(GEO.helmet, matA, 0, .655, .24, 0, 0, 0, 1, .95, 1.05);
  add(GEO.visor, matte, 0, .675, .33, 0, 0, 0, 1.18, .42, .62);
  add(GEO.halo, carbon, 0, .825, .22, Math.PI / 2, 0, 0, 1, 1.28, 1);
  add(new THREE.BoxGeometry(.05, .26, .06), carbon, 0, .70, .64);
  // airbox intake mouth + sidepod inlets
  add(new THREE.CircleGeometry(.125, 12), matte, 0, .925, -.055, 0, 0, 0, 1, .82, 1);
  add(new THREE.PlaneGeometry(.34, .24), matte, .61, .41, .632); add(new THREE.PlaneGeometry(.34, .24), matte, -.61, .41, .632);
  // mirrors
  add(new THREE.BoxGeometry(.14, .06, .05), mat2, .56, .585, .52); add(new THREE.BoxGeometry(.14, .06, .05), mat2, -.56, .585, .52);
  // front wing (stored in fwParts so collisions can snap it off)
  const fwParts = [
    add(GEO.wingFMain, paint, 0, .115, 2.66), add(GEO.wingFFlap, mat2, 0, .20, 2.60),
    add(new THREE.BoxGeometry(.035, .30, .62), mat2, .955, .20, 2.64), add(new THREE.BoxGeometry(.035, .30, .62), mat2, -.955, .20, 2.64),
    add(new THREE.BoxGeometry(.035, .22, .36), carbon, .06, .20, 2.72), add(new THREE.BoxGeometry(.035, .22, .36), carbon, -.06, .20, 2.72)
  ];
  // rear wing (stored in rwParts so collisions can snap it off)
  const rwParts = [
    add(GEO.wingRMain, paint, 0, .86, -2.62), add(GEO.wingRFlap, mat2, 0, .995, -2.78),
    add(new THREE.BoxGeometry(.035, .56, .66), mat2, .53, .84, -2.66), add(new THREE.BoxGeometry(.035, .56, .66), mat2, -.53, .84, -2.66),
    add(new THREE.BoxGeometry(.06, .46, .30), carbon, 0, .64, -2.36), add(GEO.wingBeam, carbon, 0, .50, -2.78)
  ];
  // rain light
  const lightMat = new THREE.MeshBasicMaterial({ color: 0x5a0b0b });
  add(new THREE.BoxGeometry(.07, .075, .045), lightMat, 0, .46, -2.345);
  // rear wing driver nameplate (faces -Z toward chase camera)
  const namePlateMat = new THREE.MeshBasicMaterial({ map: null, side: THREE.DoubleSide });
  const namePlate = add(new THREE.PlaneGeometry(1.14, 0.28), namePlateMat, 0, 0.855, -2.86, 0, Math.PI, 0);
  namePlate.visible = false;
  // suspension rods (part of sprung body)
  for (const s of [1, -1]) {
    for (const [z, fz] of [[1.78, 1.72], [-1.86, -1.76]]) {
      tilt.add(rodMesh([s * .28, .21, fz], [s * .80, .25, z], .022, carbon));
      tilt.add(rodMesh([s * .30, .45, fz - .03], [s * .80, .43, z], .022, carbon));
    }
  }
  // wheels (unsprung, attached to root) — per-car sidewall & 3D metallic rim materials for custom tyre colours
  const wheelSideMat = new THREE.MeshPhongMaterial({ map: TEX.wheel, shininess: 20, specular: 0x303642 });
  const wheelRimMat = new THREE.MeshPhongMaterial({ color: 0xe0242f, shininess: 95, specular: 0xffffff });
  const wheels = [];
  for (const [x, z, w, front] of [[.83, 1.78, .32, 1], [-.83, 1.78, .32, 1], [.84, -1.86, .40, 0], [-.84, -1.86, .40, 0]]) {
    const pv = makeWheel(w, wheelSideMat, wheelRimMat); pv.position.set(x, .36, z); pv.userData.front = front; root.add(pv); wheels.push(pv);
  }
  // soft blob shadow
  const sh = new THREE.Mesh(GEO.shadow, new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false, opacity: .95 }));
  sh.rotation.x = -Math.PI / 2; sh.position.set(0, .055, -.05); sh.renderOrder = 2; root.add(sh);
  root.userData = { tilt, wheels, lightMat, team, spin: 0, wheelSideMat, wheelRimMat, namePlate, fwParts, rwParts, rwGroup: null };
  return root;
}

/* ============================ 5. TRACK & WORLD MESHES ================ */
function ribbonGeo(sA, sB, o) {
  const step = o.step || 2, seg = Math.max(1, Math.ceil(Math.abs(sB - sA) / step));
  const pos = [], uv = [], idx = [], tmp = {};
  const fy = (v, s, ss, t) => typeof v === 'function' ? v(s, ss, t) : (v || 0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, s = sA + (sB - sA) * t, ss = mod(s, TRACK.L);
    TRACK.sample(ss, tmp);
    const dl = fy(o.dL, s, ss, t), dr = fy(o.dR, s, ss, t), yl = fy(o.yL, s, ss, t), yr = fy(o.yR, s, ss, t);
    pos.push(tmp.x + tmp.nx * dl, yl, tmp.z + tmp.nz * dl, tmp.x + tmp.nx * dr, yr, tmp.z + tmp.nz * dr);
    if (o.wall) { const u = (o.u0 || 0) + s * (o.uPerM || .04); uv.push(u, 0, u, 1); }
    else { const v = (o.v0 || 0) + (o.vPerM ? s * o.vPerM : t); uv.push(o.u0 || 0, v, o.u1 === undefined ? 1 : o.u1, v); }
  }
  for (let i = 0; i < seg; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
let WGRP = null;   // group holding everything built for the current circuit (swapped when changing track)
function addRibbon(sA, sB, o, mat, order) {
  const m = new THREE.Mesh(ribbonGeo(sA, sB, o), mat); if (order !== undefined) m.renderOrder = order; (WGRP || scene).add(m); return m;
}
const M_WALL = { L: HALF_W + 3.6, R: -(HALF_W + 3.6) };
const ENV = {};
function disposeWorld() {
  if (WGRP) {
    WGRP.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.dispose(); }
    });
    scene.remove(WGRP); WGRP = null;
  }
  for (const t of (ENV.ownedTex || [])) { try { t.dispose(); } catch (e) { } }
  ENV.ownedTex = [];
  if (ENV.pitBoxTex) { try { ENV.pitBoxTex.dispose(); } catch (e) { } ENV.pitBoxTex = null; }
  ENV.playerBoxMesh = null; ENV.pitBoxMat = null; ENV.lamps = null;
}
/* ---- trackside scenery: procedural trees, rocks, hills, buildings and floodlights ---- */
function noiseTex(base, specks, size = 128, seed = 7) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const x = cv.getContext('2d'), R = mulberry32(seed); x.fillStyle = base; x.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) { x.fillStyle = specks[(R() * specks.length) | 0]; x.fillRect(R() * size, R() * size, 1 + R() * 5, 1 + R() * 4); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; ENV.ownedTex.push(t); return t;
}
function mergeParts(parts) {   // [geometry, colour] pairs into one vertex-coloured mesh
  const pos = [], nor = [], uv = [], col = [];
  for (const [g0, hexCol] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(hexCol);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    for (let i = 0; i < g.attributes.position.count; i++) { const k = .82 + .3 * clamp(g.attributes.normal.getY(i), 0, 1); col.push(c.r * k, c.g * k, c.b * k); }
  }
  const m = new THREE.BufferGeometry();
  [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]].forEach(([n, a, s]) => m.setAttribute(n, new THREE.Float32BufferAttribute(a, s)));
  return m;
}
function lumpy(geo, amt, R) {   // rough up a shape so no two faces look machined
  const p = geo.attributes.position, seen = {};
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(2) + p.getY(i).toFixed(2) + p.getZ(i).toFixed(2), f = seen[k] || (seen[k] = 1 + (R() - .5) * amt);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  geo.computeVertexNormals(); return geo;
}
function scatter(geo, mat, list, tint) {
  if (!list.length) return;
  const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach(([x, z, sc, rot, y = 0], i) => {
    m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, rot), new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, m);
    if (tint) im.setColorAt(i, c.setScalar(.8 + ((i * 37) % 11) / 30));
  });
  WGRP.add(im); return im;
}
function buildScenery(tw, N) {
  const id = TRACK.def.id, night = TRACK.def.theme.sky === 'night', R = mulberry32(tw.seed || 4242);
  const desert = id.includes('dune'), forest = id.includes('alpine'), B = TRACK.bounds;
  const clear = (x, z, r) => { for (let i = 0; i < N; i += 4) { const dx = TRACK.cx[i] - x, dz = TRACK.cz[i] - z; if (dx * dx + dz * dz < r * r) return false; } return true; };
  const place = (count, pad, r, min, span) => {
    const out = [];
    for (let t = 0; out.length < count && t < count * 30; t++) {
      const x = lerp(B.x0 - pad, B.x1 + pad, R()), z = lerp(B.z0 - pad, B.z1 + pad, R());
      if (clear(x, z, r) && !out.some(p => Math.abs(p[0] - x) < 5 && Math.abs(p[1] - z) < 5)) out.push([x, z, min + R() * span, R() * TAU]);
    }
    return out;
  };
  const leafTex = noiseTex('#d8d8d8', ['#ffffff', '#a8a8a8', '#8a8a8a', '#f0f0f0']);
  const plant = new THREE.MeshLambertMaterial({ vertexColors: true, map: leafTex, side: THREE.DoubleSide });
  const leaf = new THREE.Color(tw.leaf), shade = k => leaf.clone().multiplyScalar(k).getHex(), at = (g, x, y, z) => g.translate(x, y, z);
  const trunk = h => [at(new THREE.CylinderGeometry(.18, .38, h, 7), 0, h / 2, 0), tw.trunk];
  const pine = mergeParts([trunk(2.4), ...[[2.4, 3, 2.9, .8], [1.95, 2.6, 4.3, .95], [1.45, 2.3, 5.7, 1.1], [.9, 1.9, 7, 1.25]].map(([r, h, y, k]) => [at(lumpy(new THREE.ConeGeometry(r, h, 11, 2), .3, R), 0, y, 0), shade(k)])]);
  const oak = mergeParts([trunk(3.2), ...[[0, 4.6, 0, 2.1, 1], [1.4, 3.9, .3, 1.4, .82], [-1.3, 4.1, -.4, 1.5, .9], [.2, 5.9, .2, 1.4, 1.2], [-.3, 4, 1.3, 1.2, 1.05]].map(([x, y, z, r, k]) => [at(lumpy(new THREE.IcosahedronGeometry(r, 1), .35, R), x, y, z), shade(k)])]);
  const fronds = Array.from({ length: 14 }, (_, i) => {
    const g = new THREE.PlaneGeometry(1.9, 3.6, 2, 6), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const t = (p.getY(v) + 1.8) / 3.6; p.setXYZ(v, p.getX(v) * (1 - t * .8), t * (1.3 + (v % 3) * .2) - t * t * 2.3, t * 3.6); }
    g.computeVertexNormals(); g.rotateY(i / 14 * TAU); return [at(g, 0, 6.3, 0), shade(i % 2 ? 1.15 : .9)];
  });
  const palm = mergeParts([...Array.from({ length: 7 }, (_, i) => [at(new THREE.CylinderGeometry(.2, .3, 1, 8), Math.sin(i * .35) * .15, i * .9 + .45, 0), i % 2 ? tw.trunk : 0x8a6a42]), ...fronds]);
  const bush = mergeParts([[0, .5, 0, .8], [.7, .35, .2, .55], [-.6, .4, -.2, .6]].map(([x, y, z, r], i) => [at(lumpy(new THREE.IcosahedronGeometry(r, 1), .4, R), x, y, z), shade(.85 + i * .15)]));
  const trees = place(tw.count, 130, 30, tw.min, tw.span);
  if (desert) scatter(palm, plant, trees, true);
  else { const cut = forest ? .85 : .45; scatter(pine, plant, trees.filter((_, i) => (i % 20) / 20 < cut), true); scatter(oak, plant, trees.filter((_, i) => (i % 20) / 20 >= cut), true); }
  scatter(bush, plant, place(220, 60, 19, .7, .9), true);
  // rocks
  const stone = new THREE.MeshLambertMaterial({ map: noiseTex(desert ? '#b08a5c' : '#82868c', ['#6a5a48', '#c9b9a0', '#55585e', '#a7abb0'], 128, 11) });
  scatter(lumpy(new THREE.DodecahedronGeometry(1, 1), .5, R), stone, place(desert || forest ? 110 : 40, 90, 20, .4, 1.5), true);
  // hills or mountains on the horizon
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, rad = Math.max(B.x1 - B.x0, B.z1 - B.z0) / 2 + 420;
  const ridge = Array.from({ length: 34 }, (_, i) => { const a = i / 34 * TAU, r = rad + R() * 120; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, .7 + R() * .8, R() * TAU, -4]; });
  const hill = forest ? [[at(lumpy(new THREE.ConeGeometry(120, 130, 14, 5), .22, R), 0, 65, 0), 0x56657a], [at(new THREE.ConeGeometry(34, 37, 14), 0, 114, 0), 0xf2f6fb]]
    : [[at(lumpy(new THREE.SphereGeometry(110, 18, 10, 0, TAU, 0, Math.PI / 2), .18, R).scale(1, desert ? .28 : .45, 1), 0, 0, 0), desert ? 0xc99a62 : night ? 0x1c2a3a : 0x4f7d4a]];
  scatter(mergeParts(hill), new THREE.MeshLambertMaterial({ vertexColors: true, map: leafTex }), ridge, true);
  // city blocks with lit windows on the night street circuit
  if (night) {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const x = cv.getContext('2d'); x.fillStyle = '#171c2c'; x.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 124; y += 9) for (let u = 4; u < 60; u += 10) { x.fillStyle = R() < .45 ? (R() < .7 ? '#ffd989' : '#8fd8ff') : '#252d44'; x.fillRect(u, y, 6, 5); }
    const t = new THREE.CanvasTexture(cv); ENV.ownedTex.push(t);
    scatter(new THREE.BoxGeometry(14, 34, 14).translate(0, 17, 0), new THREE.MeshBasicMaterial({ map: t }), place(46, 160, 55, .6, 1.2));
  }
  // floodlight towers with glowing heads and pools of light
  const posts = [], p = {}, q = {};
  for (let s = 380, i = 0; s < TRACK.L - 30; s += 46, i++) {
    TRACK.place(s, i % 2 ? 19 : -19, p); TRACK.place(s, 0, q);
    if (clear(p.x, p.z, 16)) posts.push([p.x, p.z, 1, Math.atan2(q.x - p.x, q.z - p.z)]);
  }
  const at2 = (g, y, z) => g.translate(0, y, z);
  const mast = mergeParts([[at2(new THREE.CylinderGeometry(.14, .3, 11, 8), 5.5, 0), 0x8d97a6], [at2(new THREE.BoxGeometry(2.4, .8, .35), 11.2, .15), 0x2a2f3c], [at2(new THREE.BoxGeometry(.9, .25, .9), .12, 0), 0x6b7280]]);
  scatter(mast, new THREE.MeshLambertMaterial({ vertexColors: true }), posts);
  scatter(at2(new THREE.PlaneGeometry(2.1, .55), 11.2, .34), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), posts);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const glow = new THREE.CanvasTexture(cv); ENV.ownedTex.push(glow);
  const add = op => new THREE.MeshBasicMaterial({ map: glow, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  scatter(at2(new THREE.PlaneGeometry(6, 4), 11.2, .42), add(night ? .9 : .3), posts);
  if (night) scatter(at2(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), .09, 10), add(.3), posts);
}

function buildWorld() {
  disposeWorld();
  ENV.ownedTex = [];
  const theme = TRACK.def.theme, tw = theme.trees;
  WGRP = new THREE.Group(); scene.add(WGRP);
  // ground
  const groundTex = makeGroundTex(theme.ground); groundTex.repeat.set(220, 220); ENV.ownedTex.push(groundTex);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), new THREE.MeshLambertMaterial({ map: groundTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; WGRP.add(ground);

  // road
  addRibbon(0, TRACK.L, { dL: HALF_W, dR: -HALF_W, yL: 0, yR: 0, vPerM: 1 / 12, step: 1.5 }, new THREE.MeshLambertMaterial({ map: TEX.asphalt }), 0);
  // rubbered racing line
  addRibbon(0, TRACK.L, { dL: s => TRACK.lineAt(s) + 1.7, dR: s => TRACK.lineAt(s) - 1.7, yL: 0.022, yR: 0.022, vPerM: 1 / 9, step: 1.5 },
    new THREE.MeshBasicMaterial({ map: TEX.rubber, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: .95 }), 1);

  // kerbs (runs from kerbL / kerbR arrays)
  const N = TRACK.N, ds = TRACK.ds;
  function buildKerb(arr, side) {
    let z0 = 0; while (z0 < N && arr[z0] > 0.01) z0++;
    let run = null; const runs = [];
    for (let j = z0; j <= z0 + N; j++) {
      const on = arr[j % N] > 0.015;
      if (on) { if (!run) run = { a: j, b: j }; else run.b = j; }
      else if (run) { runs.push(run); run = null; }
    }
    const pos = [], uv = [], idx = []; let vb = 0;
    const tmp = {};
    for (const r of runs) {
      const a = r.a - 1, b = r.b + 1, n = b - a + 1;
      for (let j = a; j <= b; j++) {
        const jj = mod(j, N), k = clamp(arr[jj], 0, 1), s = j * ds;
        TRACK.sample(mod(s, TRACK.L), tmp);
        const out = HALF_W + k * KERB_W;
        if (side > 0) { pos.push(tmp.x + tmp.nx * out, .052, tmp.z + tmp.nz * out, tmp.x + tmp.nx * HALF_W, .028, tmp.z + tmp.nz * HALF_W); }
        else { pos.push(tmp.x - tmp.nx * HALF_W, .028, tmp.z - tmp.nz * HALF_W, tmp.x - tmp.nx * out, .052, tmp.z - tmp.nz * out); }
        uv.push(0, s / 2.6, 1, s / 2.6);
      }
      for (let j = 0; j < n - 1; j++) { const p = vb + j * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      vb += n * 2;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    WGRP.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: TEX.kerb })));
  }
  buildKerb(TRACK.kerbL, 1); buildKerb(TRACK.kerbR, -1);

  // start / finish line, grid boxes, skid decals
  addRibbon(START_S - 1.25, START_S + 1.25, { dL: HALF_W, dR: -HALF_W, yL: .03, yR: .03, step: .5 }, new THREE.MeshBasicMaterial({ map: TEX.checker, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 2);
  const gridMat = new THREE.MeshBasicMaterial({ map: TEX.gridBox, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: .92 });
  for (let i = 0; i < GRID_N; i++) { const s = gridSlotS(i), d = gridSlotD(i); addRibbon(s - 1.9, s + 1.9, { dL: d + 1.28, dR: d - 1.28, yL: .028, yR: .028, step: .95 }, gridMat, 2); }
  const skidMat = new THREE.MeshBasicMaterial({ map: TEX.skid, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: .9 });
  const R = mulberry32(777); let placed = 0;
  for (let i = 60; i < N && placed < 22; i += 17) {
    if (Math.abs(TRACK.kappa[i]) > 1 / 130 && Math.abs(TRACK.kappa[(i + 12) % N]) > 1 / 90) {
      const d = (R() * 2 - 1) * 4.2, w = 1.5 + R() * 1.2;
      addRibbon(i * ds, i * ds + 11, { dL: d + w, dR: d - w, yL: .026, yR: .026, step: 1.4 }, skidMat, 2); placed++; i += 30;
    }
  }

  // sponsor boards
  const wallMat = new THREE.MeshBasicMaterial({ map: TEX.sponsor, side: THREE.DoubleSide, color: 0xe8e8e8 });
  // right (outside) wall: reverse uPerM so text reads left-to-right when driving forward
  addRibbon(0, TRACK.L, { dL: M_WALL.R, dR: M_WALL.R, yL: 0, yR: 1.15, wall: true, uPerM: -1 / 25.6, step: 1.8 }, wallMat);
  // left wall: skips pit complex & wide entry slip road
  const pitSlipIn = PIT.in0 - 55; // wide entry slip road starts where the 50m board is
  // left wall: stops cleanly right where the entry slip road tapers off the main road
  addRibbon(PIT.out1 + 12, TRACK.L + pitSlipIn - 2, { dL: M_WALL.L, dR: M_WALL.L, yL: 0, yR: 1.15, wall: true, uPerM: 1 / 25.6, step: 1.8 }, wallMat);

  // ---- pit lane ----
  const pitMat = new THREE.MeshLambertMaterial({ map: TEX.pit, side: THREE.DoubleSide });
  // smooth tapered entry slip road starting flush at the main road edge (HALF_W)
  addRibbon(pitSlipIn, PIT.in0, {
    dL: s => lerp(HALF_W, PIT.maxD, smooth(pitSlipIn, PIT.in0, s)),
    dR: HALF_W - 0.15, yL: .012, yR: .012, vPerM: 1 / 12, step: 1.5
  }, pitMat, 0);
  addRibbon(PIT.in0, PIT.in1, { dL: PIT.maxD, dR: (s, ss, t) => lerp(HALF_W, PIT.wallD, smooth(PIT.in0, PIT.in1, s)), yL: .012, yR: .012, vPerM: 1 / 12, step: 1.5 }, pitMat);
  addRibbon(PIT.in1, PIT.out0, { dL: PIT.maxD, dR: PIT.wallD, yL: .012, yR: .012, vPerM: 1 / 12, step: 1.5 }, pitMat);
  addRibbon(PIT.out0, PIT.out1, { dL: PIT.maxD, dR: (s, ss, t) => lerp(PIT.wallD, HALF_W, smooth(PIT.out0, PIT.out1, s)), yL: .012, yR: .012, vPerM: 1 / 12, step: 1.5 }, pitMat);
  // ---- pit entry advance markings on the tapered slip road ----
  const pitArrowMat = new THREE.MeshBasicMaterial({ map: TEX.pitArrow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: .96 });
  const pitDashMat = new THREE.MeshBasicMaterial({ map: TEX.pitDash, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: .96 });
  const pitInLblTex = TEX.makeRoadLabel('PIT IN', '#111622', '#ffd23f'); ENV.ownedTex.push(pitInLblTex);
  const pitExitLblTex = TEX.makeRoadLabel('PIT EXIT', '#111622', '#25e0ff'); ENV.ownedTex.push(pitExitLblTex);
  // bold dashed lead-in line separating the pit entry slip road from the main racing surface
  addRibbon(pitSlipIn, PIT.in0, {
    dL: HALF_W + 0.35, dR: HALF_W - 0.3,
    yL: .034, yR: .034, vPerM: 1 / 5.5, step: 1.4
  }, pitDashMat, 2);
  // painted yellow chevrons centered cleanly along the tapered entry slip road
  for (const sC of [pitSlipIn + 16, pitSlipIn + 30, pitSlipIn + 44, PIT.in0 - 2]) {
    const outer = lerp(HALF_W, PIT.maxD, smooth(pitSlipIn, PIT.in0, sC));
    const dc = (HALF_W + outer) * 0.5;
    const hw = Math.min(2.0, Math.max(0.8, (outer - HALF_W) * 0.38));
    addRibbon(sC - 5.0, sC + 5.0, { dL: dc + hw, dR: dc - hw, yL: .035, yR: .035, vPerM: 1 / 10, step: 1.5 }, pitArrowMat, 2);
  }
  // PIT IN road labels on the wider part of the slip road
  addRibbon(pitSlipIn + 34, pitSlipIn + 42, { dL: HALF_W + 6.4, dR: HALF_W + 1.8, yL: .036, yR: .036, step: 1.5 },
    new THREE.MeshBasicMaterial({ map: pitInLblTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 3);
  addRibbon(PIT.in0 + 2, PIT.in0 + 10, { dL: HALF_W + 5.2, dR: HALF_W + 0.5, yL: .036, yR: .036, step: 1.5 },
    new THREE.MeshBasicMaterial({ map: pitInLblTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 3);
  // oversized high-visibility double-faced pit marker boards (FrontSide back-to-back so text NEVER mirrors)
  const pitSignPostMat = new THREE.MeshLambertMaterial({ color: 0x222938 });
  for (const [offS, lbl, bg] of [[pitSlipIn, 'PIT 50M', '#d81e2c'], [PIT.in0 - 28, 'PIT 25M', '#ff8a1f'], [PIT.in0 - 4, 'PIT IN →', '#19a84b']]) {
    const sTex = TEX.makeRoadLabel(lbl, bg, '#ffffff'); ENV.ownedTex.push(sTex);
    const sp = TRACK.sample(mod(offS, TRACK.L), {});
    const grp = new THREE.Group();
    const bd = lerp(HALF_W + 2.4, PIT.maxD + 1.2, smooth(pitSlipIn, PIT.in0, offS));
    grp.position.set(sp.x + sp.nx * bd, 0, sp.z + sp.nz * bd);
    grp.rotation.y = sp.yaw;
    const post = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.8, .22), pitSignPostMat); post.position.set(0, 1.4, 0); grp.add(post);
    const fMat = new THREE.MeshBasicMaterial({ map: sTex, side: THREE.FrontSide });
    const brdA = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.65), fMat);
    brdA.position.set(0, 3.05, -0.05); brdA.rotation.y = Math.PI; grp.add(brdA);
    const brdB = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.65), fMat);
    brdB.position.set(0, 3.05, 0.05); grp.add(brdB);
    WGRP.add(grp);
  }
  // ---- bigger pit exit slip road WITH dotted blend marks AFTER PIT.out0 ----
  const slipEnd = PIT.out1 + 70;
  addRibbon(PIT.out1, slipEnd, {
    dL: s => lerp(HALF_W + 5.6, HALF_W, smooth(PIT.out1, slipEnd, s)),
    dR: HALF_W - 0.1, yL: .012, yR: .012, vPerM: 1 / 12, step: 1.5
  }, pitMat, 1);
  // bold dotted white blend line separating slip road from main racing line
  addRibbon(PIT.out0 + 4, slipEnd, {
    dL: s => lerp(PIT.wallD, HALF_W + 0.05, smooth(PIT.out0 + 4, slipEnd, s)) + 0.32,
    dR: s => lerp(PIT.wallD, HALF_W + 0.05, smooth(PIT.out0 + 4, slipEnd, s)) - 0.32,
    yL: .035, yR: .035, vPerM: 1 / 5.5, step: 1.4
  }, pitDashMat, 2);
  // painted PIT EXIT labels along the slip road
  addRibbon(PIT.out0 + 8, PIT.out0 + 16, { dL: HALF_W + 5.2, dR: HALF_W + 0.6, yL: .036, yR: .036, step: 1.5 },
    new THREE.MeshBasicMaterial({ map: pitExitLblTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 3);
  addRibbon(PIT.out1 + 12, PIT.out1 + 20, { dL: HALF_W + 4.4, dR: HALF_W + 0.4, yL: .036, yR: .036, step: 1.5 },
    new THREE.MeshBasicMaterial({ map: pitExitLblTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 3);
  // pit wall (between track and pit lane)
  addRibbon(PIT.in1, PIT.out0, { dL: 14.3, dR: 14.05, yL: .03, yR: .03, step: 1.5 }, new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide }), 2);
  addRibbon(PIT.in1 - 1, PIT.out0 + 1, { dL: PIT.wallD, dR: PIT.wallD, yL: 0.02, yR: 1.02, wall: true, uPerM: 1 / 16, step: 1.5 },
    new THREE.MeshBasicMaterial({ map: TEX.pitwall, side: THREE.DoubleSide }));
  // pit lane outer barrier (low teal wall behind garages line)
  addRibbon(PIT.in0 - 2, PIT.out1 + 2, { dL: PIT.maxD + .15, dR: PIT.maxD + .15, yL: 0, yR: .55, wall: true, uPerM: 1, step: 2 },
    new THREE.MeshBasicMaterial({ color: 0x1d2740, side: THREE.DoubleSide }));
  // garage building
  const gA = PIT.in1 - 4, gB = PIT.out0 + 4;
  addRibbon(gA, gB, { dL: PIT.maxD + .45, dR: PIT.maxD + .45, yL: 0.02, yR: 4.6, wall: true, uPerM: 1 / (gB - gA), step: 1.6, u0: 0 },
    new THREE.MeshBasicMaterial({ map: TEX.garage, side: THREE.DoubleSide, color: 0xf2f2f2 }));
  // roof + red fascia
  addRibbon(gA - 1, gB + 1, { dL: PIT.maxD + .3, dR: PIT.maxD + 8, yL: 4.6, yR: 4.9, step: 2 }, new THREE.MeshLambertMaterial({ color: 0x2a3246, side: THREE.DoubleSide }));
  addRibbon(gA - 1, gB + 1, { dL: PIT.maxD + .3, dR: PIT.maxD + .3, yL: 4.15, yR: 4.6, wall: true, uPerM: .2, step: 2 }, new THREE.MeshBasicMaterial({ color: 0xd81e2c, side: THREE.DoubleSide }));
  // back wall so no see-through from distance
  addRibbon(gA, gB, { dL: PIT.maxD + 8, dR: PIT.maxD + 8, yL: 0, yR: 4.6, wall: true, uPerM: .1, step: 2 }, new THREE.MeshLambertMaterial({ color: 0xcfd6e2, side: THREE.DoubleSide }));

  // pit boxes: one per team, the player's own box uses a livery-coloured texture
  const neutralBox = new THREE.MeshBasicMaterial({ color: 0xdfe6f2, transparent: true, opacity: .22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (let i = 0; i < GRID_N; i++) addRibbon(pitBoxS(i) - 0.95, pitBoxS(i) + 0.95, { dL: PIT.laneD + 2.35, dR: PIT.laneD - 2.35, yL: .032, yR: .032, step: 0.95 }, neutralBox, 2);
  ENV.pitBoxMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

  // ---- start gantry with countdown lights ----
  const gantry = new THREE.Group(); const tg = TRACK.sample(START_S, {});
  gantry.position.set(tg.x, 0, tg.z); gantry.rotation.y = tg.yaw; WGRP.add(gantry);
  const postMat = new THREE.MeshLambertMaterial({ color: 0x2b3242 });
  const postL = PIT.maxD + 1, postR = -(HALF_W + 4);
  for (const px of [postL, postR]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.55, 6.6, .55), postMat); p.position.set(px, 3.3, 0); gantry.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(postL - postR + .6, .9, .7), new THREE.MeshLambertMaterial({ color: 0x1a2030 })); beam.position.set((postL + postR) / 2, 6.55, 0); gantry.add(beam);
  const signC = document.createElement('canvas'); signC.width = 512; signC.height = 80; { const x = signC.getContext('2d'); x.fillStyle = '#d81e2c'; x.fillRect(0, 0, 512, 80); x.fillStyle = '#fff'; x.font = '900 48px "Arial Black", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('F1GPBROWSER', 256, 43); x.fillStyle = '#ffd23f'; x.fillRect(0, 72, 512, 8); }
  const signTex = new THREE.CanvasTexture(signC); ENV.ownedTex.push(signTex);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.15), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(0, 7.55, -.36); sign.rotation.y = Math.PI; gantry.add(sign);
  const sign2 = sign.clone(); sign2.position.z = .36; sign2.rotation.y = 0; gantry.add(sign2);
  ENV.lamps = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x1c1f28 });
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(.33, 18), mat); lamp.position.set(-2.8 + i * 1.4, 6.55, -.37); lamp.rotation.y = Math.PI; gantry.add(lamp);
    const housing = new THREE.Mesh(new THREE.CircleGeometry(.42, 18), new THREE.MeshBasicMaterial({ color: 0x07090e })); housing.position.set(-2.8 + i * 1.4, 6.55, -.355); housing.rotation.y = Math.PI; gantry.add(housing);
    const mat2 = mat.clone(); const lamp2 = new THREE.Mesh(new THREE.CircleGeometry(.33, 18), mat2); lamp2.position.set(-2.8 + i * 1.4, 6.55, .37); gantry.add(lamp2);
    ENV.lamps.push([mat, mat2]);
  }

  // ---- grandstand along the main straight (right side) ----
  const sA = 20, sB = 315, gd = -(HALF_W + 8.0);
  addRibbon(sA, sB, { dL: gd, dR: gd, yL: .6, yR: 7.4, wall: true, uPerM: 1 / 34, step: 2 }, new THREE.MeshBasicMaterial({ map: TEX.crowd, side: THREE.DoubleSide, color: 0xe6e9f2 }));
  addRibbon(sA, sB, { dL: gd, dR: gd - 9, yL: 7.5, yR: 10.6, step: 2 }, new THREE.MeshLambertMaterial({ color: 0xc9d2e2, side: THREE.DoubleSide }));
  addRibbon(sA, sB, { dL: gd + .1, dR: gd + .1, yL: 7.05, yR: 7.65, wall: true, uPerM: 1 / 8, step: 2 }, new THREE.MeshBasicMaterial({ color: 0x1b2233, side: THREE.DoubleSide }));
  addRibbon(sA, sB, { dL: gd - 9, dR: gd - 9, yL: 0, yR: 10.6, wall: true, uPerM: .1, step: 2 }, new THREE.MeshLambertMaterial({ color: 0x9aa6bd, side: THREE.DoubleSide }));
  // concrete base wall under crowd (right side: reverse uPerM so sponsor text isn't mirrored)
  addRibbon(sA, sB, { dL: gd + .12, dR: gd + .12, yL: 0, yR: .62, wall: true, uPerM: -1 / 25.6, step: 2 }, new THREE.MeshBasicMaterial({ map: TEX.sponsor, side: THREE.DoubleSide, color: 0xd8d8d8 }));

  buildScenery(tw, N);
}
function gridSlotS(i) { return START_S - 9 - i * 8.2; }
function gridSlotD(i) { return (i % 2 === 0) ? 2.5 : -2.5; }

// build a circuit + its atmosphere + world + minimap, and point the camera at the new grid
function loadTrack(idx) {
  idx = clamp(idx | 0, 0, TRACK_DEFS.length - 1);
  TRACK_IDX = idx;
  const def = TRACK_DEFS[idx];
  TRACK = buildTrack(def);
  applyTheme(def.theme);
  buildWorld();
  resetSkidMarks();
  clearDebris();
  initMinimap();
  resetCamera();
  return TRACK;
}

/* ============================ 6. TEAMS / SAVE / UPGRADES ============== */
const TEAMS = [
  { id: 'rossa', name: 'ROSSA CORSE', short: 'ROS', num: 16, col: 0xd81e2c, col2: 0xffd23f, accent: 0xffffff, css: '#e8303a' },
  { id: 'azzurro', name: 'AZZURRO GP', short: 'AZZ', num: 44, col: 0x1f5fe0, col2: 0xffffff, accent: 0x25e0ff, css: '#3a78ff' },
  { id: 'papaya', name: 'PAPAYA RACING', short: 'PAP', num: 4, col: 0xff7a00, col2: 0x14161c, accent: 0x25e0ff, css: '#ff8a1f' },
  { id: 'verde', name: 'VERDE MOTORI', short: 'VER', num: 14, col: 0x11a04e, col2: 0xd4ff3f, accent: 0xffffff, css: '#22c063' },
  { id: 'argent', name: 'ARGENT WORKS', short: 'ARG', num: 63, col: 0xc4ccd8, col2: 0x0f1319, accent: 0x25e0ff, css: '#c4ccd8' },
  { id: 'rosa', name: 'ROSA ENERGY', short: 'ROS', num: 31, col: 0xff4fa3, col2: 0x00a6e0, accent: 0xffffff, css: '#ff62b0' },
  { id: 'bianco', name: 'BIANCO CORSE', short: 'BIA', num: 23, col: 0xf2f2f2, col2: 0xd81e2c, accent: 0x14161c, css: '#f2f2f2' },
  { id: 'oro', name: 'ORO SPEED', short: 'ORO', num: 10, col: 0xffc400, col2: 0x14101f, accent: 0xff5a1f, css: '#ffc400' }
];
const DRIVERS = ['L. MAREK', 'A. SOREN', 'K. TANAKA', 'D. RIVERA', 'M. VOSS', 'J. OKORO', 'E. LAURENT', 'T. BRUNO'];
const AI_SKILL = [1.032, 1.020, 1.008, 0.996, 0.985, 0.974, 0.962];
const TYRE_COLS = [
  ['Soft Red', 0xe0242f], ['Medium Yellow', 0xffd23f], ['Hard White', 0xf2f4f8],
  ['Inter Green', 0x19c864], ['Wet Blue', 0x1e88ff], ['Hyper Pink', 0xff4fa3],
  ['Violet', 0x9b51e0], ['Cyan', 0x25e0ff]
];

const UPGRADES = {
  engine: {
    name: 'ENGINE', ico: '⚙', max: 5, costs: [120, 220, 380, 600, 900], accent: '#ff5a64',
    fx: l => 'TOP SPEED ' + Math.round((86 + 1.15 * l) * 3.6) + ' KM/H · ACCEL +' + (l * 4) + '%',
    nxt: '+4 KM/H TOP SPEED · +4% ACCELERATION'
  },
  nitro: {
    name: 'NITRO', ico: '⚡', max: 5, costs: [100, 190, 330, 520, 800], accent: '#25e0ff',
    fx: l => 'BOOST TIME ' + (2.4 + 0.45 * l).toFixed(2) + 's · POWER +' + (l * 6) + '%',
    nxt: '+0.45s BOOST DURATION · +6% BOOST POWER'
  },
  grip: {
    name: 'GRIP', ico: '◎', max: 5, costs: [110, 200, 350, 560, 850], accent: '#ffd23f',
    fx: l => 'CORNERING GRIP +' + (l * 3.5).toFixed(1) + '% · TYRE WEAR -' + (l * 8) + '%',
    nxt: '+3.5% CORNERING GRIP · -8% TYRE WEAR'
  },
  pit: {
    name: 'PIT CREW', ico: '🔧', max: 5, costs: [90, 170, 300, 480, 720], accent: '#2ee66b',
    fx: l => 'TYRE + FUEL CHANGE ' + (6.0 - 0.8 * l).toFixed(1) + 's',
    nxt: '-0.8s PIT STOP SERVICE TIME'
  }
};
const DEFAULT_SAVE = { coins: 300, up: { engine: 0, nitro: 0, grip: 0, pit: 0 }, livery: 0, laps: 3, track: 0, bestRank: 8, wins: 0, bestLap: 0, races: 0, tyreCol: 0xe0242f, brand: 2, paint: null, helmet: 3 };   // Red Bull, team colour, soft red, Bull Blue
let SAVE = (function () {
  try {
    const raw = localStorage.getItem('pixelgp_f1_save_v1'); if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SAVE));
    const s = JSON.parse(raw), d = JSON.parse(JSON.stringify(DEFAULT_SAVE));
    const out = Object.assign(d, s); out.up = Object.assign(d.up, s.up || {});
    for (const k in UPGRADES) out.up[k] = clamp(out.up[k] | 0, 0, UPGRADES[k].max);
    out.livery = clamp(out.livery | 0, 0, TEAMS.length - 1); out.laps = [3, 5, 7].includes(out.laps | 0) ? out.laps | 0 : 3;
    out.track = clamp(out.track | 0, 0, TRACK_DEFS.length - 1);
    out.coins = Math.max(0, +out.coins || 0); return out;
  } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_SAVE)); }
})();
function saveGame() { try { localStorage.setItem('pixelgp_f1_save_v1', JSON.stringify(SAVE)); } catch (e) { } }
function playerStats() {
  const u = SAVE.up;
  return {
    vmax: 86 + 1.15 * u.engine, accel: 13.4 * (1 + 0.04 * u.engine),
    grip: 1 + 0.035 * u.grip, wearMul: 1 - 0.08 * u.grip,
    boostDur: 2.4 + 0.45 * u.nitro, boostPow: 1.8 + 0.06 * u.nitro,
    pitTime: 6.0 - 0.8 * u.pit
  };
}
const LAP_FACTOR = { 3: 1, 5: 1.4, 7: 1.8 };
const RANK_COINS = [700, 500, 390, 300, 230, 180, 140, 110];
function rankCoins(rank, laps) { return Math.round(RANK_COINS[clamp(rank - 1, 0, 7)] * LAP_FACTOR[laps] / 10) * 10; }
function aiPitLaps(laps, seed) {   // 1 mandatory pit stop mid-race matching the player's tyre/fuel window
  const mid = Math.max(2, Math.round(laps * 0.58));
  return [clamp(mid + (seed % 2 === 0 ? 0 : (laps >= 5 ? -1 : 0)), 2, laps)];
}

/* ============================ 7. AUDIO ================================ */
const AUD = { ac: null, master: null, osc1: null, osc2: null, engGain: null, engFilter: null, noiseSrc: null, noiseFilter: null, noiseGain: null, muted: false, on: false };
function audioInit() {
  if (AUD.ac) { if (AUD.ac.state === 'suspended') AUD.ac.resume().catch(() => { }); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(); AUD.ac = ac;
    const master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); AUD.master = master;
    const filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1500; filt.Q.value = 0.8; filt.connect(master); AUD.engFilter = filt;
    const g = ac.createGain(); g.gain.value = 0; g.connect(filt); AUD.engGain = g;
    const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 80; o1.connect(g); o1.start(); AUD.osc1 = o1;
    const o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = 40; const g2 = ac.createGain(); g2.gain.value = 0.35; o2.connect(g2); g2.connect(g); o2.start(); AUD.osc2 = o2;
    // noise loop for wind / nitro
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const ns = ac.createBufferSource(); ns.buffer = buf; ns.loop = true;
    const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.7;
    const ng = ac.createGain(); ng.gain.value = 0; ns.connect(nf); nf.connect(ng); ng.connect(master); ns.start();
    AUD.noiseSrc = ns; AUD.noiseFilter = nf; AUD.noiseGain = ng;
  } catch (e) { AUD.ac = null; }
}
function sfx(freq, dur, type, vol, slideTo, delay) {
  if (!AUD.ac || AUD.muted) return;
  try {
    const ac = AUD.ac, t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.05, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(AUD.master); o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { }
}
function noiseBurst(dur, vol, freq) {
  if (!AUD.ac || AUD.muted) return;
  try {
    const ac = AUD.ac, len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(); s.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 500;
    const g = ac.createGain(); g.gain.value = vol || 0.2; s.connect(f); f.connect(g); g.connect(AUD.master); s.start();
  } catch (e) { }
}
function audioUpdate(dt, rpmNorm, thr, boost, playing, spd) {
  if (!AUD.ac || !AUD.engGain) return;
  const t = AUD.ac.currentTime, mute = AUD.muted ? 0 : 1;
  const eng = ENGINES[SAVE.engine | 0] || ENGINES[0];
  const f = (62 + rpmNorm * 250 + (boost ? 22 : 0)) * eng[3];
  try {
    AUD.base = AUD.base || [AUD.osc1.type, AUD.osc2.type];
    AUD.osc1.type = eng[2] || AUD.base[0]; AUD.osc2.type = eng[2] || AUD.base[1];
    AUD.osc1.frequency.setTargetAtTime(f, t, 0.03); AUD.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    AUD.engFilter.frequency.setTargetAtTime(700 + rpmNorm * 1800 + (boost ? 350 : 0), t, 0.05);
    AUD.engGain.gain.setTargetAtTime(playing ? mute * (0.035 + 0.085 * thr + (boost ? 0.03 : 0)) : 0, t, 0.05);
    AUD.noiseGain.gain.setTargetAtTime(playing ? mute * (0.012 + 0.055 * clamp((spd - 30) / 70, 0, 1) + (boost ? 0.12 : 0)) : 0, t, 0.08);
    AUD.noiseFilter.frequency.setTargetAtTime(boost ? 1500 : 800, t, 0.1);
  } catch (e) { }
}


/* ============================ 8. RACE STATE / CARS =================== */
const G = {
  state: 'menu', time: 0, raceT: 0, countdown: 0, cdDur: 4.2, laps: 3, finishT: 0, results: null,
  cars: [], player: null, rivals: [], paused: false, msgT: 0, toastT: 0, toastQ: [], finalLapSaid: false,
  goT: 0, finishOrder: []
};
const teamCars = TEAMS.map(t => buildCar(t));
const keys = { left: 0, right: 0, up: 0, down: 0, nitro: 0 };
const touch = { left: 0, right: 0, up: 0, down: 0, nitro: 0 };

function makeCar(team, isPlayer, aiIdx) {
  return {
    team, isPlayer, teamIdx: TEAMS.indexOf(team), name: isPlayer ? (SAVE.name || 'YOU') : DRIVERS[aiIdx], num: team.num, aiIdx: isPlayer ? -1 : aiIdx,
    skill: isPlayer ? 1 : AI_SKILL[aiIdx], mesh: null,
    prog: 0, s: 0, d: 0, v: 0, psi: 0, phi: 0, steer: 0, yaw: 0, yawT: 0, x: 0, z: 0, prevX: 0, prevZ: 0,
    lap: 1, lapStart: 0, lastLap: 0, bestLap: 0, lapTimes: [], finished: false, finishTime: 0,
    tyre: 100, fuel: 100, nitro: 100, boost: false, boostVis: 0, thr: 0, brk: 0, rpm: 0.2, gear: 1,
    inPit: false, pitPhase: 'none', pitTimer: 0, pitServiced: false, pitStops: 0, pitHold: 0,
    aiPitLaps: [], aiPitNext: 0, aiPitMode: 0, aiPitTime: 2.3, aiStopDone: false,
    hitCool: 0, wallHits: 0, offTrack: 0, slide: 0, wheelSpin: 0, roll: 0, pitch: 0, latV: 0, targetD: 0,
    racePos: 1, bumpCd: 0, latAcc: 0, latUse: 0, finishedAt: 0, topSpeed: 0, dustT: 0, smokeAcc: 0, wrongWayT: 0, aiHold: false
  };
}

/* ---- pit crews: realistic articulated F1 mechanics per team box ---- */
let CREWS = [];
const CG = {
  thigh: new THREE.CylinderGeometry(.088, .074, .40, 10),
  shin: new THREE.CylinderGeometry(.072, .058, .38, 10),
  boot: new THREE.BoxGeometry(.11, .08, .22),
  torso: new THREE.CylinderGeometry(.20, .17, .52, 12),
  shoulder: new THREE.SphereGeometry(.095, 10, 8),
  stripe: new THREE.BoxGeometry(.36, .08, .29),
  belt: new THREE.CylinderGeometry(.175, .175, .07, 12),
  armU: new THREE.CylinderGeometry(.065, .055, .28, 9),
  armL: new THREE.CylinderGeometry(.054, .046, .26, 9),
  glove: new THREE.SphereGeometry(.058, 8, 6),
  neck: new THREE.CylinderGeometry(.055, .062, .10, 8),
  helmet: new THREE.SphereGeometry(.165, 14, 10),
  visor: new THREE.BoxGeometry(.22, .085, .12),
  ear: new THREE.CylinderGeometry(.045, .045, .04, 8),
  tyre: new THREE.CylinderGeometry(.32, .32, .26, 16),
  rim: new THREE.CylinderGeometry(.18, .18, .28, 12),
  gun: new THREE.BoxGeometry(.09, .14, .28),
  gunTip: new THREE.CylinderGeometry(.024, .024, .18, 8),
  can: new THREE.CylinderGeometry(.13, .14, .44, 12),
  hose: new THREE.CylinderGeometry(.028, .028, .48, 8),
  jackPole: new THREE.CylinderGeometry(.025, .025, 1.05, 8),
  jackBar: new THREE.CylinderGeometry(.024, .024, .42, 8),
  jackPad: new THREE.BoxGeometry(.34, .045, .22),
  shadow: new THREE.CircleGeometry(.42, 12)
};
CG.ear.rotateZ(Math.PI / 2);
CG.gunTip.rotateX(Math.PI / 2);
CG.tyre.rotateZ(Math.PI / 2);
CG.rim.rotateZ(Math.PI / 2);
CG.jackBar.rotateZ(Math.PI / 2);
CG.shadow.rotateX(-Math.PI / 2);
// [role, work s, work d, waiting s, waiting d] relative to the stopped car
const CREW_POS = [['tyre', 1.7, 1.4, 1.7, 2.8], ['tyre', -1.6, 1.4, -1.6, 2.8], ['tyre', 1.7, -1.4, 2.2, -2.3], ['tyre', -1.6, -1.4, -2.2, -2.3], ['fuel', 0, 1.6, 0, 2.9], ['jack', 3.4, 0, 3.4, 2.8]];
CREW_POS.push(['sign', 3.9, 1.7, 3.9, 3.0]);
function addShed(g, car) {   // open-fronted team pit shed with roof, sign, lights, tyres and tool cart
  const stop = pitBoxS(car.teamIdx) - 1.5, a = TRACK.place(stop, PIT.laneD, {}), x0 = a.x, z0 = a.z, b = TRACK.place(stop + 1, PIT.laneD, {});
  const shed = new THREE.Group(); shed.position.set(x0, 0, z0); shed.rotation.y = Math.atan2(b.x - x0, b.z - z0); g.add(shed);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const team = mat(car.team.col), trim = mat(car.team.col2), steel = mat(0x8d97a6), dark = mat(0x1b1f29), wall = mat(0xd9dee6);
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); shed.add(o); return o; };
  // local x: away from the track, local z: along the lane
  box(5.4, .16, 7.6, dark, 1.2, 4.75, 0); box(5.4, .06, 7.6, team, 1.2, 4.86, 0);
  box(.14, .62, 7.6, team, -1.5, 4.5, 0); box(.16, .09, 7.6, trim, -1.51, 4.15, 0);
  for (const z of [-3.65, 3.65]) box(.18, 4.7, .18, steel, 3.75, 2.35, z);
  box(.12, 3.2, 7.4, wall, 3.85, 1.6, 0); box(.14, .5, 7.4, team, 3.8, 2.5, 0);
  for (const z of [-2, 2]) box(2.6, .05, .22, glow, .6, 4.64, z);
  box(3.2, .09, .12, steel, .2, 3.85, 0); for (const z of [-1.3, 1.3]) box(.03, 1.3, .03, dark, -1.2, 3.2, z);
  const tyre = new THREE.CylinderGeometry(.36, .36, .28, 16);
  [-3, -2.15, 2.15, 3].forEach((z, i) => { for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(tyre, dark); t.position.set(3.3, .15 + k * .3, z); shed.add(t); } box(.74, .06, .74, i % 2 ? trim : team, 3.3, .98, z); });
  box(.6, .85, 1.3, team, 3.35, .43, 0); box(.64, .06, 1.34, steel, 3.35, .89, 0); box(.08, .5, .8, dark, 3.7, 1.75, 0);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64;
  const c = cv.getContext('2d'); c.fillStyle = '#0d111a'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#fff'; c.font = 'italic 900 42px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(car.team.name + '  ' + car.team.num, 256, 34, 490);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, .52), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }));
  sign.position.set(-1.6, 4.5, 0); sign.rotation.y = -Math.PI / 2; shed.add(sign);
}
function buildCrews() {
  CREWS.forEach(k => scene.remove(k.g));
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x151820 });
  const visorMat = new THREE.MeshPhongMaterial({ color: 0x0a0d14, shininess: 90, specular: 0x80a0ff });
  const metalMat = new THREE.MeshPhongMaterial({ color: 0x9aa4b4, shininess: 70, specular: 0xffffff });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xd81e2c });
  const shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });
  CREWS = G.cars.map(car => {
    const g = new THREE.Group();
    const suit = new THREE.MeshLambertMaterial({ color: car.team.col });
    const trim = new THREE.MeshLambertMaterial({ color: car.team.col2 });
    const lid = new THREE.MeshPhongMaterial({ color: car.team.col2, shininess: 65, specular: 0x777777 });
    const men = CREW_POS.map((p, idx) => {
      const m = new THREE.Group();
      const add = (parent, geo, mat, x, y, z, rx, ry, rz) => {
        const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z);
        if (rx) o.rotation.x = rx; if (ry) o.rotation.y = ry; if (rz) o.rotation.z = rz;
        parent.add(o); return o;
      };
      // soft ground shadow
      add(m, CG.shadow, shMat, 0, 0.025, 0);
      // articulated legs (hips down)
      const legs = [];
      for (const side of [-1, 1]) {
        const leg = new THREE.Group(); leg.position.set(side * 0.115, 0.72, 0);
        add(leg, CG.thigh, darkMat, 0, -0.18, 0);
        add(leg, CG.shin, darkMat, 0, -0.49, 0.02);
        add(leg, CG.boot, darkMat, 0, -0.68, 0.06);
        m.add(leg); legs.push(leg);
      }
      // upper body pivot (for leaning / crouching animation)
      const upper = new THREE.Group(); upper.position.set(0, 0.72, 0); m.add(upper);
      add(upper, CG.belt, darkMat, 0, 0.03, 0);
      add(upper, CG.torso, suit, 0, 0.30, 0, 0, 0, 0).scale.set(1.12, 1, 0.76);
      add(upper, CG.stripe, trim, 0, 0.39, 0);
      add(upper, CG.shoulder, suit, -0.23, 0.52, 0);
      add(upper, CG.shoulder, suit, 0.23, 0.52, 0);
      // neck + sculpted helmet with visor & ear comms
      add(upper, CG.neck, darkMat, 0, 0.58, 0);
      const head = new THREE.Group(); head.position.set(0, 0.75, 0.02); upper.add(head);
      add(head, CG.helmet, lid, 0, 0, 0).scale.set(1, 1.02, 1.12);
      add(head, CG.visor, visorMat, 0, 0.015, 0.125);
      add(head, CG.ear, darkMat, -0.165, -0.02, 0);
      add(head, CG.ear, darkMat, 0.165, -0.02, 0);
      // face under a raised visor, rounded chest and hips, knee pads
      const skin = new THREE.MeshLambertMaterial({ color: [0xf1c27d, 0xc68642, 0x8d5524, 0xe0ac69][idx % 4] });
      add(head, new THREE.SphereGeometry(.125, 14, 10), skin, 0, -.035, .085).scale.set(1, 1.05, .75);
      for (const x of [-.042, .042]) add(head, new THREE.SphereGeometry(.016, 6, 6), darkMat, x, -.015, .182);
      add(head, new THREE.BoxGeometry(.05, .012, .01), darkMat, 0, -.085, .176);
      add(upper, new THREE.SphereGeometry(.21, 14, 10), suit, 0, .42, 0).scale.set(1.15, .85, .75);
      add(upper, new THREE.SphereGeometry(.17, 12, 8), darkMat, 0, .04, 0).scale.set(1.1, .7, .85);
      add(upper, new THREE.BoxGeometry(.1, .08, .01), new THREE.MeshBasicMaterial({ color: 0xffffff }), .09, .43, .162);
      legs.forEach(l => add(l, new THREE.SphereGeometry(.085, 8, 6), trim, 0, -.35, .045));
      // articulated arms
      const armL = new THREE.Group(); armL.position.set(-0.24, 0.50, 0.02);
      add(armL, CG.armU, suit, 0, -0.11, 0.06, -0.55);
      add(armL, CG.armL, suit, 0, -0.20, 0.20, -1.25);
      add(armL, CG.glove, darkMat, 0, -0.21, 0.34);
      upper.add(armL);
      const armR = new THREE.Group(); armR.position.set(0.24, 0.50, 0.02);
      add(armR, CG.armU, suit, 0, -0.11, 0.06, -0.55);
      add(armR, CG.armL, suit, 0, -0.20, 0.20, -1.25);
      add(armR, CG.glove, darkMat, 0, -0.21, 0.34);
      upper.add(armR);
      // role-specific gear
      let tool = null;
      if (p[0] === 'tyre') {
        if (idx % 2 === 0) {
          tool = new THREE.Group(); tool.position.set(0, 0.26, 0.44);
          add(tool, CG.tyre, darkMat, 0, 0, 0);
          add(tool, CG.rim, metalMat, 0, 0, 0);
          upper.add(tool);
        } else {
          tool = new THREE.Group(); tool.position.set(0.18, 0.26, 0.36);
          add(tool, CG.gun, metalMat, 0, 0, 0);
          add(tool, CG.gunTip, darkMat, 0, 0.02, 0.18);
          upper.add(tool);
        }
      } else if (p[0] === 'fuel') {
        tool = new THREE.Group(); tool.position.set(0, 0.28, 0.34);
        add(tool, CG.can, redMat, 0, 0, 0);
        add(tool, CG.hose, darkMat, 0, 0.14, 0.22, 1.15);
        upper.add(tool);
      } else if (p[0] === 'jack') {
        tool = new THREE.Group(); tool.position.set(0, -0.15, 0.38);
        add(tool, CG.jackPole, metalMat, 0, 0.24, 0, 0.55);
        add(tool, CG.jackBar, darkMat, 0, 0.65, -0.28);
        add(tool, CG.jackPad, redMat, 0, -0.45, 0.40);
        upper.add(tool);
      }
      if (p[0] === 'sign') {
        tool = new THREE.Group(); tool.position.set(.24, .5, .34);
        add(tool, new THREE.CylinderGeometry(.025, .025, 1.5, 8), metalMat, 0, .45, 0);
        const board = new THREE.MeshBasicMaterial({ color: 0xe0242f });
        add(tool, new THREE.CylinderGeometry(.3, .3, .05, 20), board, 0, 1.3, 0, Math.PI / 2);
        tool.userData.board = board; upper.add(tool);
      }
      m.userData = { upper, legs, armL, armR, tool };
      g.add(m); return m;
    });
    addShed(g, car);
    g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
    scene.add(g);
    return { g, men, car, k: 0, t: 0 };
  });
  updateCrews(0);
}
function updateCrews(dt) {
  const a = {}, b = {};
  for (const k of CREWS) {
    const c = k.car, stop = pitBoxS(c.teamIdx) - 1.5, near = Math.abs(stop - c.s) < 16;
    const work = c.isPlayer ? c.inPit && c.pitPhase === 'service' : c.aiPitMode === 2 && !c.aiStopDone && c.v < 1 && near;
    const coming = near && (c.isPlayer ? c.inPit && c.pitPhase === 'toBox' : c.aiPitMode === 2 && !c.aiStopDone);
    k.k = clamp(k.k + (work || coming ? dt : -dt) * 2.6, 0, 1); k.t += dt;
    TRACK.place(stop, PIT.laneD, b);
    const sign = k.men[k.men.length - 1].userData.tool;
    if (sign && sign.userData.board) sign.userData.board.color.setHex(work || coming ? 0xe0242f : 0x1fbf55);   // red: hold, green: go
    k.men.forEach((m, i) => {
      const p = CREW_POS[i], ud = m.userData;
      TRACK.place(stop + lerp(p[3], p[1], k.k), PIT.laneD + lerp(p[4], p[2], k.k), a);
      m.position.set(a.x, 0, a.z); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      const bob = work ? Math.sin(k.t * 16 + i * 1.9) : 0;
      const move = k.k > 0.05 && k.k < 0.95;
      // crouch and lean forward during pit service instead of squashing
      if (ud && ud.upper) {
        ud.upper.position.y = work ? 0.56 + bob * 0.025 : 0.72;
        ud.upper.rotation.x = work ? (0.48 + bob * 0.06) : (move ? 0.14 : 0);
        const armSwing = work ? Math.sin(k.t * 22 + i) * 0.18 : 0;
        ud.armL.rotation.x = work ? -0.35 + armSwing : (move ? Math.sin(k.t * 10 + i) * 0.25 : 0);
        ud.armR.rotation.x = work ? -0.35 - armSwing : (move ? -Math.sin(k.t * 10 + i) * 0.25 : 0);
        ud.legs[0].rotation.x = move ? Math.sin(k.t * 12 + i) * 0.35 : (work ? -0.35 : 0);
        ud.legs[1].rotation.x = move ? -Math.sin(k.t * 12 + i) * 0.35 : (work ? 0.2 : 0);
      }
    });
    if (work) { c.mesh.position.y = .14; c.jacked = true; } else if (c.jacked) { c.mesh.position.y = 0; c.jacked = false; }
  }
}

const PAINTS = [['Team', null], ['Red', 0xd81e2c], ['Orange', 0xff7a00], ['Yellow', 0xffd000], ['Green', 0x11a04e], ['Cyan', 0x00bcd4], ['Blue', 0x1f4fd8], ['Purple', 0x7b3fe4], ['Pink', 0xff4fa3], ['White', 0xf2f2f2], ['Black', 0x16181d]];
const paintedCars = {};
const BRANDS = [['FERRARI', 'FER', 16, 0xdc0000, 0xffffff], ['MERCEDES', 'MER', 63, 0xb9c2c9, 0x00d2be], ['RED BULL', 'RBR', 1, 0x1e2a5a, 0xdc1f26], ['McLAREN', 'MCL', 4, 0xff8000, 0x14161c],
['ASTON MARTIN', 'AMR', 14, 0x00665e, 0xcedc00], ['ALPINE', 'ALP', 10, 0x0090ff, 0xff66c4], ['WILLIAMS', 'WIL', 23, 0x0a3fbf, 0xffffff], ['RACING BULLS', 'RB', 30, 0xf4f4f4, 0x1f4fd8],
['HAAS', 'HAA', 31, 0xe8e8e8, 0xc8102e], ['AUDI', 'AUD', 5, 0x8a8f96, 0xff2d00], ['CADILLAC', 'CAD', 11, 0x17181c, 0xf2f2f2]]
  .map(b => ({ id: b[1], name: b[0], short: b[1], num: b[2], col: b[3], col2: b[4], accent: 0xffffff, css: '#' + b[3].toString(16).padStart(6, '0') }));
function carFor(t) { const k = t.id + '_' + t.col + '_' + t.num; return paintedCars[k] || (paintedCars[k] = buildCar(t)); }
function setupCars() {
  const livery = SAVE.livery, laps = SAVE.laps;
  G.laps = laps; G.finishOrder = []; G.results = null; G.finalLapSaid = false; G.msgT = 0; G.toastT = 0; G.toastQ = [];
  // detach any cars / flames from a previous race
  for (const old of G.cars) {
    const m = old.mesh; if (!m) continue;
    if (m.userData.flame) { m.remove(m.userData.flame); m.userData.flame = null; }
    if (m.parent) m.parent.remove(m);
  }
  const paint = SAVE.paint ?? null, brand = BRANDS[SAVE.brand] ? SAVE.brand : 0;
  const base = brand === null ? TEAMS[livery] : BRANDS[brand];
  const myTeam = Object.assign({}, base, { num: SAVE.num || base.num }, paint === null ? {} : { col: paint, css: hex(paint) });
  const player = makeCar(myTeam, true, 0); player.teamIdx = livery;
  player.mesh = brand === null && paint === null ? teamCars[livery] : carFor(myTeam); pscene.add(player.mesh);
  setCarTyreColor(player.mesh, SAVE.tyreCol != null ? SAVE.tyreCol : 0xe0242f);
  setCarNamePlate(player.mesh, SAVE.name || 'YOU', myTeam);
  const fl = makeFlame(); player.mesh.add(fl); player.mesh.userData.flame = fl;
  const rivals = [];
  for (let t = 0; t < TEAMS.length; t++) {
    if (t === livery) continue;
    const aiIdx = rivals.length, team = brand === null ? TEAMS[t] : BRANDS[(brand + 1 + aiIdx) % BRANDS.length];
    const c = makeCar(team, false, aiIdx); c.teamIdx = t;
    c.mesh = brand === null ? teamCars[t] : carFor(team); scene.add(c.mesh);
    setCarTyreColor(c.mesh, TYRE_COLS[aiIdx % 3][1]);
    setCarNamePlate(c.mesh, c.name, team);
    c.aiPitLaps = aiPitLaps(laps, aiIdx + livery); c.aiPitTime = 3.2 + (aiIdx % 3) * 0.3;
    rivals.push(c);
  }
  resetSkidMarks();
  clearDebris();
  G.cars = [...rivals, player]; G.rivals = rivals; G.player = player;
  rivals.forEach((c, i) => placeOnGrid(c, i));
  placeOnGrid(player, 7);
  player.s = gridSlotS(7); player.d = gridSlotD(7); player.tyre = 100; player.fuel = 100; player.nitro = 100; player.psi = 0; player.phi = 0; player.steer = 0; player.steerN = 0; player.v = 0; player.topSpeed = 0;
  G.raceT = 0; G.finishT = 0; G.goT = 0; G.shake = 0; G.flash = 0; G.countdown = 0; G.cdStage = -1; G.lampsOn = 0; G.tyreHint = false; G.fuelHint = false;
  G.timeScale = 1; G.playerRespawn = 0;
  applyPitBox(livery);
  buildCrews();
  const hl = $('hLaps'); if (hl) hl.textContent = '/' + laps;
}
function placeOnGrid(c, slot) {
  const s = gridSlotS(slot), d = gridSlotD(slot);
  c.prog = s - START_S; c.s = s; c.d = d; c.lap = 1; c.finished = false; c.finishTime = 0; c.finishedAt = 0;
  c.driftA = 0; c.pitDone = false; c.inPit = false; c.pitPhase = 'none'; c.pitTimer = 0; c.pitServiced = false; c.aiPitMode = 0; c.aiPitNext = 0; c.aiStopDone = false; c.aiPitHold = 0;
  c.tyre = 100; c.fuel = 100; c.nitro = 100; c.boost = false; c.boostVis = 0; c.wallHits = 0; c.pitStops = 0; c.lastLap = 0; c.bestLap = 0; c.lapTimes = []; c.lapStart = 0;
  c.frontWingHp = 100; c.rearWingHp = 100;
  if (c.mesh) setCarDamageVis(c.mesh, 100, 100);
  c.v = 0; c.latV = 0; c.steer = 0; c.steerN = 0; c.psi = 0; c.phi = 0; c.lap = 1; c.bumpCd = 0; c.aiHold = false; c.smokeAcc = 0; c.dustT = 0; c.latUse = 0;
  c.yawT = TRACK.sample(mod(s, TRACK.L), {}).yaw;
  const p = TRACK.place(s, d, {}); c.x = p.x; c.z = p.z; c.prevX = p.x; c.prevZ = p.z; c.yaw = c.yawT;
  c.mesh.position.set(p.x, 0, p.z); c.mesh.rotation.set(0, c.yawT, 0);
  c.targetD = d;
}
function applyPitBox(livery) {
  const t = TEAMS[livery], c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 256);
  x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 7; x.strokeRect(10, 14, 108, 228);
  x.strokeStyle = hex(t.col); x.lineWidth = 12; x.strokeRect(24, 30, 80, 196);
  x.fillStyle = hex(t.col); x.globalAlpha = .28; x.fillRect(24, 30, 80, 196); x.globalAlpha = 1;
  x.fillStyle = '#fff'; x.font = '900 44px "Arial Black", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(t.num), 64, 128);
  x.font = '900 17px Arial'; x.fillText('PIT BOX', 64, 66);
  if (ENV.pitBoxTex) ENV.pitBoxTex.dispose();
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; ENV.pitBoxTex = tex; ENV.pitBoxMat.map = tex; ENV.pitBoxMat.needsUpdate = true;
  // highlighted player box marking, placed at this livery's own box
  if (ENV.playerBoxMesh) { if (ENV.playerBoxMesh.parent) ENV.playerBoxMesh.parent.remove(ENV.playerBoxMesh); ENV.playerBoxMesh.geometry.dispose(); }
  ENV.playerBoxMesh = addRibbon(pitBoxS(livery) - 0.95, pitBoxS(livery) + 0.95, { dL: PIT.laneD + 2.45, dR: PIT.laneD - 2.45, yL: .04, yR: .04, step: 0.95 }, ENV.pitBoxMat, 3);
}

/* --------------------------- AI DRIVER ------------------------------- */
const _tp = {};
function aiUpdate(c, dt) {
  const L = TRACK.L, s = c.s, P = G.player;
  if (c.finished) { c.v = Math.max(0, c.v - 5 * dt); c.prog += c.v * dt; c.s = mod(c.prog + START_S, L); c.thr = 0; c.brk = 0.4; c.latV = 0; return; }
  // ---- pit strategy trigger ----
  if (c.aiPitMode === 0 && c.aiPitNext < c.aiPitLaps.length && c.lap === c.aiPitLaps[c.aiPitNext] && s > PIT.in0 - 125 && s < PIT.in1 - 6) {
    c.aiPitMode = 1; c.aiPitHold = 0; c.aiStopDone = false;
  }
  // ---- target speed along the optimal line ----
  let vt = TRACK.vpAt(s + 4 + c.v * 0.06) * c.skill;
  if (c.aiPitMode === 0 && P && !P.finished && G.state === 'race') {
    const delta = P.prog - c.prog;
    vt *= 1 + clamp(delta / 1800, -0.015, 0.065);
  }
  if (c.aiPitMode === 1) {
    if (s < PIT.in0 + 2) vt = Math.min(vt, Math.sqrt(PIT.limit * PIT.limit + 2 * 24 * Math.max(0, PIT.in0 + 2 - s)));
    else vt = PIT.limit;
    if (s >= PIT.in1) { c.aiPitMode = 2; c.aiPitHold = 0; }
  } else if (c.aiPitMode === 2) {
    const boxS = pitBoxS(c.teamIdx) - 1.6;
    if (!c.aiStopDone) {
      const rem = boxS - s;
      if (s > boxS + 3.2) { c.aiStopDone = true; c.aiPitHold = 0; }
      else vt = Math.min(PIT.limit, Math.sqrt(2 * 6.2 * Math.max(0, rem)));
    } else vt = PIT.limit;
  } else if (c.aiPitMode === 3) {
    vt = s < PIT.out1 - 3 ? PIT.limit : vt;
    if (s > PIT.out1 - 3) { c.aiPitMode = 0; c.aiPitNext++; }
  }
  // ---- racing line target + traffic ----
  if (!c.aiPitMode) vt *= Math.sqrt(wx().grip);
  const lineD = TRACK.lineAt(s + 8 + c.v * 0.26);
  let targetD = c.aiPitMode === 0 ? lineD : (c.aiPitMode === 1 && s < PIT.in0 - 34 ? lineD : PIT.fastD);
  if (c.aiPitMode >= 2) targetD = pitPathD(s, pitBoxS(c.teamIdx) - 1.6);
  const dLo = -(HALF_W - 1.25), dHi = HALF_W - 1.25;
  let sideBlocked = false, speedCap = 1e9;
  if (c.aiPitMode === 0) {
    for (const o of G.cars) {
      if (o === c) continue;
      const ds = o.prog - c.prog;
      if (ds < -10 || ds > 30) continue;
      if (Math.abs(ds) <= 7.4 && Math.abs(o.d - c.d) < 2.35) {
        targetD = clamp(o.d + (c.d >= o.d ? 1 : -1) * 2.55, dLo, dHi); sideBlocked = true; continue;
      }
      if (sideBlocked) continue;
      if (ds > 0 && ds < 28 && Math.abs(o.d - targetD) < 2.35) {
        const left = o.d + 2.75, right = o.d - 2.75;
        let okL = left <= dHi + 0.35, okR = right >= dLo - 0.35;
        if (okL) for (const q of G.cars) { if (q === c || q === o) continue; const dq = q.prog - c.prog; if (dq > -8 && dq < 18 && Math.abs(q.d - left) < 2.1) { okL = false; break; } }
        if (okR) for (const q of G.cars) { if (q === c || q === o) continue; const dq = q.prog - c.prog; if (dq > -8 && dq < 18 && Math.abs(q.d - right) < 2.1) { okR = false; break; } }
        let cand = null;
        if (okL && okR) cand = Math.abs(left - targetD) < Math.abs(right - targetD) ? left : right;
        else if (okL) cand = left; else if (okR) cand = right;
        if (cand !== null) targetD = clamp(cand, dLo, dHi);
        else if (ds < 5 + c.v * 0.075) speedCap = Math.min(speedCap, o.v * 0.975);
        if (ds < 4.4 + c.v * 0.045 && Math.abs(o.d - c.d) < 2.3) speedCap = Math.min(speedCap, o.v * 0.98);
      }
    }
    vt = Math.min(vt, speedCap);
  }
  // ---- lateral integration ----
  const latMax = clamp(c.v * 0.42, 2.5, 13);
  let step = clamp((targetD - c.d) * 7.5, -latMax, latMax);
  const prevD = c.d; c.d += step * dt;
  const lim2 = trackLimits(s, c.d);
  if (lim2.blockD !== null) {
    if (c.aiPitMode >= 2 || (c.aiPitMode === 1 && s > PIT.in1 - 8 && c.d > PIT.wallD - 0.9)) c.d = clamp(c.d, PIT.fastD - 2.3, PIT.laneD + 2.3);
    else c.d = Math.min(c.d, lim2.blockD - 0.55);
  } else {
    c.d = clamp(c.d, -(HALF_W + 2.6), lim2.dMax - 0.6);
    if (c.aiPitMode === 0) c.d = clamp(c.d, -(HALF_W - 0.85), HALF_W - 0.85);
  }
  // ---- pit box hold ----
  let frozen = false;
  if (c.aiPitMode === 2 && !c.aiStopDone) {
    const rem = pitBoxS(c.teamIdx) - 1.6 - s;
    if (rem <= 0.5 && c.v < 3.4) {
      c.v = 0; frozen = true; c.aiPitHold += dt;
      if (c.aiPitHold >= c.aiPitTime) {
        c.aiStopDone = true; c.aiPitHold = 0; c.pitStops++;
        c.frontWingHp = 100; c.rearWingHp = 100;
        if (c.mesh) setCarDamageVis(c.mesh, 100, 100);
      }
    }
  }
  if (c.aiPitMode === 2 && c.aiStopDone && s > PIT.out0) c.aiPitMode = 3;
  c.aiHold = frozen;
  if (!frozen) {
    const aAcc = 13.8 * c.skill * (0.62 + 0.38 * (1 - clamp(c.v / 96, 0, 1)));
    if (c.v < vt) c.v = Math.min(vt, c.v + aAcc * dt);
    else c.v = Math.max(vt, c.v - (vt < c.v - 8 ? 29 : 16) * dt);
    c.prog += c.v * dt; c.s = mod(c.prog + START_S, L);
  }
  c.latV = lerp(c.latV, (c.d - prevD) / Math.max(dt, 1e-4), 0.4);
  c.v = clamp(c.v, 0, 108);
  c.thr = frozen ? 0 : (c.v < vt ? 1 : 0); c.brk = frozen ? 1 : (c.v > vt + 0.5 ? 1 : 0);
  c.boost = false;
}

/* ----------------------- shared car mesh placement -------------------- */
function placeCarMesh(c, dt) {
  const m = c.mesh;
  TRACK.place(c.s, c.d, _tp); c.x = _tp.x; c.z = _tp.z;
  const yawT = TRACK.sample(c.s, _tp).yaw; c.yawT = yawT;
  if (c.isPlayer) { c.yaw = yawT + c.psi + (c.inPit ? 0 : c.driftA || 0); }
  else {
    let ty = yawT + Math.atan2(c.latV, Math.max(Math.abs(c.v), 2.5)) * 0.9 + (c.driftA || 0);
    if (c.v < 1.5) ty = yawT;
    let dy = ty - c.yaw; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
    c.yaw += dy * Math.min(1, dt * 9);
  }
  m.position.set(c.x, 0, c.z);
  m.rotation.order = 'YXZ'; m.rotation.y = c.yaw; m.rotation.x = 0; m.rotation.z = 0;
  const ud = m.userData;
  if (c.isPlayer) {
    ud.tilt.rotation.z = lerp(ud.tilt.rotation.z, clamp(c.roll, -.07, .07), Math.min(1, dt * 8));
    ud.tilt.rotation.x = lerp(ud.tilt.rotation.x, clamp(c.pitch, -.04, .04), Math.min(1, dt * 8));
  }
  c.wheelSpin += c.v * dt / 0.36;
  for (const w of ud.wheels) {
    w.userData.mesh.rotation.x = c.wheelSpin;
    w.rotation.y = w.userData.front ? clamp(c.steer * 0.9, -.42, .42) : 0;
  }
  ud.lightMat.color.setHex(c.brk > 0.5 && c.isPlayer && G.state === 'race' ? 0xff2a2a : 0x6a0d0d);
  // ---- tyre smoke: burnout wheelspin, brake lock-up, corner scrub and power-slides ----
  if (dt > 0 && (G.state === 'race' || G.state === 'finishing')) {
    if (c.isPlayer) {
      if (!c.inPit) {
        const v = c.v, slip = Math.abs((c.psi || 0) - (c.phi || 0)) + Math.abs(c.driftA || 0) * 0.5;
        let rate = 0, mode = 'spin';
        if (c.thr > 0.5 && v < 11) { const r0 = 44 * (1 - v / 16); if (r0 > rate) { rate = r0; mode = 'spin'; } }
        if (c.brk > 0.5 && v > 26) { const r1 = 20 * clamp((v - 22) / 45, 0, 1) * (1.2 - 0.45 * c.tyre / 100); if (r1 > rate) { rate = r1; mode = 'lock'; } }
        const lu = c.latUse || 0;
        if (lu > 0.86 && v > 14) { const r2 = clamp((lu - 0.86) * 170, 0, 30); if (r2 > rate) { rate = r2; mode = 'spin'; } }
        if (slip > 0.065 && v > 9) { const r3 = clamp((slip - 0.045) * 210, 0, 30); if (r3 > rate) { rate = r3; mode = 'spin'; } }
        if (c.offTrack > 0.5) rate *= 0.2;
        c.smokeAcc = (c.smokeAcc || 0) + rate * dt;
        let n = 0;
        while (c.smokeAcc >= 1 && n < 5) { c.smokeAcc -= 1; emitTyreSmoke(c, mode); n++; }
        if (c.smokeAcc > 4) c.smokeAcc = 0;
        // dust plume when running on the grass
        if (c.offTrack > 0.5 && v > 8) {
          c.dustT = (c.dustT || 0) + dt * 24;
          while (c.dustT >= 1) { c.dustT -= 1; spawnParticle(c.x - Math.sin(c.yaw) * 1.9, c.z - Math.cos(c.yaw) * 1.9, 'dust', {}); }
        }
        // persistent black rubber drift / skid marks on the road
        const doSkid = (rate > 1.2 && v > 6 && c.offTrack < 0.5) || (Math.abs(c.driftA || 0) > 0.08 && v > 10 && c.offTrack < 0.5);
        updateCarSkidMarks(c, doSkid, mode === 'lock');
      } else { c.smokeAcc = 0; c.dustT = 0; c.prevSkid = null; }
    } else {
      const v = c.v;
      let rate = 0, mode = 'spin', aiDrift = 0;
      if (c.thr > 0.5 && v < 8.5 && G.raceT < 1.6) rate = 22 * (1 - v / 10);
      else if (c.brk > 0.5 && v > 30) { const r1 = 8 * clamp((v - 26) / 40, 0, 1) * (1.15 - 0.4 * c.tyre / 100); if (r1 > rate) { rate = r1; mode = 'lock'; } }
      else if (v > 14 && c.aiPitMode === 0) {
        const kl = TRACK.kl[TRACK.idxAt(c.s + 6 + v * 0.2)];
        const use = v * v * Math.abs(kl) / 16.6;
        if (use > 0.78) {
          aiDrift = Math.sign(kl) * clamp((use - 0.75) * 0.65, 0, 0.34);
          const r2 = clamp((use - 0.78) * 145, 0, 22);
          if (r2 > rate) { rate = r2; mode = 'spin'; }
        }
      }
      c.driftA = lerp(c.driftA || 0, aiDrift, Math.min(1, dt * 6));
      c.smokeAcc = (c.smokeAcc || 0) + rate * dt;
      let n = 0;
      while (c.smokeAcc >= 1 && n < 3) { c.smokeAcc -= 1; emitTyreSmoke(c, mode); n++; }
      if (c.smokeAcc > 3) c.smokeAcc = 0;
      updateCarSkidMarks(c, (rate > 1.8 && v > 8 && c.aiPitMode === 0), mode === 'lock');
    }
  }
}


/* ============================ 9. PLAYER PHYSICS ====================== */
const GEARS = [0, 78, 118, 158, 198, 238, 274, 306, 999];
const _ts = {};
function updateGear(c) {
  const kmh = c.v * 3.6; let g = 1;
  for (let i = 1; i < GEARS.length - 1; i++) { if (kmh >= GEARS[i]) g = i + 1; }
  const lo = GEARS[g - 1], hi = GEARS[g];
  c.gear = g; c.rpm = clamp((kmh - lo) / Math.max(1, Math.min(hi, 332) - lo), 0.12, 1);
}

function enterPit(c, bS) {
  if (bS === undefined) bS = pitBoxS(SAVE.livery);
  c.inPit = true; c.pitServiced = false; c.pitTimer = 0; c.pitStops = c.pitStops || 0;
  if (c.s > bS + 4.5) c.pitPhase = 'passed';
  else if (c.s > bS - 2.2) { c.pitPhase = 'service'; c.pitTimer = 0; c.v = 0; c.prog = Math.floor(c.prog / TRACK.L) * TRACK.L + (bS - 1.5) - START_S; }
  else c.pitPhase = 'toBox';
  c.boost = false; c.v = Math.min(c.v, PIT.limit);
  sfx(520, .12, 'square', .05); sfx(660, .12, 'square', .05, 0, .12);
  toast('PIT LIMITER ON — BOX ' + c.team.short, 1.6);
}
function playerPit(c, dt, st) {
  const stopS = pitBoxS(SAVE.livery) - 1.5;
  const s = c.s;
  let vT = PIT.limit;
  if (c.pitPhase === 'toBox') {
    const rem = stopS - s;
    vT = rem > 0.35 ? Math.min(PIT.limit, Math.sqrt(2 * 6.0 * Math.max(0, rem))) : 0;
  } else if (c.pitPhase === 'service') vT = 0;
  // lateral autopilot to lane centre
  const leaving = c.pitPhase === 'release' || c.pitPhase === 'passed';
  // smoothly guide down the fast lane until PIT.out0, then blend onto the main track slip road
  const merge = leaving ? smooth(PIT.out0 - 2, PIT.out1 - 3, s) : 0;
  const tgtD = lerp(pitPathD(s, stopS), 4.6, merge);
  const kd = clamp((tgtD - c.d) * 5.2, -10, 10) * clamp(c.v / 4, 0, 1);
  const minD = (s >= PIT.out0 - 1 && leaving) ? -HALF_W + 1.5 : s < PIT.in1 + 12 ? 0 : PIT.wallD + 0.55;
  c.d = clamp(c.d + kd * dt, minD, PIT.maxD - 0.95);
  c.phi = clamp(Math.atan2(kd, Math.max(c.v, 4)), -0.35, 0.35);
  c.psi = c.phi * 1.05; c.steer = clamp((tgtD - c.d) * 0.45, -0.3, 0.3); c.steerN = 0;
  c.latV = kd;
  if (c.pitPhase === 'service') {
    c.v = 0; c.thr = 0; c.brk = 1;
    c.pitTimer += dt;
    if (c.pitTimer >= st.pitTime) {
      const repaired = c.frontWingHp <= 45 || c.rearWingHp <= 45;
      c.tyre = 100; c.fuel = 100; c.frontWingHp = 100; c.rearWingHp = 100;
      if (c.mesh) setCarDamageVis(c.mesh, 100, 100);
      c.pitServiced = true; c.pitStops++; c.pitPhase = 'release';
      toast((repaired ? 'PIT STOP COMPLETE — REPAIRED + TYRES & FUEL · ' : 'PIT STOP COMPLETE · ') + st.pitTime.toFixed(1) + 's', 2.2);
      sfx(700, .1, 'square', .06); sfx(920, .12, 'square', .06, 0, .11); sfx(1180, .22, 'square', .06, 0, .22);
    }
  } else {
    // follow limiter / box target
    if (c.pitPhase === 'toBox' && vT <= 0 && c.v < 2.0) { c.v = 0; c.pitPhase = 'service'; c.pitTimer = 0; c.prog = Math.floor(c.prog / TRACK.L + 1e-6) * TRACK.L + stopS - START_S; }
    else if (c.v < vT) c.v = Math.min(vT, c.v + 9.5 * dt);
    else c.v = Math.max(vT, c.v - (c.pitPhase === 'toBox' ? 13 : 6) * dt);
    if (c.v > 1) c.prog += c.v * dt;
    if (c.pitPhase === 'toBox') {
      const stopProg = Math.floor((c.prog + 1) / TRACK.L) * TRACK.L + stopS - START_S;
      if (c.prog > stopProg) { c.prog = stopProg; c.v = 0; }
    }
    c.thr = c.v < vT ? 1 : 0; c.brk = c.v > vT + 0.5 || c.pitPhase === 'release' && c.v === 0 ? 1 : 0;
  }
  c.s = mod(c.prog + START_S, TRACK.L);
  c.nitro = Math.min(100, c.nitro + 2.0 * dt);
  c.boost = false;
  c.pitch = lerp(c.pitch, c.brk ? .028 : 0, Math.min(1, dt * 6));
  c.roll = lerp(c.roll, 0, Math.min(1, dt * 6));
  c.latAcc = 0; c.latUse = 0;
  updateGear(c);
  // exit: keep autopilot until the car has merged safely past the pit wall onto the main track
  if ((c.pitPhase === 'release' || c.pitPhase === 'passed') && c.s >= PIT.out1 - 3.5) {
    c.pitDone = true;
    c.inPit = false; c.pitPhase = 'none';
    c.d = clamp(c.d, -HALF_W + 1.5, HALF_W - 1.2);
    c.psi = c.phi = c.steer = c.steerN = c.latV = 0;
    toast('PIT EXIT — YOU HAVE CONTROL', 1.4);
  }
}

function playerUpdate(c, dt, frozen) {
  const st = playerStats(), L = TRACK.L;
  c.hitCool = Math.max(0, c.hitCool - dt); c.bumpCd = Math.max(0, c.bumpCd - dt);
  let steerIn = ((keys.left || touch.left) ? 1 : 0) - ((keys.right || touch.right) ? 1 : 0);
  let thr = (keys.up || touch.up) ? 1 : 0, brk = (keys.down || touch.down) ? 1 : 0;
  let nit = (keys.nitro || touch.nitro) ? 1 : 0;
  if (frozen) { // pre-start grid: engine revving only
    thr = 0; brk = 1; steerIn = 0; nit = 0; c.v = 0; c.boost = false;
    c.thr = (keys.up || touch.up) ? 1 : 0; c.brk = 1; c.rpm = lerp(c.rpm, c.thr ? .9 : .18, Math.min(1, dt * 6)); c.psi = 0; c.phi = 0; c.steer = 0; c.steerN = 0; c.latV = 0;
    c.pitch = 0; c.roll = 0; c.latUse = 0; updateGearVisualOnly(c);
    return;
  }
  // finished: gentle auto coast (AI-style slowdown, keep rolling)
  if (c.finished) {
    thr = 0; brk = 1; steerIn = 0; nit = 0;
    c.v = Math.max(0, c.v - 7 * dt);
    c.prog += c.v * dt; c.s = mod(c.prog + START_S, L);
    c.d += clamp(TRACK.lineAt(c.s) - c.d, -4 * dt, 4 * dt) * Math.min(1, c.v / 10);
    c.psi *= Math.max(0, 1 - dt * 2); c.phi = c.psi * 0.5; c.steer = 0; c.steerN = 0; c.thr = 0; c.brk = 1; c.boost = false; c.latV = 0; c.latAcc = 0;
    c.pitch = lerp(c.pitch, .02, dt * 4); c.roll = 0; c.latUse = 0;
    updateGear(c);
    return;
  }
  // pit lane autopilot check
  const lim0 = trackLimits(c.s, c.d);
  if (c.pitDone && !lim0.inZone) c.pitDone = false;
  const pm = mod(c.s, TRACK.L);
  if (!c.inPit && !c.pitDone && pm > PIT.in0 + 6 && pm < PIT.in1 + 30 && c.d > HALF_W + 0.3) enterPit(c, pitBoxS(SAVE.livery));
  if (c.inPit) { playerPit(c, dt, st); return; }

  const s = c.s;
  // ---- surface ----
  let surface = 'road', gripS = 1;
  if (c.d > HALF_W) { if (lim0.inZone) { surface = 'apron'; } else if (c.d <= HALF_W + KERB_W) { surface = 'kerb'; gripS = 0.9; } else { surface = 'grass'; gripS = 0.55; } }
  else if (c.d < -HALF_W) { if (c.d >= -HALF_W - KERB_W) { surface = 'kerb'; gripS = 0.9; } else { surface = 'grass'; gripS = 0.55; } }
  c.surface = surface; c.offTrack = surface === 'grass' ? 1 : 0;
  const tg = 0.66 + 0.34 * Math.pow(clamp(c.tyre / 100, 0, 1), 0.85);
  const fwPen = (c.frontWingHp !== undefined && c.frontWingHp <= 45) ? 0.84 : 1;
  const rwPen = (c.rearWingHp !== undefined && c.rearWingHp <= 45) ? 0.88 : 1;
  const gripTotal = st.grip * tg * gripS * fwPen * rwPen;
  // ---- nitro ----
  const boosting = !!nit && c.nitro > 0.5 && c.fuel > 0 && c.v > 1;
  c.boost = boosting;
  if (boosting) { c.nitro = Math.max(0, c.nitro - 100 / st.boostDur * dt); thr = 1; }
  else c.nitro = Math.min(100, c.nitro + 2.0 * dt);
  c.boostVis = lerp(c.boostVis || 0, boosting ? 1 : 0, Math.min(1, dt * 8));
  // ---- longitudinal ----
  let vmaxEff = st.vmax * 1.06 * (boosting ? 1.12 : 1) * (fwPen < 1 ? 0.97 : 1) * (rwPen < 1 ? 0.96 : 1);
  let power = boosting ? st.boostPow : 1;
  if (c.fuel <= 0) { power *= 0.16; vmaxEff *= 0.45; }
  if (surface === 'grass') { power *= 0.55; vmaxEff *= 0.6; }
  let dv = 0;
  if (brk) {
    dv = -30 * clamp(gripTotal, 0.45, 1.2);
    c.pitch = lerp(c.pitch, .03, Math.min(1, dt * 6));
  } else if (thr) {
    const ratio = clamp(c.v / vmaxEff, 0, 1.3);
    const aDrive = st.accel * power * Math.max(0, 1 - ratio * ratio);
    dv = aDrive - 0.00019 * c.v * c.v * (boosting ? 0.6 : 1);
    c.pitch = lerp(c.pitch, -.02 * (ratio < .9 ? 1 : 0), Math.min(1, dt * 5));
  } else {
    dv = -(0.25 + 0.0006 * c.v * c.v);
    c.pitch = lerp(c.pitch, 0, Math.min(1, dt * 4));
  }
  if (brk && dv < 0) dv *= (1 + (setup().bp - 3) * .07) * wx().grip;
  if (thr && !brk && dv > 0) dv *= 1 - (setup().fw + setup().rw - 6) * .025;
  if (surface === 'grass' && c.v > 0) dv -= 8.5;
  if (surface === 'kerb') dv -= 0.4;
  c.thr = brk ? 0 : thr; c.brk = brk;
  c.v = Math.max(0, c.v + dv * dt);
  if (c.v > (c.topSpeed || 0)) c.topSpeed = c.v;
  // ---- steering & lateral dynamics ----
  const maxSteer = lerp(0.42, 0.055, smooth(3, 70, c.v));
  // ease the digital key/touch input like an analogue wheel: progressive turn-in, gentle self-centring
  const kIn = steerIn !== 0 ? 10 : 13;
  c.steerN = lerp(c.steerN || 0, steerIn, 1 - Math.exp(-kIn * dt));
  if (steerIn === 0 && Math.abs(c.steerN) < 0.003) c.steerN = 0;
  c.steer = c.steerN * maxSteer;
  const k = TRACK.sample(s, _ts).k;
  const su = setup();
  const aLatMax = 17.2 * gripTotal * wx().grip * (1 + (su.fw + su.rw - 6) * .02);
  const limOmegaGrip = aLatMax / Math.max(c.v, 1.5);
  const limOmegaKin = (c.v / 3.6) * Math.tan(maxSteer);
  // yaw rate follows the steering input proportionally, capped by tyre grip: part-lock = part-grip, never twitchy
  let omega = c.steerN * Math.min(limOmegaGrip, limOmegaKin);
  omega *= 1 + (su.fw - su.rw) * .03 + (c.brk ? (57 - su.bias) * .012 : 0);
  // auto drift: any real turn at speed slides the tail out and tightens the line, no extra key
  const drifting = c.v > 14 && Math.abs(c.steerN) > 0.35 && surface !== 'grass';
  c.driftA = lerp(c.driftA || 0, drifting ? c.steerN * 0.24 : 0, Math.min(1, dt * 6));   // visible tail-out angle
  if (drifting) {
    omega *= 1.45;                                          // much easier to get round bends
    c.nitro = Math.min(100, c.nitro + 4 * dt);              // small reward
  }
  const Gc = 11 * gripTotal;
  const beta = clamp(c.psi - c.phi, -0.5, 0.5);
  const frame = k * c.v * Math.cos(c.phi);
  c.psi += (omega - frame) * dt;
  c.phi += (Gc * beta - frame) * dt;
  const slip = clamp(c.psi - c.phi, -0.6, 0.6); c.phi = c.psi - slip;
  c.latAcc = omega * c.v;
  c.prog += c.v * Math.cos(c.phi) * dt;
  c.d += c.v * Math.sin(c.phi) * dt;
  // ---- boundaries / walls ----
  let lim = trackLimits(c.s, c.d);
  // only lock inside the pit lane if somehow still behind the pit wall core; once past out0 allow free merge onto main track
  const inPitTrap = c.pitDone && lim.core && c.d > PIT.wallD;
  if (inPitTrap) { lim.dMin = PIT.wallD + 0.55; lim.blockD = null; }
  const dHi = lim.blockD !== null ? lim.blockD - 0.55 : lim.dMax; // core pit zone: pit wall blocks the left side
  if (c.d > dHi) { c.d = dHi; hitWall(c, 1, lim, dt); }
  if (c.d < lim.dMin) { c.d = lim.dMin; hitWall(c, -1, lim, dt); }
  c.s = mod(c.prog + START_S, L);
  // ---- tyres & fuel (scaled dynamically to race distance so 1 pit stop is required) ----
  const latUse = clamp(Math.abs(omega * c.v) / Math.max(aLatMax, 1), 0, 1.25);
  c.latUse = latUse;
  const slipUse = clamp(Math.abs(c.psi - c.phi) / 0.22, 0, 1.6);
  const targetStintSec = Math.max(55, (G.laps * L * 0.78) / 50);
  const stintScale = 100 / targetStintSec;
  let wear = stintScale * (0.45 + 0.18 * c.thr + 0.26 * latUse * latUse + 0.12 * slipUse + (drifting ? 0.12 : 0) + (boosting ? 0.10 : 0)) / st.wearMul;
  if (surface === 'grass') wear *= 0.65;
  c.tyre = Math.max(0, c.tyre - wear * dt);
  let burn = stintScale * (0.46 + 0.30 * c.thr + (boosting ? 0.20 : 0)) / (1 + 0.03 * SAVE.up.engine);
  c.fuel = Math.max(0, c.fuel - burn * dt);
  // ---- visuals ----
  c.roll = lerp(c.roll, clamp(omega * c.v / Math.max(aLatMax, 1), -1, 1) * 0.055, Math.min(1, dt * 7));
  c.slide = Math.abs(c.psi - c.phi);
  c.gear = c.gear || 1;
  updateGear(c);
  c.steerVis = c.steer;
}
function updateGearVisualOnly(c) { const kmh = c.v * 3.6; c.gear = 1; c.rpm = lerp(c.rpm, .18, .1); }
function hitWall(c, side, lim, dt) {
  dt = dt || 0.016;
  const impact = Math.abs(c.v * Math.sin(c.phi) * side);
  if (impact > 1.2 && c.hitCool <= 0) {
    c.v *= 1 - clamp(impact * 0.012, 0.03, 0.22);   // once per hit, not every frame
    c.hitCool = 0.35; c.wallHits++;
    G.shake = Math.max(G.shake || 0, clamp(impact / 45, .15, 1)); G.flash = Math.max(G.flash || 0, clamp(impact / 60, .05, .45));
    noiseBurst(0.18, 0.25, 700); sfx(110, .18, 'sawtooth', .07, 50);
    if (impact > 8) c.nitro = Math.max(0, c.nitro - 8);
    if (impact > 4.5) damageCar(c, 'front', clamp(impact * 2.2, 10, 48));
  }
  // point the car and its travel slightly away from the barrier so it always slides free (side: +1 left, -1 right)
  if (side * c.phi > -0.05) c.phi = -side * 0.05;
  if (side * c.psi > -0.08) c.psi = -side * 0.08;
}

/* ------------------------- drift / skid marks ------------------------- */
const SKID_MAX = 1600;
const SKID = { mesh: null, geo: null, pos: null, cursor: 0 };
(function initSkidMarks() {
  const pos = new Float32Array(SKID_MAX * 6 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setDrawRange(0, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x090a0d, transparent: true, opacity: 0.58,
    depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  scene.add(mesh);
  SKID.mesh = mesh; SKID.geo = geo; SKID.pos = pos;
})();
function resetSkidMarks() {
  SKID.cursor = 0;
  if (SKID.geo) {
    SKID.pos.fill(0);
    SKID.geo.attributes.position.needsUpdate = true;
    SKID.geo.setDrawRange(0, 0);
  }
  for (const c of (G.cars || [])) c.prevSkid = null;
}
function pushSkidQuad(x0, z0, x1, z1, hw) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
  if (len < 0.08 || len > 8) return;
  const nx = -dz / len * hw, nz = dx / len * hw;
  const y = 0.036;
  const i = SKID.cursor * 18, p = SKID.pos;
  p[i] = x0 + nx; p[i + 1] = y; p[i + 2] = z0 + nz;
  p[i + 3] = x0 - nx; p[i + 4] = y; p[i + 5] = z0 - nz;
  p[i + 6] = x1 + nx; p[i + 7] = y; p[i + 8] = z1 + nz;
  p[i + 9] = x0 - nx; p[i + 10] = y; p[i + 11] = z0 - nz;
  p[i + 12] = x1 - nx; p[i + 13] = y; p[i + 14] = z1 - nz;
  p[i + 15] = x1 + nx; p[i + 16] = y; p[i + 17] = z1 + nz;
  SKID.cursor = (SKID.cursor + 1) % SKID_MAX;
  SKID.geo.attributes.position.needsUpdate = true;
  SKID.geo.setDrawRange(0, Math.min(SKID_MAX, Math.max(SKID.geo.drawRange.count / 6, SKID.cursor + 1)) * 6);
}
function updateCarSkidMarks(c, active, lock) {
  if (!active) { c.prevSkid = null; return; }
  const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  const wz = lock ? 1.78 : -1.86;
  const wxOff = lock ? 0.83 : 0.84;
  const lx = c.x - wxOff * cy + wz * sy, lz = c.z + wxOff * sy + wz * cy;
  const rx = c.x + wxOff * cy + wz * sy, rz = c.z - wxOff * sy + wz * cy;
  if (c.prevSkid && c.prevSkid.lock === lock) {
    pushSkidQuad(c.prevSkid.lx, c.prevSkid.lz, lx, lz, lock ? 0.16 : 0.22);
    pushSkidQuad(c.prevSkid.rx, c.prevSkid.rz, rx, rz, lock ? 0.16 : 0.22);
  }
  c.prevSkid = { lx, lz, rx, rz, lock };
}

/* ------------------------- particles / smoke -------------------------- */
const PARTS = [];
// multi-lobe volumetric smoke puff sprite (organic billowing cloud, not a plain flat dot)
const softTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const lobes = [[64, 64, 46, .58], [46, 52, 34, .46], [84, 54, 34, .44], [52, 82, 32, .42], [80, 78, 30, .4], [64, 40, 28, .36], [36, 68, 24, .32]];
  for (const [lx, ly, r, a] of lobes) {
    const g = x.createRadialGradient(lx, ly, 2, lx, ly, r);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(0.55, 'rgba(255,255,255,' + (a * 0.45) + ')');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(lx - r, ly - r, r * 2, r * 2);
  }
  return new THREE.CanvasTexture(c);
})();
const PART_N = 420;
for (let i = 0; i < PART_N; i++) {
  const m = new THREE.SpriteMaterial({ map: softTex, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff });
  const sp = new THREE.Sprite(m); sp.visible = false; scene.add(sp);
  PARTS.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grow: 1, a0: 1, s0: 1, drag: 0, rot: 0, vrot: 0 });
}
let partCursor = 0, smokeSpawned = 0;
function spawnParticle(x, z, type, opt) {
  opt = opt || {};
  const p = PARTS[partCursor]; partCursor = (partCursor + 1) % PARTS.length;
  const m = p.sp.material; p.drag = 0; p.grav = 0; p.rot = rnd(0, TAU); p.vrot = 0;
  if (type === 'tyre' || type === 'smoke') {   // realistic volumetric race tyre smoke
    const shades = [0xd8dce3, 0xbec5d0, 0xa2aab7];
    m.color.setHex(opt.dark ? 0x6f7684 : shades[(Math.random() * shades.length) | 0]);
    p.s0 = opt.s0 !== undefined ? opt.s0 : 0.48; p.grow = opt.grow !== undefined ? opt.grow : 3.9; p.a0 = opt.a0 !== undefined ? opt.a0 : 0.48;
    p.max = opt.max !== undefined ? opt.max : (0.75 + Math.random() * 0.45);
    p.vx = opt.vx !== undefined ? opt.vx : rnd(-1.2, 1.2); p.vy = opt.vy !== undefined ? opt.vy : rnd(0.7, 1.9); p.vz = opt.vz !== undefined ? opt.vz : rnd(-1.2, 1.2);
    p.drag = 1.4; p.vrot = rnd(-1.6, 1.6); smokeSpawned++;
  } else if (type === 'heavySmoke') {          // dense billowing dark-charcoal burnout / donut plumes
    const shades = [0x6b7280, 0x525864, 0x3b404a];
    m.color.setHex(opt.dark ? 0x2c3038 : shades[(Math.random() * shades.length) | 0]);
    p.s0 = opt.s0 !== undefined ? opt.s0 : 0.78; p.grow = opt.grow !== undefined ? opt.grow : 5.8; p.a0 = opt.a0 !== undefined ? opt.a0 : 0.72;
    p.max = opt.max !== undefined ? opt.max : (1.25 + Math.random() * 0.75);
    p.vx = opt.vx !== undefined ? opt.vx : rnd(-1.8, 1.8); p.vy = opt.vy !== undefined ? opt.vy : rnd(1.0, 2.8); p.vz = opt.vz !== undefined ? opt.vz : rnd(-1.8, 1.8);
    p.drag = 1.18; p.vrot = rnd(-1.3, 1.3); smokeSpawned++;
  } else if (type === 'star') {                // realistic falling celebration firework / confetti star
    const cols = [0xffd23f, 0xffffff, 0xff3b46, 0x25e0ff, 0x2ee66b, 0xff8a1f];
    m.color.setHex(opt.color !== undefined ? opt.color : cols[(Math.random() * cols.length) | 0]);
    p.s0 = opt.s0 !== undefined ? opt.s0 : rnd(0.18, 0.36); p.grow = opt.grow !== undefined ? opt.grow : -0.05; p.a0 = 1.0;
    p.max = opt.max !== undefined ? opt.max : rnd(0.85, 1.65);
    p.vx = opt.vx !== undefined ? opt.vx : rnd(-4.5, 4.5); p.vy = opt.vy !== undefined ? opt.vy : rnd(3.2, 8.2); p.vz = opt.vz !== undefined ? opt.vz : rnd(-4.5, 4.5);
    p.drag = 0.6; p.grav = 7.4;
  } else if (type === 'dust') {
    m.color.setHex(0xc2a06c); p.s0 = opt.s0 !== undefined ? opt.s0 : 0.8; p.grow = opt.grow !== undefined ? opt.grow : 4.4; p.a0 = opt.a0 !== undefined ? opt.a0 : 0.36;
    p.max = opt.max !== undefined ? opt.max : (0.6 + Math.random() * 0.3);
    p.vx = opt.vx !== undefined ? opt.vx : rnd(-1.5, 1.5); p.vy = opt.vy !== undefined ? opt.vy : rnd(1.2, 2.6); p.vz = opt.vz !== undefined ? opt.vz : rnd(-1.5, 1.5);
    p.drag = 1.1;
  } else if (type === 'spark') {
    m.color.setHex(0xffc35a); p.s0 = 0.25; p.grow = 0.6; p.a0 = .9; p.max = .3; p.vx = rnd(-3, 3); p.vy = rnd(1, 4); p.vz = rnd(-3, 3);
  } else {
    m.color.setHex(0x9fe9ff); p.s0 = 0.5; p.grow = 2.2; p.a0 = .4; p.max = .35; p.vx = rnd(-1, 1); p.vy = rnd(.2, 1); p.vz = rnd(-1, 1);
  }
  const y = opt.y !== undefined ? opt.y : (type === 'smoke' || type === 'tyre' || type === 'dust' ? 0.22 : 0.5);
  const jx = opt.jx !== undefined ? opt.jx : 0.5, jz = opt.jz !== undefined ? opt.jz : 0.5;
  p.sp.position.set(x + rnd(-jx, jx), y, z + rnd(-jz, jz));
  p.life = p.max; p.sp.visible = true; p.sp.scale.set(p.s0, p.s0, 1); m.opacity = p.a0;
  p.spawned = true;
}
// puff of tyre smoke at the rear wheels ('spin' / burnout / slide) or front wheels ('lock' under braking)
function emitTyreSmoke(c, mode) {
  const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  const lock = mode === 'lock';
  const wheels = lock ? [[-0.83, 1.78], [0.83, 1.78]] : [[-0.84, -1.86], [0.84, -1.86]];
  const pickW = Math.random() < 0.5 ? 0 : 1;
  for (let k = 0; k < 2; k++) {
    if (!lock && k !== pickW && Math.random() < 0.3) continue;
    const w = wheels[k], lx = w[0] + rnd(-.1, .1), lz = w[1] + rnd(-.14, .14);
    const wx = c.x + lx * cy + lz * sy, wz = c.z - lx * sy + lz * cy;
    const back = c.v * (lock ? 0.22 : 0.12);
    const tvx = -sy * back + cy * rnd(-1.2, 1.2), tvz = -cy * back - sy * rnd(-1.2, 1.2);
    spawnParticle(wx, wz, 'tyre', {
      vx: tvx + rnd(-.6, .6), vz: tvz + rnd(-.6, .6), vy: rnd(0.5, 1.4) + (lock ? 0.5 : 0),
      s0: rnd(0.3, 0.44), grow: lock ? rnd(3.0, 4.0) : rnd(2.5, 3.4), a0: lock ? rnd(0.32, 0.46) : rnd(0.24, 0.36),
      max: rnd(0.55, 0.95), y: 0.2, jx: 0.06, jz: 0.06, dark: lock && Math.random() < 0.35
    });
  }
}
function updateParticles(dt) {
  for (const p of PARTS) {
    if (p.life <= 0) { if (p.sp.visible) p.sp.visible = false; continue; }
    p.life -= dt; const t = 1 - Math.max(0, p.life) / p.max;
    if (p.grav) p.vy -= p.grav * dt;
    p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
    if (p.grav && p.sp.position.y < 0.08) { p.sp.position.y = 0.08; p.vy *= -0.25; p.vx *= 0.7; p.vz *= 0.7; }
    if (p.drag) { const dr = Math.max(0, 1 - p.drag * dt); p.vx *= dr; p.vz *= dr; if (!p.grav) p.vy = p.vy * (1 - dt * 0.9) + dt * 0.26; }
    else if (!p.grav) p.vy *= (1 - dt * 1.2);
    if (p.vrot) { p.rot += p.vrot * dt; p.sp.material.rotation = p.rot; }
    const s = Math.max(0.04, p.s0 + p.grow * t * (1 + t * 0.3)); p.sp.scale.set(s, s, 1);
    p.sp.material.opacity = p.a0 * (1 - t) * (1 - t);
    if (p.life <= 0) p.sp.visible = false;
  }
}
let flameGlow = null;
function makeFlame() {   // red outer fire, orange body, yellow-white core, glow and flying embers
  const g = new THREE.Group();
  if (!flameGlow) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,225,150,1)'); r.addColorStop(.35, 'rgba(255,110,20,.7)'); r.addColorStop(1, 'rgba(200,20,0,0)');
    x.fillStyle = r; x.fillRect(0, 0, 64, 64); flameGlow = new THREE.CanvasTexture(cv);
  }
  const look = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const tongues = [[0xff1a00, .25, 2.3], [0xff6a00, .17, 1.7], [0xffc21a, .1, 1.1], [0xfff4d0, .055, .6]].map(([col, r, len]) => {
    const geo = new THREE.ConeGeometry(r, len, 12, 8, true); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -len / 2);   // base at the exhaust
    const pos = geo.attributes.position, cols = [], c = new THREE.Color(col);
    for (let i = 0; i < pos.count; i++) { const f = Math.pow(clamp(1 + pos.getZ(i) / len, 0, 1), .8); cols.push(c.r * f, c.g * f, c.b * f); }   // fade to the tip
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, opacity: .95, side: THREE.DoubleSide }, look)));
    m.position.set(0, .52, -2.55); g.add(m); return m;
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ map: flameGlow }, look)));
  glow.position.set(0, .52, -2.65); g.add(glow);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial(Object.assign({ map: flameGlow, color: 0xffa040, size: .14 }, look)));
  embers.frustumCulled = false; g.add(embers);
  g.userData = { tongues: tongues.length }; g.visible = false; return g;
}
function animateFlame(g, b, t) {
  const n = g.userData.tongues;
  for (let i = 0; i < n; i++) {   // every layer flickers and licks on its own
    const m = g.children[i], w = 1 + .16 * Math.sin(t * (41 + i * 13)) + rand(-.12, .12);
    m.scale.set(w, w * (.9 + rand(0, .2)), (.45 + .75 * b) * (.8 + rand(0, .45)));
    m.position.x = rand(-.015, .015) * (n - i); m.position.y = .52 + rand(-.012, .012) * (n - i);
  }
  g.children[n].scale.setScalar((.75 + rand(0, .25)) * (.5 + .6 * b));
  const a = g.children[n + 1].geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const age = (t * (2.2 + (i % 5) * .3) + i * .137) % 1, spread = .06 + age * .35;
    a.setXYZ(i, Math.sin(i * 12.9) * spread, .52 + Math.cos(i * 7.3) * spread * .6, -2.6 - age * 3.2 * b);
  }
  a.needsUpdate = true;
}


/* ============================ 10. RACE FLOW =========================== */
G.shake = 0; G.flash = 0; G.timeScale = 1;
function showLamps(n, go) {
  document.querySelectorAll('#lights .lamp').forEach((el, i) => { el.classList.toggle('on', !go && i < n); el.classList.toggle('go', !!go); });
  if (ENV.lamps) ENV.lamps.forEach(([a, b], i) => { const col = go ? 0x2ee66b : (i < n ? 0xff2222 : 0x1c1f28); a.color.setHex(col); b.color.setHex(col); });
}
function setBig(text, cls, dur) {
  const el = $('bigmsg'); el.textContent = text; el.className = 'show ' + (cls || '');
  G.msgT = dur || 1.5; clearTimeout(G._msgTO); G._msgTO = setTimeout(() => { el.className = ''; }, (dur || 1.5) * 1000);
}
function toast(text, dur) {
  const el = $('toast'); el.textContent = text; el.classList.add('show'); G.toastT = dur || 2.2;
  clearTimeout(G._toastTO); G._toastTO = setTimeout(() => el.classList.remove('show'), (dur || 2.2) * 1000);
}

function computeStandings() {
  const arr = G.cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return b.prog - a.prog;
  });
  arr.forEach((c, i) => c.racePos = i + 1);
  return arr;
}

/* ------------------- collision damage & wing debris ------------------- */
const DEBRIS = [];
const DEBRIS_GEO = new THREE.BoxGeometry(0.42, 0.055, 0.24);
function setCarDamageVis(mesh, fwHp, rwHp) {
  if (!mesh || !mesh.userData) return;
  const fwOk = fwHp === undefined || fwHp > 45;
  const rwOk = rwHp === undefined || rwHp > 45;
  if (Array.isArray(mesh.userData.fwParts)) for (const o of mesh.userData.fwParts) o.visible = fwOk;
  if (mesh.userData.rwGroup) mesh.userData.rwGroup.visible = rwOk;
  else if (Array.isArray(mesh.userData.rwParts)) for (const o of mesh.userData.rwParts) o.visible = rwOk;
  if (mesh.userData.namePlate) mesh.userData.namePlate.visible = rwOk && !!mesh.userData.namePlate.material.map;
}
function spawnDebris(x, z, teamCol, count) {
  const n = count || 6;
  for (let i = 0; i < n; i++) {
    const col = i % 2 === 0 ? 0x161920 : (teamCol || 0xd81e2c);
    const mat = new THREE.MeshLambertMaterial({ color: col });
    const m = new THREE.Mesh(DEBRIS_GEO, mat);
    m.position.set(x + rnd(-0.6, 0.6), rnd(0.25, 0.9), z + rnd(-0.6, 0.6));
    m.scale.set(rnd(0.45, 1.35), rnd(0.6, 1.2), rnd(0.5, 1.3));
    m.rotation.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU));
    scene.add(m);
    DEBRIS.push({
      m, life: rnd(1.8, 3.2),
      vx: rnd(-7, 7), vy: rnd(3.2, 8.5), vz: rnd(-7, 7),
      rx: rnd(-10, 10), ry: rnd(-10, 10), rz: rnd(-10, 10)
    });
  }
  for (let k = 0; k < 8; k++) spawnParticle(x, z, 'spark', { y: rnd(0.3, 0.9) });
}
function updateDebris(dt) {
  for (let i = DEBRIS.length - 1; i >= 0; i--) {
    const d = DEBRIS[i];
    d.life -= dt;
    d.vy -= 18 * dt;
    d.m.position.x += d.vx * dt;
    d.m.position.y += d.vy * dt;
    d.m.position.z += d.vz * dt;
    if (d.m.position.y < 0.04) {
      d.m.position.y = 0.04;
      d.vy = Math.abs(d.vy) * 0.35;
      d.vx *= 0.72; d.vz *= 0.72;
    }
    d.m.rotation.x += d.rx * dt; d.m.rotation.y += d.ry * dt; d.m.rotation.z += d.rz * dt;
    if (d.life <= 0) {
      scene.remove(d.m);
      d.m.material.dispose();
      DEBRIS.splice(i, 1);
    }
  }
}
function clearDebris() {
  for (const d of DEBRIS) { scene.remove(d.m); d.m.material.dispose(); }
  DEBRIS.length = 0;
}
function damageCar(c, part, amt) {
  if (!c || c.inPit || G.state !== 'race') return;
  if (c.frontWingHp === undefined) c.frontWingHp = 100;
  if (c.rearWingHp === undefined) c.rearWingHp = 100;
  const col = c.team ? c.team.col : 0xd81e2c;
  if (part === 'front') {
    const wasOk = c.frontWingHp > 45;
    c.frontWingHp = Math.max(0, c.frontWingHp - amt);
    if (wasOk && c.frontWingHp <= 45) {
      setCarDamageVis(c.mesh, c.frontWingHp, c.rearWingHp);
      spawnDebris(c.x + Math.sin(c.yaw) * 2.2, c.z + Math.cos(c.yaw) * 2.2, col, 7);
      noiseBurst(0.24, 0.3, 600); sfx(140, .2, 'sawtooth', .08, 45);
      if (c.isPlayer) toast('FRONT WING BROKEN — PIT TO REPAIR!', 3.2);
    } else if (amt >= 12) spawnDebris(c.x + Math.sin(c.yaw) * 2.2, c.z + Math.cos(c.yaw) * 2.2, col, 2);
  } else {
    const wasOk = c.rearWingHp > 45;
    c.rearWingHp = Math.max(0, c.rearWingHp - amt);
    if (wasOk && c.rearWingHp <= 45) {
      setCarDamageVis(c.mesh, c.frontWingHp, c.rearWingHp);
      spawnDebris(c.x - Math.sin(c.yaw) * 2.4, c.z - Math.cos(c.yaw) * 2.4, col, 7);
      noiseBurst(0.24, 0.3, 550); sfx(125, .22, 'sawtooth', .08, 40);
      if (c.isPlayer) toast('REAR WING BROKEN — PIT TO REPAIR!', 3.2);
    } else if (amt >= 12) spawnDebris(c.x - Math.sin(c.yaw) * 2.4, c.z - Math.cos(c.yaw) * 2.4, col, 2);
  }
}

function carCollisions() {
  const cars = G.cars, L = TRACK.L;
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    const inLane = q => (q.inPit || q.pitDone || q.aiPitMode >= 1) && q.d > PIT.wallD - 0.5;
    if (inLane(a) || inLane(b)) continue;
    const ds = b.prog - a.prog; if (Math.abs(ds) > 5.0) continue;
    const dd = b.d - a.d; if (Math.abs(dd) >= 1.9) continue;
    // car on track vs car on pit autopilot behind the pit wall: different worlds
    if ((a.inPit && a.d < PIT.wallD + 0.7 && b.d < PIT.wallD) || (b.inPit && b.d < PIT.wallD + 0.7 && a.d < PIT.wallD)) continue;
    const penS = 5.0 - Math.abs(ds), penD = 1.9 - Math.abs(dd);
    let side;
    if (penD < penS * 0.75) {
      // side-to-side rub: separate laterally, scrub a little speed
      side = dd >= 0 ? 1 : -1;
      a.d -= side * penD * 0.55; b.d += side * penD * 0.55;
      a.v *= 0.9985; b.v *= 0.9985;
      if (a.bumpCd <= 0 && b.bumpCd <= 0 && Math.abs(a.v - b.v) > 3) {
        damageCar(a, 'front', 14); damageCar(b, 'front', 14);
      }
    } else {
      // nose-to-tail: push apart along the track and match speeds
      const sgn = ds >= 0 ? 1 : -1, rear = sgn > 0 ? a : b, front = sgn > 0 ? b : a;
      const move = penS * 0.5 + 0.02;
      if (!rear.inPit) { rear.prog -= move; rear.s = mod(rear.prog + START_S, L); }
      if (!front.inPit) { front.prog += move * 0.3; front.s = mod(front.prog + START_S, L); }
      const rel = Math.abs(rear.v - front.v);
      if (rear.v > front.v) rear.v = lerp(rear.v, front.v * 0.97, 0.6);
      else front.v = Math.max(front.v, rear.v * 1.01);
      side = dd >= 0 ? 1 : -1;
      a.d -= side * 0.02; b.d += side * 0.02;
      if (rear.bumpCd <= 0 && front.bumpCd <= 0 && rel > 2.5) {
        const dmg = clamp(rel * 2.6, 16, 62);
        damageCar(rear, 'front', dmg);
        damageCar(front, 'rear', dmg * 0.85);
      }
    }
    // keep within track walls
    for (const c of [a, b]) {
      if (c.inPit) continue;
      const lim = trackLimits(c.s, c.d);
      if (lim.blockD !== null) c.d = Math.min(c.d, lim.blockD - 0.55);
      c.d = clamp(c.d, lim.dMin, lim.dMax);
    }
    if ((a.isPlayer || b.isPlayer) && a.bumpCd <= 0 && b.bumpCd <= 0) {
      a.bumpCd = b.bumpCd = 0.45; G.shake = Math.max(G.shake || 0, 0.3); noiseBurst(.12, .16, 420);
      const other = a.isPlayer ? b : a;
      if (G.player && !G.player.inPit) { G.player.psi += (G.player.d >= other.d ? 1 : -1) * 0.018; }
    } else if (a.bumpCd <= 0 && b.bumpCd <= 0) {
      a.bumpCd = b.bumpCd = 0.45;
    }
  }
}

function checkLaps(c) {
  if (c.finished) return;
  const L = TRACK.L, laps = G.laps;
  if (c.prog >= laps * L) {
    c.finished = true; c.finishTime = G.raceT;
    if (!c.isPlayer) { c.lap = laps; c.v *= 0.9; G.finishOrder.push(c); }
    if (c.isPlayer) playerFinished(c);
    return;
  }
  const lapNow = Math.max(1, Math.floor(c.prog / L) + 1);
  if (lapNow > c.lap) {
    for (let k = c.lap; k < lapNow; k++) {
      const lt = G.raceT - c.lapStartT;
      if (k >= 1 && lt > 1 && lt < 600) {
        c.lapTimes.push(lt); c.lastLap = lt;
        if (!c.bestLap || lt < c.bestLap) c.bestLap = lt;
        if (c.isPlayer) {
          if (lt <= 400) { G.playerBestThisRace = Math.min(G.playerBestThisRace || 1e9, lt); }
          if (lt === c.bestLap) { if (k > 1) { setBig('FASTEST LAP  ' + fmtTime(lt), 'gold', 1.5); sfx(880, .12, 'triangle', .05); sfx(1320, .2, 'triangle', .05, 0, .12); } }
        }
      }
    }
    c.lapStartT = G.raceT; c.lap = lapNow;
    if (c.isPlayer) {
      if (c.lap === laps) { setBig('FINAL LAP', 'gold', 1.8); sfx(700, .15, 'square', .06); sfx(900, .25, 'square', .06, 0, .15); }
      else { sfx(760, .1, 'triangle', .05); }
      if (c.lap < laps && (c.tyre < 68 || c.fuel < 60)) toast('PIT WINDOW OPEN — KEEP LEFT INTO THE PIT LANE', 3.2);
      else if (c.lap < laps && c.aiPitLaps) { }
    }
  }
}

function startRace() {
  audioInit();
  G.state = 'countdown'; G.countdown = 0; G.cdStage = -1; G.raceT = 0; G.finishT = 0; G.goT = 0; G.order = null;
  UI.screen = 'race';
  G.playerBestThisRace = 0; G.playerFinishedFlag = false; G.camOrbit = 0;
  setupCars();
  showLamps(0, false); $('lights').classList.remove('off');
  $('ov').classList.add('hide'); $('hud').classList.remove('off');
  $('pitbox').classList.remove('show');
  setBig('', '', 0.01); $('toast').classList.remove('show');
  if ($('bigmsg')) $('bigmsg').className = '';
  G.lampsOn = 0;
  sfx(440, .08, 'square', .04);
  resetCamera();
}

function playerFinished(c) {
  c.finished = true; c.finishTime = G.raceT;
  G.finishOrder.push(c);
  if (G.state === 'race') {
    G.state = 'finishing'; G.finishT = 0;
    setBig('FINISH!', 'gold', 2.2);
    sfx(660, .15, 'square', .07); sfx(880, .15, 'square', .07, 0, .16); sfx(1100, .4, 'square', .08, 0, .32);
    if (navigator.vibrate) { try { navigator.vibrate(60); } catch (e) { } }
  }
}

function updateCountdown(dt) {
  const p = G.player;
  G.time += dt; G.countdown += dt;
  // rev engine, let player blip throttle
  playerUpdate(p, dt, true);
  // lights sequence: 1st on at .55s, one every .6s, lights out at 3.85s
  const t = G.countdown, on = t < .55 ? 0 : Math.min(5, Math.floor((t - .55) / .6) + 1);
  if (on !== G.lampsOn) { G.lampsOn = on; if (on > 0 && on <= 5) sfx(330 + on * 30, .12, 'square', .06); }
  showLamps(t < 3.85 ? on : 0, false);
  for (const c of G.cars) placeCarMesh(c, dt);
  if (t >= 3.85) {
    G.state = 'race'; G.raceT = 0; G.goT = 0; showLamps(0, true);
    $('lights').classList.add('off');
    setBig('GO!', 'green', 1.0);
    sfx(880, .3, 'square', .08); noiseBurst(.3, .2, 1200);
    // stagger rival launch (tighter reactions for tougher racing)
    G.rivals.forEach((c, i) => { c.aiReact = 0.01 + (6 - i) * 0.015 + Math.random() * 0.06; c.lapStartT = 0; });
    p.lapStartT = 0; p.aiReact = 0;
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { } }
  }
}

function updateRace(dt) {
  const p = G.player; G.time += dt; G.raceT += dt; G.goT += dt;
  if (G.goT > 1.4) { showLamps(0, false); }
  // player
  playerUpdate(p, dt, false);
  // rivals
  for (const c of G.rivals) {
    c.bumpCd = Math.max(0, (c.bumpCd || 0) - dt);
    if (G.raceT < c.aiReact) { c.v = 0; c.thr = 1; c.brk = 0; continue; }
    aiUpdate(c, dt);
  }
  carCollisions();
  for (const c of G.cars) { checkLaps(c); }
  for (const c of G.cars) placeCarMesh(c, dt);
  // bottom-out / off-track camera effects
  if (p.offTrack > 0.5 && p.v > 10) { G.shake = Math.max(G.shake, 0.22); }
  if (p.surface === 'kerb' && p.v > 15) { G.shake = Math.max(G.shake, 0.1); }
  if (p.boost) { G.shake = Math.max(G.shake, 0.14); }
  // standings
  G.order = computeStandings();
  G.player.racePos = G.order.indexOf(p) + 1;
  // out-of-fuel notice
  if (p.fuel <= 0 && !G.fuelHint) { G.fuelHint = true; toast('OUT OF FUEL! ENGINE IN LIMP MODE — PIT NOW', 3); }
  if (p.fuel > 5) G.fuelHint = false;
}
function updateFinishing(dt) {
  G.time += dt; G.raceT += dt; G.finishT += dt;
  playerUpdate(G.player, dt, false);
  for (const c of G.rivals) aiUpdate(c, dt);
  carCollisions();
  for (const c of G.cars) { if (!c.isPlayer) checkLaps(c); placeCarMesh(c, dt); }
  G.order = computeStandings(); G.player.racePos = G.order.indexOf(G.player) + 1;
  if (G.finishT >= 1.7) startCelebrate(G.player.racePos);   // party first, results on request
}

function showResults() {
  if (G.state === 'results') return;
  G.state = 'results';
  const p = G.player, order = computeStandings(), rank = p.racePos, laps = G.laps;
  const fastest = Math.min(...G.cars.map(c => c.bestLap > 0 ? c.bestLap : 1e9));
  const flBonus = (p.bestLap > 0 && p.bestLap <= fastest + 1e-6) ? 80 : 0;
  const rc = rankCoins(rank, laps), total = rc + flBonus;
  SAVE.coins += total; SAVE.races++; if (rank === 1) SAVE.wins++; if (rank < SAVE.bestRank) SAVE.bestRank = rank;
  if (p.bestLap > 0 && (!SAVE.bestLap || p.bestLap < SAVE.bestLap)) SAVE.bestLap = p.bestLap;
  saveGame();
  G.results = { rank, rc, flBonus, total, order, fastest, finishTime: p.finishTime };
  const medal = rank === 1 ? 'WINNER!' : rank <= 3 ? 'PODIUM!' : rank <= 6 ? 'POINTS!' : 'FINISHED';
  // rivals still on track when the flag falls get a projected finish time from their remaining distance
  // (same assumed pace for everyone, so the projected times stay in classification order)
  const estT = c => c.finished ? c.finishTime : G.raceT + Math.max(0, laps * TRACK.L - c.prog) / 58;
  const leadT = estT(order[0]);
  const rows = order.map((c, i) => {
    const tStr = c.finished ? fmtTime(c.finishTime) : fmtTime(estT(c));
    let gap = '';
    if (i > 0) gap = ' +' + Math.max(0, estT(c) - leadT).toFixed(1) + 's';
    const best = c.bestLap > 0 ? fmtTime(c.bestLap) : '--';
    const pit = c.pitStops ? ' · ' + c.pitStops + ' PIT' : '';
    return '<tr class="' + (c.isPlayer ? 'me' : '') + '"><td>' + (i + 1) + '</td><td><i style="background:' + c.team.css + '"></i>' + c.team.name + '</td><td>' + c.name + (c.isPlayer ? ' <span style="color:#ffd23f">★</span>' : '') + '</td><td>' + tStr + '<span style="color:#8ea2c4">' + gap + '</span></td><td>' + best + pit + '</td></tr>';
  }).join('');
  const html = '<div class="panel"><div class="kicker">RACE COMPLETE · ' + laps + ' LAPS · ' + TRACK.name + '</div>' +
    '<div class="resultTop"><div><div class="sub" style="margin-top:8px">' + medal + '</div><div class="posBig">P' + rank + '<small>/8</small></div></div>' +
    '<div style="flex:1;min-width:220px"><table class="resTable"><thead><tr><th>POS</th><th>TEAM</th><th>DRIVER</th><th>TIME</th><th>BEST LAP</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '<div class="coinGrid"><div class="coinBox"><span>RANK P' + rank + ' REWARD</span><b>+' + rc + ' ●</b></div>' +
    '<div class="coinBox"><span>FASTEST LAP BONUS</span><b>' + (flBonus ? '+' + flBonus + ' ●' : '—') + '</b></div>' +
    '<div class="coinBox total"><span>TOTAL EARNED</span><b>+' + total + ' ●</b></div></div>' +
    '<div class="foot"><div class="wallet">' + SAVE.coins + ' COINS</div><div class="rowbtns" style="margin-top:0">' +
    '<button class="btn" id="rCeleb">🍩 CELEBRATE</button>' +
    '<button class="btn gold" id="rAgain">↻ RACE AGAIN</button><button class="btn cyan" id="rGarage">🔧 GARAGE</button><button class="btn ghost" id="rMenu">MENU</button></div></div>' +
    '<p class="sub" style="margin-top:14px;font-size:13px">Your fastest lap ' + fmtTime(p.bestLap) + ' · Race time ' + fmtTime(p.finishTime) + ' · Wall hits ' + p.wallHits + ' · Top speed ' + Math.round(p.topSpeed * 3.6) + ' km/h</p></div>';
  show(html); $('hud').classList.add('off');
  if ($('rCeleb')) $('rCeleb').onclick = () => startCelebrate(rank);
  $('rAgain').onclick = () => startRace();
  $('rGarage').onclick = () => { G.state = 'menu'; openGarage(); };
  $('rMenu').onclick = () => { G.state = 'menu'; openMenu(); };
  sfx(660, .15, 'square', .06); sfx(880, .15, 'square', .06, 0, .15); sfx(1100, .3, 'square', .07, 0, .3); sfx(1320, .45, 'triangle', .07, 0, .45);
}

/* --------------------- top-2 victory celebration / donuts ------------- */
G.celebMode = 'donut';
G.celebT = 0;
G.celebAngle = 0;
function startCelebrate(rank, fromMenu) {
  const p = G.player; if (!p) return;
  G.state = 'celebrate'; G.celebMode = 'donut'; G.celebT = 0; G.celebAngle = 0; G.celebRank = rank || 1;
  G.celebFromMenu = !!fromMenu;
  resetSkidMarks();
  clearDebris();
  // place car cleanly on the start/finish straight for the victory show
  const sp = TRACK.sample(START_S, {});
  p.x = sp.x; p.z = sp.z; p.yawT = sp.yaw; p.yaw = sp.yaw; p.s = START_S; p.d = 0; p.v = 12; p.prevSkid = null;
  p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.set(0, p.yaw, 0);
  $('hud').classList.add('off');
  const html = '<div style="position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);transform:translateX(-50%);display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center;padding:10px 14px;background:rgba(8,12,22,.88);border:1px solid var(--line);border-top:3px solid var(--gold);box-shadow:0 12px 34px rgba(0,0,0,.55);pointer-events:auto">' +
    '<button class="btn sm gold" data-cm="donut">🍩 DONUTS</button>' +
    '<button class="btn sm" data-cm="burnout">🔥 BURNOUT</button>' +
    '<button class="btn sm cyan" data-cm="wave">🏁 VICTORY</button>' +
    '<button class="btn sm ghost" id="cBack">' + (fromMenu ? '← MENU' : 'SEE RESULTS ▶') + '</button></div>';
  ovEl.classList.remove('home', 'side');
  ovEl.style.background = 'none'; ovEl.style.backdropFilter = 'none'; ovEl.style.pointerEvents = 'none';
  ovEl.innerHTML = html; ovEl.classList.remove('hide');
  ovEl.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => {
    G.celebMode = b.dataset.cm; G.celebT = 0; p.prevSkid = null;
  });
  $('cBack').onclick = () => {
    ovEl.style.background = ''; ovEl.style.backdropFilter = ''; ovEl.style.pointerEvents = '';
    if (G.celebFromMenu) { openMenu(); }
    else { G.state = 'finishing'; showResults(); }
  };
  setBig(fromMenu ? 'CELEBRATE!' : (rank === 1 ? 'P1 CHAMPION!' : rank === 2 ? 'P2 PODIUM!' : rank === 3 ? 'P3 PODIUM!' : 'P' + rank + ' FINISHED!'), 'gold', 2.0);
  resetCamera();
}
function updateCelebrate(dt) {
  const p = G.player; if (!p) return;
  G.time += dt; G.celebT += dt;
  const sp = TRACK.sample(START_S, {});
  const cx = sp.x, cz = sp.z;
  p.thr = 1; p.brk = 0; p.boost = false; p.boostVis = 0;
  if (G.celebMode === 'donut') {
    // real F1 dragged-tail donut: front axle stays tight near center while the rear end whips out wide sideways
    const omega = 3.05;
    G.celebAngle += dt * omega;
    const a = G.celebAngle;
    const rFront = 1.35 + Math.sin(G.celebT * 0.9) * 0.18;
    const frontX = cx + Math.cos(a) * rFront;
    const frontZ = cz + Math.sin(a) * rFront;
    // car forward (+Z local) points along tangent with nose angled inward so rear swings out wide
    const dirX = -Math.sin(a), dirZ = Math.cos(a);
    const tangentYaw = Math.atan2(dirX, dirZ);
    p.yaw = tangentYaw - 0.58 + Math.sin(G.celebT * 4.2) * 0.05;
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    // anchor car center 1.78m behind front axle so the rear axle drags around a huge ~4.2m outer circle
    p.x = frontX - sy * 1.78;
    p.z = frontZ - cy * 1.78;
    p.v = 24; p.rpm = 0.94 + 0.05 * Math.sin(G.time * 22); p.steer = 0.36; p.steerN = 0.85;
    p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.set(0, p.yaw, 0);
    const ud = p.mesh.userData;
    if (ud.tilt) {
      // strong outward lean + rear squat + subtle wheel-hop vibration from dragging the tail sideways
      ud.tilt.rotation.z = lerp(ud.tilt.rotation.z, 0.068 + Math.sin(G.time * 28) * 0.008, Math.min(1, dt * 8));
      ud.tilt.rotation.x = lerp(ud.tilt.rotation.x, -0.028 + Math.sin(G.time * 34) * 0.006, Math.min(1, dt * 8));
    }
    if (ud.lightMat) ud.lightMat.color.setHex(0xff2a2a);
    p.wheelSpin += 38 * dt;
    for (const w of ud.wheels) { w.userData.mesh.rotation.x = w.userData.front ? p.wheelSpin * 0.25 : p.wheelSpin; w.rotation.y = w.userData.front ? -0.34 : 0; }
    // blast dense billowing tyre smoke outward & backward from the dragged rear tyres
    p.smokeAcc = (p.smokeAcc || 0) + dt * 60;
    while (p.smokeAcc >= 1) {
      p.smokeAcc -= 1;
      for (const side of [-0.84, 0.84]) {
        const wx = p.x + side * cy - 1.86 * sy, wz = p.z - side * sy - 1.86 * cy;
        spawnParticle(wx, wz, 'heavySmoke', {
          vx: -sy * 3.2 - cy * 2.8 + rnd(-1.1, 1.1), vz: -cy * 3.2 + sy * 2.8 + rnd(-1.1, 1.1),
          vy: rnd(0.9, 2.3), s0: rnd(0.58, 0.84), grow: rnd(4.6, 6.4), a0: rnd(0.48, 0.66),
          max: rnd(1.05, 1.6), y: 0.24, dark: Math.random() < 0.22
        });
      }
    }
    if (Math.random() < dt * 12) spawnParticle(p.x - sy * 2.4, p.z - cy * 2.4, 'spark', { y: 0.3 });
    updateCarSkidMarks(p, true, false);
  } else if (G.celebMode === 'burnout') {
    // heavy front-locked burnout pouring massive billowing smoke clouds from both rear tyres
    p.x = cx; p.z = cz; p.yaw = sp.yaw + Math.sin(G.celebT * 11) * 0.03 + Math.sin(G.celebT * 29) * 0.012;
    p.v = 12; p.rpm = 0.98; p.brk = 1; p.steer = 0; p.steerN = 0;
    p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.set(0, p.yaw, 0);
    const ud = p.mesh.userData;
    if (ud.tilt) {
      ud.tilt.rotation.x = lerp(ud.tilt.rotation.x, -0.022 + Math.sin(G.time * 42) * 0.008, Math.min(1, dt * 10));
      ud.tilt.rotation.z = lerp(ud.tilt.rotation.z, Math.sin(G.time * 21) * 0.014, Math.min(1, dt * 10));
    }
    if (ud.lightMat) ud.lightMat.color.setHex(0xff2a2a);
    p.wheelSpin += 42 * dt;
    for (const w of ud.wheels) { w.userData.mesh.rotation.x = w.userData.front ? 0 : p.wheelSpin; w.rotation.y = 0; }
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    p.smokeAcc = (p.smokeAcc || 0) + dt * 68;
    while (p.smokeAcc >= 1) {
      p.smokeAcc -= 1;
      for (const side of [-0.84, 0.84]) {
        const wx = p.x + side * cy - 1.86 * sy, wz = p.z - side * sy - 1.86 * cy;
        spawnParticle(wx, wz, 'heavySmoke', {
          vx: -sy * rnd(2.2, 5.5) + cy * rnd(-1.6, 1.6), vz: -cy * rnd(2.2, 5.5) - sy * rnd(-1.6, 1.6),
          vy: rnd(1.2, 3.0), s0: rnd(0.75, 1.05), grow: rnd(5.2, 7.2), a0: rnd(0.55, 0.72),
          max: rnd(1.2, 1.9), y: 0.28, jx: 0.14, jz: 0.14, dark: Math.random() < 0.2
        });
      }
    }
    // persistent twin smoking rubber patches directly under rear tyres
    pushSkidQuad(p.x - 0.84 * cy - 2.3 * sy, p.z + 0.84 * sy - 2.3 * cy, p.x - 0.84 * cy - 1.2 * sy, p.z + 0.84 * sy - 1.2 * cy, 0.24);
    pushSkidQuad(p.x + 0.84 * cy - 2.3 * sy, p.z - 0.84 * sy - 2.3 * cy, p.x + 0.84 * cy - 1.2 * sy, p.z - 0.84 * sy - 1.2 * cy, 0.24);
    updateCarSkidMarks(p, false, false);
  } else {
    // victory fireworks / stars burst into the sky with realistic gravity + flutter
    p.x = cx; p.z = cz; p.yaw = sp.yaw + Math.sin(G.celebT * 2.4) * 0.42;
    p.v = 12; p.rpm = 0.74 + 0.24 * Math.sin(G.time * 9); p.boostVis = 0.7 + 0.3 * Math.sin(G.time * 14);
    p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.set(0, p.yaw, 0);
    const ud = p.mesh.userData;
    if (ud.tilt) { ud.tilt.rotation.z = lerp(ud.tilt.rotation.z, Math.sin(G.celebT * 2.4) * 0.03, Math.min(1, dt * 8)); ud.tilt.rotation.x = 0; }
    // periodic firework star bursts on both sides of the car
    if (Math.random() < dt * 2.6) {
      const bx = p.x + rnd(-5.5, 5.5), bz = p.z + rnd(-5.5, 5.5), by = rnd(3.5, 5.8);
      const pal = [0xffd23f, 0xff3b46, 0x25e0ff, 0x2ee66b, 0xffffff];
      const mainCol = pal[(Math.random() * pal.length) | 0];
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * TAU + rnd(-0.2, 0.2), spd = rnd(2.2, 5.8);
        spawnParticle(bx, bz, 'star', {
          y: by, color: i % 3 === 0 ? 0xffffff : mainCol,
          vx: Math.cos(ang) * spd, vz: Math.sin(ang) * spd, vy: rnd(1.5, 6.2),
          s0: rnd(0.22, 0.38), max: rnd(1.0, 1.8)
        });
      }
      firework();
    }
    // steady stream of golden celebration sparks rising near the car
    if (Math.random() < dt * 26) spawnParticle(p.x + rnd(-3.8, 3.8), p.z + rnd(-3.8, 3.8), 'star', { y: rnd(0.8, 2.2), color: 0xffd23f, vy: rnd(4.0, 7.5), s0: rnd(0.16, 0.28) });
    updateCarSkidMarks(p, false, false);
  }
}


/* ============================ 11. CAMERA / RENDER ===================== */
const CAM = { px: 0, py: 3, pz: -8, lx: 0, ly: 1, lz: 0, fov: 62, roll: 0, init: false, orbit: 0, blur: 0, boostSm: 0 };
function resetCamera() { CAM.init = false; CAM.blur = 0; CAM.boostSm = 0; }
const _dirv = [0, 0];
function dirOf(a) { _dirv[0] = Math.sin(a); _dirv[1] = Math.cos(a); return _dirv; }

function updateCamera(dt) {
  const p = G.player; if (!p) return;
  const st = G.state;
  dt = Math.min(dt, 0.05);
  let tx, ty, tz, lx, ly, lz, fovT = 62, snap = false, rotZ = 0, blurT = 0, kPos = 9, kLook = 14;
  const cx = p.x, cz = p.z, yawT = p.yawT || 0, psi = p.psi || 0, phi = p.phi || 0, v = p.v || 0;
  const sf = clamp(v / 86, 0, 1.35);
  const bv = p.boostVis || 0; CAM.boostSm = lerp(CAM.boostSm, bv, Math.min(1, dt * 6));
  const bsm = CAM.boostSm;

  if (st === 'menu' || st === 'results' || st === 'celebrate') {
    // showcase orbit around the player's car (wider dramatic sweep during victory donuts)
    const isCel = st === 'celebrate';
    const a = isCel ? (G.time * 0.42) : (yawT + Math.PI - 0.62 + 0.62 * Math.sin(G.time * 0.21));
    const d = dirOf(a), R = isCel ? 9.8 : 7.4, h = isCel ? 3.4 : (2.35 + 0.55 * Math.sin(G.time * 0.17));
    const sp0 = isCel ? TRACK.sample(START_S, {}) : null;
    const ox = isCel ? sp0.x : cx, oz = isCel ? sp0.z : cz;
    tx = ox + d[0] * R; ty = h; tz = oz + d[1] * R;
    const f = dirOf(yawT);
    lx = ox + (isCel ? 0 : f[0] * 0.4 + Math.sin(G.time * 0.23) * 0.25); ly = isCel ? 0.75 : 0.62; lz = oz + (isCel ? 0 : f[1] * 0.4);
    fovT = isCel ? 52 : 46; blurT = 0; kPos = isCel ? 6 : 4; kLook = isCel ? 8 : 6; snap = !CAM.init;
  } else if (st === 'countdown') {
    // sweep from a head-on hero shot to the chase position as the lights come on
    const ct = clamp((G.countdown || 0) / 3.2, 0, 1), e = ct * ct * (3 - 2 * ct);
    const ang = yawT + Math.PI * 0.9 * (1 - e);
    const d = dirOf(ang), f = dirOf(yawT);
    const dist = lerp(11.5, 5.9, e), h = lerp(1.35, 2.15, e);
    tx = cx + d[0] * dist; ty = h; tz = cz + d[1] * dist;
    lx = cx + f[0] * lerp(-0.6, 3.4, e) + (1 - e) * d[0] * 1.4; ly = lerp(0.55, 0.95, e); lz = cz + f[1] * lerp(-0.6, 3.4, e) + (1 - e) * d[1] * 1.4;
    fovT = lerp(42, 60, e); blurT = 0.010 * e * e; kPos = 30; kLook = 30; snap = !CAM.init;
  } else {
    // chase camera
    const ang = yawT + clamp(phi, -0.5, 0.5) * 0.8;
    const d = dirOf(ang), f = dirOf(yawT + clamp(psi, -0.4, 0.4) * 0.35);
    const back = 5.55 + sf * 1.05 + bsm * 0.45;
    const h = 2.12 + sf * 0.22;
    const side = clamp((p.steerN || 0) * 0.45, -0.5, 0.5) * 1.3 * (0.25 + 0.75 * sf);
    const fx = Math.cos(ang), fz = -Math.sin(ang); // right vector of dir(ang)
    tx = cx - d[0] * back + fx * side; ty = h; tz = cz - d[1] * back + fz * side;
    const la = 3.0 + sf * 3.6;
    lx = cx + f[0] * la; ly = 0.98 + sf * 0.1; lz = cz + f[1] * la;
    fovT = 57 + sf * 15 + bsm * 8;
    blurT = sf * sf * 0.042 + bsm * 0.034;
    if ((p.offTrack || 0) > 0.5) blurT *= 0.6;
    rotZ = -clamp((p.steerN || 0) * 0.45, -0.5, 0.5) * 0.11 * (0.3 + sf);
    snap = !CAM.init;
  }
  fovT = clamp(fovT, 30, 92);
  if (snap) { CAM.px = tx; CAM.py = ty; CAM.pz = tz; CAM.lx = lx; CAM.ly = ly; CAM.lz = lz; CAM.fov = fovT; CAM.roll = 0; CAM.init = true; }
  else {
    const ap = 1 - Math.exp(-kPos * dt), al = 1 - Math.exp(-kLook * dt);
    CAM.px = lerp(CAM.px, tx, ap); CAM.py = lerp(CAM.py, ty, ap); CAM.pz = lerp(CAM.pz, tz, ap);
    CAM.lx = lerp(CAM.lx, lx, al); CAM.ly = lerp(CAM.ly, ly, al); CAM.lz = lerp(CAM.lz, lz, al);
    CAM.fov = lerp(CAM.fov, fovT, 1 - Math.exp(-5 * dt));
    CAM.roll = lerp(CAM.roll, rotZ, 1 - Math.exp(-6 * dt));
  }
  blurT = clamp(blurT, 0, 0.09);
  CAM.blur = lerp(CAM.blur, blurT, 1 - Math.exp(-5 * dt));

  // impact shake
  G.shake = Math.max(0, (G.shake || 0) - dt * 2.4);
  G.flash = Math.max(0, (G.flash || 0) - dt * 2.2);
  const sh = (G.shake || 0) * 0.16, t = G.time * 60;
  const shx = sh * Math.sin(t * 1.7 + 0.3), shy = sh * Math.sin(t * 2.3 + 1.1);

  camera.position.set(CAM.px + shx, CAM.py + shy, CAM.pz);
  camera.lookAt(CAM.lx + shx * 0.5, CAM.ly + shy * 0.5, CAM.lz);
  camera.rotateZ(CAM.roll + sh * 0.15 * Math.sin(t * 1.3));
  if (Math.abs(camera.fov - CAM.fov) > 0.01) { camera.fov = CAM.fov; camera.updateProjectionMatrix(); }

  // post uniforms
  blurMat.uniforms.uStrength.value = CAM.blur;
  const tint = blurMat.uniforms.uTint.value;
  tint.set(1 + bsm * 0.03, 1 + bsm * 0.05, 1 + bsm * 0.11);
  const mc = blurMat.uniforms.uCenter.value;
  mc.set(0.5, st === 'race' || st === 'finishing' ? 0.49 : 0.47);
  // speed vignette (CSS)
  if (vigEl) {
    const a = 0.42 * sf * sf + bsm * 0.3;
    vigEl.style.background = 'radial-gradient(ellipse at 50% 52%, transparent 46%, rgba(2,6,18,' + a.toFixed(3) + ') 100%)';
  }
}
const vigEl = document.getElementById('vig');

function render() {
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.clear();
  renderer.render(blurScene, blurCam);
  renderer.clearDepth();
  renderer.render(pscene, camera);
}


/* ============================ 12. HUD / MINIMAP ======================= */
const EL = {
  hPos: $('hPos'), hLap: $('hLap'), hLaps: $('hLaps'), hTime: $('hTime'), hLast: $('hLast'), hBest: $('hBest'),
  hGear: $('hGear'), kmh: $('kmh'), rpmBar: $('rpmBar'), nitroTxt: $('nitroTxt'), nitroBar: $('nitroBar'), barNitro: $('barNitro'),
  tyreTxt: $('tyreTxt'), tyreBar: $('tyreBar'), fuelTxt: $('fuelTxt'), fuelBar: $('fuelBar'),
  pitbox: $('pitbox'), pitT: $('pitT'), pitBar: $('pitBar'), pitS: $('pitS'), board: $('board'), mapLap: $('mapLap'), map: $('map')
};
const MM = { s: 1, ox: 0, oz: 0, W: 368, H: 316, layer: null, trail: [] };
function mmX(x) { return MM.ox + (x - TRACK.bounds.x0) * MM.s; }
function mmZ(z) { return MM.oz + (z - TRACK.bounds.z0) * MM.s; }
function initMinimap() {
  const W = EL.map.width, H = EL.map.height; MM.W = W; MM.H = H;
  const b = TRACK.bounds, dx = b.x1 - b.x0, dz = b.z1 - b.z0, padX = 26, padTop = 20, padBot = 24;
  MM.s = Math.min((W - padX * 2) / dx, (H - padTop - padBot) / dz);
  MM.ox = (W - dx * MM.s) / 2; MM.oz = (H - dz * MM.s) / 2 + 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  function trace(off) {
    x.beginPath();
    const N = TRACK.N, step = 3;
    for (let i = 0; i <= N; i += step) {
      const j = i % N, px = mmX(TRACK.cx[j] + TRACK.nx[j] * (off || 0)), pz = mmZ(TRACK.cz[j] + TRACK.nz[j] * (off || 0));
      if (i === 0) x.moveTo(px, pz); else x.lineTo(px, pz);
    }
    x.closePath();
  }
  // pit lane (drawn first, under the track ribbon)
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.beginPath();
  for (let s = PIT.in0; s <= PIT.out1; s += 6) {
    const t = TRACK.sample(mod(s, TRACK.L), {}), dd = lerp(PIT.wallD + 1.2, PIT.laneD, Math.min(1, (s - PIT.in0) / 20, (PIT.out1 - s) / 20));
    const px = mmX(t.x + t.nx * dd), pz = mmZ(t.z + t.nz * dd);
    if (s === PIT.in0) x.moveTo(px, pz); else x.lineTo(px, pz);
  }
  x.strokeStyle = 'rgba(255,201,60,.85)'; x.lineWidth = 3.2; x.stroke();
  // pit box tick
  const tb = TRACK.sample(PIT.box, {});
  x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(mmX(tb.x + tb.nx * PIT.laneD), mmZ(tb.z + tb.nz * PIT.laneD), 4, 0, TAU); x.fill();
  // track outline layers
  trace(0); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 17; x.stroke();
  trace(0); x.strokeStyle = 'rgba(160,185,230,.34)'; x.lineWidth = 12.5; x.stroke();
  trace(0); x.strokeStyle = '#0b1020'; x.lineWidth = 8.5; x.stroke();
  trace(0); x.strokeStyle = 'rgba(210,224,248,.9)'; x.lineWidth = 2.2; x.stroke();
  // start/finish tick
  const ts = TRACK.sample(START_S, {});
  const ax = ts.x + ts.nx * 6.5, az = ts.z + ts.nz * 6.5, bx = ts.x - ts.nx * 6.5, bz = ts.z - ts.nz * 6.5;
  x.strokeStyle = '#ffffff'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(mmX(ax), mmZ(az)); x.lineTo(mmX(bx), mmZ(bz)); x.stroke();
  MM.layer = c;
  MM.box = { x: mmX(tb.x + tb.nx * PIT.laneD), z: mmZ(tb.z + tb.nz * PIT.laneD) };
}
function drawMap() {
  const x = EL.map.getContext('2d'); x.clearRect(0, 0, MM.W, MM.H);
  if (MM.layer) x.drawImage(MM.layer, 0, 0);
  // pit box pulse when player's pit window is active
  const p = G.player; if (!p) return;
  if (G.state === 'race' && !p.inPit && (p.tyre < 68 || p.fuel < 60) && MM.box) {
    const pu = 0.5 + 0.5 * Math.sin(G.time * 6);
    x.strokeStyle = 'rgba(255,210,63,' + (0.35 + 0.55 * pu) + ')'; x.lineWidth = 2.5; x.beginPath(); x.arc(MM.box.x, MM.box.z, 6 + pu * 5, 0, TAU); x.stroke();
  }
  // rivals
  for (const c of G.rivals) {
    if (c.x === undefined) continue;
    const px = mmX(c.x), pz = mmZ(c.z);
    x.beginPath(); x.arc(px, pz, 5.4, 0, TAU); x.fillStyle = '#05070d'; x.fill();
    x.beginPath(); x.arc(px, pz, 4.1, 0, TAU); x.fillStyle = c.team.css; x.fill();
  }
  // player (highlight + pulsing halo)
  const px = mmX(p.x), pz = mmZ(p.z), pu = 0.5 + 0.5 * Math.sin(G.time * 5);
  const gr = x.createRadialGradient(px, pz, 2, px, pz, 20);
  gr.addColorStop(0, 'rgba(37,224,255,' + (0.5 + 0.25 * pu) + ')'); gr.addColorStop(1, 'rgba(37,224,255,0)');
  x.fillStyle = gr; x.beginPath(); x.arc(px, pz, 20, 0, TAU); x.fill();
  x.beginPath(); x.arc(px, pz, 8.4 + pu * 2, 0, TAU); x.strokeStyle = 'rgba(37,224,255,' + (0.85 - 0.5 * pu) + ')'; x.lineWidth = 2.4; x.stroke();
  x.beginPath(); x.arc(px, pz, 6.4, 0, TAU); x.fillStyle = '#05070d'; x.fill();
  x.beginPath(); x.arc(px, pz, 4.9, 0, TAU); x.fillStyle = '#ffe14d'; x.fill();
  x.beginPath(); x.arc(px, pz, 2.0, 0, TAU); x.fillStyle = '#ffffff'; x.fill();
}

const HUD = { acc: 9, sig: '', boardT: 0 };
function updateHud(dt) {
  const p = G.player; if (!p) return;
  const laps = G.laps, st = G.state;
  const lapShow = p.finished ? laps : clamp(Math.floor(Math.max(0, p.prog) / TRACK.L) + 1, 1, laps);
  EL.hPos.textContent = 'P' + (p.racePos || 1);
  EL.hLap.textContent = lapShow; EL.hLaps.textContent = '/' + laps;
  EL.hTime.textContent = fmtTime((st === 'countdown' ? 0 : G.raceT));
  EL.hLast.textContent = p.lastLap > 0 ? fmtTime(p.lastLap) : '--:--.-';
  EL.hBest.textContent = p.bestLap > 0 ? fmtTime(p.bestLap) : '--:--.-';
  EL.hGear.textContent = p.gear || 1;
  EL.kmh.textContent = Math.round(p.v * 3.6);
  EL.rpmBar.style.width = (clamp(p.rpm || 0, 0, 1) * 100).toFixed(1) + '%';
  const nit = clamp(p.nitro, 0, 100);
  EL.nitroTxt.textContent = Math.round(nit) + '%'; setSegs(EL.nitroBar, nit);
  EL.barNitro.classList.toggle('boost', !!p.boost);
  const ty = clamp(p.tyre, 0, 100), fu = clamp(p.fuel, 0, 100);
  EL.tyreTxt.textContent = Math.round(ty) + '%'; setSegs(EL.tyreBar, ty);
  EL.fuelTxt.textContent = Math.round(fu) + '%'; setSegs(EL.fuelBar, fu);
  const tyLow = ty <= 30, fuLow = fu <= 30;
  const barTyre = EL.tyreBar.closest('.bar'), barFuel = EL.fuelBar.closest('.bar');
  if (barTyre) barTyre.classList.toggle('low', tyLow);
  if (barFuel) barFuel.classList.toggle('low', fuLow);
  EL.tyreBar.style.filter = ''; EL.fuelBar.style.filter = '';
  // notify once when tyre or fuel drops into the red zone (<=30%)
  if (G.state === 'race' && !p.inPit && !p.finished) {
    if ((tyLow && !G.tyreLowHint) || (fuLow && !G.fuelLowHint)) {
      if (tyLow) G.tyreLowHint = true;
      if (fuLow) G.fuelLowHint = true;
      const what = tyLow && fuLow ? 'LOW FUEL & TYRES' : tyLow ? 'LOW TYRES' : 'LOW FUEL';
      toast('GO FOR PIT — ' + what + '!', 3.6);
      sfx(520, .09, 'square', .05); sfx(420, .14, 'square', .05, 0, .1);
    }
  }
  if (ty > 40) G.tyreLowHint = false;
  if (fu > 40) G.fuelLowHint = false;
  // pit box
  if (p.inPit && p.pitPhase !== 'none') {
    EL.pitbox.classList.add('show');
    const svc = p.pitPhase === 'service';
    EL.pitS.textContent = p.pitPhase === 'toBox' ? 'ENTERING BOX — LIMITER ' + Math.round(PIT.limit * 3.6) + ' KM/H' : svc ? 'TYRES + FUEL CHANGE' : p.pitPhase === 'release' ? 'RELEASED — LIMITER ON' : 'MISSED BOX — DRIVE THROUGH';
    EL.pitT.textContent = svc ? p.pitTimer.toFixed(1) + ' / ' + playerStats().pitTime.toFixed(1) + 's' : '';
    EL.pitBar.style.width = svc ? clamp(p.pitTimer / playerStats().pitTime, 0, 1) * 100 + '%' : '0%';
  } else EL.pitbox.classList.remove('show');
  // map
  EL.mapLap.textContent = 'L' + lapShow + '/' + laps;
  drawMap();
  // standings board
  HUD.acc += dt;
  if (HUD.acc > 0.12) { HUD.acc = 0; updateBoard(); }
}
function updateBoard() {
  const order = G.order || computeStandings();
  let sig = '';
  for (const c of order) sig += (c.isPlayer ? 'P' : c.aiIdx) + ',';
  const lead = order[0];
  let html = '';
  for (let i = 0; i < order.length; i++) {
    const c = order[i];
    let gap = '';
    if (i === 0) gap = c.finished ? 'FIN' : 'LEAD';
    else {
      const ahead = order[i - 1];
      gap = c.finished ? 'FIN' : (ahead.finished ? '—' : '+' + Math.max(0, (ahead.prog - c.prog) / Math.max(22, c.v)).toFixed(1));
    }
    if (c.inPit) gap = 'PIT';
    html += '<div class="bd' + (c.isPlayer ? ' me' : '') + '" style="border-left-color:' + c.team.css + '"><i>' + (i + 1) + '</i><span>' + (c.isPlayer ? c.name : c.name) + '</span><em>' + gap + '</em></div>';
  }
  if (html !== HUD.sig) { EL.board.innerHTML = html; HUD.sig = html; }
}


/* ============================ 13. UI / INPUT / LOOP =================== */
const ovEl = $('ov');
const UI = { screen: 'menu' };
function show(html) { ovEl.classList.remove('home', 'side'); ovEl.innerHTML = html; ovEl.classList.remove('hide'); }
function hideOv() { ovEl.classList.add('hide'); ovEl.innerHTML = ''; }

// top-down outline of the selected circuit
function drawTrackPreview() {
  const cv = $('mPreview'); if (!cv || !TRACK) return;
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, T = TRACK;
  const x0 = Math.min(...T.cx), x1 = Math.max(...T.cx), z0 = Math.min(...T.cz), z1 = Math.max(...T.cz);
  const k = Math.min((W - 60) / (x1 - x0), (H - 60) / (z1 - z0));
  const X = v => W / 2 + (v - (x0 + x1) / 2) * k, Z = v => H / 2 + (v - (z0 + z1) / 2) * k;
  const path = () => { x.beginPath(); for (let i = 0; i < T.N; i += 4) x.lineTo(X(T.cx[i]), Z(T.cz[i])); x.closePath(); };
  x.clearRect(0, 0, W, H); x.lineJoin = x.lineCap = 'round';
  path(); x.strokeStyle = TRACK_DEFS[TRACK_IDX].css; x.lineWidth = 18; x.stroke();
  path(); x.strokeStyle = '#141c2e'; x.lineWidth = 11; x.stroke();
  const p = {};
  x.beginPath(); for (let s = PIT.in0; s <= PIT.out1; s += 4) { T.place(s, PIT.laneD * smooth(PIT.in0, PIT.in1, s) * (1 - smooth(PIT.out0, PIT.out1, s)), p); x.lineTo(X(p.x), Z(p.z)); }
  x.strokeStyle = '#25e0ff'; x.lineWidth = 3; x.stroke();
  T.place(START_S, 0, p); x.fillStyle = '#fff'; x.beginPath(); x.arc(X(p.x), Z(p.z), 8, 0, TAU); x.fill();
  x.font = '600 20px Barlow, sans-serif'; x.textAlign = 'left'; x.fillText((T.L / 1000).toFixed(2) + ' km', 6, H - 6);
  x.textAlign = 'right'; x.fillText('● Start   ━ Pit lane (blue)', W - 6, H - 6);
}

function openMenu() {
  G.state = 'menu'; G.paused = false; G.time = 0; UI.screen = 'menu';
  hideOv(); setupCars(); resetCamera();
  $('hud').classList.add('off'); $('pitbox').classList.remove('show'); $('toast').classList.remove('show');
  const s = SAVE;
  const lapChips = [3, 5, 7].map(l => '<button class="chip' + (l === s.laps ? ' on' : '') + '" data-laps="' + l + '">' + l + ' LAPS · ×' + LAP_FACTOR[l] + '</button>').join('');
  const trkChips = TRACK_DEFS.map((t, i) => '<button class="trk' + (i === TRACK_IDX ? ' on' : '') + '" data-track="' + i + '" style="--tc:' + t.css + '"><span class="tdot"></span><span class="tn">' + t.name + '</span><span class="ts"><b>' + t.km + ' KM</b> · ' + t.tag + '</span></button>').join('');
  const keyHelp = [['W / ▲', 'Throttle'], ['S / ▼', 'Brake'], ['A D / ◀ ▶', 'Steer (auto drift)'], ['Space', 'Nitro'], ['P / Esc', 'Pause'], ['M / F', 'Mute, fullscreen']].map(k => '<kbd>' + k[0] + '</kbd><span>' + k[1] + '</span>').join('');
  const html = '<div class="home-menu"><h1 class="title">F1GP<span>BROWSER</span></h1>' +
    '<p class="sub">' + s.coins + ' coins. Best finish ' + (s.bestRank <= 8 ? 'P' + s.bestRank : '—') + ', wins ' + s.wins + '.</p>' +
    '<div class="lbl">Circuit</div><div class="trkGrid" id="mTracks">' + trkChips + '</div>' +
    '<canvas id="mPreview" width="640" height="300"></canvas>' +
    '<div class="lbl">Race distance</div><div class="chips" id="mLaps">' + lapChips + '</div></div>' +
    '<div class="modal" id="mModal" hidden><div class="dlg" role="dialog" aria-label="How to play"><button class="x" id="mClose" aria-label="Close">×</button><h2>How to play</h2><div class="keys">' + keyHelp + '</div><p class="sub">Stay left onto the pit slip road for fresh tyres and fuel. Earn coins to upgrade your car in the garage.</p></div></div>' +
    '<div class="home-actions"><button class="btn ghost" id="mHelp">How to play</button><button class="btn green" id="mGarage">Garage</button><button class="btn gold" id="mCeleb">🍩 Celebrate</button><button class="btn" id="mStart">Start race</button></div>';
  show(html); ovEl.classList.add('home');
  drawTrackPreview();
  $('mHelp').onclick = () => { $('mModal').hidden = false; };
  $('mClose').onclick = () => { $('mModal').hidden = true; };
  $('mStart').onclick = () => { audioInit(); startRace(); };
  $('mGarage').onclick = () => { audioInit(); openGarage(); };
  $('mCeleb').onclick = () => { audioInit(); startCelebrate(1, true); };
  ovEl.querySelectorAll('#mTracks .trk').forEach(b => b.onclick = () => {
    const idx = clamp(+b.dataset.track | 0, 0, TRACK_DEFS.length - 1);
    if (idx === TRACK_IDX) return;
    SAVE.track = idx; saveGame(); sfx(640, .07, 'square', .04);
    loadTrack(idx); setupCars(); resetCamera(); drawTrackPreview();
    ovEl.querySelectorAll('#mTracks .trk').forEach(q => q.classList.toggle('on', q === b));
  });
  ovEl.querySelectorAll('#mLaps .chip').forEach(b => b.onclick = () => {
    SAVE.laps = +b.dataset.laps | 0; saveGame(); sfx(600, .06, 'square', .04);
    G.laps = SAVE.laps; const hl = $('hLaps'); if (hl) hl.textContent = '/' + SAVE.laps;
    ovEl.querySelectorAll('#mLaps .chip').forEach(q => q.classList.toggle('on', q === b));
  });
}

function openGarage() {
  G.state = 'menu'; G.paused = false; UI.screen = 'garage';
  $('hud').classList.add('off');
  setupCars(); resetCamera();
  renderGarage();
}
function renderGarage() {
  const s = SAVE;
  let cards = '';
  for (const k in UPGRADES) {
    const u = UPGRADES[k], lv = s.up[k], maxed = lv >= u.max, cost = maxed ? 0 : u.costs[lv], can = !maxed && s.coins >= cost;
    let pips = ''; for (let i = 0; i < u.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
    cards += '<div class="up" style="--accent:' + u.accent + '" data-card="' + k + '">' +
      '<div class="uhead"><span class="ico">' + u.ico + '</span><span class="un">' + u.name + '</span><span class="lv">LV ' + lv + ' / ' + u.max + '</span></div>' +
      '<div class="pips">' + pips + '</div>' +
      '<div class="eff">' + u.fx(lv) + '</div>' +
      '<div class="nxt">' + (maxed ? 'MAXED OUT' : 'NEXT LEVEL: ' + u.nxt) + '</div>' +
      '<div class="buyrow"><span class="cost' + (can ? '' : ' no') + '">' + (maxed ? '—' : cost + ' ●') + '</span>' +
      '<button class="btn sm ' + (can ? 'gold' : 'ghost') + ' buy" data-up="' + k + '"' + (can ? '' : ' disabled') + '>' + (maxed ? 'MAXED' : 'UPGRADE') + '</button></div>' +
      '</div>';
  }
  const html = '<div class="panel"><div class="ghead"><div><div class="kicker">TEAM GARAGE</div><h2>CAR <span style="color:var(--gold)">UPGRADES</span></h2></div>' +
    '<div class="rowbtns" style="margin:0"><div class="wallet">' + s.coins + ' COINS</div><button class="btn ghost sm" id="gBack">◀ BACK</button></div></div>' +
    '<div class="lbl">Team</div><div class="chips" id="gBrands">' + BRANDS.map((t, i) => '<button class="chip sw' + (i === (s.brand ?? 0) ? ' on' : '') + '" data-brand="' + i + '"><i style="background:' + t.css + '"></i>' + t.name + '</button>').join('') + '</div>' +
    '<div class="lbl">Your driver name</div><input id="gName" maxlength="12" placeholder="YOU" value="' + (s.name || '') + '">' +
    '<div class="lbl">Body colour</div><div class="chips" id="gPaint">' + PAINTS.map(p => '<button class="chip sw' + (p[1] === (s.paint ?? null) ? ' on' : '') + '" data-paint="' + (p[1] ?? '') + '"><i style="background:' + (p[1] === null ? BRANDS[s.brand ?? 0].css : hex(p[1])) + '"></i>' + p[0] + '</button>').join('') + '</div>' +
    '<div class="lbl">Tyre colour</div><div class="chips" id="gTyre">' + TYRE_COLS.map(t => '<button class="chip sw' + (t[1] === (s.tyreCol ?? 0xe0242f) ? ' on' : '') + '" data-tyre="' + t[1] + '"><i style="background:' + hex(t[1]) + '"></i>' + t[0] + '</button>').join('') + '</div>' +
    '<div class="lbl">Upgrades</div><div class="upgrid">' + cards + '</div>' +
    '<p class="sub" style="margin-top:16px;font-size:13px">Win coins in every race: P1 pays the most, longer races multiply the reward (×1.4 for 5 laps, ×1.8 for 7 laps) and the fastest lap adds +80. Upgrades apply to every race instantly.</p></div>';
  const keep = ovEl.querySelector('.panel'), y = keep ? keep.scrollTop : 0;
  show(html); ovEl.classList.add('side'); ovEl.querySelector('.panel').scrollTop = y;
  const restyle = () => { saveGame(); sfx(520, .06, 'square', .04); setupCars(); resetCamera(); renderGarage(); };
  ovEl.querySelectorAll('#gPaint .chip').forEach(b => b.onclick = () => { SAVE.paint = b.dataset.paint === '' ? null : +b.dataset.paint; restyle(); });
  const gTyre = $('gTyre');
  if (gTyre) {
    gTyre.onclick = e => {
      const b = e.target && e.target.closest ? e.target.closest('.chip') : null;
      if (!b) return;
      const col = Number(b.getAttribute('data-tyre'));
      if (isNaN(col)) return;
      SAVE.tyreCol = col;
      saveGame(); sfx(520, .06, 'square', .04);
      if (G.player && G.player.mesh) setCarTyreColor(G.player.mesh, col);
      gTyre.querySelectorAll('.chip').forEach(q => q.classList.toggle('on', q === b));
      render();
    };
  }
  ovEl.querySelectorAll('#gBrands .chip').forEach(b => b.onclick = () => { SAVE.brand = +b.dataset.brand; SAVE.paint = null; restyle(); });
  $('gName').onchange = e => { SAVE.name = e.target.value.replace(/[<>&"']/g, '').trim().toUpperCase(); e.target.value = SAVE.name; saveGame(); setupCars(); resetCamera(); };
  $('gBack').onclick = () => { sfx(420, .07, 'square', .04); openMenu(); };
  ovEl.querySelectorAll('.buy').forEach(b => b.onclick = () => buyUpgrade(b.dataset.up));
  UI.screen = 'garage';
}
function buyUpgrade(k) {
  const u = UPGRADES[k]; if (!u) return;
  const lv = SAVE.up[k]; if (lv >= u.max) return;
  const cost = u.costs[lv];
  if (SAVE.coins < cost) { sfx(140, .16, 'square', .05); toast('NOT ENOUGH COINS', 1.5); return; }
  SAVE.coins -= cost; SAVE.up[k] = lv + 1; saveGame();
  sfx(620, .08, 'square', .05); sfx(940, .16, 'square', .06, 0, .08);
  renderGarage();
  const card = ovEl.querySelector('[data-card="' + k + '"]');
  if (card) { card.style.transition = 'box-shadow .3s'; card.style.boxShadow = '0 0 26px ' + u.accent; setTimeout(() => { card.style.boxShadow = ''; }, 380); }
}

function releaseKeys() { keys.left = keys.right = keys.up = keys.down = keys.nitro = 0; touch.left = touch.right = touch.up = touch.down = touch.nitro = 0; }
function toggleMute() {
  AUD.muted = !AUD.muted;
  const b = $('bMute'); b.textContent = AUD.muted ? '✕' : '♪'; b.style.color = AUD.muted ? '#ff6b6b' : '';
  if (AUD.master) AUD.master.gain.value = AUD.muted ? 0 : 0.55;
}
function toggleFull() {
  try {
    if (!document.fullscreenElement) { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => { }); }
    else if (document.exitFullscreen) document.exitFullscreen();
  } catch (e) { }
}
let lastT = 0;
function pauseGame() {
  if (G.paused) return; if (!(G.state === 'race' || G.state === 'countdown' || G.state === 'finishing')) return;
  G.paused = true; releaseKeys(); UI.screen = 'pause';
  show('<div class="panel narrow"><div class="kicker">PAUSED</div><h1 class="title" style="font-size:clamp(32px,6vw,58px);margin-top:12px">PIT <span>WALL</span></h1>' +
    '<p class="sub">The race is frozen. Take a breath.</p><div class="rowbtns">' +
    '<button class="btn" id="pRes">▶ RESUME</button><button class="btn cyan" id="pRestart">↻ RESTART</button><button class="btn ghost" id="pQuit">QUIT TO MENU</button></div></div>');
  $('pRes').onclick = () => resumeGame();
  $('pRestart').onclick = () => { G.paused = false; hideOv(); startRace(); };
  $('pQuit').onclick = () => { G.paused = false; hideOv(); openMenu(); };
}
function resumeGame() {
  if (!G.paused) return; G.paused = false; hideOv(); UI.screen = 'race'; lastT = 0;
  if (G.state === 'race' || G.state === 'countdown' || G.state === 'finishing') { $('hud').classList.remove('off'); }
  try { if (AUD.ac && AUD.ac.state === 'suspended') AUD.ac.resume(); } catch (e) { }
}
function togglePause() {
  if (G.paused) resumeGame();
  else if (G.state === 'race' || G.state === 'countdown' || G.state === 'finishing') pauseGame();
}

/* ----------------------------- keyboard ------------------------------- */
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'nitro', KeyN: 'nitro', ShiftLeft: 'nitro', ShiftRight: 'nitro'
};
window.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  const md = $('mModal'); if (md && !md.hidden) { if (e.key === 'Escape') md.hidden = true; return; }
  const code = e.code || e.key;
  const k = KEYMAP[code];
  if (k) {
    keys[k] = 1; if (e.preventDefault) e.preventDefault();
    if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') audioInit();
  }
  if (e.repeat) return;
  if (code === 'KeyP' || code === 'Escape') { if (UI.screen === 'menu' || UI.screen === 'garage') { if (code === 'Escape' && UI.screen === 'garage') openMenu(); } else togglePause(); }
  else if (code === 'KeyM') toggleMute();
  else if (code === 'KeyF') toggleFull();
  else if (code === 'Enter' || code === 'NumpadEnter') {
    if (G.paused) resumeGame();
    else if (UI.screen === 'menu') { audioInit(); startRace(); }
    else if (G.state === 'results') { const b = $('rAgain'); if (b) b.click(); }
  }
});
window.addEventListener('keyup', e => { const k = KEYMAP[e.code || e.key]; if (k) keys[k] = 0; });
window.addEventListener('blur', () => { releaseKeys(); if (G.state === 'race' && !G.paused) pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseKeys(); if (G.state === 'race' && !G.paused) pauseGame(); } });
window.addEventListener('contextmenu', e => { if (e.target && (e.target.id === 'gl' || e.target.closest && e.target.closest('#touch'))) e.preventDefault(); });

/* ---------------------------- touch buttons --------------------------- */
function bindHold(id, prop) {
  const el = $(id); if (!el) return;
  const on = e => { touch[prop] = 1; el.style.filter = 'brightness(1.5)'; if (e.pointerId !== undefined && el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (err) { } } if (e.preventDefault) e.preventDefault(); audioInit(); };
  const off = e => { touch[prop] = 0; el.style.filter = ''; };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
}
bindHold('tL', 'left'); bindHold('tR', 'right'); bindHold('tA', 'up'); bindHold('tB', 'down'); bindHold('tN', 'nitro');
$('bPause').onclick = () => { if (G.paused) resumeGame(); else pauseGame(); };
$('bMute').onclick = toggleMute;
$('bFull').onclick = toggleFull;

/* ------------------------------ game step ----------------------------- */
function step(dt) {
  if (G.state === 'menu' || G.state === 'results') { G.time += dt; return; }
  if (G.state === 'celebrate') { updateCelebrate(dt); updateParticles(dt); return; }
  if (G.state === 'countdown') updateCountdown(dt);
  else if (G.state === 'race') updateRace(dt);
  else if (G.state === 'finishing') updateFinishing(dt);
  else return;
  updateCrews(dt);
  updateParticles(dt);
  updateDebris(dt);
  // nitro flames on the player's car
  const p = G.player, fm = p && p.mesh && p.mesh.userData.flame;
  if (fm) {
    const b = clamp(p.boostVis || 0, 0, 1);
    fm.visible = b > 0.04;
    if (fm.visible) {
      animateFlame(fm, b, G.time);
    }
  }
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastT) lastT = ts;
  let dt = (ts - lastT) / 1000; lastT = ts;
  if (!(dt > 0)) dt = 0.016; if (dt > 0.05) dt = 0.05;
  if (!G.paused) {
    step(dt);
    updateCamera(dt);
  }
  const p = G.player;
  if (p) {
    const playing = !G.paused && (G.state === 'race' || G.state === 'finishing' || G.state === 'countdown' || G.state === 'celebrate');
    audioUpdate(dt, clamp(p.rpm || 0, 0, 1), p.thr || 0, !!p.boost, playing, p.v || 0);
    updateHud(dt);
  }
  updateNamePlates(dt);
  render();
}

/* ------------------------------ debug API ----------------------------- */
window.__game = {
  G, CAM, SAVE, TEAMS, UPGRADES, PIT, keys, touch, camera, renderer, scene, pscene,
  get TRACK() { return TRACK; }, get TRACK_IDX() { return TRACK_IDX; }, TRACK_DEFS, loadTrack,
  get particleStats() { let live = 0, smoke = 0; for (const p of PARTS) if (p.life > 0) { live++; if (p.sp.material.color.getHex() === 0xe2e6ec || p.sp.material.color.getHex() === 0xafb6c2) smoke++; } return { live, smoke, spawned: smokeSpawned }; },
  startRace, openMenu, openGarage, renderGarage, buyUpgrade, pauseGame, resumeGame, startRace, showResults: () => showResults(),
  computeStandings, playerStats, saveGame, step, updateCamera, updateHud, render, drawMap, resetCamera, placeCarMesh,
  sim(seconds, dt) {
    dt = dt || 1 / 60; let n = Math.round(seconds / dt), res = [];
    for (let i = 0; i < n; i++) { step(dt); if (G.state === 'results' && G.results) break; }
    const p = G.player, o = G.order || computeStandings();
    return { state: G.state, raceT: +G.raceT.toFixed(2), pos: p.racePos, lap: p.lap, prog: +p.prog.toFixed(1), s: +p.s.toFixed(1), d: +p.d.toFixed(2), v: +(p.v * 3.6).toFixed(1), tyre: +p.tyre.toFixed(0), fuel: +p.fuel.toFixed(0), nitro: +p.nitro.toFixed(0), finished: p.finished, pit: p.inPit, pitPhase: p.pitPhase, coins: SAVE.coins, results: G.results ? { rank: G.results.rank, total: G.results.total } : null, order: o.map(c => (c.isPlayer ? c.name : c.name) + (c.finished ? ' FIN ' + c.finishTime.toFixed(1) : ' ' + c.prog.toFixed(0)) + (c.pitStops ? ' pit' + c.pitStops : '')) };
  }
};

/* -------------------------------- boot -------------------------------- */
/* ---- shadows, HDR sky, rain reflections ---- */
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const SUN = LIGHTRIG.map((r, i) => {
  const sc = i ? pscene : scene, d = r.d; d.castShadow = true; d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -.0006;
  Object.assign(d.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 220 }); sc.add(d.target); return d;
});
const catcher = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.ShadowMaterial({ opacity: .38, depthWrite: false }));
catcher.rotation.x = -Math.PI / 2; catcher.position.y = .075; catcher.receiveShadow = true; scene.add(catcher);
let proxy = null;
const reflRT = new THREE.WebGLRenderTarget(512, 512), refCam = new THREE.PerspectiveCamera(), texM = new THREE.Matrix4(), clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e9);
renderer.clippingPlanes = [clip];
const mirror = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { map: { value: reflRT.texture }, m: { value: texM } },
  vertexShader: 'uniform mat4 m; varying vec4 p; varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xyz; p = m * q; gl_Position = projectionMatrix * viewMatrix * q; }',
  fragmentShader: 'uniform sampler2D map; varying vec4 p; varying vec3 w; void main(){ vec4 u = p; u.x += sin(w.z*2.3+w.x)*.004*u.w; gl_FragColor = vec4(texture2DProj(map,u).rgb, .3); }'
}));
mirror.rotation.x = -Math.PI / 2; mirror.position.y = .065; mirror.visible = false; scene.add(mirror);
/* ---- rain: falling drops with depth, and splashes on the road ---- */
const rand = (a, b) => a + Math.random() * (b - a);
const RN = 1800, SN = 260, BOX = 36, rPos = new Float32Array(RN * 6), rCol = new Float32Array(RN * 6), sPos = new Float32Array(SN * 3);
const drops = Array.from({ length: RN }, () => ({ x: rand(-BOX, BOX) / 2, y: rand(0, 16), z: rand(-BOX, BOX) / 2, v: rand(17, 27), a: rand(.25, 1) }));
drops.forEach((d, i) => { rCol.set([.62 * d.a, .7 * d.a, .8 * d.a, 0, 0, 0], i * 6); });   // bright head, fading tail (additive)
const rainGeo = new THREE.BufferGeometry(), splashGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3)); rainGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
splashGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const dot = document.createElement('canvas'); dot.width = dot.height = 32;
{ const x = dot.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.ellipse(16, 16, 13, 6, 0, 0, TAU); x.stroke(); }
const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending }));
const splashes = new THREE.Points(splashGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xb8c8dc, size: .22, transparent: true, opacity: .5, depthWrite: false }));
rainLines.frustumCulled = splashes.frustumCulled = false; rainLines.visible = splashes.visible = false;
pscene.add(rainLines); scene.add(splashes);
let rainT = 0;
const lastCam = new THREE.Vector3(), camVel = new THREE.Vector3(), ahead = new THREE.Vector3();
function updateRain() {
  rainLines.visible = splashes.visible = SAVE.weather === 'rain';
  if (!rainLines.visible) return;
  const now = performance.now(), dt = clamp((now - rainT) / 1000, .001, .05); rainT = now;
  const moved = ahead.subVectors(camera.position, lastCam); lastCam.copy(camera.position);
  if (moved.length() < 6) camVel.lerp(moved.divideScalar(dt), .2); else camVel.set(0, 0, 0);
  camera.getWorldDirection(ahead);
  const cx = camera.position.x + ahead.x * 12, cz = camera.position.z + ahead.z * 12, wrap = (v, c) => c + mod(v - c + BOX / 2, BOX) - BOX / 2;
  drops.forEach((d, i) => {
    d.y -= d.v * dt; d.x += 2.5 * dt;
    if (d.y < 0) d.y += 16;
    d.x = wrap(d.x, cx); d.z = wrap(d.z, cz);
    const e = .022, tx = (2.5 - camVel.x * .5) * e, ty = -d.v * e, tz = -camVel.z * .5 * e;   // streak follows motion relative to the camera
    rPos.set([d.x, d.y, d.z, d.x - tx, d.y - ty, d.z - tz], i * 6);
  });
  for (let k = 0; k < 45; k++) { const i = (Math.random() * SN) | 0; sPos.set([cx + rand(-14, 14), .12, cz + rand(-14, 14)], i * 3); }
  rainGeo.attributes.position.needsUpdate = splashGeo.attributes.position.needsUpdate = true;
}

const _render = render;
render = function () {
  const p = G.player && G.player.mesh;
  if (p) {
    SUN.forEach(d => { d.target.position.copy(p.position); d.position.set(p.position.x + 40, 64, p.position.z + 22); });
    catcher.position.x = mirror.position.x = p.position.x; catcher.position.z = mirror.position.z = p.position.z;
    if (proxy) { proxy.position.copy(p.position); proxy.quaternion.copy(p.quaternion); proxy.children.forEach((o, i) => { const q = p.children[i]; if (q) { o.position.copy(q.position); o.quaternion.copy(q.quaternion); } }); }
  }
  updateRain();
  mirror.visible = false;
  if (SAVE.weather === 'rain') {
    const f = camera.getWorldDirection(new THREE.Vector3());
    refCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    refCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); refCam.up.y *= -1;
    refCam.lookAt(refCam.position.x + f.x, refCam.position.y - f.y, refCam.position.z + f.z);
    refCam.projectionMatrix.copy(camera.projectionMatrix); refCam.updateMatrixWorld();
    texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
    clip.constant = -.1; catcher.visible = false;
    renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, refCam); renderer.clearDepth(); renderer.render(pscene, refCam);
    clip.constant = 1e9; catcher.visible = mirror.visible = true;
  }
  _render();
};
const skies = {};
function hdrSky() {
  const night = TRACK_DEFS[TRACK_IDX].theme.sky === 'night', key = (SAVE.weather || 'dry') + night;
  if (skies[key]) return skies[key];
  const W = 512, H = 256, data = new Uint16Array(W * H * 4), h = THREE.DataUtils.toHalfFloat;
  const cover = SAVE.weather === 'rain' ? .95 : SAVE.weather === 'cloudy' ? .7 : .25, dim = (night ? .42 : 1) * (SAVE.weather === 'rain' ? .82 : 1);
  const noise = (a, v) => .5 + .25 * Math.sin(a * 3 + v * 17) + .15 * Math.sin(a * 7 - v * 29) + .1 * Math.sin(a * 17 + v * 53);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / H, a = x / W * TAU, up = clamp((v - .5) * 2, 0, 1), i = (y * W + x) * 4;
    const cl = clamp((noise(a, v) - (1 - cover)) * 2.2, 0, 1) * clamp((v - .5) * 9, 0, 1);
    const sun = SAVE.weather && SAVE.weather !== 'dry' ? 0 : 7 * Math.exp(-((x - W * .3) ** 2 + (y - H * .7) ** 2) / 40);
    [lerp(.72, .18, up), lerp(.82, .42, up), lerp(.93, .82, up)].forEach((c, k) => { data[i + k] = h((lerp(c, .66, cl) + sun) * dim); });
    data[i + 3] = h(1);
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return (skies[key] = t);
}
function applyGraphics() {
  const sky = hdrSky();
  if (!sky.env) { sky.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer); sky.env = pm.fromEquirectangular(sky).texture; pm.dispose(); sky.mapping = THREE.UVMapping; }
  const env = sky.env;
  SKY.mat.map = sky; SKY.mat.needsUpdate = true;
  G.cars.forEach(c => c.mesh.traverse(o => {
    if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (!m.isMeshStandardMaterial) return;
      if (!m.envMap) m.needsUpdate = true;
      m.envMap = env; m.envMapIntensity = (m.roughness < .5 ? .85 : .3) * (SAVE.weather === 'rain' ? 1.35 : 1);
    });
  }));
  if (proxy) scene.remove(proxy);
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const copy = o => {   // shadow-only stand-in: the real player car lives in another scene
    const n = o.isMesh && !o.material.transparent ? new THREE.Mesh(o.geometry, ghost) : new THREE.Group();
    n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); n.visible = o.visible; n.castShadow = true;
    o.children.forEach(k => n.add(copy(k))); return n;
  };
  proxy = copy(G.player.mesh); scene.add(proxy);
}

/* ============ setup, weather, racing line, finish effects ============ */
const WX = { dry: { name: 'Dry', grip: 1, filter: '' }, cloudy: { name: 'Cloudy', grip: .96, filter: 'brightness(.93) saturate(.88)' }, rain: { name: 'Rain', grip: .8, filter: 'brightness(.90) saturate(.88) contrast(1.06)' } };
const wx = () => WX[SAVE.weather] || WX.dry;
const setup = () => Object.assign({ fw: 3, rw: 3, bp: 3, bias: 57 }, SAVE.setup);
const HELMETS = [
  ['Classic', null, null],
  ['Scuderia', '#d80000', '#ffd23f'],
  ['Silver Teal', '#c4ccd8', '#00d2be'],
  ['Bull Blue', '#16255c', '#ff2d2d'],
  ['Papaya', '#ff7a00', '#14161c'],
  ['British Green', '#00665e', '#d4ff3f'],
  ['Alpine Pink', '#0090ff', '#ff5aa8'],
  ['Stealth', '#14161c', '#8a8f96'],
  ['Solar', '#ffd000', '#111216'],
  ['Ice Cyan', '#f2f4f8', '#25e0ff'],
  ['Emerald Gold', '#118f4b', '#ffd23f'],
  ['Violet', '#6b2fd6', '#25e0ff']
];
const ENGINES = [['V6 Turbo', 0, null, 1], ['V8 Growl', 200, 'sawtooth', .72], ['V10 Scream', 400, 'sawtooth', 1.45], ['Electric', 300, 'sine', 1.8]];
const fx = (id) => { let e = $(id); if (!e) { e = document.createElement('div'); e.id = id; document.body.appendChild(e); } return e; };

function applyHelmet() {
  const h = HELMETS[SAVE.helmet | 0] || HELMETS[0];
  Object.values(paintedCars).concat(teamCars).forEach(m => m.traverse(o => {
    if (o.geometry !== GEO.helmet) return;
    o.userData.orig = o.userData.orig || o.material; o.material = o.userData.orig;
    if (m !== G.player.mesh || !h[1]) return;
    if (h.mat) { o.material = h.mat; return; }
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const x = cv.getContext('2d'); x.fillStyle = h[1]; x.fillRect(0, 0, 64, 64); x.fillStyle = h[2]; x.fillRect(0, 22, 64, 10); x.fillRect(0, 38, 64, 4);
    o.material = h.mat = lacquer({ map: new THREE.CanvasTexture(cv), metalness: .45, roughness: .18 });
  }));
}

let lineMesh = null;
function buildRacingLine() {
  if (lineMesh) { scene.remove(lineMesh); lineMesh.geometry.dispose(); }
  const step = 4, n = Math.floor(TRACK.L / step), v = [];
  for (let i = 0; i < n; i++) v[i] = Math.min(90, Math.sqrt(17 * wx().grip / Math.max(1e-4, Math.abs(TRACK.sample(i * step, {}).k))));
  for (let j = 2 * n; j > 0; j--) { const i = j % n, p = (j - 1) % n; v[p] = Math.min(v[p], Math.sqrt(v[i] * v[i] + 2 * 13 * wx().grip * step)); }
  const pos = [], col = [], a = {}, b = {};
  for (let i = 0; i < n; i += 2) {
    const s = i * step, drop = v[i] - v[(i + 3) % n], c = drop > 3 ? [1, .1, .1] : drop > .5 ? [1, .8, 0] : [.1, 1, .4];
    const q = [];
    for (const u of [s, s + 5]) for (const w of [-.22, .22]) { TRACK.place(u, TRACK.lineAt(u) + w, a); q.push([a.x, .06, a.z]); }
    for (const k of [0, 1, 2, 1, 3, 2]) { pos.push(...q[k]); col.push(...c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  lineMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .75, side: THREE.DoubleSide }));
  lineMesh.visible = SAVE.line !== false; scene.add(lineMesh);
}
function applyWeather() { renderer.domElement.style.filter = wx().filter; fx('rain').className = SAVE.weather === 'rain' ? 'on' : ''; }

const _setupCars = setupCars;
setupCars = function () { _setupCars(); applyHelmet(); applyGraphics(); buildRacingLine(); applyWeather(); fx('flag').className = ''; };
window.addEventListener('keydown', e => { if (e.code === 'KeyL' && e.target.tagName !== 'INPUT') { SAVE.line = SAVE.line === false; lineMesh.visible = SAVE.line; saveGame(); } });

const chips = (items, on, attr) => '<div class="chips">' + items.map(i => '<button class="chip' + (i[0] === on ? ' on' : '') + '" data-' + attr + '="' + i[0] + '">' + i[1] + '</button>').join('') + '</div>';
const _openMenu = openMenu;
openMenu = function () {
  _openMenu();
  const laps = $('mLaps'), tracks = $('mTracks');
  tracks.after(laps.previousElementSibling, laps);
  laps.insertAdjacentHTML('afterend', '<div class="lbl">Weather</div>' + chips(Object.keys(WX).map(k => [k, WX[k].name]), SAVE.weather || 'dry', 'w'));
  ovEl.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
    SAVE.weather = b.dataset.w; saveGame(); setupCars(); resetCamera();
    ovEl.querySelectorAll('[data-w]').forEach(o => o.classList.toggle('on', o === b));
  });
  $('mGarage').insertAdjacentHTML('afterend', '<button class="btn ghost" id="mSet">Settings</button>');
  $('mSet').onclick = () => { audioInit(); openSettings(); };
};
function openSettings() {
  UI.screen = 'settings';
  show('<div class="panel"><div class="ghead"><div><div class="kicker">RACE CONTROL</div><h2>GAME <span style="color:var(--gold)">SETTINGS</span></h2></div><button class="btn ghost sm" id="sBack">◀ BACK</button></div>' +
    '<div class="lbl">Racing line (L)</div>' + chips([['1', 'On'], ['0', 'Off']], SAVE.line === false ? '0' : '1', 'l') +
    '<div class="lbl">Sound (M)</div>' + chips([['0', 'On'], ['1', 'Off']], AUD.muted ? '1' : '0', 'm') +
    '<div class="lbl">Game data</div><p class="sub">Erases coins, upgrades, records, garage choices and settings.</p><button class="btn" id="sReset">Reset game data</button>' +
    '</div>');
  ovEl.classList.add('side');
  ovEl.querySelectorAll('.chip').forEach(b => b.onclick = () => {
    if (b.dataset.m) AUD.muted = b.dataset.m === '1';
    else { SAVE.line = b.dataset.l === '1'; lineMesh.visible = SAVE.line; saveGame(); }
    openSettings();
  });
  $('sBack').onclick = openMenu;
  $('sReset').onclick = e => {   // first press asks, second press erases
    const b = e.currentTarget;
    if (!b.dataset.sure) {
      b.dataset.sure = '1'; b.textContent = 'Press again to erase everything';
      setTimeout(() => { delete b.dataset.sure; b.textContent = 'Reset game data'; }, 4000);
      return;
    }
    try { localStorage.removeItem('pixelgp_f1_save_v1'); } catch (err) { }
    location.reload();
  };
}
window.addEventListener('keydown', e => { if (UI.screen === 'settings' && G.state === 'menu') { e.stopImmediatePropagation(); if (e.key === 'Escape') openMenu(); } }, true);

const _renderGarage = renderGarage;
renderGarage = function () {
  const old = ovEl.querySelector('.panel'), y = old ? old.scrollTop : 0;
  _renderGarage();
  const u = setup(), own = SAVE.engines || [0], panel = ovEl.querySelector('.panel');
  const steps = (k, label, hint) => '<div class="tune"><div><b>' + label + '</b><small>' + hint + '</small></div><div class="steps">' +
    [1, 2, 3, 4, 5].map(n => '<button class="' + (n <= u[k] ? 'on' : '') + '" data-k="' + k + '" data-v="' + n + '" aria-label="' + label + ' level ' + n + '">' + n + '</button>').join('') + '</div></div>';
  panel.querySelector('.ghead').insertAdjacentHTML('afterend', '<div class="driver"><label>Driver name<input id="gName2" maxlength="12" placeholder="YOU" value="' + (SAVE.name || '') + '"></label><label>Number<input id="gNum" type="number" min="1" max="99" value="' + (SAVE.num || '') + '"></label></div>');
  const oldName = $('gName'); oldName.previousElementSibling.remove(); oldName.remove();
  panel.querySelector('.upgrid').previousElementSibling.insertAdjacentHTML('beforebegin',
    '<div class="lbl">Aero setup</div>' + steps('fw', 'Front wing', 'Sharper turn-in') + steps('rw', 'Rear wing', 'Stability, less speed') +
    '<div class="lbl">Brake tuning</div>' + steps('bp', 'Brake power', 'Shorter stops') +
    '<div class="tune col"><div><b>Brake balance</b><small>' + u.bias + '% front · ' + (100 - u.bias) + '% rear</small></div><input type="range" id="gBias" min="50" max="65" value="' + u.bias + '"></div>' +
    '<div class="lbl">Helmet</div>' + chips(HELMETS.map((h, i) => [String(i), '<i style="background:' + (h[1] ? 'linear-gradient(' + h[1] + ' 45%,' + h[2] + ' 45% 62%,' + h[1] + ' 62%)' : '#e8e8ee') + '"></i>' + h[0]]), String(SAVE.helmet | 0), 'h') +
    '<div class="lbl">Engine sound · ' + SAVE.coins + ' coins</div>' + chips(ENGINES.map((e, i) => [String(i), e[0] + (own.includes(i) ? '' : ' · ' + e[1])]), String(SAVE.engine | 0), 'e') +
    '<button class="btn cyan" id="gListen">▶ Listen to engine</button>' + (AUD.muted ? '<p class="sub">Sound is off. Turn it on in Settings.</p>' : ''));
  const helmets = panel.querySelector('[data-h]').parentNode;
  $('gTyre').after(helmets.previousElementSibling, helmets);
  panel.scrollTop = y;
  const redo = () => { saveGame(); setupCars(); resetCamera(); renderGarage(); };
  const tune = o => { SAVE.setup = Object.assign(setup(), o); redo(); };
  panel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => tune({ [b.dataset.k]: +b.dataset.v }));
  $('gBias').onchange = e => tune({ bias: +e.target.value });
  $('gName2').onchange = e => { SAVE.name = e.target.value.replace(/[<>&"']/g, '').trim().toUpperCase(); e.target.value = SAVE.name; saveGame(); setupCars(); resetCamera(); };
  $('gNum').onchange = e => { SAVE.num = clamp(parseInt(e.target.value, 10) || 0, 0, 99); redo(); };
  const listen = () => { audioInit(); previewStart = performance.now(); };
  $('gListen').onclick = listen;
  panel.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { SAVE.helmet = +b.dataset.h; redo(); });
  panel.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
    const i = +b.dataset.e;
    if (!own.includes(i)) { if (SAVE.coins < ENGINES[i][1]) return; SAVE.coins -= ENGINES[i][1]; SAVE.engines = own.concat(i); }
    SAVE.engine = i; redo(); listen();
  });
};

/* ---- richer engine: extra harmonics, grit and firing pulse; garage preview ---- */
let previewStart = -1e9, ENG = null;
function engineLayers() {
  const ac = AUD.ac, shape = ac.createWaveShaper(), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 2.8);
  shape.curve = curve;
  const mix = ac.createGain(); mix.gain.value = .5; mix.connect(shape); shape.connect(AUD.engGain);
  const voice = (type, vol, detune) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.detune.value = detune; g.gain.value = vol; o.connect(g); g.connect(mix); o.start(); return o; };
  const lfo = ac.createOscillator(), depth = ac.createGain(); depth.gain.value = .22; lfo.connect(depth); depth.connect(mix.gain); lfo.start();
  return { a: voice('sawtooth', .5, 9), b: voice('sawtooth', .24, -13), c: voice('triangle', .7, 0), lfo };
}
const _audioUpdate = audioUpdate;
audioUpdate = function (dt, rpm, thr, boost, playing, spd) {
  const t = (performance.now() - previewStart) / 1000;
  if (t < 4 && UI.screen === 'garage') {   // idle, two gear pulls, lift off
    rpm = t < .7 ? .12 : t < 2 ? .25 + (t - .7) * .55 : t < 3.1 ? .5 + (t - 2) * .45 : 1 - (t - 3.1);
    thr = t > .7 && t < 3.1 ? 1 : .2; playing = true; spd = 0; boost = false;
  }
  _audioUpdate(dt, rpm, thr, boost, playing, spd);
  if (!AUD.ac || !AUD.engGain) return;
  ENG = ENG || engineLayers();
  const f = (62 + rpm * 250 + (boost ? 22 : 0)) * (ENGINES[SAVE.engine | 0] || ENGINES[0])[3], now = AUD.ac.currentTime;
  ENG.a.frequency.setTargetAtTime(f * 1.5, now, .03); ENG.b.frequency.setTargetAtTime(f * 2, now, .03);
  ENG.c.frequency.setTargetAtTime(f * .25, now, .03); ENG.lfo.frequency.setTargetAtTime(f * .125, now, .03);
};

/* ---- donut and burnout: screaming tyres and an engine bouncing off the limiter ---- */
let TYRES = null;
function tyreLayer() {
  const ac = AUD.ac, out = ac.createGain(); out.gain.value = 0; out.connect(AUD.master);
  const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0, last = 0; i < n; i++) { last = last * .55 + (Math.random() * 2 - 1) * .45; d[i] = last * 2; }
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.start();
  const band = (freq, q, vol) => { const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol; src.connect(f); f.connect(g); g.connect(out); return f; };
  return { out, squeal: band(1150, 4, 1.1), squeal2: band(1900, 5, .6), smoke: band(520, .8, .9) };
}
const _engineUpdate = audioUpdate;
audioUpdate = function (dt, rpm, thr, boost, playing, spd) {
  const mode = G.state === 'celebrate' ? G.celebMode : '', spin = mode === 'donut' || mode === 'burnout', t = performance.now() / 1000;
  if (spin) {   // revs hunt around the limiter; burnouts stutter harder than donuts
    rpm = mode === 'burnout' ? (Math.sin(t * 46) > -.3 ? .96 : .76) + .04 * Math.sin(t * 3) : .8 + .14 * Math.sin(t * 5.3) + .06 * Math.sin(t * 31);
    thr = 1;
  }
  _engineUpdate(dt, rpm, thr, boost, playing, spd);
  if (!AUD.ac || (!spin && !TYRES)) return;
  TYRES = TYRES || tyreLayer();
  const now = AUD.ac.currentTime, wob = Math.sin(t * 7.1) * .6 + Math.sin(t * 13.7) * .4;
  TYRES.out.gain.setTargetAtTime(spin && playing && !AUD.muted ? (mode === 'donut' ? .2 + .05 * wob : .24) : 0, now, .08);
  TYRES.squeal.frequency.setTargetAtTime((mode === 'donut' ? 1150 : 900) + 130 * wob, now, .04);
  TYRES.squeal2.frequency.setTargetAtTime((mode === 'donut' ? 1720 : 1400) + 190 * wob, now, .04);
  TYRES.smoke.frequency.setTargetAtTime(mode === 'burnout' ? 420 : 620, now, .1);
};

/* ---- celebration: fanfare, crowd and fireworks ---- */
function crowd(dur, vol) {
  if (!AUD.ac || AUD.muted) return;
  const ac = AUD.ac, t = ac.currentTime, n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (.7 + .3 * Math.sin(i / 2300) * Math.sin(i / 5100)) + (Math.random() < .0006 ? 2 : 0);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = .7;
  g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + .5); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f); f.connect(g); g.connect(AUD.master); s.start();
}
function applause() {   // many separate hand claps, no musical notes
  if (!AUD.ac || AUD.muted) return;
  const ac = AUD.ac, sr = ac.sampleRate, n = sr * 4, buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
  for (let k = 0; k < 1100; k++) {
    const at = (Math.random() * (n - 600)) | 0, a = .25 + Math.random() * .75;
    for (let i = 0; i < 500; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / 90);
  }
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = .6;
  g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.3, t + .4); g.gain.linearRampToValueAtTime(.001, t + 4);
  src.connect(f); f.connect(g); g.connect(AUD.master); src.start();
}
function cheer() { crowd(4.5, .3); applause(); }
function firework() { noiseBurst(.5, .22, 320); noiseBurst(.9, .08, 4200); sfx(130, .4, 'sine', .12, 45); }
const _celebrate = startCelebrate;
startCelebrate = function (rank, fromMenu) {
  audioInit(); _celebrate(rank, fromMenu); cheer();
  ovEl.querySelectorAll('[data-cm]').forEach(b => { const go = b.onclick; b.onclick = e => { go.call(b, e); crowd(2.5, .2); if (b.dataset.cm === 'wave') cheer(); }; });
};

const _finished = playerFinished;
playerFinished = function (c) { _finished(c); if (!c.isPlayer) return; G.paid = false; const f = fx('flag'); f.innerHTML = '<div class="fin"><i></i><b>FINISH</b><i></i></div>'; f.className = 'on'; setTimeout(() => { f.className = ''; }, 1800); };
const _results = showResults;
showResults = function () {
  if (G.state === 'results') return;
  const before = G.paid ? JSON.parse(JSON.stringify(SAVE)) : null;
  _results();
  if (before) { Object.assign(SAVE, before); saveGame(); }
  G.paid = true;
  const o = G.results.order;
  const person = (c, i) => {
    const suit = c.team.css, skin = ['#f1c27d', '#c68642', '#e0ac69'][i], prize = ['#ffd23f', '#d5dbe3', '#d08a4e'][i];
    const arm = (side, x, extra) => '<g class="arm ' + side + '"><path d="M' + x + ' 52v30" stroke="' + suit + '" stroke-width="9" stroke-linecap="round"/><circle cx="' + x + '" cy="84" r="5" fill="' + skin + '"/>' + extra + '</g>';
    return '<svg viewBox="0 -12 90 142" aria-hidden="true">' +
      '<g class="leg l"><path d="M37 86v34" stroke="#1b1f2a" stroke-width="11" stroke-linecap="round"/><ellipse cx="35" cy="124" rx="9" ry="5" fill="#0b0d12"/></g>' +
      '<g class="leg r"><path d="M53 86v34" stroke="#1b1f2a" stroke-width="11" stroke-linecap="round"/><ellipse cx="55" cy="124" rx="9" ry="5" fill="#0b0d12"/></g>' +
      '<path d="M29 52q16-10 32 0l-4 38H33z" fill="' + suit + '"/><path d="M45 47v43" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>' +
      arm('l', 28, '') + arm('r', 62, '<path d="M54 88h16l-3 10q-5 5-10 0zM60 100h4v6h5v4H55v-4h5z" fill="' + prize + '"/>') +
      '<rect x="40" y="36" width="10" height="11" fill="' + skin + '"/><circle cx="45" cy="28" r="13" fill="' + skin + '"/>' +
      '<path d="M31 25q2-17 16-15t12 14l7 3H32z" fill="' + suit + '"/><circle cx="40" cy="29" r="1.6" fill="#222"/><circle cx="50" cy="29" r="1.6" fill="#222"/><path d="M39 34q6 6 12 0" fill="none" stroke="#222" stroke-width="1.8" stroke-linecap="round"/></svg>';
  };
  const confetti = Array.from({ length: 36 }, (_, i) => '<s style="left:' + (i * 2.8) + '%;background:' + ['#ffd23f', '#e0242f', '#25e0ff', '#2ee66b', '#fff'][i % 5] + ';animation-delay:' + (2 + (i * 7 % 36) / 18) + 's"></s>').join('');
  ovEl.querySelector('.panel').insertAdjacentHTML('afterbegin', '<div class="podium">' + confetti + [1, 0, 2].map(i => '<div class="step p' + i + '"><div class="man">' + person(o[i], i) + '</div><b>' + o[i].name + '</b><small>' + o[i].team.name + '</small><span style="border-top-color:' + o[i].team.css + '">' + (i + 1) + '</span></div>').join('') + '</div>');
};

/* ---- PBR car materials and a sculpted rear wing ---- */
let carbonTex = null;
function carbonWeave() {
  if (carbonTex) return carbonTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const g = (i + j) % 2 ? x.createLinearGradient(i * 8, 0, i * 8 + 8, 0) : x.createLinearGradient(0, j * 8, 0, j * 8 + 8);
    g.addColorStop(0, '#0d0f13'); g.addColorStop(.5, '#3a3f4a'); g.addColorStop(1, '#0d0f13'); x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8);
  }
  carbonTex = new THREE.CanvasTexture(cv); carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping; carbonTex.repeat.set(5, 5); carbonTex.anisotropy = 8;
  return carbonTex;
}
const lacquer = o => new THREE.MeshPhysicalMaterial(Object.assign({ metalness: .35, roughness: .3, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide }, o));
const carbonMat = () => new THREE.MeshPhysicalMaterial({ map: carbonWeave(), metalness: .4, roughness: .42, clearcoat: .8, clearcoatRoughness: .18, side: THREE.DoubleSide });
function toPBR(m) {
  if (m.isMeshStandardMaterial || m.isMeshBasicMaterial) return m;
  if (m.isMeshPhongMaterial) return m.color.getHex() === 0x14161c ? carbonMat() : lacquer({ map: m.map, color: m.color.clone() });
  return new THREE.MeshStandardMaterial({ map: m.map, color: m.color.clone(), metalness: m.map ? .15 : 0, roughness: m.map ? .6 : .9, side: m.side });
}
function aerofoil(span, chord, thick, camber) {   // curved wing section stretched across the car
  const s = new THREE.Shape();
  s.moveTo(chord / 2, 0);
  s.quadraticCurveTo(0, camber + thick, -chord / 2, thick * .25);
  s.quadraticCurveTo(0, camber - thick * .6, chord / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, -span / 2); g.rotateY(-Math.PI / 2); return g;   // section x becomes car z
}
function upgradeCar(root) {
  if (root.userData.pbr) return root;
  root.userData.pbr = true;
  const cache = new Map(), conv = m => cache.get(m) || cache.set(m, toPBR(m)).get(m);
  let paint = null, trim = null, flat = [];
  root.traverse(o => {
    if (!o.isMesh || o.material.transparent) return;
    const p = o.position;
    if (p.z < -2.55 && p.z > -2.82 && p.y > .8) flat.push(o);   // the old flat plank wing
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  // keep tyre/rim colour references pointing to the live converted PBR materials!
  if (root.userData.wheelSideMat && cache.has(root.userData.wheelSideMat)) root.userData.wheelSideMat = cache.get(root.userData.wheelSideMat);
  if (root.userData.wheelRimMat && cache.has(root.userData.wheelRimMat)) root.userData.wheelRimMat = cache.get(root.userData.wheelRimMat);
  if (Array.isArray(root.userData.wheels)) {
    for (const pv of root.userData.wheels) {
      if (pv.userData && pv.userData.sideMat && cache.has(pv.userData.sideMat)) pv.userData.sideMat = cache.get(pv.userData.sideMat);
      if (pv.userData && pv.userData.rimMat && cache.has(pv.userData.rimMat)) pv.userData.rimMat = cache.get(pv.userData.rimMat);
    }
  }
  wheelDetail(root, conv);
  if (flat.length >= 3) { paint = flat[0].material; trim = flat[1].material; flat.forEach(o => { o.visible = false; }); }
  if (!paint) return root;
  const wing = new THREE.Group(), carbon = carbonMat(), parent = flat[0].parent;
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; wing.add(m); return m; };
  add(aerofoil(1.08, .4, .07, .05), paint, 0, .84, -2.58, .1);            // main plane
  add(aerofoil(1.08, .24, .045, .05), trim, 0, .985, -2.75, .38);         // DRS flap
  add(new THREE.BoxGeometry(1.08, .025, .012), carbon, 0, 1.035, -2.865); // gurney lip
  add(aerofoil(1.04, .2, .035, .03), carbon, 0, .55, -2.72, .16);         // beam wing
  const e = new THREE.Shape();                                            // swept, curved endplate (x = car z)
  e.moveTo(.3, .5); e.quadraticCurveTo(.36, .86, .16, 1.08); e.lineTo(-.24, 1.14); e.quadraticCurveTo(-.33, 1.12, -.31, .98);
  e.quadraticCurveTo(-.2, .72, -.2, .5); e.quadraticCurveTo(0, .42, .3, .5);
  const plate = new THREE.ExtrudeGeometry(e, { depth: .022, bevelEnabled: true, bevelSize: .008, bevelThickness: .006, bevelSegments: 2, curveSegments: 14 });
  plate.rotateY(-Math.PI / 2); plate.translate(.011, 0, -2.62);
  const led = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  for (const side of [-1, 1]) {
    add(plate, paint === trim ? carbon : trim, side * .555, 0, 0);
    add(new THREE.BoxGeometry(.012, .035, .42), paint, side * .583, 1.04, -2.6, .12);            // livery flash
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.014, .018, .2 - i * .03), carbon, side * .583, .9 - i * .065, -2.66, .28);   // louvres
    add(new THREE.BoxGeometry(.014, .13, .014), led, side * .558, .66, -2.835);
    add(new THREE.BoxGeometry(.03, .38, .07), carbon, side * .13, .7, -2.44, -.35);              // swan-neck pylon
  }
  parent.add(wing);
  root.userData.rwGroup = wing;
  return root;
}
/* ---- 3D alloy wheels: polished spokes, rim lip, hub nut and a sidewall ring in the chosen tyre colour ---- */
let rimGeo = null, ringGeo = null, discGeo = null;
function wheelDetail(root, conv) {
  const u = root.userData;
  if (u.wheelSideMat) u.wheelSideMat = conv(u.wheelSideMat);   // keep the colour picker pointed at the material on screen
  if (!rimGeo) {
    const face = g => g.rotateY(Math.PI / 2), parts = [[face(new THREE.TorusGeometry(.232, .018, 12, 40)), 0xffffff]];
    for (let i = 0; i < 7; i++) for (const off of [-.11, .11]) {   // seven twin spokes
      const g = new THREE.CylinderGeometry(.009, .016, .2, 8); g.translate(0, .128, 0); g.rotateX(i / 7 * TAU + off); parts.push([g, 0xffffff]);
    }
    const nut = new THREE.CylinderGeometry(.048, .062, .05, 6); nut.rotateZ(-Math.PI / 2); nut.translate(.012, 0, 0); parts.push([nut, 0xffffff]);
    rimGeo = mergeParts(parts);
    ringGeo = face(new THREE.TorusGeometry(.298, .012, 8, 48));
    discGeo = face(new THREE.CircleGeometry(.232, 40));
  }
  const alloy = new THREE.MeshStandardMaterial({ color: 0xe6ebf2, metalness: .95, roughness: .16, emissive: 0x20242a });
  const well = new THREE.MeshStandardMaterial({ color: 0x1b1e26, metalness: .7, roughness: .45 });
  const ring = new THREE.MeshStandardMaterial({ color: 0xe0242f, emissive: 0xe0242f, emissiveIntensity: .35, roughness: .35 });
  const wheels = [];
  root.traverse(o => { if (o.isMesh && Array.isArray(o.material) && o.geometry.type === 'CylinderGeometry') wheels.push(o); });
  wheels.forEach(w => {
    const half = w.geometry.parameters.height / 2;
    for (const side of [-1, 1]) {
      const face = new THREE.Group(); face.position.x = side * half; face.rotation.y = side < 0 ? Math.PI : 0;
      [[discGeo, well, .004], [ringGeo, ring, .006], [rimGeo, alloy, .022]].forEach(([g, m, x]) => { const mesh = new THREE.Mesh(g, m); mesh.position.x = x; face.add(mesh); });
      w.add(face);
    }
  });
  u.tyreRing = ring;
}
const _setTyre = setCarTyreColor;
setCarTyreColor = function (mesh, ringHex) {
  _setTyre(mesh, ringHex);
  const r = mesh && mesh.userData.tyreRing, c = ringHex != null ? ringHex : 0xe0242f;
  if (r) { r.color.setHex(c); r.emissive.setHex(c); }
};

const _buildCar = buildCar;
buildCar = function (team) { return upgradeCar(_buildCar(team)); };
teamCars.forEach(upgradeCar);

/* ---- 3D podium ceremony on the results screen ---- */
function canvasTex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t; }
function makeDriver(car, rank) {
  const skinHex = ['#e0ac78', '#c68a5a', '#f0c49a'][rank], hairHex = ['#2a1a10', '#15100c', '#7a4a1e'][rank], suitHex = car.team.css, trimHex = hex(car.team.col2);
  const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: .72, metalness: .02 }, o));
  const fabric = (x, w, h) => { for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
  const suit = std({ map: canvasTex(256, 256, (x, w, h) => { x.fillStyle = suitHex; x.fillRect(0, 0, w, h); fabric(x, w, h); x.fillStyle = trimHex; x.fillRect(0, 200, w, 16); x.fillRect(54, 0, 9, h); x.fillRect(193, 0, 9, h); }) });
  const chest = std({ map: canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = suitHex; x.fillRect(0, 0, w, h); fabric(x, w, h); x.fillStyle = trimHex; x.fillRect(0, 205, w, 24); x.fillRect(118, 0, 12, h); x.fillRect(382, 0, 12, h);
    x.fillStyle = '#fff'; x.fillRect(206, 68, 100, 40); x.fillStyle = '#111'; x.font = '900 22px sans-serif'; x.textAlign = 'center'; x.fillText(car.team.name, 256, 96, 92);
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(254, 0, 4, 205); x.fillStyle = '#fff'; x.font = '900 34px sans-serif'; x.fillText(String(car.team.num), 256, 160);
  }) });
  const skin = std({ color: skinHex, roughness: .6 }), dark = std({ color: 0x14171f }), trim = std({ color: trimHex }), hair = std({ color: hairHex, roughness: .9 });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (p, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const cyl = (a, b, len) => new THREE.CylinderGeometry(a, b, len, 16), ball = r => new THREE.SphereGeometry(r, 20, 14);
  const limb = (parent, x, y, r1, r2, r3, l1, l2, mat) => {   // two-bone limb with rounded joints
    const top = new THREE.Group(); top.position.set(x, y, 0); parent.add(top);
    add(top, ball(r1), mat, 0, 0, 0); add(top, cyl(r1, r2, l1), mat, 0, -l1 / 2, 0);
    const low = new THREE.Group(); low.position.y = -l1; top.add(low);
    add(low, ball(r2), mat, 0, 0, 0); add(low, cyl(r2, r3, l2), mat, 0, -l2 / 2, 0);
    return { top, low };
  };
  const legs = [-1, 1].map(s => { const l = limb(body, s * .11, .93, .11, .085, .065, .43, .43, suit); add(l.low, ball(.09), dark, 0, -.45, .05).scale.set(1, .7, 1.7); return l; });
  const torso = add(body, new THREE.LatheGeometry([[.001, .86], [.19, .9], [.17, 1.05], [.2, 1.22], [.25, 1.38], [.22, 1.47], [.09, 1.53], [.001, 1.54]].map(p => new THREE.Vector2(p[0], p[1])), 32, Math.PI, TAU), chest, 0, 0, 0);
  torso.scale.z = .66;
  add(body, new THREE.TorusGeometry(.19, .022, 8, 32), dark, 0, .99, 0).rotation.x = Math.PI / 2; body.children[body.children.length - 1].scale.y = .68;
  add(body, cyl(.062, .075, .12), skin, 0, 1.56, 0); add(body, new THREE.TorusGeometry(.08, .025, 8, 24), trim, 0, 1.52, 0).rotation.x = Math.PI / 2;
  const arms = [-1, 1].map(s => { const a = limb(body, s * .28, 1.41, .085, .062, .048, .31, .28, suit); add(a.low, ball(.058), skin, 0, -.32, 0).scale.set(.9, 1.15, .75); add(a.low, cyl(.055, .055, .05), trim, 0, -.25, 0); return a; });
  const head = new THREE.Group(); head.position.y = 1.72; body.add(head);
  const face = std({ roughness: .6, map: canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = skinHex; x.fillRect(0, 0, w, h);
    const blush = (u, v) => { const g = x.createRadialGradient(u, v, 1, u, v, 20); g.addColorStop(0, 'rgba(210,80,60,.3)'); g.addColorStop(1, 'rgba(210,80,60,0)'); x.fillStyle = g; x.fillRect(u - 20, v - 20, 40, 40); };
    blush(95, 150); blush(161, 150);
    for (const u of [108, 148]) {
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(u, 122, 10, 6, 0, 0, TAU); x.fill();
      x.fillStyle = ['#4a2c17', '#24150c', '#3a6b8c'][rank]; x.beginPath(); x.arc(u, 122, 4.6, 0, TAU); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(u, 122, 2.2, 0, TAU); x.fill();
      x.strokeStyle = hairHex; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(u - 12, 110); x.quadraticCurveTo(u, 103, u + 12, 109); x.stroke();
    }
    x.fillStyle = '#8c3b34'; x.beginPath(); x.moveTo(108, 164); x.quadraticCurveTo(128, 188, 148, 164); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(114, 165, 28, 5);
    if (rank !== 2) { x.fillStyle = 'rgba(40,25,15,.22)'; for (let i = 0; i < 500; i++) x.fillRect(92 + Math.random() * 72, 156 + Math.random() * 42, 1.5, 1.5); }
  }) });
  add(head, new THREE.SphereGeometry(.15, 36, 28), face, 0, 0, 0).scale.set(.94, 1.12, .96);
  add(head, ball(.026), skin, 0, -.012, .15).scale.set(.85, 1.25, 1);
  for (const s of [-1, 1]) add(head, ball(.035), skin, s * .142, -.005, 0).scale.set(.45, 1, .75);
  add(head, new THREE.SphereGeometry(.156, 24, 16, Math.PI, Math.PI, 0, Math.PI * .68), hair, 0, .012, -.004).scale.set(.98, 1.12, 1);
  add(head, new THREE.SphereGeometry(.163, 28, 14, 0, TAU, 0, Math.PI * .34), suit, 0, .048, -.005).scale.set(.98, 1.08, 1.02);
  add(head, cyl(.115, .115, .016), trim, 0, .128, .12).scale.z = .85;
  return { root, body, legs, arms, head };
}
function podiumScene(canvas, order) {
  const rd = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  rd.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 2, .1, 60);
  sc.add(new THREE.HemisphereLight(0xdfe9ff, 0x38303a, .75));
  const key = new THREE.DirectionalLight(0xfff1dc, .9); key.position.set(2.5, 6, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3 }); sc.add(key);
  const rim = new THREE.DirectionalLight(0x7fb6ff, .6); rim.position.set(-4, 3, -3); sc.add(rim);
  const std = o => new THREE.MeshStandardMaterial(o);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; sc.add(m); return m; };
  add(new THREE.PlaneGeometry(14, 6), std({ color: 0x1a1f2c, roughness: .35, metalness: .4 }), 0, 0, 0).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(8.4, 3.6), std({ roughness: .9, map: canvasTex(1024, 440, (x, w, h) => {
    x.fillStyle = '#10182b'; x.fillRect(0, 0, w, h); x.font = 'italic 900 28px sans-serif'; x.textAlign = 'center';
    for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) { x.fillStyle = (r + i) % 3 ? 'rgba(255,255,255,.35)' : 'rgba(255,210,63,.6)'; x.fillText((r + i) % 2 ? 'F1GPBROWSER' : 'GRAND PRIX', i * 270 + (r % 2) * 135, r * 74 + 44); }
  }) }), 0, 1.8, -.9);
  const spots = [[0, .75, 0], [-1.25, .5, 1], [1.25, .32, 2]];
  const people = spots.map(([px, top, rank]) => {
    add(new THREE.BoxGeometry(1.14, top, .9), std({ color: 0xe8ebf2, roughness: .3, metalness: .25 }), px, top / 2, 0);
    add(new THREE.BoxGeometry(1.18, .05, .94), std({ color: [0xffc62e, 0xc9d1dc, 0xc57a3d][rank], roughness: .22, metalness: .85 }), px, top, 0);
    add(new THREE.PlaneGeometry(.5, Math.min(.5, top * .85)), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(128, 128, x => { x.fillStyle = '#111726'; x.font = '900 108px sans-serif'; x.textAlign = 'center'; x.fillText(rank + 1, 64, 104); }) }), px, top / 2, .456).castShadow = false;
    const d = makeDriver(order[rank], rank); sc.add(d.root);
    const gold = std({ color: [0xffc62e, 0xdfe6ee, 0xcd7f42][rank], roughness: .18, metalness: .9, emissive: [0x3a2800, 0x222830, 0x2a1400][rank] });
    const cup = new THREE.Group();
    const part = (g, x, y) => { const m = new THREE.Mesh(g, gold); m.position.set(x, y, 0); m.castShadow = true; cup.add(m); };
    part(new THREE.LatheGeometry([[0, 0], [.09, 0], [.09, .03], [.025, .06], [.022, .14], [.07, .18], [.115, .27], [.125, .36], [.11, .36], [0, .24]].map(p => new THREE.Vector2(p[0], p[1])), 24), 0, 0);
    part(new THREE.TorusGeometry(.055, .012, 8, 20), -.14, .28); part(new THREE.TorusGeometry(.055, .012, 8, 20), .14, .28);
    cup.position.set(0, -.34, 0); cup.rotation.x = Math.PI; d.arms[1].low.add(cup);   // turns upright when the arm is raised
    return Object.assign(d, { px, top, rank, delay: [2.6, 1.3, .1][rank] });
  });
  const N = 420, cp = new Float32Array(N * 3), cc = new Float32Array(N * 3), tmp = new THREE.Color();
  for (let i = 0; i < N; i++) { tmp.setHex([0xffd23f, 0xe0242f, 0x25e0ff, 0x2ee66b, 0xffffff][i % 5]); cc.set([tmp.r, tmp.g, tmp.b], i * 3); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const confetti = new THREE.Points(cg, new THREE.PointsMaterial({ size: .06, vertexColors: true })); sc.add(confetti);
  const t0 = performance.now(), ease = v => v * v * (3 - 2 * v);
  (function frame() {
    if (!canvas.isConnected) { sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); rd.dispose(); rd.forceContextLoss(); return; }
    requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000, w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * rd.getPixelRatio())) rd.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const dist = Math.max(7, 2.15 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect));
    cam.position.set(Math.sin(t * .25) * .9, 2.1, dist); cam.lookAt(0, 1.55, 0);
    for (const p of people) {
      const u = t - p.delay, walk = clamp(u / 1.5, 0, 1), hop = clamp((u - 1.5) / .55, 0, 1), up = ease(clamp((u - 2.2) / .8, 0, 1));
      const from = p.rank === 1 ? -3.8 : 3.8, x = lerp(p.rank === 0 ? -3.8 : from, p.px, ease(walk));
      p.root.visible = u > 0;
      p.root.position.set(x, p.top * ease(hop) + Math.sin(hop * Math.PI) * .25, lerp(.85, 0, ease(hop)));
      p.root.rotation.y = walk < 1 ? (p.px - x > 0 ? 1.35 : -1.35) * (1 - clamp((walk - .8) * 5, 0, 1)) : 0;
      const stride = walk > 0 && walk < 1 ? Math.sin(u * 11) : 0;
      p.legs.forEach((l, i) => { const k = i ? -1 : 1; l.top.rotation.x = stride * .55 * k; l.low.rotation.x = Math.max(0, -stride * k) * .8; });
      const wave = Math.sin(t * 5 + p.rank) * .22 * up;
      p.arms[0].top.rotation.set(-stride * .4 * (1 - up), 0, lerp(-.14, -2.5, up) + wave); p.arms[0].low.rotation.z = -.35 * up;
      p.arms[1].top.rotation.set(stride * .4 * (1 - up), 0, lerp(.14, 2.75, up)); p.arms[1].low.rotation.z = .25 * up;
      p.body.position.y = Math.sin(t * 2.2 + p.rank) * .008; p.head.rotation.set(-.08 * up, Math.sin(t * .8 + p.rank * 2) * .25 * up, 0);
    }
    confetti.visible = t > 4.4;
    for (let i = 0; i < N; i++) { const f = (t * (.14 + (i % 7) * .015) + i * .618) % 1; cp.set([Math.sin(i * 12.9) * 3 + Math.sin(t * 2 + i) * .12, 3.5 - f * 3.5, Math.cos(i * 7.7) * 1.1], i * 3); }
    cg.attributes.position.needsUpdate = true;
    rd.render(sc, cam);
  })();
}
const _resultsFlat = showResults;
showResults = function () {
  _resultsFlat();
  const box = ovEl.querySelector('.podium');
  if (!box || box.classList.contains('three')) return;
  const order = G.results.order, flat = box.innerHTML;
  box.classList.add('three');
  box.innerHTML = '<canvas aria-label="Podium ceremony"></canvas><div class="names">' + [1, 0, 2].map(i => '<div style="border-top-color:' + order[i].team.css + '"><i>P' + (i + 1) + '</i><b>' + order[i].name + '</b><small>' + order[i].team.name + '</small></div>').join('') + '</div>';
  try { podiumScene(box.querySelector('canvas'), order); } catch (e) { console.warn(e); box.classList.remove('three'); box.innerHTML = flat; }
};

/* ---- fast circuit switching: build each circuit and its pit crews once, then just swap them ---- */
const WORLDS = {}, CREWSETS = {};
const ENVKEYS = ['ownedTex', 'pitBoxTex', 'playerBoxMesh', 'pitBoxMat', 'lamps'];
let liveWorld = null;
function parkWorld() {   // take the current circuit off screen without destroying it
  if (!WGRP) return;
  ENVKEYS.forEach(k => { WORLDS[liveWorld][k] = ENV[k]; ENV[k] = null; });
  scene.remove(WGRP); WGRP = null;
}
function showWorld(idx) {
  parkWorld();
  TRACK_IDX = idx;
  const w = WORLDS[idx];
  if (w) { TRACK = w.track; WGRP = w.group; ENVKEYS.forEach(k => { ENV[k] = w[k]; }); scene.add(WGRP); }
  else { TRACK = buildTrack(TRACK_DEFS[idx]); buildWorld(); WORLDS[idx] = { track: TRACK, group: WGRP }; }
  liveWorld = idx;
}
loadTrack = function (idx) {
  idx = clamp(idx | 0, 0, TRACK_DEFS.length - 1);
  applyTheme(TRACK_DEFS[idx].theme);
  showWorld(idx);
  resetSkidMarks();
  clearDebris(); initMinimap(); resetCamera();
  return TRACK;
};
const _buildCrews = buildCrews;
buildCrews = function () {
  CREWS.forEach(k => scene.remove(k.g));
  const cars = G.cars, set = cars.map(car => {
    const key = [TRACK_IDX, car.team.id, car.team.col, car.team.num, car.teamIdx].join('|');
    let k = CREWSETS[key];
    if (!k) { G.cars = [car]; CREWS = []; _buildCrews(); G.cars = cars; k = CREWSETS[key] = CREWS[0]; }
    else scene.add(k.g);
    k.car = car; k.k = 0; return k;
  });
  CREWS = set; updateCrews(0);
};
/* ---- prepare every team, then every body colour, before it is clicked ---- */
let styleJobs = null;
function prebuildStyles() {
  styleJobs = styleJobs || BRANDS.map((_, i) => [i, null]).concat(PAINTS.slice(1).map(p => [-1, p[1]]));
  if (!styleJobs.length) return;
  if (G.state === 'menu' && !document.hidden) {
    const [brand, paint] = styleJobs.shift(), keep = [SAVE.brand, SAVE.paint];
    SAVE.brand = brand < 0 ? keep[0] : brand; SAVE.paint = paint; setupCars();
    if (renderer.initTexture) G.cars.forEach(c => c.mesh.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m.map) renderer.initTexture(m.map); }); }));
    [SAVE.brand, SAVE.paint] = keep; setupCars();
  }
  setTimeout(prebuildStyles, 350);
}
setTimeout(prebuildStyles, 2600);

function prebuildWorlds() {   // one circuit per idle moment, only while the player is in the menu
  const next = TRACK_DEFS.findIndex((_, i) => !WORLDS[i]);
  if (next < 0) return;
  if (G.state === 'menu') { const now = TRACK_IDX; showWorld(next); showWorld(now); }
  setTimeout(prebuildWorlds, 500);
}
setTimeout(prebuildWorlds, 800);

loadTrack(SAVE.track | 0);
resetCamera();
openMenu();
requestAnimationFrame(loop);

// 10-block gauges: blocks 1-3 red, 4-7 yellow, 8-10 green; they empty from the green end
function setSegs(bar, pct) {
  const t = bar.parentNode;
  if (!t.segs) { t.innerHTML = '<s></s>'.repeat(10); t.segs = [...t.children]; t.appendChild(bar); }
  const lit = Math.ceil(pct / 10 - 0.001);
  t.segs.forEach((e, i) => e.classList.toggle('on', i < lit));
}
