/* ─────────────────────────────────────────────────────────────
   Scene — camera, isometric tower, robots, plaza, elevator
   ───────────────────────────────────────────────────────────── */

let cv = null, cx = null;
let sceneT = 0;
const SC = {
  dpr: 1, w: 0, h: 0,
  stars: [], cars: [], trees: [], lamps: [],
  glows: {},
  last: 0,
  pointer: { x: 0, y: 0, inside: false, id: null },
  drag: { active: false, moved: false, sx: 0, sy: 0, lx: 0, ly: 0 },
  pointers: new Map(), pinch: null, pinchUsed: false,
  frameMs: 4,
};

/* ─── color utilities ─────────────────────────────────────── */
function hexToRgb(h) {
  h = String(h).replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
const lighten = (h, t) => mixHex(h, '#ffffff', t);
const darken = (h, t) => mixHex(h, '#000000', t);

const PALS = {
  light: {
    skyA: '#faf9f7', skyB: '#f2ede5', horizon: 'rgba(255,247,237,.7)',
    plaza: '#ede8df', plazaSide: '#ddd6ca', grid: 'rgba(41,37,36,.048)',
    grass: '#d4dac3', grassEdge: '#c5cda9',
    road: '#d0cbc3', roadEdge: '#bfb9b0', roadLine: 'rgba(255,255,255,.84)',
    slabTop: '#fbf9f5', slabSide: '#dcd5c9', slabSide2: '#cfc7b9', slabEdge: 'rgba(41,37,36,.14)',
    wall: '#f4f0e8', wallSide: '#e9e3d7', wallEdge: 'rgba(68,64,60,.12)',
    glass: 'rgba(255,252,248,.1)', glassEdge: 'rgba(120,113,108,.3)', glassRef: 'rgba(255,255,255,.34)',
    wood: '#c8a679', woodDark: '#a5855f', desk: '#e7dac2', deskEdge: '#d0bfa1',
    metal: '#8c867f', darkMetal: '#44403c', screen: '#1c1a19',
    paper: '#faf9f7', plant: '#6f9f6c', plantDark: '#5a895c', pot: '#b68863',
    sofa: '#c9b7a0', cushion: '#dac9b2',
    shadow: 'rgba(41,37,36,.12)', strong: 'rgba(41,37,36,.2)',
    text: '#292524', labelBg: 'rgba(41,37,36,.88)', labelInk: '#faf9f7',
    night: false,
  },
  dark: {
    skyA: '#141312', skyB: '#191817', horizon: 'rgba(231,229,228,.04)',
    plaza: '#1b1a19', plazaSide: '#141312', grid: 'rgba(231,229,228,.045)',
    grass: '#1e211b', grassEdge: '#242921',
    road: '#171615', roadEdge: '#22201f', roadLine: 'rgba(214,211,209,.2)',
    slabTop: '#242221', slabSide: '#161514', slabSide2: '#1a1918', slabEdge: 'rgba(231,229,228,.12)',
    wall: '#201e1d', wallSide: '#191817', wallEdge: 'rgba(231,229,228,.1)',
    glass: 'rgba(231,229,228,.04)', glassEdge: 'rgba(214,211,209,.15)', glassRef: 'rgba(255,247,237,.06)',
    wood: '#3a332e', woodDark: '#2b2521', desk: '#2c2927', deskEdge: '#201e1c',
    metal: '#57534e', darkMetal: '#1e1c1b', screen: '#121110',
    paper: '#d6d3d1', plant: '#2f5743', plantDark: '#254736', pot: '#453932',
    sofa: '#312e2c', cushion: '#3c3835',
    shadow: 'rgba(0,0,0,.44)', strong: 'rgba(0,0,0,.62)',
    text: '#e7e5e4', labelBg: 'rgba(28,26,25,.92)', labelInk: '#e7e5e4',
    night: true,
  },
};
const pal = () => PALS[S.theme === 'dark' ? 'dark' : 'light'];

const FCOL = {};
function initFloorColors() {
  for (const f of S.floors) {
    FCOL[f.id] = {
      accent: f.accent,
      soft: mixHex(f.accent, '#ffffff', 0.62),
      deep: darken(f.accent, 0.22),
      wash: rgba(f.accent, 0.08),
      wallLight: mixHex(PALS.light.wall, f.accent, 0.045),
      wallDark: mixHex(PALS.dark.wall, f.accent, 0.08),
    };
  }
}

/* ─── projection & camera ─────────────────────────────────── */
function P(x, y, z) {
  const cam = S.camera;
  return [
    cam.x + (x - y) * ISO_C * cam.zoom,
    cam.y + ((x + y) * ISO_S - z) * cam.zoom,
  ];
}
const liftPx = i => 120 * (S.lift[i] || 0);

function computeFit() {
  const r = S.layout.rect;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  const pts = chamferPts(0, 0, PLATE_W, PLATE_D, CUT);
  const zTop = 5 * PITCH + SLAB + WALL_H + 34;
  for (let i = 0; i <= 5; i++) {
    const z = i * PITCH + SLAB;
    for (const [x, y] of pts) {
      const ix = (x - y) * ISO_C;
      const iy = (x + y) * ISO_S - z;
      if (ix < minX) minX = ix; if (ix > maxX) maxX = ix;
      if (iy < minY) minY = iy; if (iy > maxY) maxY = iy;
    }
  }
  // antenna + elevator envelope
  const zb = zTop;
  const extras = [
    [PLATE_W * 0.55, PLATE_D * 0.35, zb],
    [LIFT_X - 8, LIFT_Y - 7, 0], [LIFT_X + 8, LIFT_Y + 7, 0],
    [LIFT_X - 8, LIFT_Y - 7, zb], [LIFT_X + 8, LIFT_Y + 7, zb],
  ];
  for (const [x, y, z] of extras) {
    const ix = (x - y) * ISO_C, iy = (x + y) * ISO_S - z;
    if (ix < minX) minX = ix; if (ix > maxX) maxX = ix;
    if (iy < minY) minY = iy; if (iy > maxY) maxY = iy;
  }
  const bw = maxX - minX, bh = maxY - minY;
  const padLeft = S.layout.mobile ? 62 : 68;
  const padRight = S.layout.mobile ? 14 : 22, padY = 18;
  const zoom = Math.max(0.2, Math.min((r.w - padLeft - padRight) / bw, (r.h - padY * 2) / bh));
  const x = r.x + padLeft + (r.w - padLeft - padRight) / 2 - (minX + maxX) / 2 * zoom;
  const y = r.y + r.h / 2 - (minY + maxY) / 2 * zoom;
  return { zoom, x, y, minX, maxX, minY, maxY };
}

function focusCamera(floorIdx) {
  const cam = S.camera;
  const r = S.layout.rect;
  const f = S.floors[floorIdx];
  if (!f) return cam.fit;
  const z = floorIdx * PITCH + SLAB + 18;
  const cxw = PLATE_W / 2, cyw = PLATE_D / 2;
  const ix = (cxw - cyw) * ISO_C;
  const iy = (cxw + cyw) * ISO_S - z;
  const plateW = (PLATE_W + PLATE_D) * ISO_C;
  const plateH = (PLATE_W + PLATE_D) * ISO_S;
  const zoom = Math.max(cam.fit.zoom * 1.55, Math.min(
    cam.fit.zoom * 3.35,
    (r.w * 0.86) / plateW,
    (r.h * 0.64) / plateH
  ));
  const x = r.x + r.w / 2 - ix * zoom;
  const y = r.y + r.h * 0.56 - iy * zoom;
  return { zoom, x, y };
}

function focusAgentTarget(a, factor) {
  const cam = S.camera;
  const r = S.layout.rect;
  if (!a) return cam.fit;
  const z = a.floor * PITCH + SLAB + 14;
  const ix = (a.pos.x - a.pos.y) * ISO_C;
  const iy = (a.pos.x + a.pos.y) * ISO_S - z;
  const zoom = Math.max(
    cam.fit.zoom * 2.2,
    Math.min(cam.fit.zoom * 5.2, cam.fit.zoom * (factor || 4))
  );
  return {
    zoom,
    x: r.x + r.w / 2 - ix * zoom,
    y: r.y + r.h * 0.54 - iy * zoom,
  };
}

function cameraTargetForView() {
  if (S.camera.agentFocus && S.view.agentId === S.camera.agentFocus) {
    const a = agentById(S.camera.agentFocus);
    if (a) return focusAgentTarget(a, S.camera.agentFocusFactor);
  }
  if (S.view.floor != null) return focusCamera(S.view.floor);
  return S.camera.fit;
}

function applyCameraTarget(immediate) {
  const t = cameraTargetForView();
  S.camera.target.zoom = t.zoom;
  S.camera.target.x = t.x;
  S.camera.target.y = t.y;
  if (immediate || !S.camera.initialized) {
    S.camera.zoom = t.zoom;
    S.camera.x = t.x;
    S.camera.y = t.y;
    S.camera.initialized = true;
  }
}

function zoomBy(factor, anchorX, anchorY) {
  const cam = S.camera;
  const old = cam.target.zoom;
  const min = cam.fit.zoom * 0.62, max = cam.fit.zoom * 6.2;
  const next = clamp(old * factor, min, max);
  if (Math.abs(next - old) < 0.0001) return;
  const ax = anchorX == null ? S.layout.rect.x + S.layout.rect.w / 2 : anchorX;
  const ay = anchorY == null ? S.layout.rect.y + S.layout.rect.h / 2 : anchorY;
  const ratio = next / old;
  cam.target.x = ax + (cam.target.x - ax) * ratio;
  cam.target.y = ay + (cam.target.y - ay) * ratio;
  cam.target.zoom = next;
}

function panBy(dx, dy) {
  S.camera.target.x += dx;
  S.camera.target.y += dy;
}

function updateCamera(dt) {
  const cam = S.camera;
  const speed = SC.drag.active ? 20 : 7.4;
  cam.zoom = smooth(cam.zoom, cam.target.zoom, speed, dt);
  cam.x = smooth(cam.x, cam.target.x, speed, dt);
  cam.y = smooth(cam.y, cam.target.y, speed * 0.92, dt);
}

/* ─── geometry helpers ────────────────────────────────────── */
function chamferPts(x, y, w, d, c) {
  return [
    [x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + d - c],
    [x + w - c, y + d], [x + c, y + d], [x, y + d - c], [x, y + c],
  ];
}
function polyPath(pts, close = true) {
  cx.beginPath();
  pts.forEach((p, i) => { const q = P(p[0], p[1], p[2]); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); });
  if (close) cx.closePath();
}
function fillPoly(pts, color) { polyPath(pts); cx.fillStyle = color; cx.fill(); }
function linePts(pts, color, width, alpha = 1) {
  polyPath(pts, false);
  const prev = cx.globalAlpha;
  cx.strokeStyle = color; cx.lineWidth = width; cx.globalAlpha = prev * alpha; cx.stroke(); cx.globalAlpha = prev;
}
function roundRectPath(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
}
function drawBox(x, y, z, w, d, h, cTop, cSouth, cEast, stroke) {
  // shadow is handled by callers
  fillPoly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], cSouth);
  fillPoly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], cEast);
  fillPoly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], cTop);
  if (stroke) {
    linePts([[x, y + d, z], [x + w, y + d, z], [x + w, y, z], [x + w, y + d, z]], stroke, 0.7, 0.6);
    linePts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], stroke, 0.6, 0.35);
  }
}
function floorShadow(x, y, z, rx, ry, alpha = 0.14) {
  const p = P(x, y, z);
  cx.beginPath();
  cx.ellipse(p[0], p[1], rx * S.camera.zoom, ry * S.camera.zoom, 0, 0, Math.PI * 2);
  cx.fillStyle = `rgba(12,18,28,${alpha})`;
  cx.fill();
}

/* ─── setup ───────────────────────────────────────────────── */
function initScene() {
  cv = $('#scene');
  cx = cv.getContext('2d', { alpha: false });
  initFloorColors();
  buildGlows();
  resizeScene();
  window.addEventListener('resize', resizeScene);
  cv.addEventListener('pointerdown', onPointerDown);
  cv.addEventListener('pointermove', onPointerMove);
  cv.addEventListener('pointerup', onPointerUp);
  cv.addEventListener('pointerleave', () => { SC.pointer.inside = false; SC.drag.active = false; SC.pointers.clear(); SC.pinch = null; cv.classList.remove('dragging'); setHover(null, null); });
cv.addEventListener('pointercancel', () => { SC.drag.active = false; SC.pointers.clear(); SC.pinch = null; cv.classList.remove('dragging'); });
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('dblclick', onDoubleClick);
}

function resizeScene() {
  SC.dpr = Math.min(2, window.devicePixelRatio || 1);
  SC.w = window.innerWidth;
  SC.h = window.innerHeight;
  if (cv) {
    cv.width = Math.round(SC.w * SC.dpr);
    cv.height = Math.round(SC.h * SC.dpr);
    cv.style.width = SC.w + 'px';
    cv.style.height = SC.h + 'px';
    cx.setTransform(SC.dpr, 0, 0, SC.dpr, 0, 0);
    cx.imageSmoothingEnabled = true;
  }
  layoutPanels();
  rebuildStars();
  const fit = computeFit();
  S.camera.fit = fit;
  if (!S.camera.initialized) applyCameraTarget(true);
  else applyCameraTarget(false);
  initDecor();
}

function layoutPanels() {
  const W = window.innerWidth, H = window.innerHeight;
  const mobile = W <= 980;
  const topbar = mobile ? 56 : 64;
  let left = 296, right = 352;
  if (W <= 1360) { left = 282; right = 330; }
  if (W <= 1180) { left = 268; right = 312; }
  let rect;
  if (mobile) {
    rect = { x: 6, y: topbar + 4, w: W - 12, h: H - topbar - 64 - 16 };
  } else {
    rect = {
      x: left + 18,
      y: topbar + 12,
      w: W - left - right - 36,
      h: H - topbar - 34,
    };
  }
  S.layout = { left, right, top: topbar, bottom: mobile ? 64 : 0, mobile, rect };
}

function rebuildStars() {
  SC.stars = [];
  const n = Math.round((SC.w * SC.h) / 16000);
  for (let i = 0; i < n; i++) {
    SC.stars.push({
      x: Math.random() * SC.w,
      y: Math.random() * SC.h * 0.55,
      r: Math.random() * 0.9 + 0.25,
      p: Math.random() * 6.28,
    });
  }
}

function initDecor() {
  SC.cars = [];
  const colors = ['#e8a43c', '#4fbfa0', '#e26f7f', '#7d8fe8', '#d8d4ca', '#63b7d8'];
  for (let i = 0; i < 7; i++) {
    SC.cars.push({
      road: i % 2, x: rand(-150, PLATE_W + 180),
      dir: i % 2 ? 1 : -1, speed: rand(13, 26),
      color: colors[i % colors.length], len: rand(11, 15),
    });
  }
  SC.trees = [
    { x: -82, y: -18, s: 1.15 }, { x: -40, y: -66, s: 0.9 }, { x: 208, y: -42, s: 1.1 },
    { x: 238, y: 22, s: 0.85 }, { x: 46, y: -72, s: 0.75 }, { x: -98, y: 44, s: 0.95 },
    { x: -62, y: 104, s: 1.0 }, { x: 32, y: 102, s: 0.8 }, { x: 196, y: 96, s: 1.15 },
    { x: 226, y: 62, s: 0.9 }, { x: -78, y: 138, s: 0.85 }, { x: 116, y: 142, s: 1.0 },
    { x: 178, y: 138, s: 0.8 }, { x: -14, y: -24, s: 0.6 },
  ];
  SC.lamps = [
    { x: -64, y: -34 }, { x: 186, y: -32 }, { x: -56, y: 90 }, { x: 178, y: 92 },
    { x: 14, y: -38 }, { x: 212, y: 34 }, { x: 10, y: 98 },
  ];
}

function buildGlows() {
  const colors = {
    warm: [255, 196, 128], white: [255, 255, 255], amber: [255, 176, 70],
    red: [255, 104, 104], green: [82, 226, 172], sky: [110, 190, 255], violet: [160, 130, 255],
  };
  for (const k in colors) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    const [r, gg, b] = colors[k];
    const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, `rgba(${r},${gg},${b},1)`);
    grad.addColorStop(0.28, `rgba(${r},${gg},${b},.55)`);
    grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 96, 96);
    SC.glows[k] = c;
  }
}
function glow(sx, sy, radius, color = 'warm', alpha = 0.5) {
  if (radius <= 0 || alpha <= 0) return;
  const img = SC.glows[color] || SC.glows.white;
  cx.save();
  cx.globalCompositeOperation = 'lighter';
  cx.globalAlpha = cx.globalAlpha * alpha;
  cx.drawImage(img, sx - radius, sy - radius, radius * 2, radius * 2);
  cx.restore();
}

/* ─── pointer ─────────────────────────────────────────────── */
function onPointerDown(e) {
  if (e.button !== 0) return;
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  SC.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  SC.pointer = { x: e.clientX, y: e.clientY, inside: true, id: e.pointerId };
  if (SC.pointers.size === 1) {
    SC.drag = { active: true, moved: false, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY };
    SC.pinch = null;
    SC.pinchUsed = false;
    cv.classList.add('dragging');
  } else if (SC.pointers.size === 2) {
    const [a, b] = [...SC.pointers.values()];
    SC.pinch = {
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      zoom: S.camera.target.zoom,
      tx: S.camera.target.x, ty: S.camera.target.y,
    };
    SC.pinchUsed = true;
    SC.drag.active = false;
    SC.drag.moved = true;
  }
}

function onPointerMove(e) {
  if (SC.pointers.has(e.pointerId)) SC.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  SC.pointer.x = e.clientX; SC.pointer.y = e.clientY; SC.pointer.inside = true;

  if (SC.pointers.size >= 2 && SC.pinch) {
    const [a, b] = [...SC.pointers.values()].slice(0, 2);
    const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const cam = S.camera;
    const min = cam.fit.zoom * 0.62, max = cam.fit.zoom * 6.2;
    const next = clamp(SC.pinch.zoom * (d / SC.pinch.d), min, max);
    const ratio = next / SC.pinch.zoom;
    cam.target.zoom = next;
    cam.target.x = mid.x + (SC.pinch.tx - SC.pinch.mid.x) * ratio;
    cam.target.y = mid.y + (SC.pinch.ty - SC.pinch.mid.y) * ratio;
    return;
  }

  if (SC.drag.active) {
    const dx = e.clientX - SC.drag.lx, dy = e.clientY - SC.drag.ly;
    SC.drag.lx = e.clientX; SC.drag.ly = e.clientY;
    if (Math.abs(e.clientX - SC.drag.sx) + Math.abs(e.clientY - SC.drag.sy) > 4) SC.drag.moved = true;
    if (SC.drag.moved) panBy(dx, dy);
  } else {
    updateHoverAt(e.clientX, e.clientY);
  }
}

function onPointerUp(e) {
  SC.pointers.delete(e.pointerId);
  try { cv.releasePointerCapture(e.pointerId); } catch (_) {}
  if (SC.pointers.size < 2) SC.pinch = null;

  if (SC.pointers.size === 0) {
    const wasDrag = SC.drag.active && SC.drag.moved;
    const wasPinch = SC.pinchUsed;
    SC.drag.active = false;
    SC.pinchUsed = false;
    cv.classList.remove('dragging');
    if (!wasDrag && !wasPinch) {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit.agent) BUS.selectAgent(hit.agent.id);
      else if (hit.floor != null) BUS.selectFloor(hit.floor);
    }
  } else if (SC.pointers.size === 1) {
    const p = [...SC.pointers.values()][0];
    SC.drag = { active: true, moved: true, sx: p.x, sy: p.y, lx: p.x, ly: p.y };
  }
}

function onWheel(e) {
  e.preventDefault();
  const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0012));
  zoomBy(factor, e.clientX, e.clientY);
}
function onDoubleClick(e) {
  if (S.view.floor != null) applyCameraTarget(false);
  else { S.view.floor = null; S.view.agentId = null; applyCameraTarget(false); BUS.dirty(); }
}

function floorAtScreen(sx, sy) {
  const cam = S.camera;
  for (let i = 5; i >= 0; i--) {
    const fade = S.fade[i] ?? 1;
    if ((S.view.floor != null && i > S.view.floor && fade < 0.42)) continue;
    const lp = liftPx(i);
    const z = i * PITCH + SLAB;
    const ix = (sx - cam.x) / cam.zoom;
    const iy = (sy + lp - cam.y) / cam.zoom;
    const a = ix / ISO_C;
    const b = (iy + z) / ISO_S;
    const x = (a + b) / 2, y = (b - a) / 2;
    if (x >= 0 && x <= PLATE_W && y >= 0 && y <= PLATE_D) return i;
  }
  return null;
}

function agentScreenPos(a) {
  const floor = a.atFloor;
  const lift = liftPx(floor);
  const z = (a.inLift ? lift.z : floor * PITCH + SLAB);
  if (a.inLift) {
    const p = P(LIFT_X, LIFT_Y, z);
    return [p[0], p[1] - lift];
  }
  const p = P(a.pos.x, a.pos.y, z);
  return [p[0], p[1] - liftPx(floor)];
}

function hitTest(sx, sy) {
  const cam = S.camera;
  let best = null;
  for (const a of S.agents) {
    if (a.inLift) continue;
    const fade = S.fade[a.atFloor] ?? 1;
    if (fade < 0.5) continue;
    if (S.view.floor != null && a.atFloor !== S.view.floor && a.atFloor > S.view.floor) continue;
    const [ax, ay] = agentScreenPos(a);
    const headY = ay - 15 * cam.zoom;
    const r = Math.max(12, 11 * cam.zoom);
    const d = Math.hypot(sx - ax, sy - headY);
    if (d < r && (!best || a.atFloor >= best.floor)) best = { agent: a, floor: a.atFloor, d };
  }
  if (best && best.d < Math.max(15, 13 * cam.zoom)) return { agent: best.agent, floor: best.floor };
  return { agent: null, floor: floorAtScreen(sx, sy) };
}

function updateHoverAt(sx, sy) {
  const hit = hitTest(sx, sy);
  setHover(hit.floor, hit.agent ? hit.agent.id : null);
  cv.classList.toggle('pointing', !!(hit.agent || hit.floor != null));
}

function setHover(floor, agentId) {
  if (S.hover.floor === floor && S.hover.agentId === agentId) return;
  S.hover.floor = floor;
  S.hover.agentId = agentId;
}

/* ─── update loop bits ────────────────────────────────────── */
function updateSceneAnim(dt) {
  sceneT += dt;
  updateCamera(dt);
  const focus = S.view.floor;
  const hover = S.hover.floor;
  for (let i = 0; i < 6; i++) {
    let liftT = 0, fadeT = 1, glassT = 1;
    if (focus != null) {
      if (i > focus) { liftT = 0.94; fadeT = 0.14; }
      if (i === focus) glassT = 0.08;
    } else if (hover != null && i > hover) {
      liftT = 0.135;
    }
    S.lift[i] = smooth(S.lift[i] || 0, liftT, focus != null ? 6.2 : 8, dt);
    S.fade[i] = smooth(S.fade[i] ?? 1, fadeT, 6.5, dt);
    S.glass[i] = smooth(S.glass[i] ?? 1, glassT, 7, dt);
  }
  // cars
  for (const c of SC.cars) {
    c.x += c.dir * c.speed * dt;
    if (c.x > PLATE_W + 210) c.x = -190;
    if (c.x < -190) c.x = PLATE_W + 210;
  }
  // hover follows camera glide
  if (SC.pointer.inside && !SC.drag.active) updateHoverAt(SC.pointer.x, SC.pointer.y);
}

/* ─── main render ─────────────────────────────────────────── */
function renderScene(dt) {
  if (!cx) return;
  const t = sceneT;
  const p = pal();
  cx.setTransform(SC.dpr, 0, 0, SC.dpr, 0, 0);
  cx.globalAlpha = 1;
  cx.globalCompositeOperation = 'source-over';
  drawSky(p, t);
  drawGround(p, t);
  drawTower(p, t);
  drawElevator(p, t);
  drawFrontDecor(p, t);
  drawSparks(p, t);
  drawOverlays(p, t);
}

function drawSky(p, t) {
  const g = cx.createLinearGradient(0, 0, 0, SC.h);
  g.addColorStop(0, p.skyA);
  g.addColorStop(0.62, mixHex(p.skyA, p.skyB, 0.55));
  g.addColorStop(1, p.skyB);
  cx.fillStyle = g;
  cx.fillRect(0, 0, SC.w, SC.h);

  // glow behind the tower
  const centerX = SC.w / 2;
  const centerY = SC.h * 0.48;
  const rg = cx.createRadialGradient(centerX, centerY, 10, centerX, centerY, Math.max(SC.w, SC.h) * 0.55);
  if (p.night) {
    rg.addColorStop(0, 'rgba(231,229,228,.038)');
    rg.addColorStop(0.45, 'rgba(168,162,158,.018)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    rg.addColorStop(0, 'rgba(255,250,244,.75)');
    rg.addColorStop(0.5, 'rgba(255,247,237,.24)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
  }
  cx.fillStyle = rg;
  cx.fillRect(0, 0, SC.w, SC.h);

  if (p.night) {
    for (const s of SC.stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.p));
      cx.globalAlpha = 0.25 + tw * 0.55;
      cx.fillStyle = '#e7e5e4';
      cx.beginPath();
      cx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      cx.fill();
    }
    cx.globalAlpha = 1;
    glow(SC.w * 0.79, SC.h * 0.14, 100, 'warm', 0.1);
    cx.beginPath();
    cx.arc(SC.w * 0.79, SC.h * 0.14, 22, 0, Math.PI * 2);
    cx.fillStyle = '#f5ece0';
    cx.fill();
    cx.globalAlpha = 0.14;
    cx.beginPath();
    cx.arc(SC.w * 0.79 + 6, SC.h * 0.14 - 3, 22, 0, Math.PI * 2);
    cx.fillStyle = '#171514';
    cx.fill();
    cx.globalAlpha = 1;
  } else {
    // soft sun haze
    glow(SC.w * 0.2, SC.h * 0.1, 260, 'warm', 0.1);
  }
}

function drawGround(p, t) {
  const x0 = -112, y0 = -84, x1 = PLATE_W + 112, y1 = PLATE_D + 84;
  const pts = chamferPts(x0, y0, x1 - x0, y1 - y0, 16);

  // base plate
  fillPoly(pts.map(([x, y]) => [x, y, -1]), p.plazaSide);
  fillPoly(pts.map(([x, y]) => [x, y, 0]), p.grass ? mixHex(p.plaza, p.grass, 0.06) : p.plaza);

  // grid
  cx.save();
  polyPath(pts.map(([x, y]) => [x, y, 0.3]));
  cx.clip();
  cx.strokeStyle = p.grid;
  cx.lineWidth = 0.8;
  for (let x = x0; x <= x1; x += 20) {
    const a = P(x, y0, 0.3), b = P(x, y1, 0.3);
    cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
  }
  for (let y = y0; y <= y1; y += 20) {
    const a = P(x0, y, 0.3), b = P(x1, y, 0.3);
    cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
  }
  cx.restore();

  // grass beds
  drawGrass(-96, 64, 58, 26, p);
  drawGrass(166, 54, 52, 26, p);
  drawGrass(-74, -70, 40, 20, p);
  drawGrass(112, 142, 58, 22, p);
  if (p.night) {
    // path lights
    for (const l of SC.lamps) {
      const q = P(l.x, l.y, 0.4);
      glow(q[0], q[1], 26, 'warm', 0.1);
    }
  }

  // roads (back first)
  drawRoad(-58, -40, p, t, 0);
  drawRoad(PLATE_D + 44, PLATE_D + 62, p, t, 1);

  // building shadow
  const sh = chamferPts(-5, -3, PLATE_W + 12, PLATE_D + 10, CUT);
  fillPoly(sh.map(([x, y]) => [x, y, 0.2]), p.shadow);
  fillPoly(chamferPts(2, 4, PLATE_W, PLATE_D, CUT).map(([x, y]) => [x, y, 0.25]), rgba('#0b1420', 0.12));

  // back decor
  drawDecor(p, t, false);
}

function drawGrass(x, y, w, d, p) {
  const pts = chamferPts(x, y, w, d, 5);
  fillPoly(pts.map(([a, b]) => [a, b, 0.15]), p.grass);
  linePts(pts.map(([a, b]) => [a, b, 0.2]), p.grassEdge, 0.8, 0.8);
}

function drawRoad(y0, y1, p, t, roadIdx) {
  const x0 = -180, x1 = PLATE_W + 200;
  fillPoly([[x0, y0, 0.1], [x1, y0, 0.1], [x1, y1, 0.1], [x0, y1, 0.1]], p.road);
  // curbs
  [y0, y1].forEach(y => linePts([[x0, y, 0.3], [x1, y, 0.3]], p.roadEdge, 1.4, 0.9));
  // center dashes
  cx.globalAlpha = 0.9;
  for (let x = x0; x < x1; x += 22) {
    linePts([[x, (y0 + y1) / 2, 0.35], [x + 10, (y0 + y1) / 2, 0.35]], p.roadLine, 1.4, 0.65);
  }
  cx.globalAlpha = 1;
  // cars on this road
  for (const c of SC.cars) {
    if (c.road !== roadIdx) continue;
    drawCar(c, roadIdx, p, t);
  }
}

function drawCar(c, roadIdx, p, t) {
  const roadY = roadIdx === 0 ? -49 : PLATE_D + 53;
  const z = 1;
  const w = c.len, d = 6.2, h = 4.6;
  const x = c.x, y = roadY - d / 2;
  const body = mixHex(c.color, p.night ? '#0b1524' : '#ffffff', p.night ? 0.35 : 0.12);
  drawBox(x, y, z, w, d, h, body, darken(body, 0.22), darken(body, 0.12), p.night ? rgba('#9fd0ff', 0.14) : p.slabEdge);
  const cab = mixHex(body, p.night ? '#16283c' : '#f2f2ee', 0.5);
  drawBox(x + w * 0.24, y - 3.4, z + h * 0.5, w * 0.5, 3.4, 2.6, cab, darken(cab, 0.2), darken(cab, 0.1));
  if (p.night) {
    const frontX = c.dir > 0 ? x + w + 1 : x - 1;
    const q = P(frontX, roadY, 3.2);
    glow(q[0], q[1], 13, 'warm', 0.5);
  }
}

function drawDecor(p, t, front) {
  for (const tr of SC.trees) {
    if ((tr.y > PLATE_D / 2) !== front) continue;
    drawTree(tr.x, tr.y, tr.s, p, t);
  }
  for (const l of SC.lamps) {
    if ((l.y > PLATE_D / 2) !== front) continue;
    drawLamp(l.x, l.y, p, t);
  }
}

function drawTree(x, y, s, p, t) {
  const sway = Math.sin(t * 0.8 + x * 0.05) * 0.6;
  const trunk = p.night ? '#2c251f' : '#a78a66';
  floorShadow(x + 1, y + 1, 0.25, 8 * s, 4 * s, 0.16);
  drawBox(x - 0.9, y - 0.9, 0, 1.9, 1.9, 10 * s, trunk, darken(trunk, 0.12), darken(trunk, 0.2));
  const base = P(x, y, 10 * s);
  const r = 8.4 * s * S.camera.zoom;
  const colors = p.night ? ['#1c3a2a', '#21452f', '#1a3427'] : ['#7ba470', '#6b9764', '#84ad74'];
  cx.save();
  cx.translate(base[0] + sway * S.camera.zoom, base[1]);
  cx.beginPath();
  cx.ellipse(0, -r * 0.3, r * 0.95, r * 0.78, -0.2, 0, Math.PI * 2);
  cx.fillStyle = colors[0]; cx.fill();
  cx.beginPath();
  cx.ellipse(-r * 0.45, -r * 0.7, r * 0.62, r * 0.55, 0.1, 0, Math.PI * 2);
  cx.fillStyle = colors[1]; cx.fill();
  cx.beginPath();
  cx.ellipse(r * 0.5, -r * 0.82, r * 0.55, r * 0.5, 0.3, 0, Math.PI * 2);
  cx.fillStyle = colors[2]; cx.fill();
  cx.restore();
}

function drawLamp(x, y, p, t) {
  const pole = p.night ? '#334052' : '#7b818b';
  floorShadow(x + 1, y + 1, 0.2, 4.5, 2.4, 0.14);
  drawBox(x - 0.9, y - 0.9, 0, 1.8, 1.8, 20, pole, darken(pole, 0.15), darken(pole, 0.28));
  const top = P(x, y, 20);
  const hx = x + 3.2;
  const arm = P(hx, y, 20);
  cx.strokeStyle = pole; cx.lineWidth = 1.4;
  cx.beginPath(); cx.moveTo(top[0], top[1]); cx.lineTo(arm[0], arm[1]); cx.stroke();
  const q = P(hx, y, 19.2);
  cx.beginPath();
  cx.arc(q[0], q[1], 2.6 * Math.max(0.7, S.camera.zoom * 0.7), 0, Math.PI * 2);
  cx.fillStyle = p.night ? '#ffd9a0' : '#e9e5dc';
  cx.fill();
  if (p.night) glow(q[0], q[1], 46, 'warm', 0.3);
}

/* ─── tower ───────────────────────────────────────────────── */
function drawTower(p, t) {
  for (let i = 0; i < 6; i++) {
    const alpha = S.fade[i] ?? 1;
    if (alpha < 0.02) continue;
    const lp = liftPx(i);
    cx.save();
    cx.globalAlpha = alpha;
    cx.translate(0, -lp);
    drawFloor(i, p, t);
    cx.restore();
  }
  // roof antenna
  drawRoof(p, t);
}

function wallColor(i, p) {
  return p.night ? FCOL[S.floors[i].id].wallDark : FCOL[S.floors[i].id].wallLight;
}

function drawFloor(i, p, t) {
  const f = S.floors[i];
  const fc = FCOL[f.id];
  const z0 = i * PITCH;
  const bz = z0 + SLAB;
  const pts = chamferPts(0, 0, PLATE_W, PLATE_D, CUT);

  // slab side band (front edges)
  const front = [pts[2], pts[3], pts[4], pts[5]];
  const sidePoly = [];
  front.forEach(q => sidePoly.push([q[0], q[1], bz]));
  [...front].reverse().forEach(q => sidePoly.push([q[0], q[1], z0]));
  fillPoly(sidePoly, p.slabSide);
  // chamfer accents
  linePts([[pts[2][0], pts[2][1], bz], [pts[3][0], pts[3][1], bz], [pts[4][0], pts[4][1], bz], [pts[5][0], pts[5][1], bz]], p.slabEdge, 0.8, 0.55);

  // slab top
  fillPoly(pts.map(q => [q[0], q[1], bz]), p.slabTop);
  linePts(pts.map(q => [q[0], q[1], bz]), p.slabEdge, 0.7, 0.5);

  // accent wash rug
  const rug = chamferPts(16, 30, PLATE_W - 32, 30, 4);
  fillPoly(rug.map(q => [q[0], q[1], bz + 0.35]), fc.wash);

  // back walls
  drawWalls(i, bz, p, fc);
  drawWallDecor(i, bz, p, t, fc);

  // pendant lamp
  drawPendant(i, bz, p, t, fc);

  // items
  const items = floorItems(i, bz, p, t, fc);
  items.sort((a, b) => a.key - b.key);
  for (const it of items) it.draw();

  // front glass
  const glassA = (S.glass[i] ?? 1);
  if (glassA > 0.02) drawGlass(i, bz, p, glassA);

  // LED strip
  drawLed(i, bz, p, fc, t);

  // floor plaque
  drawFloorSign(i, z0, bz, p, fc);

  // elevator bridge
  drawBridge(i, bz, p);

  // hover / focus outline
  if (S.view.floor === i || (S.view.floor == null && S.hover.floor === i)) {
    linePts(pts.map(q => [q[0], q[1], bz + 0.5]), rgba(fc.accent, 0.85), 1.4, 0.95);
    glowAtPlate(i, fc.accent);
  }
}

function glowAtPlate(i, color) {
  const p = P(PLATE_W * 0.5, PLATE_D * 0.5, i * PITCH + SLAB);
  glow(p[0], p[1], 90 * S.camera.zoom, S.theme === 'dark' ? 'warm' : 'white', 0.05);
}

function drawWalls(i, bz, p, fc) {
  const wallH = WALL_H;
  // wall along y = 0
  const w1 = [[CUT, 0.5, bz], [PLATE_W - CUT, 0.5, bz], [PLATE_W - CUT, 0.5, bz + wallH], [CUT, 0.5, bz + wallH]];
  fillPoly(w1, wallColor(i, p));
  linePts(w1, p.wallEdge, 0.8, 0.7);
  // wall along x = 0
  const w2 = [[0.5, CUT, bz], [0.5, PLATE_D - CUT, bz], [0.5, PLATE_D - CUT, bz + wallH], [0.5, CUT, bz + wallH]];
  fillPoly(w2, mixHex(wallColor(i, p), '#000000', 0.045));
  linePts(w2, p.wallEdge, 0.8, 0.7);
  // skirting
  linePts([[CUT, 0.4, bz + 2], [PLATE_W - CUT, 0.4, bz + 2]], rgba(fc.accent, 0.35), 1.2, 0.7);
  linePts([[0.4, CUT, bz + 2], [0.4, PLATE_D - CUT, bz + 2]], rgba(fc.accent, 0.2), 1.2, 0.7);
  // top cap
  linePts([[CUT, 0.4, bz + wallH], [PLATE_W - CUT, 0.4, bz + wallH]], p.wallEdge, 1, 0.8);
}

function drawWallDecor(i, bz, p, t, fc) {
  const id = S.floors[i].id;
  if (id === 'ops') drawFleetWall(26, 118, bz + 4, bz + 26, p, t, fc);
  if (id === 'research') drawMapWall(66, 128, bz + 4, bz + 27, p, t, fc);
  if (id === 'studio') drawPreviewWall(52, 116, bz + 4, bz + 28, p, t, fc);
  if (id === 'code') drawWhiteboard(44, 102, bz + 5, bz + 25, p, t, fc);
  if (id === 'hq') drawKpiWall(28, 120, bz + 4, bz + 29, p, t, fc);
  if (id === 'content') {
    // acoustic panels
    for (let k = 0; k < 4; k++) {
      const x = 76 + k * 9;
      fillPoly([[x, 0.62, bz + 10], [x + 6, 0.62, bz + 10], [x + 6, 0.62, bz + 24], [x, 0.62, bz + 24]], rgba(fc.accent, 0.14));
    }
  }
}

function wallQuad(x0, x1, z0, z1, y = 0.66) {
  return [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
}
function wLine(x0, x1, z, color, width = 1.2, alpha = 1) {
  linePts([[x0, 0.7, z], [x1, 0.7, z]], color, width, alpha);
}
function wDot(x, z, r, color, alpha = 1) {
  const q = P(x, 0.72, z);
  cx.beginPath();
  cx.arc(q[0], q[1], r * Math.max(0.75, S.camera.zoom * 0.85), 0, Math.PI * 2);
  const prev = cx.globalAlpha;
  cx.fillStyle = color;
  cx.globalAlpha = prev * alpha; cx.fill(); cx.globalAlpha = prev;
}

function drawFleetWall(x0, x1, z0, z1, p, t, fc) {
  glowAtWall(x0, x1, z0, z1, p, fc.accent, 0.06);
  fillPoly(wallQuad(x0, x1, z0, z1), p.night ? '#08121d' : '#1c2733');
  linePts(wallQuad(x0, x1, z0, z1), p.night ? 'rgba(120,190,255,.2)' : 'rgba(255,255,255,.16)', 0.8, 0.9);
  wLine(x0 + 3, x0 + 22, z1 - 3.5, rgba(fc.accent, 0.9), 1.6, 0.9);
  wLine(x0 + 3, x0 + 36, z1 - 6.2, 'rgba(160,200,230,.28)', 1, 0.8);
  const list = S.agents;
  for (let k = 0; k < list.length; k++) {
    const col = k % 6, row = Math.floor(k / 6);
    const x = x0 + 6 + col * 14.2;
    const z = z1 - 12 + row * 4.1;
    const a = list[k];
    const c = STATUS[a.state].color;
    const pulse = a.state === 'stuck' ? (0.45 + 0.55 * Math.abs(Math.sin(t * 4 + k))) : 0.85;
    wDot(x, z, 1.5, c, pulse);
  }
  const q = P(x0 + x1 - x0, 0.7, z0 + 3);
  cx.font = '600 6.5px JetBrains Mono, "PingFang SC", monospace';
  cx.fillStyle = 'rgba(170,210,240,.55)';
  cx.textAlign = 'right';
  cx.fillText(lx(`${S.agents.length} ONLINE`, `${S.agents.length} 在线`), q[0] - 5, q[1] + 3);
  cx.textAlign = 'left';
}

function drawMapWall(x0, x1, z0, z1, p, t, fc) {
  glowAtWall(x0, x1, z0, z1, p, fc.accent, 0.09);
  fillPoly(wallQuad(x0, x1, z0, z1), p.night ? '#07131f' : '#152230');
  linePts(wallQuad(x0, x1, z0, z1), rgba(fc.accent, 0.4), 0.9, 0.9);
  // grid
  for (let gx = x0 + 8; gx < x1; gx += 14) wLine(gx, gx, z0 + 2, 'rgba(110,190,220,.13)', 0.5, 0.8);
  for (let gz = z0 + 4; gz < z1; gz += 6) wLine(x0 + 2, x1 - 2, gz, 'rgba(110,190,220,.11)', 0.5, 0.8);
  // landmass
  const shape = [[0.2, 0.35], [0.31, 0.2], [0.46, 0.27], [0.52, 0.42], [0.45, 0.58], [0.34, 0.62], [0.22, 0.52]];
  const pts = shape.map(([u, v]) => [x0 + (x1 - x0) * u, 0.7, z0 + (z1 - z0) * v]);
  fillPoly(pts, rgba(fc.accent, 0.22));
  linePts([...pts, pts[0]], rgba(fc.accent, 0.8), 1, 0.9);
  // second isle
  fillPoly([[x0 + 54, 0.7, z0 + 7], [x0 + 63, 0.7, z0 + 9], [x0 + 61, 0.7, z0 + 15], [x0 + 53, 0.7, z0 + 13]], rgba(fc.accent, 0.14));
  // dots + ping
  for (let k = 0; k < 6; k++) {
    const x = x0 + 10 + ((k * 37) % (x1 - x0 - 18));
    const z = z0 + 5 + ((k * 13) % (z1 - z0 - 10));
    wDot(x, z, 1.4, '#8fe4ff', 0.7);
    const ph = (t * 0.5 + k * 0.31) % 1;
    wDot(x, z, 1.4 + ph * 4, rgba('#8fe4ff', 0.5 * (1 - ph)), 0.7);
  }
  // scan line
  const scan = z0 + 4 + ((t * 5) % (z1 - z0 - 8));
  wLine(x0 + 2, x1 - 2, scan, rgba('#9fe9ff', 0.35), 1, 0.7);
}

function drawPreviewWall(x0, x1, z0, z1, p, t, fc) {
  glowAtWall(x0, x1, z0, z1, p, fc.accent, 0.14);
  fillPoly(wallQuad(x0, x1, z0, z1), p.night ? '#080b16' : '#101521');
  // animated render strips
  const c1 = rgba('#8d7bff', 0.85), c2 = rgba('#ff8fbc', 0.8), c3 = rgba('#52e0c2', 0.75);
  const w = x1 - x0;
  const shift = Math.sin(t * 0.6) * 8;
  fillPoly(wallQuad(x0 + 4 + shift, x0 + w * 0.45 + shift, z0 + 7, z1 - 6), c1);
  fillPoly(wallQuad(x0 + w * 0.42 - shift, x0 + w * 0.74 - shift, z0 + 12, z1 - 10), c2);
  fillPoly(wallQuad(x0 + w * 0.7 + shift * 0.5, x1 - 5 + shift * 0.5, z0 + 4, z1 - 14), c3);
  // play glyph
  const q = P((x0 + x1) / 2, 0.72, (z0 + z1) / 2);
  cx.beginPath();
  cx.moveTo(q[0] - 3, q[1] - 5); cx.lineTo(q[0] + 5, q[1]); cx.lineTo(q[0] - 3, q[1] + 5);
  cx.closePath();
  cx.fillStyle = 'rgba(255,255,255,.8)';
  cx.fill();
}

function drawWhiteboard(x0, x1, z0, z1, p, t, fc) {
  glowAtWall(x0, x1, z0, z1, p, '#ffffff', 0.04);
  fillPoly(wallQuad(x0, x1, z0, z1), p.night ? '#0d1822' : '#f7f5ee');
  linePts(wallQuad(x0, x1, z0, z1), p.night ? 'rgba(160,200,240,.2)' : 'rgba(60,70,80,.2)', 0.8, 0.9);
  const nodes = [[0.15, 0.3], [0.38, 0.5], [0.6, 0.32], [0.82, 0.58], [0.5, 0.72]];
  for (let k = 0; k < nodes.length - 1; k++) {
    const [u1, v1] = nodes[k], [u2, v2] = nodes[k + 1];
    linePts([[x0 + (x1 - x0) * u1, 0.72, z0 + (z1 - z0) * v1], [x0 + (x1 - x0) * u2, 0.72, z0 + (z1 - z0) * v2]], rgba(fc.accent, 0.6), 1, 0.9);
  }
  nodes.forEach(([u, v], k) => {
    const q = P(x0 + (x1 - x0) * u, 0.74, z0 + (z1 - z0) * v);
    cx.beginPath(); cx.arc(q[0], q[1], 2.2 * Math.max(0.7, S.camera.zoom * 0.8), 0, Math.PI * 2);
    cx.fillStyle = k === ((t * 0.4) | 0) % nodes.length ? fc.accent : (p.night ? '#95b7d8' : '#75879b');
    cx.fill();
  });
  wLine(x0 + 4, x0 + (x1 - x0) * 0.3, z0 + 4, p.night ? 'rgba(160,200,240,.25)' : 'rgba(70,80,90,.25)', 0.8);
  wLine(x0 + 4, x0 + (x1 - x0) * 0.22, z0 + 6.5, p.night ? 'rgba(160,200,240,.2)' : 'rgba(70,80,90,.18)', 0.8);
}

function drawKpiWall(x0, x1, z0, z1, p, t, fc) {
  glowAtWall(x0, x1, z0, z1, p, fc.accent, 0.1);
  fillPoly(wallQuad(x0, x1, z0, z1), p.night ? '#08111c' : '#172330');
  linePts(wallQuad(x0, x1, z0, z1), rgba(fc.accent, 0.35), 0.9, 0.9);
  const counts = statusCounts();
  const bars = [counts.working, counts.waiting, counts.stuck, counts.resting];
  const max = Math.max(1, ...bars);
  const colors = [STATUS.working.color, STATUS.waiting.color, STATUS.stuck.color, STATUS.resting.color];
  bars.forEach((v, k) => {
    const h = (z1 - z0 - 12) * (v / max);
    const x = x0 + 8 + k * 16;
    fillPoly([[x, 0.72, z0 + 5], [x + 8, 0.72, z0 + 5], [x + 8, 0.72, z0 + 5 + h], [x, 0.72, z0 + 5 + h]], rgba(colors[k], 0.8));
  });
  // trend line
  const n = 10;
  const base = z0 + 8;
  for (let k = 0; k < n - 1; k++) {
    const xA = x0 + 38 + k * ((x1 - x0 - 46) / (n - 1));
    const xB = x0 + 38 + (k + 1) * ((x1 - x0 - 46) / (n - 1));
    const vA = base + Math.sin(t * 0.5 + k * 0.8) * 3 + k * 0.7;
    const vB = base + Math.sin(t * 0.5 + (k + 1) * 0.8) * 3 + (k + 1) * 0.7;
    linePts([[xA, 0.72, vA], [xB, 0.72, vB]], rgba('#9fe8ff', 0.75), 1.1, 0.8);
  }
  const spend = totalSpend();
  const q = P(x0 + 6, 0.72, z0 + 3.5);
  cx.font = '600 7px JetBrains Mono, "PingFang SC", monospace';
  cx.fillStyle = rgba(p.night ? '#cfe6ff' : '#e8f2ff', 0.9);
  cx.fillText(S.live ? `$${spend.toFixed(2)}` : `$${spend.toFixed(1)} / ${CONFIG.budget}`, q[0], q[1]);
  const q2 = P(x1 - 5, 0.72, z0 + 3.5);
  cx.textAlign = 'right';
  cx.fillStyle = 'rgba(150,220,200,.85)';
  cx.fillText(isZh() ? '实时' : 'LIVE', q2[0], q2[1]);
  cx.textAlign = 'left';
}

function glowAtWall(x0, x1, z0, z1, p, color, alpha) {
  if (!p.night) return;
  const q = P((x0 + x1) / 2, 0.8, (z0 + z1) / 2);
  glow(q[0], q[1], Math.max(40, (x1 - x0) * 0.6 * S.camera.zoom), color === '#ffffff' ? 'white' : (color === FCOL.ops?.accent ? 'amber' : 'sky'), alpha);
}

function drawPendant(i, bz, p, t, fc) {
  const x = 74, y = 33;
  const top = P(x, y, bz + PITCH - 3);
  const shade = P(x, y, bz + 64);
  cx.strokeStyle = p.night ? 'rgba(170,190,220,.25)' : 'rgba(90,90,80,.25)';
  cx.lineWidth = 1;
  cx.beginPath(); cx.moveTo(top[0], top[1]); cx.lineTo(shade[0], shade[1] - 4); cx.stroke();
  cx.beginPath();
  cx.moveTo(shade[0] - 4 * S.camera.zoom * 0.7, shade[1] - 2);
  cx.lineTo(shade[0] + 4 * S.camera.zoom * 0.7, shade[1] - 2);
  cx.lineTo(shade[0] + 2.2 * S.camera.zoom * 0.7, shade[1] + 2);
  cx.lineTo(shade[0] - 2.2 * S.camera.zoom * 0.7, shade[1] + 2);
  cx.closePath();
  cx.fillStyle = p.night ? mixHex(fc.accent, '#ffffff', 0.15) : '#d7cec0';
  cx.fill();
  cx.beginPath();
  cx.arc(shade[0], shade[1] + 3, 1.6 * Math.max(0.8, S.camera.zoom * 0.8), 0, Math.PI * 2);
  cx.fillStyle = p.night ? '#ffe0b0' : '#f3ead9';
  cx.fill();
  if (p.night) glow(shade[0], shade[1] + 3, 52 * Math.max(0.8, S.camera.zoom * 0.6), 'warm', 0.22);
}

function drawGlass(i, bz, p, alpha) {
  const gH = PITCH - 2;
  const a = alpha * 0.9;
  const base = cx.globalAlpha;
  cx.globalAlpha = base * clamp(a, 0, 1);
  // south
  fillPoly([[CUT, PLATE_D, bz], [PLATE_W - CUT, PLATE_D, bz], [PLATE_W - CUT, PLATE_D, bz + gH], [CUT, PLATE_D, bz + gH]], p.glass);
  // east
  fillPoly([[PLATE_W, CUT, bz], [PLATE_W, PLATE_D - CUT, bz], [PLATE_W, PLATE_D - CUT, bz + gH], [PLATE_W, CUT, bz + gH]], p.glass);
  // reflect
  const ref = [[CUT + (PLATE_W - 2 * CUT) * 0.18, PLATE_D, bz + 10], [CUT + (PLATE_W - 2 * CUT) * 0.34, PLATE_D, bz + 10], [CUT + (PLATE_W - 2 * CUT) * 0.24, PLATE_D, bz + gH], [CUT + (PLATE_W - 2 * CUT) * 0.08, PLATE_D, bz + gH]];
  fillPoly(ref, p.glassRef);
  cx.globalAlpha = base;
  // mullions
  cx.globalAlpha = base * 0.5 * clamp(alpha, 0, 1);
  for (let x = CUT + 18; x < PLATE_W - CUT; x += 26) {
    const top = P(x, PLATE_D, bz + gH), bot = P(x, PLATE_D, bz);
    cx.strokeStyle = p.glassEdge; cx.lineWidth = 0.7;
    cx.beginPath(); cx.moveTo(top[0], top[1]); cx.lineTo(bot[0], bot[1]); cx.stroke();
  }
  for (let y = CUT + 16; y < PLATE_D - CUT; y += 22) {
    const top = P(PLATE_W, y, bz + gH), bot = P(PLATE_W, y, bz);
    cx.strokeStyle = p.glassEdge; cx.lineWidth = 0.7;
    cx.beginPath(); cx.moveTo(top[0], top[1]); cx.lineTo(bot[0], bot[1]); cx.stroke();
  }
  // top rail
  const railA = P(CUT, PLATE_D, bz + gH), railB = P(PLATE_W - CUT, PLATE_D, bz + gH);
  cx.strokeStyle = p.glassEdge; cx.lineWidth = 1;
  cx.beginPath(); cx.moveTo(railA[0], railA[1]); cx.lineTo(railB[0], railB[1]); cx.stroke();
  cx.globalAlpha = base;
}

function drawLed(i, bz, p, fc, t) {
  const st = floorStatus(i);
  const color = st === 'stuck' ? STATUS.stuck.color : st === 'waiting' ? STATUS.waiting.color : st === 'resting' ? '#7e8a99' : '#43c79a';
  const blink = st === 'stuck' ? 0.45 + 0.55 * Math.abs(Math.sin(t * 5.2)) : st === 'waiting' ? 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.6)) : 0.85;
  const z = bz - 1.5;
  const a0 = P(CUT, PLATE_D, z), a1 = P(PLATE_W - CUT, PLATE_D, z);
  const b0 = P(PLATE_W, PLATE_D - CUT, z), b1 = P(PLATE_W, CUT, z);
  cx.save();
  cx.globalAlpha = cx.globalAlpha * blink;
  cx.strokeStyle = color; cx.lineWidth = 2.2;
  cx.beginPath(); cx.moveTo(a0[0], a0[1]); cx.lineTo(a1[0], a1[1]); cx.lineTo(b0[0], b0[1]); cx.lineTo(b1[0], b1[1]); cx.stroke();
  cx.globalAlpha = cx.globalAlpha * 0.25;
  cx.strokeStyle = color; cx.lineWidth = 7;
  cx.beginPath(); cx.moveTo(a0[0], a0[1]); cx.lineTo(a1[0], a1[1]); cx.lineTo(b0[0], b0[1]); cx.lineTo(b1[0], b1[1]); cx.stroke();
  cx.restore();
  if (p.night) {
    const mid = P(PLATE_W * 0.55, PLATE_D, z);
    glow(mid[0], mid[1], 26, st === 'stuck' ? 'red' : st === 'waiting' ? 'amber' : 'green', 0.14 * blink);
  }
}

function drawFloorSign(i, z0, bz, p, fc) {
  const f = S.floors[i];
  const anchor = P(0, PLATE_D - CUT, z0 + SLAB * 0.5);
  const label = lx(`0${i + 1}  ${f.name.toUpperCase()}`, `0${i + 1}  ${floorName(i)}`);
  cx.font = '600 8.5px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  const tw = cx.measureText(label).width;
  const w = tw + 20, h = 15;
  const gap = S.layout.mobile ? 6 : 12;
  const minLeft = S.layout.mobile ? 6 : (S.layout.rect.x + 4);
  const x = Math.max(minLeft, anchor[0] - gap - w);
  const y = anchor[1] - h / 2;
  const base = cx.globalAlpha;
  const active = S.view.floor === i || S.hover.floor === i;
  // Architectural leader line connecting plaque to slab edge
  if (x + w + 2 < anchor[0]) {
    cx.globalAlpha = base * (active ? 0.85 : 0.42);
    cx.strokeStyle = active ? fc.accent : (p.night ? 'rgba(170,200,240,.65)' : 'rgba(60,76,102,.45)');
    cx.lineWidth = active ? 1.1 : 0.8;
    cx.beginPath();
    cx.moveTo(x + w + 1, anchor[1]);
    cx.lineTo(anchor[0] - 2, anchor[1]);
    cx.stroke();
    cx.beginPath();
    cx.arc(anchor[0] - 1, anchor[1], active ? 2.1 : 1.5, 0, Math.PI * 2);
    cx.fillStyle = fc.accent;
    cx.fill();
  }
  cx.globalAlpha = base * (active ? 0.98 : 0.9);
  roundRectPath(x, y, w, h, 4.5);
  cx.fillStyle = p.labelBg;
  cx.fill();
  cx.strokeStyle = rgba(fc.accent, active ? 0.85 : 0.4);
  cx.lineWidth = active ? 1 : 0.65;
  cx.stroke();
  cx.beginPath();
  cx.arc(x + 7, y + h / 2, 2.2, 0, Math.PI * 2);
  cx.fillStyle = fc.accent;
  cx.fill();
  cx.fillStyle = p.labelInk;
  cx.fillText(label, x + 12.5, y + h - 4.7);
  cx.globalAlpha = base;
}

function drawBridge(i, bz, p) {
  const y = 15, w = LIFT_X - PLATE_W - 2;
  drawBox(PLATE_W - 1, y, bz - 1, w, 9, 2, p.slabTop, p.slabSide, p.slabSide2, p.slabEdge);
  // railing
  linePts([[PLATE_W, y, bz + 6], [LIFT_X - 4, y, bz + 6]], p.glassEdge, 1, 0.7);
  linePts([[PLATE_W, y + 9, bz + 6], [LIFT_X - 4, y + 9, bz + 6]], p.glassEdge, 1, 0.5);
}

function drawRoof(p, t) {
  const alpha = S.fade[5] ?? 1;
  if (alpha < 0.03) return;
  cx.save();
  cx.globalAlpha = alpha;
  cx.translate(0, -liftPx(5));
  const bz = 5 * PITCH + SLAB;
  const x = 96, y = 24;
  drawBox(x - 0.9, y - 0.9, bz + WALL_H, 1.8, 1.8, 34, '#8a8f99', '#6f747e', '#5d626c');
  const q = P(x, y, bz + WALL_H + 34);
  const baseA = cx.globalAlpha;
  cx.globalAlpha = baseA * (0.5 + 0.5 * Math.abs(Math.sin(t * 2.2)));
  cx.beginPath(); cx.arc(q[0], q[1], 2.2, 0, Math.PI * 2);
  cx.fillStyle = '#ff6d6d'; cx.fill();
  cx.globalAlpha = baseA;
  if (p.night) glow(q[0], q[1], 20, 'red', 0.5);
  cx.restore();
}

/* ─── floor items ─────────────────────────────────────────── */
function floorItems(i, bz, p, t, fc) {
  const f = S.floors[i];
  const items = [];
  const add = (key, draw) => items.push({ key, draw });

  if (f.id === 'hq') {
    add(40 + 26, () => drawLeadDesk(bz, p, t, fc, f.agents));
  } else {
    for (const a of f.agents) {
      const dx = a.deskX;
      add(dx + 15 + 24, () => drawDesk(dx, bz, p, t, a, fc));
    }
  }

  // shared living bits
  const sp = f.spots;
  add(sp.coffee.x + 5 + sp.coffee.y, () => drawCoffeeCart(sp.coffee.x - 7, sp.coffee.y - 11, bz, p, fc, t));
  add(sp.sofa.x + 13 + sp.sofa.y + 4, () => drawSofa(sp.sofa.x - 13, sp.sofa.y - 8, bz, p, fc));
  add(sp.plant.x + 6 + sp.plant.y - 5, () => drawPlant(sp.plant.x + 4, sp.plant.y - 6, bz, p, fc));
  add(sp.chat.x + 8 + sp.chat.y, () => drawChatTable(sp.chat.x - 7, sp.chat.y - 8, bz, p, fc));

  switch (f.id) {
    case 'ops': {
      add(104 + 54, () => drawRepairBench(104, 38, bz, p, fc, t));
      add(14 + 54, () => drawParcels(12, 42, bz, p, fc));
      break;
    }
    case 'research': {
      add(9 + 60, () => drawBookshelf(2, 24, bz, p, fc));
      add(44 + 56, () => drawReadingTable(44, 42, bz, p, fc, t));
      break;
    }
    case 'content': {
      add(112 + 56, () => drawPodcastBooth(112, 34, bz, p, fc, t));
      add(12 + 58, () => drawKitchen(2, 33, bz, p, fc, t));
      break;
    }
    case 'studio': {
      add(56 + 54, () => drawBeanbag(58, 46, bz, p, fc));
      add(76 + 58, () => drawBeanbag(78, 53, bz, p, fc));
      add(22 + 48, () => drawLightStand(22, 42, bz, p, fc));
      break;
    }
    case 'code': {
      add(12 + 58, () => drawServerRacks(2, 24, bz, p, fc, t));
      add(40 + 26, () => drawNeonDeskLine(bz, p, fc, t));
      break;
    }
    case 'hq': {
      add(80 + 50, () => drawRoundTable(70, 48, bz, p, fc, t));
      break;
    }
  }

  for (const a of S.agents) {
    if (a.atFloor !== i || a.inLift) continue;
    add(a.pos.x + a.pos.y, () => drawRobot(a, bz, p, t));
  }
  return items;
}

/* ─── furniture ───────────────────────────────────────────── */
function drawDesk(x, bz, p, t, agent, fc) {
  const y = 14;
  floorShadow(x + 15, y + 5, bz + 0.3, 17, 7, p.night ? 0.3 : 0.12);
  // desk top
  drawBox(x, y, bz + 6.4, 30, 10, 1.4, lighten(p.desk, 0.25), p.desk, p.deskEdge, p.slabEdge);
  // legs
  drawBox(x + 1, y + 1, bz, 1.6, 1.6, 6.5, p.deskEdge, darken(p.deskEdge, 0.06), darken(p.deskEdge, 0.1));
  drawBox(x + 27.4, y + 1, bz, 1.6, 1.6, 6.5, p.deskEdge, darken(p.deskEdge, 0.06), darken(p.deskEdge, 0.1));
  drawBox(x + 1, y + 7.4, bz, 1.6, 1.6, 6.5, p.deskEdge, darken(p.deskEdge, 0.06), darken(p.deskEdge, 0.1));
  drawBox(x + 27.4, y + 7.4, bz, 1.6, 1.6, 6.5, p.deskEdge, darken(p.deskEdge, 0.06), darken(p.deskEdge, 0.1));
  // keyboard
  drawBox(x + 8, y + 5.2, bz + 7.8, 9, 3.2, 0.5, p.metal, darken(p.metal, 0.1), darken(p.metal, 0.2));
  // mug
  drawBox(x + 20.4, y + 5, bz + 7.8, 2.2, 2.2, 2.2, '#e8e2d6', '#cfc8ba', '#bdb5a6');
  // monitor
  drawMonitor(agent, x + 15.5, y + 1.6, bz + 7.8, p, t, fc);
  // desk lamp
  const lx = x + 3.5, ly = y + 4;
  drawBox(lx - 0.5, ly - 0.5, bz + 7.8, 1, 1, 6.5, p.metal, darken(p.metal, 0.15), darken(p.metal, 0.2));
  const shade = P(lx, ly, bz + 14.6);
  cx.beginPath();
  cx.ellipse(shade[0], shade[1], 2.8 * Math.max(0.7, S.camera.zoom * 0.7), 1.6 * Math.max(0.7, S.camera.zoom * 0.7), 0, 0, Math.PI * 2);
  cx.fillStyle = p.night ? '#ffcf96' : mixHex(fc.accent, '#ffffff', 0.6);
  cx.fill();
  if (p.night) glow(shade[0], shade[1], 30, 'warm', 0.18);
  // chair behind agent
  const a0 = agent;
  if (a0 && (a0.state === 'working' || a0.state === 'waiting')) {
    const cp = P(x + 10, 30.5, bz);
    cx.beginPath();
    cx.ellipse(cp[0], cp[1], 5.6 * S.camera.zoom, 2.4 * S.camera.zoom, 0, 0, Math.PI * 2);
    cx.fillStyle = p.night ? '#232b39' : '#b9b1a2';
    cx.fill();
  }
}

function drawMonitor(agent, x, y, z, p, t, fc) {
  // stand
  drawBox(x + 3, y + 1.2, z, 1.2, 1.2, 3.2, p.darkMetal, '#2a303a', '#222831');
  // frame
  drawBox(x, y + 2.4, z + 3, 10, 1.2, 7.2, '#1d242e', '#141a22', '#10151c');
  // screen
  const sx0 = x + 0.7, sx1 = x + 9.3;
  const z0 = z + 4.4, z1 = z + 9.6;
  const q0 = P(sx0, y + 3.62, z0), q1 = P(sx1, y + 3.62, z0), q2 = P(sx1, y + 3.62, z1), q3 = P(sx0, y + 3.62, z1);
  const mood = screenMood(agent);
  const bg = mood === 'stuck' ? '#2a0d0d' : mood === 'resting' ? '#0a1019' : '#0b141e';
  cx.beginPath(); cx.moveTo(q0[0], q0[1]); cx.lineTo(q1[0], q1[1]); cx.lineTo(q2[0], q2[1]); cx.lineTo(q3[0], q3[1]); cx.closePath();
  cx.fillStyle = bg; cx.fill();
  cx.save();
  cx.beginPath(); cx.moveTo(q0[0], q0[1]); cx.lineTo(q1[0], q1[1]); cx.lineTo(q2[0], q2[1]); cx.lineTo(q3[0], q3[1]); cx.closePath(); cx.clip();
  const lineCol = screenColor(agent);
  const hash = agent ? agent.startIndex : 0;
  const n = mood === 'code' ? 5 : 3;
  const baseA = cx.globalAlpha;
  for (let k = 0; k < n; k++) {
    const u0 = 0.12 + 0.05 * Math.sin(t * 1.3 + k + hash);
    const u1 = 0.55 + 0.3 * Math.abs(Math.sin(t * (0.5 + k * 0.1) + k * 2 + hash));
    const v = 0.25 + k * 0.16;
    const a = P(sx0 + (sx1 - sx0) * u0, y + 3.63, z0 + (z1 - z0) * v);
    const b = P(sx0 + (sx1 - sx0) * Math.min(0.9, u1), y + 3.63, z0 + (z1 - z0) * v);
    cx.strokeStyle = lineCol;
    cx.globalAlpha = baseA * (0.55 + 0.35 * Math.abs(Math.sin(t * 2 + k)));
    cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
  }
  cx.globalAlpha = baseA;
  // cursor
  const cu = 0.15 + 0.7 * ((t * 0.16 + hash * 0.1) % 1);
  const ca = P(sx0 + (sx1 - sx0) * cu, y + 3.63, z1 - 1.4);
  cx.fillStyle = lineCol;
  cx.globalAlpha = baseA * 0.8;
  cx.fillRect(ca[0], ca[1], 1.2, 2.2);
  cx.globalAlpha = baseA;
  cx.restore();
  if (p.night) {
    const c = P(x + 5, y + 4, z + 7);
    glow(c[0], c[1], 22, mood === 'stuck' ? 'red' : mood === 'render' ? 'violet' : mood === 'code' ? 'green' : 'sky', 0.16);
  }
}

function screenMood(a) {
  if (!a) return 'resting';
  if (a.state === 'stuck') return 'stuck';
  if (a.state === 'waiting') return 'ask';
  if (a.state === 'resting') return 'resting';
  const st = a.task && a.task.steps[a.task.idx];
  return st ? st.kind : 'think';
}
function screenColor(a) {
  const mood = screenMood(a);
  return {
    code: '#5ef0b5', write: '#ffd9a0', browse: '#74cfff', render: '#d0aaff',
    think: '#ffc46b', ask: '#ffb84d', resting: '#52627a', stuck: '#ff6b6b',
  }[mood] || '#74cfff';
}

function drawLeadDesk(bz, p, t, fc, agents) {
  floorShadow(68, 20, bz + 0.3, 44, 8, p.night ? 0.3 : 0.13);
  drawBox(26, 14, bz + 6.4, 78, 12, 1.6, lighten(p.desk, 0.25), p.desk, p.deskEdge, p.slabEdge);
  // panels
  drawBox(28, 15, bz, 74, 1.4, 6.4, p.deskEdge, darken(p.deskEdge, 0.05), darken(p.deskEdge, 0.1));
  // monitors
  drawMonitor(agents[0] || null, 40, 15.6, bz + 7.8, p, t, fc);
  drawMonitor(agents[1] || null, 82, 15.6, bz + 7.8, p, t, fc);
  // center prop
  drawBox(64, 17.5, bz + 7.8, 7, 4, 2.4, mixHex(fc.accent, '#ffffff', 0.3), fc.accent, fc.deep);
  // papers
  drawBox(59, 20, bz + 7.9, 6, 4, 0.3, p.paper, darken(p.paper, 0.06), darken(p.paper, 0.1));
}

function drawCoffeeCart(x, y, bz, p, fc, t) {
  floorShadow(x + 7, y + 4, bz + 0.3, 8, 4, p.night ? 0.3 : 0.12);
  drawBox(x, y, bz, 14, 8, 7.5, p.slabTop, p.deskEdge, darken(p.deskEdge, 0.08), p.slabEdge);
  drawBox(x + 1.4, y + 1.4, bz + 7.5, 5.5, 4.5, 4.2, p.darkMetal, '#262c36', '#1d232c');
  // mugs
  drawBox(x + 9, y + 2, bz + 7.5, 2, 2, 1.8, '#efe9dd', '#d6cfc0', '#c4bcac');
  drawBox(x + 11.2, y + 2.2, bz + 7.5, 1.8, 1.8, 1.6, '#efe9dd', '#d6cfc0', '#c4bcac');
  // steam
  if (t) {
    const q = P(x + 4, y + 2.5, bz + 12.5);
    cx.strokeStyle = p.night ? 'rgba(255,220,180,.25)' : 'rgba(255,255,255,.5)';
    cx.lineWidth = 0.9;
    for (let k = 0; k < 2; k++) {
      cx.beginPath();
      const off = Math.sin(t * 1.6 + k) * 1.5;
      cx.moveTo(q[0] + k * 3, q[1]);
      cx.bezierCurveTo(q[0] + k * 3 + off, q[1] - 3, q[0] + k * 3 - off, q[1] - 6, q[0] + k * 3, q[1] - 9);
      cx.stroke();
    }
  }
  if (p.night) glow(P(x + 6, y + 4, bz + 12)[0], P(x + 6, y + 4, bz + 12)[1], 24, 'warm', 0.1);
}

function drawSofa(x, y, bz, p, fc) {
  floorShadow(x + 13, y + 5, bz + 0.3, 15, 6, p.night ? 0.3 : 0.12);
  drawBox(x, y + 2, bz, 26, 8, 4.2, p.sofa, darken(p.sofa, 0.1), darken(p.sofa, 0.16), p.slabEdge);
  drawBox(x, y, bz, 26, 3, 8, p.cushion, darken(p.cushion, 0.12), darken(p.cushion, 0.2));
  drawBox(x + 2, y + 3, bz + 4.2, 10, 5, 1.6, lighten(p.cushion, 0.12), p.cushion, darken(p.cushion, 0.08));
  drawBox(x + 14, y + 3, bz + 4.2, 10, 5, 1.6, lighten(p.cushion, 0.12), p.cushion, darken(p.cushion, 0.08));
  // throw pillow
  drawBox(x + 3, y + 3.4, bz + 5.8, 5, 3, 1.6, fc.accent, darken(fc.accent, 0.12), darken(fc.accent, 0.2));
}

function drawChatTable(x, y, bz, p, fc) {
  drawBox(x, y, bz, 14, 8, 7, p.slabTop, p.deskEdge, darken(p.deskEdge, 0.06), p.slabEdge);
  drawBox(x + 3, y + 2.5, bz + 7, 2.2, 2.2, 1.6, '#efe9dd', '#d6cfc0', '#c4bcac');
  drawBox(x + 9, y + 3, bz + 7, 1.8, 1.8, 1.4, '#efe9dd', '#d6cfc0', '#c4bcac');
}

function drawPlant(x, y, bz, p, fc) {
  floorShadow(x + 2, y + 2, bz + 0.3, 5, 2.6, p.night ? 0.3 : 0.12);
  drawBox(x - 1.6, y - 1.6, bz, 6, 6, 6, p.pot, darken(p.pot, 0.12), darken(p.pot, 0.2));
  const base = P(x + 1.4, y + 1.4, bz + 7);
  const r = 5.4 * S.camera.zoom;
  cx.beginPath(); cx.ellipse(base[0], base[1] - r, r, r * 0.8, 0, 0, Math.PI * 2); cx.fillStyle = p.plant; cx.fill();
  cx.beginPath(); cx.ellipse(base[0] - r * 0.5, base[1] - r * 1.3, r * 0.6, r * 0.55, 0.2, 0, Math.PI * 2); cx.fillStyle = p.plantDark; cx.fill();
  cx.beginPath(); cx.ellipse(base[0] + r * 0.5, base[1] - r * 1.2, r * 0.55, r * 0.5, -0.3, 0, Math.PI * 2); cx.fillStyle = p.plant; cx.fill();
}

function drawRepairBench(x, y, bz, p, fc, t) {
  const id = S.floors[0].id;
  floorShadow(x + 14, y + 8, bz + 0.3, 17, 8, p.night ? 0.3 : 0.13);
  drawBox(x, y, bz, 30, 16, 8, p.slabTop, p.deskEdge, darken(p.deskEdge, 0.08), p.slabEdge);
  // pegboard
  drawBox(x + 2, y - 8, bz, 26, 2, 17, p.wallSide, darken(p.wallSide, 0.08), darken(p.wallSide, 0.15), p.slabEdge);
  // tools
  for (let k = 0; k < 4; k++) {
    const q = P(x + 5 + k * 6, y - 6.4, bz + 9 + (k % 2) * 3);
    cx.fillStyle = k % 2 ? fc.accent : p.metal;
    cx.fillRect(q[0] - 1, q[1] - 2.4, 2, 5);
  }
  // parts
  drawBox(x + 6, y + 5, bz + 8, 5, 4, 1.2, p.metal, darken(p.metal, 0.2), darken(p.metal, 0.3));
  drawBox(x + 20, y + 6, bz + 8, 6, 3, 1, fc.accent, fc.deep, darken(fc.accent, 0.35));
  // lamp
  const q = P(x + 25, y + 3, bz + 19);
  cx.strokeStyle = p.metal; cx.lineWidth = 1;
  cx.beginPath(); cx.moveTo(q[0], q[1] + 8); cx.lineTo(q[0] - 2, q[1]); cx.stroke();
  cx.beginPath(); cx.arc(q[0] - 2, q[1], 2.4, 0, Math.PI * 2); cx.fillStyle = p.night ? '#ffcf96' : '#ece5d6'; cx.fill();
  if (p.night) glow(q[0] - 2, q[1], 38, 'warm', 0.24);
}

function drawParcels(x, y, bz, p, fc) {
  floorShadow(x + 12, y + 7, bz + 0.3, 14, 7, p.night ? 0.3 : 0.12);
  drawBox(x, y, bz, 13, 11, 8, '#cdb08b', '#b5966f', '#a5845e');
  drawBox(x + 2, y + 2, bz + 8, 9, 8, 7, '#d6bc98', '#bd9f79', '#ab8b65');
  drawBox(x + 18, y + 1, bz, 11, 10, 7, '#c8a982', '#ae8e66', '#9c7c56');
  // tape
  linePts([[x + 6.5, y + 11, bz + 8.1], [x + 6.5, y, bz + 8.1]], 'rgba(255,255,255,.35)', 1.2, 0.8);
  linePts([[x + 18, y + 6, bz + 7.1], [x + 29, y + 6, bz + 7.1]], 'rgba(255,255,255,.3)', 1.2, 0.7);
  drawBox(x + 31, y + 2, bz, 7, 6, 4.5, '#d2b691', '#b99a72', '#a88760');
}

function drawBookshelf(x, y, bz, p, fc) {
  floorShadow(x + 5, y + 18, bz + 0.3, 5, 20, p.night ? 0.3 : 0.1);
  drawBox(x, y, bz, 9, 40, 28, p.woodDark, p.woodDark, darken(p.woodDark, 0.15), p.slabEdge);
  // shelves + books on east face
  for (let row = 0; row < 3; row++) {
    const z = bz + 4 + row * 8;
    linePts([[x + 9, y + 1, z], [x + 9, y + 39, z]], p.slabEdge, 1, 0.7);
    for (let k = 0; k < 7; k++) {
      const yy = y + 3 + k * 5;
      const col = [fc.accent, '#b9c4cf', '#d6b98c', '#93a9b8', '#c9a2b8'][(row + k) % 5];
      fillPoly([[x + 9.05, yy, z + 0.8], [x + 9.05, yy + 2.6, z + 0.8], [x + 9.05, yy + 2.6, z + 5.4], [x + 9.05, yy, z + 5.4]], col);
    }
  }
  // top plant
  drawBox(x + 3, y + 31, bz + 28, 3, 3, 2, p.pot, darken(p.pot, 0.2), darken(p.pot, 0.3));
  const q = P(x + 4.5, y + 32.5, bz + 31);
  cx.beginPath(); cx.arc(q[0], q[1], 3.2 * S.camera.zoom, 0, Math.PI * 2); cx.fillStyle = p.plant; cx.fill();
}

function drawReadingTable(x, y, bz, p, fc, t) {
  floorShadow(x + 13, y + 7, bz + 0.3, 15, 7, p.night ? 0.3 : 0.12);
  drawBox(x + 2, y + 2, bz, 3, 3, 7, p.woodDark, p.woodDark, darken(p.woodDark, 0.2));
  drawBox(x, y, bz + 7, 26, 14, 1.2, p.desk, p.wood, p.woodDark, p.slabEdge);
  // papers + mug
  drawBox(x + 4, y + 4, bz + 8.2, 8, 6, 0.3, p.paper, darken(p.paper, 0.08), darken(p.paper, 0.12));
  drawBox(x + 15, y + 8, bz + 8.2, 6, 4, 0.3, p.paper, darken(p.paper, 0.08), darken(p.paper, 0.12));
  drawBox(x + 20, y + 3.5, bz + 8.2, 2, 2, 1.8, '#efe9dd', '#d6cfc0', '#c4bcac');
  // reading lamp
  const q = P(x + 23, y + 11, bz + 17);
  cx.strokeStyle = p.metal; cx.lineWidth = 1;
  cx.beginPath(); cx.moveTo(q[0], q[1] + 9); cx.lineTo(q[0], q[1]); cx.lineTo(q[0] - 4, q[1] - 3); cx.stroke();
  cx.beginPath(); cx.arc(q[0] - 4, q[1] - 3, 2.2, 0, Math.PI * 2); cx.fillStyle = p.night ? '#ffcf96' : '#e9e1d2'; cx.fill();
  if (p.night) glow(q[0] - 4, q[1] - 3, 30, 'warm', 0.2);
}

function drawPodcastBooth(x, y, bz, p, fc, t) {
  floorShadow(x + 15, y + 11, bz + 0.3, 18, 10, p.night ? 0.3 : 0.12);
  // booth glass
  drawBox(x, y, bz, 30, 22, 26, rgba(fc.accent, 0.07), rgba(fc.accent, 0.05), rgba(fc.accent, 0.04), rgba(fc.accent, 0.4));
  // interior
  drawBox(x + 2, y + 2, bz, 26, 18, 1, darken(fc.accent, 0.45), darken(fc.accent, 0.5), darken(fc.accent, 0.55));
  // desk + mic
  drawBox(x + 8, y + 12, bz + 1, 14, 6, 5, p.desk, p.deskEdge, darken(p.deskEdge, 0.1));
  const micBase = P(x + 15, y + 14, bz + 6);
  const micTop = P(x + 15, y + 14, bz + 13);
  cx.strokeStyle = p.metal; cx.lineWidth = 1.2;
  cx.beginPath(); cx.moveTo(micBase[0], micBase[1]); cx.lineTo(micTop[0], micTop[1]); cx.stroke();
  cx.beginPath(); cx.arc(micTop[0], micTop[1], 2.3 * Math.max(0.7, S.camera.zoom * 0.8), 0, Math.PI * 2); cx.fillStyle = '#2a303a'; cx.fill();
  // ON AIR
  const sign = P(x + 15, y + 11, bz + 30);
  const blink = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.2));
  const baseA = cx.globalAlpha;
  cx.globalAlpha = baseA * blink;
  roundRectPath(sign[0] - 15, sign[1] - 7, 30, 13, 3);
  cx.fillStyle = '#2a1010'; cx.fill();
  cx.strokeStyle = 'rgba(255,90,90,.8)'; cx.lineWidth = 0.8; cx.stroke();
  cx.fillStyle = '#ff8a8a';
  cx.font = '600 7px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  cx.textAlign = 'center';
  cx.fillText(isZh() ? '直播中' : 'ON AIR', sign[0], sign[1] + 2.4);
  cx.textAlign = 'left';
  cx.globalAlpha = baseA;
  if (p.night) glow(sign[0], sign[1], 34, 'red', 0.16 * blink);
  // glass front shine
  linePts([[x + 2, y + 22, bz + 2], [x + 2, y + 22, bz + 24]], 'rgba(255,255,255,.18)', 1, 0.7);
}

function drawKitchen(x, y, bz, p, fc, t) {
  floorShadow(x + 5, y + 12, bz + 0.3, 6, 13, p.night ? 0.3 : 0.11);
  // fridge
  drawBox(x, y, bz, 10, 9, 22, '#e9e4da', '#d3ccbe', '#c2baab', p.slabEdge);
  drawBox(x + 1, y + 1, bz + 11, 8, 1, 1, p.metal, p.metal, darken(p.metal, 0.2));
  // counter
  drawBox(x, y + 10, bz, 9, 20, 8, p.slabTop, p.deskEdge, darken(p.deskEdge, 0.08), p.slabEdge);
  // sink
  drawBox(x + 2, y + 14, bz + 8, 4.5, 5, 0.6, '#aab4bf', '#8e98a3', '#7b858f');
  // coffee machine
  drawBox(x + 2, y + 23, bz + 8, 5.5, 5, 5.5, p.darkMetal, '#252b35', '#1c222a');
  drawBox(x + 3.5, y + 24.5, bz + 13.5, 2.5, 2.5, 1.5, '#d7d2c8', '#bdb7ab', '#aaa397');
  if (p.night) glow(P(x + 4.5, y + 25, bz + 15)[0], P(x + 4.5, y + 25, bz + 15)[1], 24, 'warm', 0.12);
}

function drawBeanbag(x, y, bz, p, fc) {
  const q = P(x, y, bz);
  const r = 7.2 * S.camera.zoom;
  cx.beginPath();
  cx.ellipse(q[0], q[1] - r * 0.35, r, r * 0.62, 0, 0, Math.PI * 2);
  cx.fillStyle = mixHex(fc.accent, p.night ? '#0b1220' : '#ffffff', p.night ? 0.45 : 0.25);
  cx.fill();
  cx.beginPath();
  cx.ellipse(q[0] - r * 0.25, q[1] - r * 0.55, r * 0.5, r * 0.24, -0.1, 0, Math.PI * 2);
  cx.fillStyle = p.night ? rgba('#ffffff', 0.06) : rgba('#ffffff', 0.3);
  cx.fill();
}

function drawLightStand(x, y, bz, p, fc) {
  floorShadow(x + 1, y + 1, bz + 0.3, 5, 2.5, p.night ? 0.3 : 0.1);
  cx.strokeStyle = p.metal; cx.lineWidth = 1.2;
  const base = P(x, y, bz);
  cx.beginPath();
  cx.moveTo(base[0] - 4, base[1]); cx.lineTo(base[0], base[1] - 16 * S.camera.zoom); cx.lineTo(base[0] + 4, base[1]);
  cx.stroke();
  // softbox
  const q = P(x, y, bz + 18);
  roundRectPath(q[0] - 7, q[1] - 5, 14, 10, 2);
  cx.fillStyle = p.night ? '#ffd9a8' : '#f4efe3';
  cx.fill();
  cx.strokeStyle = p.slabEdge; cx.lineWidth = 0.7; cx.stroke();
  if (p.night) glow(q[0], q[1], 34, 'warm', 0.2);
}

function drawServerRacks(x, y, bz, p, fc, t) {
  for (let k = 0; k < 3; k++) {
    const yy = y + k * 13;
    floorShadow(x + 5, yy + 5, bz + 0.3, 6, 6, p.night ? 0.35 : 0.12);
    drawBox(x, yy, bz, 10, 11, 30, '#20262f', '#161b23', '#12171e', rgba(fc.accent, 0.25));
    // leds on east face
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 2; col++) {
        const on = Math.sin(t * (2 + k) + row * 1.7 + col * 2.2 + k) > 0.2;
        const q = P(x + 10.05, yy + 2 + col * 3.1, bz + 4 + row * 4.4);
        cx.fillStyle = on ? (row % 3 === 0 ? '#6ee7ff' : '#4ff0a8') : 'rgba(80,100,120,.35)';
        cx.fillRect(q[0] - 0.9, q[1] - 0.9, 1.8, 1.8);
      }
    }
    // cooling strip
    linePts([[x + 10, yy + 1, bz + 28], [x + 10, yy + 10, bz + 28]], rgba(fc.accent, 0.5), 1, 0.8);
    if (p.night) glow(P(x + 10, yy + 5, bz + 15)[0], P(x + 10, yy + 5, bz + 15)[1], 22, 'green', 0.1);
  }
}

function drawNeonDeskLine(bz, p, fc, t) {
  const z = bz + 5.5;
  cx.save();
  const baseA = cx.globalAlpha;
  cx.strokeStyle = rgba(fc.accent, 0.85);
  cx.lineWidth = 1.4;
  cx.beginPath();
  const a = P(14, 25.5, z), b = P(146, 25.5, z);
  cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke();
  cx.globalAlpha = baseA * 0.25; cx.lineWidth = 5; cx.stroke();
  cx.restore();
  if (p.night) glow(P(80, 25.5, z)[0], P(80, 25.5, z)[1], 55, 'green', 0.12);
}

function drawRoundTable(cxw, cyw, bz, p, fc, t) {
  const z = bz + 7;
  const q = P(cxw, cyw, z);
  const rx = 13 * ISO_C * Math.SQRT2 * S.camera.zoom;
  const ry = 13 * ISO_S * Math.SQRT2 * S.camera.zoom;
  // base
  cx.beginPath(); cx.ellipse(q[0], q[1] + 2, rx * 0.35, ry * 0.35, 0, 0, Math.PI * 2); cx.fillStyle = p.woodDark; cx.fill();
  // side
  cx.beginPath(); cx.ellipse(q[0], q[1] + 2, rx, ry, 0, 0, Math.PI * 2); cx.fillStyle = p.woodDark; cx.fill();
  // top
  cx.beginPath(); cx.ellipse(q[0], q[1], rx, ry, 0, 0, Math.PI * 2); cx.fillStyle = p.desk; cx.fill();
  cx.strokeStyle = p.slabEdge; cx.lineWidth = 0.8; cx.stroke();
  // papers
  cx.beginPath(); cx.ellipse(q[0] - rx * 0.2, q[1] - ry * 0.15, rx * 0.22, ry * 0.18, -0.2, 0, Math.PI * 2); cx.fillStyle = p.paper; cx.fill();
  cx.beginPath(); cx.ellipse(q[0] + rx * 0.22, q[1] + ry * 0.1, rx * 0.18, ry * 0.2, 0.3, 0, Math.PI * 2); cx.fillStyle = p.paper; cx.fill();
  // chairs
  for (let k = 0; k < 4; k++) {
    const ang = k * Math.PI / 2 + Math.PI / 4;
    const cxp = cxw + Math.cos(ang) * 19, cyp = cyw + Math.sin(ang) * 19;
    drawBox(cxp - 2.5, cyp - 2.5, bz, 5, 5, 3.5, p.darkMetal, '#222831', '#191f27');
  }
  // hanging light above
  const l = P(cxw, cyw, bz + 30);
  cx.strokeStyle = p.night ? 'rgba(255,220,180,.25)' : 'rgba(90,90,80,.2)';
  cx.lineWidth = 0.8;
  cx.beginPath(); cx.moveTo(l[0], l[1] - 30 * S.camera.zoom); cx.lineTo(l[0], l[1]); cx.stroke();
  cx.beginPath(); cx.arc(l[0], l[1], 3, 0, Math.PI * 2);
  cx.fillStyle = p.night ? '#ffe0b2' : '#efe6d5'; cx.fill();
  if (p.night) glow(l[0], l[1], 46, 'warm', 0.26);
}

/* ─── robots ──────────────────────────────────────────────── */
function agentAlpha(a) {
  let al = 1;
  if (S.search.trim()) {
    const q = S.search.trim().toLowerCase();
    const f = S.floors[a.floor];
    const hay = `${a.name} ${a.job} ${jobName(a)} ${f.name} ${floorName(a.floor)} ${modelLabel(a)} ${a.modelKey}`.toLowerCase();
    if (!hay.includes(q)) al = 0.16;
  }
  if (S.filter) {
    if (S.filter === 'spend') {
      const sum = S.agents.reduce((acc, item) => acc + agentSpend(item), 0);
      const avg = S.agents.length ? sum / S.agents.length : 0;
      if (avg > 0 && agentSpend(a) < avg) al = Math.min(al, 0.16);
    } else if (a.state !== S.filter) al = Math.min(al, 0.14);
  }
  if (S.view.floor != null && a.atFloor !== S.view.floor && a.atFloor > S.view.floor) al = Math.min(al, S.fade[a.atFloor] ?? 1);
  return al;
}

function drawRobot(a, bz, p, t) {
  if (a.inLift) return;
  const alpha = agentAlpha(a);
  if (alpha < 0.03) return;
  const lp = liftPx(a.atFloor);
  const [sx0, sy0] = P(a.pos.x, a.pos.y, bz);
  const sx = sx0, sy = sy0 - lp;
  const s = Math.max(0.72, S.camera.zoom) * 1.0;
  const status = STATUS[a.state];
  const accent = a.accent;
  const isHover = S.hover.agentId === a.id;
  const isSel = S.view.agentId === a.id;

  // movement detection
  const moving = a.trip ? true : (a.state === 'working' ? !a.task?.steps[a.task?.idx]?.arrived || a.trip : false);
  const walk = moving && !a.inLift;
  const walkBob = walk ? Math.abs(Math.sin(a.walkPhase * 2.2)) * 1.3 * s : 0;
  const idle = Math.sin(t * 1.4 + a.startIndex * 1.7) * 0.25 * s;
  const stuckShake = a.state === 'stuck' ? Math.sin(t * 19 + a.startIndex) * 0.7 * s : 0;
  const waitBob = a.state === 'waiting' ? Math.sin(t * 2.8 + a.startIndex) * 0.9 * s : 0;
  let hop = 0;
  if (a.reaction && a.reaction.type === 'approve') {
    const pr = clamp01(a.reaction.t / 0.7);
    hop = -Math.sin(pr * Math.PI) * 9 * s;
  }

  cx.save();
  cx.globalAlpha = cx.globalAlpha * alpha;
  const robotA = cx.globalAlpha;
  cx.translate(sx + stuckShake, sy + hop);

  // shadow / status ring
  cx.beginPath();
  cx.ellipse(0, 0, 6.6 * s, 2.7 * s, 0, 0, Math.PI * 2);
  cx.fillStyle = p.shadow;
  cx.fill();
  const ringBlink = a.state === 'stuck' ? 0.35 + 0.65 * Math.abs(Math.sin(t * 6)) : a.state === 'waiting' ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3)) : 1;
  cx.beginPath();
  cx.ellipse(0, 0, 7.4 * s, 3.3 * s, 0, 0, Math.PI * 2);
  cx.strokeStyle = rgba(status.ring, 0.9 * ringBlink);
  cx.lineWidth = Math.max(1.1, 1.25 * s);
  cx.stroke();
  if (isHover || isSel) {
    cx.beginPath();
    cx.ellipse(0, 0, 10.4 * s, 4.6 * s, 0, 0, Math.PI * 2);
    cx.strokeStyle = rgba(accent, isSel ? 0.95 : 0.55);
    cx.lineWidth = Math.max(1, 1.1 * s);
    cx.stroke();
  }
  if (a.state === 'stuck') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    glow(0, 0, 26 * s, 'red', 0.16 * pulse);
  }

  // legs
  const legSwing = walk ? Math.sin(a.walkPhase * 2.2) * 1.1 * s : 0;
  cx.fillStyle = '#2b303a';
  roundRectPath(-2.6 * s + legSwing, -5 * s - walkBob, 2 * s, 5.2 * s, 1 * s); cx.fill();
  roundRectPath(0.7 * s - legSwing, -5 * s - walkBob, 2 * s, 5.2 * s, 1 * s); cx.fill();
  // body
  const bodyGrad = cx.createLinearGradient(0, -12 * s, 0, -4 * s);
  bodyGrad.addColorStop(0, mixHex(accent, '#2a2f3a', 0.45));
  bodyGrad.addColorStop(1, mixHex(accent, '#171b22', 0.68));
  roundRectPath(-4.4 * s, -11.4 * s - walkBob + idle + waitBob, 8.8 * s, 6.6 * s, 2.6 * s);
  cx.fillStyle = bodyGrad; cx.fill();
  // chest light
  cx.beginPath();
  cx.arc(0, -8.4 * s - walkBob + idle + waitBob, 1.1 * s, 0, Math.PI * 2);
  cx.fillStyle = rgba(status.color, 0.9);
  cx.fill();
  // arms
  const shrug = a.reaction && a.reaction.type === 'skip' ? 1 : 0;
  const armY = -10.5 * s - walkBob + idle + waitBob - shrug * 1.4 * s;
  cx.fillStyle = '#2b303a';
  if (shrug) {
    const wob = Math.sin(t * 7) * 0.18;
    cx.fillStyle = '#4c5564';
    cx.save();
    cx.translate(-5.1 * s, armY - 0.6 * s); cx.rotate(-1.05 + wob); roundRectPath(-1.1 * s, 0, 2.4 * s, 4.6 * s, 1.2 * s); cx.fill(); cx.restore();
    cx.save();
    cx.translate(5.1 * s, armY - 0.6 * s); cx.rotate(1.05 - wob); roundRectPath(-1.3 * s, 0, 2.4 * s, 4.6 * s, 1.2 * s); cx.fill(); cx.restore();
    cx.fillStyle = '#2b303a';
  } else {
    roundRectPath(-5.1 * s, armY, 1.7 * s, 4.2 * s, 0.9 * s); cx.fill();
    roundRectPath(3.4 * s, armY, 1.7 * s, 4.2 * s, 0.9 * s); cx.fill();
  }

  // head
  const hy = -20.6 * s - walkBob + idle + waitBob;
  const headGrad = cx.createLinearGradient(0, hy, 0, hy + 9.4 * s);
  headGrad.addColorStop(0, '#363c48');
  headGrad.addColorStop(0.55, '#242932');
  headGrad.addColorStop(1, '#191d24');
  roundRectPath(-5.4 * s, hy, 10.8 * s, 9.2 * s, 4.4 * s);
  cx.fillStyle = headGrad; cx.fill();
  cx.strokeStyle = rgba(accent, 0.28);
  cx.lineWidth = 0.7;
  cx.stroke();
  // gloss
  cx.beginPath();
  cx.ellipse(-2.2 * s, hy + 2.2 * s, 3.1 * s, 1.5 * s, -0.5, 0, Math.PI * 2);
  cx.fillStyle = 'rgba(255,255,255,.16)';
  cx.fill();
  // eyes
  const blink = a.blinking > 0;
  const eyeY = hy + 4.8 * s;
  cx.strokeStyle = '#f2f6ff';
  cx.lineWidth = Math.max(1, 1.15 * s);
  cx.lineCap = 'round';
  if (blink || a.state === 'resting' && a.idle && a.idle.type === 'nap') {
    cx.globalAlpha = robotA * 0.7;
    cx.beginPath(); cx.moveTo(-3.4 * s, eyeY); cx.lineTo(-1.5 * s, eyeY); cx.stroke();
    cx.beginPath(); cx.moveTo(1.5 * s, eyeY); cx.lineTo(3.4 * s, eyeY); cx.stroke();
    cx.globalAlpha = robotA;
  } else {
    cx.beginPath(); cx.moveTo(-3.6 * s, eyeY + 1.1 * s); cx.lineTo(-1.6 * s, eyeY - 1.1 * s); cx.stroke();
    cx.beginPath(); cx.moveTo(1.6 * s, eyeY + 1.1 * s); cx.lineTo(3.6 * s, eyeY - 1.1 * s); cx.stroke();
  }
  // side accent dot
  cx.beginPath();
  cx.arc(-4.6 * s, hy + 6.4 * s, 0.55 * s, 0, Math.PI * 2);
  cx.fillStyle = rgba(accent, 0.9);
  cx.fill();

  // smoke for stuck
  if (a.state === 'stuck') drawSmoke(s, t, a, p);
  cx.restore();

  // markers above head
  if (a.state === 'waiting') drawMarker(sx, sy - 33 * s + hop, '?', STATUS.waiting.color, t);
  if (a.state === 'stuck') drawMarker(sx, sy - 33 * s + hop, '!', STATUS.stuck.color, t);

  // idle glyphs
  if (a.state === 'resting' && a.idle && a.idle.arrived) drawIdleGlyph(a, sx, sy - 30 * s, s, t, p);

  // reactions
  if (a.reaction) drawReaction(a, sx, sy - 27 * s, s, p, t);

  // short speech bubble (live actions)
  if (a.bubble && a.bubble.until > S.now) {
    const remain = a.bubble.until - S.now;
    drawBubble(sx, sy - 36 * s, a.bubble.text, a.accent, p, clamp01(remain / 400));
  }

  // name on hover
  if (isHover && !a.bubble) drawNameTag(a, sx, sy - 40 * s, s, p, t);
}

function drawSmoke(s, t, a, p) {
  cx.save();
  const baseA = cx.globalAlpha;
  for (let k = 0; k < 3; k++) {
    const ph = (t * 0.35 + k * 0.33 + a.startIndex * 0.13) % 1;
    const alpha = (1 - ph) * 0.32;
    const r = (2.4 + ph * 6) * s;
    cx.globalAlpha = baseA * alpha;
    cx.beginPath();
    cx.arc((Math.sin(ph * 6 + k) * 2.4) * s, -23 * s - ph * 18 * s, r, 0, Math.PI * 2);
    cx.fillStyle = p.night ? '#b8c3d1' : '#757f8c';
    cx.fill();
  }
  cx.restore();
}

function drawMarker(x, y, ch, color, t) {
  const pulse = 0.7 + 0.3 * Math.sin(t * 4);
  const r = 6.2;
  cx.save();
  cx.globalAlpha = cx.globalAlpha * pulse;
  cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2);
  cx.fillStyle = rgba(color, 0.95);
  cx.fill();
  cx.fillStyle = '#fff';
  cx.font = '700 9px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(ch, x, y + 0.5);
  cx.textAlign = 'left';
  cx.textBaseline = 'alphabetic';
  cx.restore();
}

function drawIdleGlyph(a, x, y, s, t, p) {
  const idle = a.idle;
  cx.save();
  cx.globalAlpha = cx.globalAlpha * 0.85;
  if (idle.type === 'coffee') {
    const yy = y - 3 + Math.sin(t * 2 + a.startIndex) * 1.2;
    cx.fillStyle = p.night ? '#e8d9c3' : '#6d5a46';
    roundRectPath(x - 3, yy, 6, 5, 1.4); cx.fill();
    cx.strokeStyle = p.night ? 'rgba(255,220,180,.5)' : 'rgba(110,90,70,.45)';
    cx.lineWidth = 0.8;
    for (let k = 0; k < 2; k++) {
      cx.beginPath();
      cx.moveTo(x - 1.2 + k * 2.2, yy - 1);
      cx.bezierCurveTo(x - 2 + k * 2.2, yy - 4, x + 0.5 + k * 2.2, yy - 5, x - 0.5 + k * 2.2, yy - 7);
      cx.stroke();
    }
  } else if (idle.type === 'nap') {
    cx.fillStyle = p.night ? 'rgba(190,214,240,.7)' : 'rgba(90,105,125,.6)';
    cx.font = '600 8px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
    cx.fillText('z', x + 2, y - 3);
    cx.font = '600 6px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
    cx.fillText('z', x + 7, y - 9);
  } else if (idle.type === 'plant') {
    cx.fillStyle = p.night ? 'rgba(120,210,180,.6)' : 'rgba(80,150,120,.6)';
    for (let k = 0; k < 2; k++) {
      cx.beginPath();
      cx.ellipse(x - 2 + k * 4, y - 4 - k * 2, 1.3, 2, 0, 0, Math.PI * 2);
      cx.fill();
    }
  } else if (idle.type === 'chat') {
    cx.fillStyle = p.night ? 'rgba(200,220,255,.5)' : 'rgba(100,115,135,.5)';
    roundRectPath(x - 5, y - 7, 8, 5, 2); cx.fill();
    roundRectPath(x + 1, y - 11, 7, 4.5, 1.8); cx.fill();
  } else if (idle.type === 'sofa') {
    // nothing
  }
  cx.restore();
}

function drawReaction(a, x, y, s, p, t) {
  const r = a.reaction;
  const prog = clamp01(r.t / r.dur);
  if (r.type === 'approve') {
    const rise = prog * 24;
    const alpha = 1 - prog * 0.85;
    cx.save();
    cx.globalAlpha = cx.globalAlpha * alpha;
    cx.translate(x, y - 6 - rise);
    cx.scale(1.5, 1.5);
    cx.beginPath();
    cx.moveTo(0, 3);
    cx.bezierCurveTo(-6, -2, -5, -7, -1.5, -7);
    cx.bezierCurveTo(0, -7, 0, -6, 0, -6);
    cx.bezierCurveTo(0, -6, 0, -7, 1.5, -7);
    cx.bezierCurveTo(5, -7, 6, -2, 0, 3);
    cx.closePath();
    cx.fillStyle = '#ff6d8f';
    cx.fill();
    cx.restore();
  } else if (r.type === 'skip') {
    drawBubble(x, y - 4, '·  ·  ·', '#8b97a8', p, 0.9 * (1 - prog * 0.25));
  } else if (r.type === 'note') {
    drawBubble(x, y - 6, r.text, a.accent, p, 1 - clamp01((r.t - r.dur + 0.5) / 0.5));
  }
}

function drawBubble(x, y, text, accent, p, alpha) {
  if (alpha <= 0) return;
  const maxW = 150;
  cx.save();
  cx.globalAlpha = cx.globalAlpha * alpha;
  cx.font = '500 10.5px Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (cx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 2);
  if (lines.length > 2) shown[1] = shown[1].slice(0, Math.max(0, shown[1].length - 1)) + '…';
  let w = 0;
  for (const l of shown) w = Math.max(w, cx.measureText(l).width);
  w += 16;
  const h = shown.length * 13 + 10;
  const bx = clamp(x - w / 2, 8, SC.w - w - 8);
  const by = y - h - 6;
  roundRectPath(bx, by, w, h, 7);
  cx.fillStyle = p.night ? 'rgba(14,22,34,.94)' : 'rgba(255,255,255,.97)';
  cx.fill();
  cx.strokeStyle = rgba(accent, 0.5);
  cx.lineWidth = 1;
  cx.stroke();
  cx.beginPath();
  cx.moveTo(x - 4, by + h); cx.lineTo(x, by + h + 5); cx.lineTo(x + 4, by + h);
  cx.closePath();
  cx.fillStyle = p.night ? 'rgba(14,22,34,.94)' : 'rgba(255,255,255,.97)';
  cx.fill();
  cx.fillStyle = p.night ? '#e8eef8' : '#1a2230';
  shown.forEach((l, i) => cx.fillText(l, bx + 8, by + 14 + i * 13));
  cx.restore();
}

function drawNameTag(a, x, y, s, p, t) {
  const line = `${a.name} · ${floorName(a.floor)}`;
  const sub = `${statusName(a.state)}${a.task ? ' · ' + tr(a.task.title) : ''}`;
  cx.save();
  cx.font = '600 10px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  const w1 = cx.measureText(line).width;
  cx.font = '400 8.5px Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  let subText = sub;
  const w2 = cx.measureText(subText).width;
  const w = Math.min(212, Math.max(78, Math.max(w1, w2) + 20));
  while (subText.length > 5 && cx.measureText(subText).width > w - 16) subText = subText.slice(0, -2);
  if (subText !== sub) subText = subText.replace(/[\s·]+$/, '') + '…';
  const bx = clamp(x - w / 2, 10, SC.w - w - 10);
  const by = Math.max(8, y - 24);
  roundRectPath(bx, by, w, 23, 6);
  cx.fillStyle = p.night ? 'rgba(12,20,32,.96)' : 'rgba(22,30,44,.94)';
  cx.fill();
  cx.strokeStyle = rgba(a.accent, 0.55);
  cx.lineWidth = 1;
  cx.stroke();
  cx.fillStyle = '#eef3fb';
  cx.font = '600 10px Sora, Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  cx.fillText(line, bx + 7, by + 10.5);
  cx.font = '400 8.5px Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  cx.fillStyle = rgba(STATUS[a.state].color, 0.95);
  cx.fillText(subText, bx + 7, by + 19);
  cx.restore();
}

/* ─── elevator ────────────────────────────────────────────── */
function drawElevator(p, t) {
  const x = LIFT_X - 8.5, y = LIFT_Y - 7;
  const w = 17, d = 14;
  const top = 5 * PITCH + WALL_H + 12;
  const frame = p.night ? 'rgba(214,211,209,.36)' : 'rgba(120,113,108,.45)';
  const frameSoft = p.night ? 'rgba(214,211,209,.16)' : 'rgba(120,113,108,.18)';

  // plinth
  drawBox(x - 2, y - 2, 0, w + 4, d + 4, 3, p.night ? '#2c2826' : '#ddd6ca', p.night ? '#1c1a19' : '#c5bdb0', p.night ? '#23201e' : '#cfc7b9', frameSoft);

  // shaft
  cx.save();
  cx.globalAlpha = 0.9;
  drawBox(x, y, 3, w, d, top - 3, p.night ? 'rgba(231,229,228,.03)' : 'rgba(255,252,248,.14)', p.night ? 'rgba(231,229,228,.05)' : 'rgba(255,255,255,.18)', p.night ? 'rgba(231,229,228,.04)' : 'rgba(255,255,255,.14)', frameSoft);
  cx.restore();

  // corner rails
  const railPts = [
    [[x, y + d], [x, y]], [[x + w, y + d], [x + w, y]],
    [[x, y + d], [x + w, y + d]], [[x + w, y], [x, y]],
  ];
  for (const [a, b] of railPts) {
    linePts([[a[0], a[1], 0], [a[0], a[1], top]], frame, 1.8, 0.85);
  }
  // front vertical accent
  linePts([[x + w, y + d - 2, 0], [x + w, y + d - 2, top]], p.night ? 'rgba(249,115,22,.32)' : 'rgba(225,120,44,.28)', 0.9, 0.8);

  // top cap
  const cap = chamferPts(x - 1, y - 1, w + 2, d + 2, 2.5);
  fillPoly(cap.map(([a, b]) => [a, b, top]), p.night ? '#2c2826' : '#eae4d9');
  linePts(cap.map(([a, b]) => [a, b, top]), frame, 1, 0.8);
  drawBox(x + 4, y + 4, top, 8, 5, 3, p.night ? '#36312e' : '#d8d0c3', p.night ? '#211e1c' : '#c2b9ab', p.night ? '#282422' : '#ccc3b4', frameSoft);
  if (p.night) glow(P(LIFT_X, LIFT_Y, top)[0], P(LIFT_X, LIFT_Y, top)[1], 28, 'amber', 0.14);

  // floor stops
  for (let i = 0; i < 6; i++) {
    const z = LIFT_STOP_Z(i);
    const q = P(x + w + 0.8, y + d - 3.5, z + 1);
    const active = Math.round(lift.floor) === i;
    cx.beginPath(); cx.arc(q[0], q[1], active ? 2.4 : 1.6, 0, Math.PI * 2);
    cx.fillStyle = active ? '#f97316' : rgba(p.night ? '#a8a29e' : '#78716c', 0.65);
    cx.fill();
    if (p.night) glow(q[0], q[1], active ? 20 : 7, active ? 'amber' : 'warm', active ? 0.42 : 0.14);
    linePts([[x + w, y + d, z], [x + w + 0.6, y + d, z]], frame, 1, 0.75);
  }

  // cabin
  const cz = lift.z;
  const cw = 12.5, cd = 10, ch = 29;
  const cxp = LIFT_X - cw / 2, cyp = LIFT_Y - cd / 2;
  const cabinGlow = p.night ? 'rgba(255,206,150,.26)' : 'rgba(255,248,236,.58)';
  if (p.night) {
    const q = P(LIFT_X, LIFT_Y, cz + 13);
    glow(q[0], q[1], 48, 'warm', 0.26);
  }
  // interior
  drawBox(cxp, cyp, cz + 0.6, cw, cd, ch - 1, cabinGlow, p.night ? 'rgba(255,214,164,.17)' : 'rgba(255,253,247,.5)', p.night ? 'rgba(255,214,164,.12)' : 'rgba(255,251,242,.44)');
  // lit floor
  fillPoly([[cxp + 1, cyp + 1, cz + 1], [cxp + cw - 1, cyp + 1, cz + 1], [cxp + cw - 1, cyp + cd - 1, cz + 1], [cxp + 1, cyp + cd - 1, cz + 1]], p.night ? 'rgba(255,210,160,.16)' : 'rgba(255,255,255,.4)');

  // rider
  const rider = lift.riders[0];
  if (rider) {
    const q = P(LIFT_X, LIFT_Y, cz + 1.5);
    cx.save();
    cx.globalAlpha *= (S.fade[rider.atFloor] ?? 1);
    drawSmallRobot(rider, q[0], q[1], 0.94, p, t);
    cx.restore();
  }

  // doors (south face)
  const doorGap = Math.max(0, lift.doors) * 4;
  const dz0 = cz + 1.4, dz1 = cz + ch - 1.8;
  const dy = cyp + cd + 0.16;
  const left = [[cxp + 0.8, dy, dz0], [LIFT_X - 0.2 - doorGap, dy, dz0], [LIFT_X - 0.2 - doorGap, dy, dz1], [cxp + 0.8, dy, dz1]];
  const right = [[LIFT_X + 0.2 + doorGap, dy, dz0], [cxp + cw - 0.8, dy, dz0], [cxp + cw - 0.8, dy, dz1], [LIFT_X + 0.2 + doorGap, dy, dz1]];
  fillPoly(left, p.night ? 'rgba(150,200,255,.2)' : 'rgba(255,255,255,.34)');
  fillPoly(right, p.night ? 'rgba(150,200,255,.2)' : 'rgba(255,255,255,.34)');
  linePts(left, frame, 0.8, 0.85);
  linePts(right, frame, 0.8, 0.85);
  // door seam / handles
  if (doorGap < 0.6) linePts([[LIFT_X, dy, dz0], [LIFT_X, dy, dz1]], frame, 0.7, 0.8);

  // cabin frame
  const cbox = chamferPts(cxp, cyp, cw, cd, 1);
  linePts(cbox.map(([a, b]) => [a, b, cz + ch]), frame, 1.7, 1);
  linePts(cbox.map(([a, b]) => [a, b, cz]), frame, 1.4, 0.9);
  for (const [a, b] of cbox) linePts([[a, b, cz], [a, b, cz + ch]], frame, 0.9, 0.78);
  linePts([[cxp + 0.8, cyp + 0.8, cz + 1.2], [cxp + 0.8, cyp + 0.8, cz + ch - 1.5]], p.night ? 'rgba(255,214,164,.55)' : 'rgba(255,255,255,.7)', 1.2, 0.7);
  // cabin top light strip
  linePts([[cxp + 1.4, cyp + 0.3, cz + ch - 1.4], [cxp + cw - 1.4, cyp + 0.3, cz + ch - 1.4]], p.night ? 'rgba(255,214,164,.9)' : 'rgba(255,255,255,.75)', 1.4, 0.8);
  // underside light
  const under = P(LIFT_X, LIFT_Y, cz - 0.4);
  if (p.night) glow(under[0], under[1], 24, 'warm', 0.34);
  // cable
  cx.strokeStyle = p.night ? 'rgba(140,190,240,.4)' : 'rgba(90,105,120,.4)';
  cx.lineWidth = 1;
  const cableTop = P(LIFT_X, LIFT_Y, top);
  const cableBot = P(LIFT_X, LIFT_Y, cz + ch);
  cx.beginPath(); cx.moveTo(cableTop[0], cableTop[1]); cx.lineTo(cableBot[0], cableBot[1]); cx.stroke();
}

function drawSmallRobot(agent, x, y, scale, p, t) {
  const s = Math.max(0.65, S.camera.zoom) * scale;
  cx.save();
  cx.translate(x, y);
  cx.beginPath(); cx.ellipse(0, 0, 5 * s, 2.2 * s, 0, 0, Math.PI * 2);
  cx.fillStyle = rgba(STATUS[agent.state].color, 0.6); cx.fill();
  cx.fillStyle = '#2b303a';
  roundRectPath(-2.2 * s, -4.8 * s, 1.8 * s, 4.8 * s, 0.9 * s); cx.fill();
  roundRectPath(0.6 * s, -4.8 * s, 1.8 * s, 4.8 * s, 0.9 * s); cx.fill();
  roundRectPath(-3.8 * s, -10.6 * s, 7.6 * s, 6 * s, 2.2 * s);
  cx.fillStyle = mixHex(agent.accent, '#20252e', 0.5); cx.fill();
  roundRectPath(-4.8 * s, -19.5 * s, 9.6 * s, 8.6 * s, 4 * s);
  cx.fillStyle = '#252b35'; cx.fill();
  cx.strokeStyle = '#eef5ff'; cx.lineWidth = 1 * s; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(-3 * s, -15.3 * s); cx.lineTo(-1.4 * s, -16.5 * s); cx.stroke();
  cx.beginPath(); cx.moveTo(1.4 * s, -16.5 * s); cx.lineTo(3 * s, -15.3 * s); cx.stroke();
  cx.restore();
}

/* ─── effects & overlays ──────────────────────────────────── */
function drawSparks(p, t) {
  // repair arcs + glow
  for (const a of S.agents) {
    if (!(a.trip && a.trip.kind === 'fix' && a.trip.phase === 'repair')) continue;
    const target = agentById(a.trip.targetAgentId);
    if (!target) continue;
    const fadeA = S.fade[target.atFloor] ?? 1;
    if (fadeA < 0.16) continue;
    const lp = liftPx(target.atFloor);
    const q = P(target.pos.x, target.pos.y, target.atFloor * PITCH + SLAB + 10);
    const sy = q[1] - lp;
    const pulse = 0.7 + 0.3 * Math.sin(t * 16);
    glow(q[0], sy, 52, 'amber', 0.22 * pulse * fadeA);
    cx.save();
    cx.strokeStyle = '#ffe39a'; cx.lineWidth = 1.2; cx.globalAlpha *= pulse * fadeA;
    for (let k = 0; k < 3; k++) {
      const ph = (t * 3.1 + k * 2.1) % 7;
      const x0 = q[0] + Math.sin(ph * 1.7 + k) * 5;
      const y0 = sy + Math.cos(ph * 1.3 + k) * 6;
      cx.beginPath();
      cx.moveTo(x0, y0);
      cx.lineTo(x0 + 4 + k, y0 - 6);
      cx.lineTo(x0 + 1, y0 - 12);
      cx.stroke();
    }
    cx.restore();
    cx.beginPath();
    cx.arc(q[0], sy, 2.2, 0, Math.PI * 2);
    cx.fillStyle = '#fff6d8'; cx.fill();
    glow(q[0], sy, 22, 'white', 0.35 * pulse * fadeA);
  }
  if (!S.fx.length) return;
  cx.save();
  cx.globalCompositeOperation = 'lighter';
  for (const s of S.fx) {
    const lp = liftPx(s.floor);
    const q = P(s.x, s.y, s.z);
    const a = s.life / s.maxLife;
    const ffd = S.fade[s.floor] ?? 1;
    if (ffd < 0.12) continue;
    cx.globalAlpha = a * ffd;
    cx.fillStyle = s.color;
    const sz = s.size * Math.max(0.7, S.camera.zoom * 0.7);
    cx.fillRect(q[0] - sz / 2, q[1] - lp - sz / 2, sz, sz);
  }
  cx.globalAlpha = 1;
  cx.globalCompositeOperation = 'source-over';
  cx.restore();
}

function drawFrontDecor(p, t) {
  drawDecor(p, t, true);
}

function drawOverlays(p, t) {
  // hovered floor chip
  if (S.view.floor == null && S.hover.floor != null && S.hover.agentId == null) {
    const i = S.hover.floor;
    const f = S.floors[i];
    const counts = agentsOn(i).reduce((m, a) => { m[a.state] = (m[a.state] || 0) + 1; return m; }, {});
    const label = lx(`${f.name} · ${f.agents.length} agents${counts.waiting ? ' · ' + counts.waiting + ' waiting' : ''}${counts.stuck ? ' · ' + counts.stuck + ' stuck' : ''}`, `${floorName(i)} · ${f.agents.length} 个智能体${counts.waiting ? ' · ' + counts.waiting + ' 待处理' : ''}${counts.stuck ? ' · ' + counts.stuck + ' 卡住' : ''}`);
    cx.font = '500 10.5px Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
    const w = cx.measureText(label).width + 20;
    const x = clamp(SC.w / 2 - w / 2, 12, SC.w - w - 12);
    const y = SC.h - 46;
    roundRectPath(x, y, w, 22, 7);
    cx.fillStyle = p.night ? 'rgba(28,26,25,.95)' : 'rgba(41,37,36,.92)';
    cx.fill();
    cx.strokeStyle = rgba(f.accent, 0.5);
    cx.lineWidth = 1;
    cx.stroke();
    cx.fillStyle = '#eef3fb';
    cx.textAlign = 'center';
    cx.fillText(label, x + w / 2, y + 14);
    cx.textAlign = 'left';
  }
}
