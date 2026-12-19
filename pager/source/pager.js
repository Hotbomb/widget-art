import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// A see-through purple pager with a lime display. The frame is in dp: 184 x 140, x to the right, y down. Z comes toward the eye.
// Two bands stay the same along their length, so that the picture can be stretched there: the rows 38 to 66 (through the display), and the columns 78 to 108.
const FW = 184, FH = 140, SCALE = window.SCALE || 6;
const X = x => x - FW / 2, Y = y => FH / 2 - y;
export const LAYOUT = { body: { x: 10, y: 10, w: 164, h: 120, r: 18 }, bezel: { x: 18, y: 17, w: 148, h: 70, r: 12 }, lcd: { x: 25, y: 23, w: 134, h: 58, r: 5 }, pill: { x: 22, y: 94, w: 46, h: 22 }, round: { x: 148, y: 105, r: 13 } };
function roundPath(s, w, h, r, cx = 0, cy = 0) { const a = w / 2, b = h / 2; s.moveTo(cx - a + r, cy - b); s.lineTo(cx + a - r, cy - b); s.absarc(cx + a - r, cy - b + r, r, -Math.PI / 2, 0); s.lineTo(cx + a, cy + b - r); s.absarc(cx + a - r, cy + b - r, r, 0, Math.PI / 2); s.lineTo(cx - a + r, cy + b); s.absarc(cx - a + r, cy + b - r, r, Math.PI / 2, Math.PI); s.lineTo(cx - a, cy - b + r); s.absarc(cx - a + r, cy - b + r, r, Math.PI, Math.PI * 1.5); return s; }
const plate = (w, h, r, depth, bevel, hole) => { const s = roundPath(new THREE.Shape(), w, h, r); if (hole) s.holes.push(roundPath(new THREE.Path(), hole.w, hole.h, hole.r));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 10, curveSegments: 40 }); };

export async function build() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(FW * SCALE, FH * SCALE); renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.55;
  const D = 620, S = 100, cam = new THREE.PerspectiveCamera(2 * Math.atan((FH / 2 + S) / D) * 180 / Math.PI, FW / (FH + 2 * S), 10, 3000);
  cam.position.set(0, -S, D); cam.lookAt(0, -S, 0); cam.setViewOffset(FW * SCALE, (FH + 2 * S) * SCALE, 0, 0, FW * SCALE, FH * SCALE);
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(-260, 330, 620); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 110, bottom: -110, near: 100, far: 1400 }); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5; scene.add(sun);
  const fill = new THREE.DirectionalLight(0xe9dcff, 0.4); fill.position.set(300, -200, 500); scene.add(fill);
  const add = (geo, mat, x, y, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(X(x), Y(y), z); m.castShadow = shadow; m.receiveShadow = shadow; scene.add(m); return m; };
  const gloss = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12, ...more });
  const L = LAYOUT, mid = (o) => [o.x + o.w / 2, o.y + o.h / 2];
  // inside: a dark chassis and a few parts, which show through the shell
  add(plate(L.body.w - 8, L.body.h - 8, L.body.r - 4, 8, 0), new THREE.MeshStandardMaterial({ color: "#2B1763", roughness: 0.7 }), ...mid(L.body), -15, false);
  const part = new THREE.MeshStandardMaterial({ color: "#CDB8FF", roughness: 0.5 }), metal = new THREE.MeshStandardMaterial({ color: "#D9D4E8", roughness: 0.3, metalness: 0.6 });
  add(plate(13, 20, 3, 3, 0), part, 121.5, 105, -7, false);
  for (const [x, y] of [[21, 120], [163, 120], [21, 20]]) add(new THREE.CylinderGeometry(2.6, 2.6, 4, 32).rotateX(Math.PI / 2), metal, x, y, -5, false);
  // the shell: see-through purple plastic. Its top is at z 0
  add(plate(L.body.w, L.body.h, L.body.r, 12, 4), gloss("#7A45E6", { transparent: true, opacity: 0.8, roughness: 0.16 }), ...mid(L.body), -16);
  // the frame round the display, and the display in it
  add(plate(L.bezel.w, L.bezel.h, L.bezel.r, 1.8, 1.1, { w: L.lcd.w, h: L.lcd.h, r: L.lcd.r }), gloss("#5A30BE"), ...mid(L.bezel), 1.1);
  add(plate(L.lcd.w + 2, L.lcd.h + 2, L.lcd.r + 1, 0.3, 0), new THREE.MeshBasicMaterial({ color: window.DOWN ? "#8FA06F" : "#A6E22A", toneMapped: false }), ...mid(L.lcd), 0.05, false);
  // the pill button and the round button, dark, the round one with a lime ring
  const dark = new THREE.MeshPhysicalMaterial({ color: "#14121B", roughness: 0.8, specularIntensity: 0.25, envMapIntensity: 0.12, clearcoat: 0.15, clearcoatRoughness: 0.3 });
  add(plate(L.pill.w, L.pill.h, L.pill.h / 2, 1.6, 1.2), dark, ...mid(L.pill), 1.2);
  const prof = [[0, 0], [L.round.r, 0], [L.round.r, 2.2], [L.round.r - 0.5, 3.2], [L.round.r - 1.4, 3.8], [0, 3.8]].map(([r, z]) => new THREE.Vector2(r, z));
  add(new THREE.LatheGeometry(prof, 96), dark, L.round.x, L.round.y, 0).rotation.x = Math.PI / 2;
  add(new THREE.RingGeometry(L.round.r - 4.6, L.round.r - 3.2, 96), new THREE.MeshBasicMaterial({ color: window.DOWN ? "#6F7F45" : "#C8F23C", toneMapped: false }), L.round.x, L.round.y, 3.86, false);
  // grooves beside the round button, a lanyard eye, and a ribbed wheel on the right edge
  const slot = new THREE.MeshStandardMaterial({ color: "#3B1F8F", roughness: 0.6 });
  for (let i = 0; i < 4; i++) add(plate(1.8, 13, 0.9, 0.2, 0), slot, 113 + i * 4.4, 105, 0.02, false);
  add(new THREE.RingGeometry(1.7, 3.2, 48), slot, 163.5, 19.5, 0.05, false);
  const wheel = add(new THREE.CylinderGeometry(6.5, 6.5, 22, 14), new THREE.MeshPhysicalMaterial({ color: "#3E2296", roughness: 0.4, clearcoat: 0.5, flatShading: true }), 174.5, 105, -9);
  renderer.render(scene, cam);
  window.__zones = LAYOUT; window.__png = renderer.domElement.toDataURL('image/png'); window.__done = true;
}
