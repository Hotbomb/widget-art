import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The frame is the 4x2 widget in dp: 374 x 204, x to the right, y down. Z comes toward the eye.
const FW = 374, FH = 204, SCALE = window.SCALE || 4;
const X = x => x - FW / 2, Y = y => FH / 2 - y;
export const LAYOUT = {
  body: { x: 10, y: 10, w: 346, h: 190, r: 20 },
  screen: { x: 21, y: 21, w: 284, h: 40, r: 9 },
  knob: { x: 342, y: 36, r: 24 },
  led: { x: 348, y: 65 },
  tray: { x: 19, y: 70, w: 328, h: 122, r: 12 },
  keys: { x: 21, y: 72, w: 324, h: 118, gap: 3, rows: (window.ROWS || ["7 8 9 ÷ × % <", "4 5 6 − + ± √", "1 2 3 0 . =:2"]) },
};
const COLORS = { white: "#F4F2EC", pink: "#F3C3BB", lilac: "#DDBDF0", peach: "#F7C29C", sky: "#A9C8F2", coral: "#F4806E", yellow: "#FFD91A", green: "#1FB446", blue: "#3F7DF7" };
const TONE = { 7: "white", 8: "pink", 9: "lilac", 4: "peach", 5: "white", 6: "pink", 1: "lilac", 2: "peach", 3: "white", 0: "pink", ".": "lilac", "÷": "blue", "×": "blue", "−": "blue", "+": "blue", "=": "yellow", C: "coral", "<": "green" };

// A point on a rounded rectangle of half sizes a, b and corner r, in the direction of the angle t.
function onRoundRect(a, b, r, t) {
  const c = Math.cos(t), s = Math.sin(t), ac = Math.abs(c), as = Math.abs(s);
  r = Math.max(0.01, Math.min(r, a, b));
  if (ac > 1e-9) { const k = a / ac; if (Math.abs(k * s) <= b - r) return [k * c, k * s]; }
  if (as > 1e-9) { const k = b / as; if (Math.abs(k * c) <= a - r) return [k * c, k * s]; }
  const cx = Math.sign(c) * (a - r), cy = Math.sign(s) * (b - r), dc = c * cx + s * cy, k = dc + Math.sqrt(Math.max(0, dc * dc - (cx * cx + cy * cy - r * r)));
  return [k * c, k * s];
}
// A keycap: rings from the foot up the wall, round the shoulder, and down into the dish.
function keycap(w, d, h, r0 = 9) {
  const a = w / 2, b = d / 2, N = 144, rings = [];
  const wall = [[0, 0], [0.5, h * 0.45], [1.1, h - 2.6], [1.5, h - 1.5], [2.1, h - 0.7], [2.9, h - 0.2], [3.7, h]];
  for (const [inset, z] of wall) rings.push({ a: a - inset, b: b - inset, r: Math.max(1, r0 - inset * 0.55), z });
  const da = a - 4.6, db = b - 4.6, depth = 1.7, K = 14;
  for (let i = 0; i < K; i++) { const q = 1 - i / K; rings.push({ a: da * q, b: db * q, r: Math.max(0.02, (r0 - 2.6) * q), dish: true }); }
  const dishZ = (x, y) => h - 0.12 - 2.0 * (1 - Math.min(1, (x * x) / (da * da * 1.5625) + (y * y) / (db * db * 1.5625)));   // a round dish, as a ball would press it: deepest in the middle, the corners stay high
  const pos = [], uv = [], idx = [];
  for (const g of rings) for (let j = 0; j < N; j++) { const [x, y] = onRoundRect(g.a, g.b, g.r, (j / N) * Math.PI * 2); pos.push(x, y, g.dish ? dishZ(x, y) : g.z); uv.push(x / w + 0.5, y / d + 0.5); }
  pos.push(0, 0, dishZ(0, 0)); uv.push(0.5, 0.5);
  const center = rings.length * N;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const p = i * N + j, q = i * N + (j + 1) % N; idx.push(p, q, p + N, q, q + N, p + N); }
  for (let j = 0; j < N; j++) idx.push((rings.length - 1) * N + j, (rings.length - 1) * N + (j + 1) % N, center);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function legend(k, w, d, color, ink) {
  const S = 10, c = document.createElement('canvas'); c.width = Math.round(w * S); c.height = Math.round(d * S);
  const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); x.fillStyle = ink; x.strokeStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  const size = d * S * (k.length > 1 ? 0.4 : 0.56);
  if (k === "<") { const m = c.width / 2, n = c.height / 2, u = size * 0.34; x.lineWidth = size * 0.085; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(m + u, n); x.lineTo(m - u, n); x.moveTo(m - u * 0.25, n - u * 0.7); x.lineTo(m - u, n); x.lineTo(m - u * 0.25, n + u * 0.7); x.stroke(); }
  else { x.font = `400 ${size}px Inter`; const t = k === "." ? "." : k, m = x.measureText(t), up = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; x.fillText(t, c.width / 2, c.height / 2 + (k === "." ? -size * 0.25 : /[0-9]/.test(k) ? up - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 + size * 0.03 : 0)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function roundShape(w, h, r) { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; }
const plateGeo = (w, h, r, depth, bevel) => new THREE.ExtrudeGeometry(roundShape(w, h, r), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 8, curveSegments: 32 });

export async function build() {
  await document.fonts.load('300 40px Inter'); await document.fonts.ready;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(FW * SCALE, FH * SCALE); renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.42;
  // The eye stands in front of the lower edge and looks straight down, so each key shows its front wall, and the body's top maps 1 to 1 onto the frame.
  const D = 620, S = 150, cam = new THREE.PerspectiveCamera(2 * Math.atan((FH / 2 + S) / D) * 180 / Math.PI, FW / (FH + 2 * S), 10, 3000);
  cam.position.set(0, -S, D); cam.lookAt(0, -S, 0); cam.setViewOffset(FW * SCALE, (FH + 2 * S) * SCALE, 0, 0, FW * SCALE, FH * SCALE);
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(-260, 330, 620); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -240, right: 240, top: 160, bottom: -160, near: 100, far: 1400 }); sun.shadow.radius = 6; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff1e0, 0.35); fill.position.set(300, -200, 500); scene.add(fill);
  const add = (geo, mat, x, y, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(X(x), Y(y), z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const plastic = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, ...more });
  const L = LAYOUT, cream = plastic("#E9E3D4", { roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  // the body: its top is at z 0
  add(plateGeo(L.body.w, L.body.h, L.body.r, 14, 3), cream, L.body.x + L.body.w / 2, L.body.y + L.body.h / 2, -17);
  // the screen: a black glass in a shallow well
  add(plateGeo(L.screen.w + 3, L.screen.h + 3, L.screen.r + 1.5, 0.3, 0), new THREE.MeshStandardMaterial({ color: "#B9B2A0", roughness: 0.8 }), L.screen.x + L.screen.w / 2, L.screen.y + L.screen.h / 2, 0.02);
  add(plateGeo(L.screen.w, L.screen.h, L.screen.r, 0.5, 0), new THREE.MeshBasicMaterial({ color: "#15171B", toneMapped: false }), L.screen.x + L.screen.w / 2, L.screen.y + L.screen.h / 2, 0.1);
  // the tray under the keys
  add(plateGeo(L.tray.w, L.tray.h, L.tray.r, 0.4, 0), new THREE.MeshStandardMaterial({ color: "#1C1512", roughness: 0.9 }), L.tray.x + L.tray.w / 2, L.tray.y + L.tray.h / 2, 0.02);
  // the keys
  const rows = L.keys.rows.map(r => r.split(" ").map(t => { const [k, w] = t.split(":"); return { k, w: +(w ?? 1) }; })), cols = rows[0].reduce((n, c) => n + c.w, 0);
  const kw = (L.keys.w - (cols - 1) * L.keys.gap) / cols, kh = (L.keys.h - (rows.length - 1) * L.keys.gap) / rows.length, zones = [];
  rows.forEach((row, ri) => { let cx = L.keys.x; row.forEach(c => { const w = c.w * kw + (c.w - 1) * L.keys.gap, y = L.keys.y + ri * (kh + L.keys.gap), tone = TONE[c.k] ?? "sky";
    add(keycap(w, kh, 10.5), plastic(new THREE.Color(COLORS[tone]).multiplyScalar(window.DOWN ? 0.93 : 1)), cx + w / 2, y + kh / 2, 0.4 - (window.DOWN || 0));   // DOWN: all keys pushed in by that much, and a little darker
    zones.push({ k: c.k, x: cx, y, w, h: kh }); cx += w + L.keys.gap; }); });
  // the knob: a drum with a rounded edge, a blue ring let into its top, and its sign
  const prof = [[0, 0], [L.knob.r, 0], [L.knob.r, 12.5], [L.knob.r - 0.4, 13.8], [L.knob.r - 1.3, 14.9], [L.knob.r - 2.8, 15.6], [L.knob.r - 4.6, 16], [0, 16]].map(([r, z]) => new THREE.Vector2(r, z));
  const drum = add(new THREE.LatheGeometry(prof, 96), plastic("#F1ECDF", { roughness: 0.4, clearcoat: 0.6 }), L.knob.x, L.knob.y, -4); drum.rotation.x = Math.PI / 2;
  add(new THREE.RingGeometry(L.knob.r - 8.6, L.knob.r - 6.6, 96), new THREE.MeshStandardMaterial({ color: "#4B3BFF", roughness: 0.35, envMapIntensity: 0.4 }), L.knob.x, L.knob.y, 12.06).castShadow = false;
  // the lamp, the side button and the wheel on the left edge
  add(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#2A2622", roughness: 0.6 }), L.led.x, L.led.y, 0.2);
  add(new THREE.SphereGeometry(2.4, 32, 16), new THREE.MeshStandardMaterial({ color: "#19C24A", emissive: "#0FA838", emissiveIntensity: 1.3, roughness: 0.25 }), L.led.x, L.led.y, -0.4);
  add(new RoundedBoxGeometry(12, 42, 9, 6, 3.5), plastic("#3F74F2"), L.body.x - 1, 92, -8);
  add(new THREE.CylinderGeometry(7.5, 7.5, 12, 48).rotateZ(Math.PI / 2), plastic("#EFE9DA", { roughness: 0.45 }), L.body.x - 1.5, 134, -8);
  renderer.render(scene, cam);
  window.__zones = zones; window.__png = renderer.domElement.toDataURL('image/png'); window.__done = true;
}
