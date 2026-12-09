// The player's skier: a jointed, shaped figure. Legs are lathed (baggy
// pants over boots), the jacket is a fabric-sheen shell with panels and a
// zip, the skis are twin tips with real sidecut and rocker, and the arms use
// two-bone IK so hands can go where they need to: forward in an athletic
// stance, planting a pole, reaching down to a ski for a grab.
//
// Faces +z with the feet at the origin. Two leg modes:
//   ground  feet stay planted, the hips move as the knees bend
//   air     the hips stay put at the centre of mass and the feet come up

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOK_DEFAULT } from './settings.js';

const ANKLE_Y = 0.13;
const SHIN = 0.46;
const THIGH = 0.46;
const TORSO = 0.56;
const UPPER_ARM = 0.29;
const FOREARM = 0.27;
const STANCE = 0.12; // half the gap between the feet
export const HIP_AIR = 0.9; // hip height above the feet when standing tall

const v3 = () => new THREE.Vector3();
const X_AXIS = new THREE.Vector3(1, 0, 0);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const hex = (c) => '#' + new THREE.Color(c).getHexString();
const shade = (c, k) => hex(new THREE.Color(c).multiplyScalar(k));
const mix = (a, b, t) => hex(new THREE.Color(a).lerp(new THREE.Color(b), t));

// A fabric design painted over a w x h canvas. Seeded so a design looks the
// same every time it's built.
function paintDesign(g, w, h, design, base, trim) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  switch (design) {
    case 'colorblock': {
      g.fillStyle = trim;
      g.fillRect(0, h * 0.0, w, h * 0.34);
      g.fillStyle = '#f3f4f2';
      g.fillRect(0, h * 0.34, w, h * 0.1);
      break;
    }
    case 'camo': {
      const cols = [shade(base, 0.55), shade(base, 1.25), mix(base, trim, 0.6), shade(trim, 1.4)];
      for (let i = 0; i < 260; i++) {
        g.fillStyle = cols[i % cols.length];
        const x = rnd() * w;
        const y = rnd() * h;
        const r = 8 + rnd() * 22;
        g.beginPath();
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2;
          const rr = r * (0.6 + rnd() * 0.6);
          const px = x + Math.cos(a) * rr * 1.5;
          const py = y + Math.sin(a) * rr;
          if (k) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.closePath();
        g.fill();
      }
      break;
    }
    case 'check': {
      // Flannel: crossing bands of the trim colour, darker where they cross.
      g.globalAlpha = 0.45;
      g.fillStyle = trim;
      const step = w / 10;
      for (let x = 0; x < w; x += step) g.fillRect(x, 0, step * 0.42, h);
      for (let y = 0; y < h; y += step) g.fillRect(0, y, w, step * 0.42);
      g.globalAlpha = 0.25;
      g.fillStyle = '#ffffff';
      for (let x = step * 0.7; x < w; x += step) g.fillRect(x, 0, 2, h);
      for (let y = step * 0.7; y < h; y += step) g.fillRect(0, y, w, 2);
      g.globalAlpha = 1;
      break;
    }
    case 'stripes': {
      g.fillStyle = trim;
      for (const v of [0.18, 0.26, 0.34]) g.fillRect(0, h * v, w, h * 0.04);
      break;
    }
    case 'fade': {
      const grad = g.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, base);
      grad.addColorStop(1, trim);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      break;
    }
    case 'panels': {
      g.fillStyle = trim;
      for (const u of [0.25, 0.75]) g.fillRect(w * (u - 0.07), 0, w * 0.14, h);
      g.fillRect(0, 0, w, h * 0.16);
      break;
    }
    default:
      break;
  }
  // Weave: speckle so flat colour reads as fabric.
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},0.035)`;
    g.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
}

// Jacket shell: around (u) from the front centre, up (v) from the hem.
function jacketTexture(design, base, trim) {
  return canvasTex(512, 256, (g, w, h) => {
    paintDesign(g, w, h, design, hex(base), hex(trim));
    // Hem band and storm flap.
    g.fillStyle = hex(trim);
    g.fillRect(0, h * 0.93, w, h * 0.07);
    // Centre zip (front centre is at both edges of the texture).
    g.fillStyle = '#0c0d0f';
    g.fillRect(0, 0, 5, h);
    g.fillRect(w - 5, 0, 5, h);
    // Chest pocket zip.
    g.save();
    g.translate(w * 0.06, h * 0.32);
    g.rotate(-0.5);
    g.fillRect(0, 0, 46, 4);
    g.restore();
    // Seams.
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 2;
    for (const v of [0.45, 0.7]) {
      g.beginPath();
      g.moveTo(0, h * v);
      g.lineTo(w, h * v);
      g.stroke();
    }
  });
}

// Pants: u around the leg, v up it. Cargo pockets sit on the outside of
// the thigh (both u = 0.25 and 0.75 so either leg gets one outside).
function pantsTexture(design, base, trim) {
  return canvasTex(256, 256, (g, w, h) => {
    paintDesign(g, w, h, design === 'cargo' ? 'solid' : design, hex(base), hex(trim));
    if (design === 'cargo') {
      for (const u of [0.25, 0.75]) {
        g.fillStyle = shade(base, 0.82);
        g.fillRect(w * (u - 0.08), h * 0.3, w * 0.16, h * 0.26);
        g.fillStyle = shade(base, 0.7);
        g.fillRect(w * (u - 0.085), h * 0.52, w * 0.17, h * 0.05);
      }
    }
    // A seam up the outside of each leg.
    g.fillStyle = 'rgba(0,0,0,0.2)';
    for (const u of [0.25, 0.75]) g.fillRect(w * u - 1, 0, 2, h);
  });
}

// Ski topsheet graphic along the ski (v runs tip to tail).
function topsheetTexture(design = 'chevron', color = '#ffc20e') {
  const c = hex(color);
  return canvasTex(64, 512, (g, w, h) => {
    g.fillStyle = '#111214';
    g.fillRect(0, 0, w, h);
    g.fillStyle = c;
    if (design === 'stripe') {
      g.fillRect(w * 0.38, 0, w * 0.24, h);
      g.fillStyle = '#f3f4f2';
      g.fillRect(w * 0.3, 0, w * 0.05, h);
      g.fillRect(w * 0.65, 0, w * 0.05, h);
    } else if (design === 'flames') {
      for (const end of [0, 1]) {
        for (let i = 0; i < 7; i++) {
          const x = (i + 0.5) * (w / 7);
          const len = 90 + ((i * 37) % 60);
          g.beginPath();
          const y0 = end ? h : 0;
          const dir = end ? -1 : 1;
          g.moveTo(x - 5, y0);
          g.quadraticCurveTo(x - 9, y0 + dir * len * 0.6, x + 2, y0 + dir * len);
          g.quadraticCurveTo(x + 4, y0 + dir * len * 0.5, x + 5, y0);
          g.fill();
        }
      }
    } else if (design === 'checker') {
      const sq = w / 4;
      for (let y = 0; y < h; y += sq) for (let x = 0; x < w; x += sq) if (((x + y) / sq) % 2 === 0) g.fillRect(x, y, sq, sq);
    } else if (design === 'wood') {
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#8a5a32');
      grad.addColorStop(0.5, '#b07a45');
      grad.addColorStop(1, '#7c4f2b');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(60,30,10,0.35)';
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.moveTo((i / 14) * w, 0);
        g.bezierCurveTo((i / 14) * w + 8, h * 0.3, (i / 14) * w - 8, h * 0.7, (i / 14) * w + 3, h);
        g.stroke();
      }
      g.fillStyle = c;
      g.fillRect(0, h * 0.46, w, h * 0.08);
    } else {
      // Chevrons toward the tip and tail, a block under foot.
      for (let i = 0; i < 6; i++) {
        for (const end of [0, 1]) {
          const y = end ? h - 30 - i * 26 : 30 + i * 26;
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w / 2, y + (end ? 14 : -14));
          g.lineTo(w, y);
          g.lineTo(w, y + 7);
          g.lineTo(w / 2, y + (end ? 21 : -7));
          g.lineTo(0, y + 7);
          g.fill();
        }
      }
      g.fillRect(0, h * 0.44, w, h * 0.12);
      g.fillStyle = '#111214';
      g.fillRect(w * 0.15, h * 0.47, w * 0.7, h * 0.06);
    }
  });
}

// Mirrored goggle lens with a bright sky reflection.
const LENSES = {
  sunset: ['#ffd04a', '#ff7a1a', '#a3226e', 0x3a1400],
  ice: ['#d9f4ff', '#4fb4ff', '#2340b8', 0x001a33],
  gold: ['#fff3a0', '#ffc21a', '#9a5a00', 0x2e1c00],
  smoke: ['#6c7480', '#2c3138', '#0d0f12', 0x000000],
  emerald: ['#c6ffb0', '#2fd17a', '#0b6a52', 0x00200e],
};
function lensTexture(type = 'sunset') {
  const [a, b, c] = LENSES[type] || LENSES.sunset;
  return canvasTex(128, 64, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, a);
    grad.addColorStop(0.45, b);
    grad.addColorStop(1, c);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(w * 0.35, h * 0.3, w * 0.28, h * 0.12, -0.2, 0, Math.PI * 2);
    g.fill();
  });
}

// Twin-tip ski: sidecut (wide tip and tail, narrow waist), camber underfoot,
// rocker rising into both ends.
function skiGeometry() {
  const L = 1.72;
  const T = 0.017;
  const waist = 0.088;
  const tip = 0.122;
  const tail = 0.116;
  const g = new THREE.BoxGeometry(1, T, L, 1, 1, lod(48, 10));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const u = z / (L / 2);
    const a = Math.abs(u);
    let w = waist + ((u > 0 ? tip : tail) - waist) * Math.min(1, a / 0.82) ** 2;
    if (a > 0.86) w *= Math.sqrt(Math.max(0, 1 - ((a - 0.86) / 0.14) ** 2)) * 0.85 + 0.15;
    p.setX(i, Math.sign(p.getX(i)) * w * 0.5);
    let y = p.getY(i) + 0.005 * (1 - u * u);
    if (a > 0.7) y += ((a - 0.7) / 0.3) ** 2 * (u > 0 ? 0.075 : 0.06);
    p.setY(i, y);
  }
  g.computeVertexNormals();
  return g;
}

function lathe(profile, segs = 14) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}

// Soft fabric folds: a few crossing waves around and up the garment, so a
// sleeve or a pant leg reads as cloth rather than a pipe.
function folds(a, y, s) {
  return (
    0.55 * Math.sin(a * 3 + y * 26 + s) * Math.sin(y * 43 - a * 2 + s * 1.7) +
    0.3 * Math.sin(a * 5 - y * 19 + s * 2.3) +
    0.15 * Math.sin(a * 9 + y * 61 + s * 0.6)
  );
}

// A garment piece: a smooth lathe through the profile rings, each ring
// squashed to an oval (sx, sz by height) and rippled with folds.
//   profile  [radius, y] control points, smoothed through a spline
//   wrinkle  fold depth as a fraction of the radius
// Detail level for the geometry being built: 1 for the player, lower for
// the crowd figures baked from the same model (see bakeSkier).
let LOD = 1;
const lod = (n, min = 4) => Math.max(min, Math.round(n * LOD));
const sphere = (r, w = 16, h = 12, ...rest) => new THREE.SphereGeometry(r, lod(w, 6), lod(h, 4), ...rest);
const cyl = (rt, rb, h, radial = 12, hs = 1, ...rest) => new THREE.CylinderGeometry(rt, rb, h, lod(radial, 5), hs, ...rest);
const torus = (r, t, rs = 8, ts = 12, arc) => new THREE.TorusGeometry(r, t, lod(rs, 3), lod(ts, 5), arc);

function garment(profile, { segs = 22, rings = 28, sx = 1, sz = 1, wrinkle = 0, seed = 1 } = {}) {
  segs = lod(segs, 8);
  rings = lod(rings, 6);
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const g = new THREE.LatheGeometry(curve.getPoints(rings), segs);
  const p = g.attributes.position;
  const fx = typeof sx === 'function' ? sx : () => sx;
  const fz = typeof sz === 'function' ? sz : () => sz;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + wrinkle * folds(Math.atan2(x, z), y, seed);
    p.setXYZ(i, x * fx(y) * k, y, z * fz(y) * k);
  }
  g.computeVertexNormals();
  return g;
}

// A rounded box (soft corners), for boots and gloves.
function softBox(w, h, d, r = 0.02, seg = 3) {
  // Far-off crowd figures: a plain box reads the same.
  if (LOD < 0.5) return new THREE.BoxGeometry(w, h, d);
  seg = Math.max(1, Math.round(seg * LOD));
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 4);
  const p = g.attributes.position;
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const hd = d / 2 - r;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(THREE.MathUtils.clamp(v.x, -hw, hw), THREE.MathUtils.clamp(v.y, -hh, hh), THREE.MathUtils.clamp(v.z, -hd, hd));
    v.sub(c);
    if (v.lengthSq() > 1e-12) v.setLength(r);
    v.add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// A band of a sphere: phi around (0 = +x, PI/2 = +z, the front), theta down
// from the top. Used for the spherical goggle lens and its frame.
function sphereBand(r, phi0, phiLen, th0, thLen, w = 32, h = 8) {
  return new THREE.SphereGeometry(r, lod(w, 8), lod(h, 3), phi0, phiLen, th0, thLen);
}

// Joints are bones, so the skinned garments (pant legs, sleeves, the
// jacket) bend smoothly with them.
function joint(parent, x, y, z) {
  const j = new THREE.Bone();
  j.position.set(x, y, z);
  parent.add(j);
  return j;
}

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent?.add(m);
  return m;
}

// How baggy the kit is: pants and jacket radius, and how long the jacket hangs.
const FITS = {
  slim: { pants: 0.86, jacket: 0.92, hem: -0.07 },
  regular: { pants: 1.06, jacket: 1.03, hem: 0 },
  baggy: { pants: 1.26, jacket: 1.12, hem: 0.07 },
  xxl: { pants: 1.48, jacket: 1.25, hem: 0.16 },
};

// A garment skinned to two bones: built in bone a's frame at the rest pose,
// with each vertex's weight toward bone b from w(x, y, z) (0 = all a).
// Turned into a SkinnedMesh once the whole rig exists (bindSkins).
function skin(list, geo, mat, a, b, w) {
  list.push({ geo, mat, frame: a, bones: [a, b], w: (x, y, z) => { const k = THREE.MathUtils.clamp(w(x, y, z), 0, 1); return [1 - k, k]; } });
}
// The same, across up to four bones: w(x, y, z) returns a weight per bone
// (normalised here). Built in `frame`'s space at the rest pose.
function skinN(list, geo, mat, frame, bones, w) {
  list.push({ geo, mat, frame, bones, w });
}
function bindSkins(root, list) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  for (const { geo, mat, frame, bones, w } of list) {
    const p = geo.attributes.position;
    const idx = new Uint16Array(p.count * 4);
    const wt = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const ws = w(p.getX(i), p.getY(i), p.getZ(i));
      let sum = 0;
      for (let j = 0; j < bones.length; j++) sum += Math.max(0, ws[j] || 0);
      for (let j = 0; j < bones.length; j++) {
        idx[i * 4 + j] = j;
        wt[i * 4 + j] = sum > 0 ? Math.max(0, ws[j] || 0) / sum : j === 0 ? 1 : 0;
      }
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
    // Into the root's frame at the rest pose.
    geo.applyMatrix4(m.multiplyMatrices(rootInv, frame.matrixWorld));
    const sm = new THREE.SkinnedMesh(geo, mat);
    sm.castShadow = true;
    sm.frustumCulled = false;
    root.add(sm);
    sm.updateMatrixWorld(true);
    sm.bind(new THREE.Skeleton(bones));
  }
}
const smoothstep = THREE.MathUtils.smoothstep;
const gauss = (d, w) => Math.exp(-(d / w) * (d / w));

// --- The face. A sphere pushed into a head: narrower jaw, a chin, cheek
// bones, a nose running down from under the goggles, and lips. Head frame:
// y up from the base of the skull, +z forward. Only the lower face shows
// below the goggles, so that's where the detail goes.
const HEAD_C = new THREE.Vector3(0, 0.1, 0.012);
function headPoint(ux, uy, uz, beard = 0, out = new THREE.Vector3()) {
  let x = ux * 0.088;
  let y = uy * 0.11;
  let z = uz * 0.1;
  // Jaw narrows toward the chin; the back of the skull tucks into the neck.
  x *= 1 - 0.24 * smoothstep(-uy, 0.15, 0.95);
  if (uz < 0) z *= 1 - 0.28 * smoothstep(-uy, 0.2, 1);
  // The face is flatter than a ball across the front.
  if (uz > 0) z *= 1 - 0.1 * smoothstep(uz, 0.6, 1) * smoothstep(uy, -0.7, -0.1);
  const Y = HEAD_C.y + y;
  const ax = Math.abs(x);
  const front = smoothstep(uz, 0.35, 0.85);
  let dz = 0;
  // Nose: a ridge from the bridge (under the lens) down to a rounded tip,
  // with the nostril wings either side of it.
  const ridge = Y > 0.08 ? 1 - smoothstep(Y, 0.08, 0.15) : smoothstep(Y, 0.062, 0.08);
  dz += 0.027 * ridge * gauss(x, 0.0085 + 0.007 * (1 - smoothstep(Y, 0.07, 0.12)));
  dz += 0.009 * gauss(ax - 0.014, 0.007) * gauss(Y - 0.071, 0.0075);
  // Mouth: upper and lower lip, the line between them, and the muzzle
  // standing a little proud of the cheeks.
  const mw = Math.exp(-Math.pow(x / 0.024, 4));
  dz += mw * (0.0055 * gauss(Y - 0.05, 0.0065) + 0.0065 * gauss(Y - 0.037, 0.0068) - 0.0045 * gauss(Y - 0.0442, 0.0017));
  dz += 0.008 * gauss(Y - 0.048, 0.022) * gauss(x, 0.034);
  // Chin.
  dz += 0.011 * gauss(Y - 0.012, 0.014) * gauss(x, 0.024);
  let dr = 0.008 * gauss(ax - 0.052, 0.018) * gauss(Y - 0.095, 0.017); // cheekbones
  // Jaw angle under the ears.
  dr += 0.006 * gauss(ax - 0.07, 0.02) * gauss(Y - 0.02, 0.02) * smoothstep(uz, -0.6, 0.2);
  // A beard sits proud of the jaw and chin, clear of the lips.
  if (beard) dr += 0.0075 * beard * beardMask(x, Y, uz);
  z += dz * front;
  return out.set(x + ux * dr, y + uy * dr, z + uz * dr).add(HEAD_C);
}
// Where facial hair grows: jaw, chin and upper lip, not the lips or cheeks.
function beardMask(x, Y, uz) {
  const lips = Math.exp(-Math.pow(x / 0.026, 4)) * gauss(Y - 0.043, 0.012);
  const jaw = (1 - smoothstep(Y, 0.05, 0.095)) * smoothstep(uz, -0.55, 0.0);
  const lip = gauss(Y - 0.058, 0.006) * gauss(x, 0.025);
  return Math.min(1, Math.max(0, jaw * (1 - smoothstep(Math.abs(x), 0.03, 0.05) * smoothstep(Y, 0.05, 0.08)) + lip) * (1 - lips));
}
function headGeometry({ face = 'stubble', hairColor = '#3b2a1e', hair = 'short' } = {}) {
  // Crowd figures are a few pixels tall: a coarse head shows the same.
  const g = LOD < 0.5 ? new THREE.SphereGeometry(1, 10, 8) : new THREE.SphereGeometry(1, lod(72, 10), lod(54, 8));
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const beard = face === 'beard' ? 1 : 0;
  const hc = new THREE.Color(hairColor);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const ux = p.getX(i);
    const uy = p.getY(i);
    const uz = p.getZ(i);
    headPoint(ux, uy, uz, beard, v);
    p.setXYZ(i, v.x, v.y, v.z);
    const x = v.x;
    const Y = v.y;
    // Colour on top of the skin tone: rosy cold cheeks and nose tip, lips,
    // the mouth line, then hair (stubble, beard, the hairline at the nape).
    c.setRGB(1, 1, 1);
    const cheek = gauss(Math.abs(x) - 0.048, 0.02) * gauss(Y - 0.075, 0.02) * smoothstep(uz, 0.2, 0.7);
    const tip = gauss(x, 0.012) * gauss(Y - 0.08, 0.01) * smoothstep(uz, 0.5, 0.9);
    c.lerp(new THREE.Color(1, 0.78, 0.74), Math.min(1, 0.55 * cheek + 0.5 * tip));
    const lips = Math.exp(-Math.pow(x / 0.023, 4)) * (gauss(Y - 0.05, 0.0055) + gauss(Y - 0.037, 0.006)) * smoothstep(uz, 0.5, 0.9);
    c.lerp(new THREE.Color(0.8, 0.52, 0.5), Math.min(1, lips));
    c.lerp(new THREE.Color(0.32, 0.18, 0.17), gauss(Y - 0.0442, 0.0016) * Math.exp(-Math.pow(x / 0.022, 4)) * smoothstep(uz, 0.5, 0.9));
    const bm = beardMask(x, Y, uz);
    if (face === 'stubble') c.lerp(hc.clone().lerp(new THREE.Color(0.45, 0.4, 0.38), 0.35), 0.42 * bm);
    if (face === 'beard') c.lerp(hc, Math.min(1, 1.4 * bm));
    // Hair at the back and sides under the helmet, down to the nape.
    const nape = smoothstep(Y, 0.02, 0.06) * smoothstep(-uz, -0.35, 0.1);
    if (hair !== 'none') c.lerp(hc, nape);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Locks of hair flicking out from under the back and sides of the helmet.
function hairFlow() {
  // One swept mass round the back of the head from ear to ear: tucked under
  // the helmet rim, falling to the collar and flicking out, with strand
  // grooves and a ragged hem of locks.
  const prof = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    prof.push(new THREE.Vector2(0.093 + 0.022 * t * t, 0.105 - 0.075 * t));
  }
  const g = new THREE.LatheGeometry(prof, lod(56, 10), Math.PI - 1.95, 3.9);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const t = (0.105 - y) / 0.075;
    const phi = Math.atan2(x, z);
    const locks = 0.5 + 0.3 * Math.sin(phi * 11) + 0.2 * Math.sin(phi * 23 + 1.3);
    const side = 1 - 0.55 * smoothstep(Math.abs(Math.abs(phi) - Math.PI), 1.2, 1.95); // shorter by the ears
    const drop = 0.028 * locks * side * t * t;
    const groove = 1 + 0.05 * Math.sin(phi * 47) * t + 0.35 * t * t * locks * side * 0.3;
    p.setXYZ(i, x * groove, y - drop, z * groove);
  }
  g.translate(0, 0, 0.004);
  g.computeVertexNormals();
  return g;
}

// --- Fabric weave as a normal map: soft crinkles at two scales, so lit
// cloth breaks up the way real shell fabric does. Shared by every rider.
const NORMALS = {};
function fabricNormal(kind = 'shell') {
  if (NORMALS[kind]) return NORMALS[kind];
  const N = 256;
  const h = new Float32Array(N * N);
  let seed = kind === 'shell' ? 7 : 19;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Tileable value noise from a few random sine waves per octave.
  const waves = [];
  for (let o = 0; o < 4; o++) {
    for (let k = 0; k < 5; k++) {
      waves.push({ fx: Math.round((1 + rnd() * 3) * 2 ** o), fy: Math.round((1 + rnd() * 3) * 2 ** o) * (kind === 'shell' ? 1 : 2), ph: rnd() * 6.28, amp: 1 / 2 ** (o * 0.8) });
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = (i / N) * 2 * Math.PI;
      const v = (j / N) * 2 * Math.PI;
      let s = 0;
      for (const w of waves) s += w.amp * Math.sin(w.fx * u + w.fy * v + w.ph);
      // Twill on the pants: a fine diagonal rib.
      if (kind === 'twill') s += 0.18 * Math.sin((i + j) * 0.9);
      else s += 0.08 * (Math.sin(i * 1.6) + Math.sin(j * 1.6)); // ripstop grid
      h[j * N + i] = s;
    }
  }
  const tex = canvasTex(N, N, (g) => {
    const img = g.createImageData(N, N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const dx = h[j * N + ((i + 1) % N)] - h[j * N + ((i + N - 1) % N)];
        const dy = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i];
        const n = new THREE.Vector3(-dx * 0.35, -dy * 0.35, 1).normalize();
        const o = (j * N + i) * 4;
        img.data[o] = (n.x * 0.5 + 0.5) * 255;
        img.data[o + 1] = (n.y * 0.5 + 0.5) * 255;
        img.data[o + 2] = (n.z * 0.5 + 0.5) * 255;
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, false);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  NORMALS[kind] = tex;
  return tex;
}

// --- Boot lower shell: the side profile of a freeride boot (low toe box,
// instep rising to a high heel cup) extruded with soft edges, then narrowed
// at the toe. Foot frame: +z forward, y up from the ski.
function bootShellGeometry() {
  if (LOD < 0.5) return new THREE.BoxGeometry(0.11, 0.15, 0.31).translate(0, 0.12, 0.03);
  const s = new THREE.Shape();
  s.moveTo(-0.118, 0.045);
  s.lineTo(0.15, 0.045);
  s.quadraticCurveTo(0.19, 0.047, 0.188, 0.075);
  s.quadraticCurveTo(0.183, 0.104, 0.14, 0.112);
  s.quadraticCurveTo(0.085, 0.122, 0.05, 0.16);
  s.lineTo(0.03, 0.2);
  s.lineTo(-0.06, 0.215);
  s.quadraticCurveTo(-0.118, 0.21, -0.124, 0.16);
  s.quadraticCurveTo(-0.13, 0.08, -0.118, 0.045);
  const depth = 0.082;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: lod(4, 1), curveSegments: lod(10, 3) });
  g.rotateY(-Math.PI / 2).translate(depth / 2, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const k = 1 - 0.3 * smoothstep(z, 0.06, 0.2) - 0.08 * smoothstep(-z, 0.06, 0.13);
    p.setX(i, p.getX(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

// --- A gloved fist round the pole grip, in the grip's frame (the pole runs
// down -y). Four padded fingers wrap the grip, stacked index to little
// finger, the back of the hand faces out (+x for side 1), and the thumb
// folds over the front.
function fistGeometry(side) {
  if (LOD < 0.5) return new THREE.BoxGeometry(0.07, 0.1, 0.07).translate(0.012 * side, 0.016, 0);
  const parts = [];
  const fingers = [[0.05, 0.0128], [0.027, 0.0128], [0.004, 0.0122], [-0.018, 0.011]];
  for (const [y, t] of fingers) {
    const R = 0.019 + t;
    parts.push(torus(R, t, 8, 18, Math.PI * 1.65).rotateZ(Math.PI * 0.18).rotateX(Math.PI / 2).translate(0, y, 0));
  }
  // Back of the hand, with a padded knuckle guard.
  parts.push(softBox(0.03, 0.092, 0.07, 0.013, 2).translate(0.03, 0.016, -0.002));
  parts.push(softBox(0.016, 0.084, 0.05, 0.007, 1).translate(0.046, 0.018, 0.006));
  // Thumb over the front of the grip.
  parts.push(new THREE.CapsuleGeometry(0.0125, 0.034, lod(4, 2), lod(10, 5)).rotateZ(1.25).rotateY(-0.5).translate(0.004, 0.066, 0.022));
  const g = mergeGeometries(parts.map((q) => q.toNonIndexed()));
  if (side < 0) {
    // Mirrored for the left hand, with the triangles turned back the right way out.
    g.scale(-1, 1, 1);
    const q = g.attributes.position.array;
    for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]];
  }
  g.computeVertexNormals();
  return g;
}

export function createSkierModel({ look = {}, envMap = null, detail = 1 } = {}) {
  LOD = detail;
  const L = { ...LOOK_DEFAULT, ...look };
  const { jacket, trim, pants, helmet } = L;
  const fit = FITS[L.fit] || FITS.regular;
  const pf = fit.pants;
  const jf = fit.jacket;
  const env = envMap ? { envMap, envMapIntensity: 0.5 } : {};
  const M = {
    jacket: new THREE.MeshPhysicalMaterial({
      map: jacketTexture(L.jacketDesign, jacket, trim),
      roughness: 0.62,
      sheen: 0.6,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xffffff),
      normalMap: fabricNormal('shell'),
      normalScale: new THREE.Vector2(0.55, 0.55),
      side: THREE.DoubleSide,
      ...env,
    }),
    sleeve: new THREE.MeshPhysicalMaterial({ map: canvasTex(256, 256, (g, w, h) => paintDesign(g, w, h, L.jacketDesign === 'panels' || L.jacketDesign === 'colorblock' || L.jacketDesign === 'stripes' ? 'solid' : L.jacketDesign, hex(jacket), hex(trim))), roughness: 0.62, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), normalMap: fabricNormal('shell'), normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide, ...env }),
    trim: new THREE.MeshStandardMaterial({ color: trim, roughness: 0.7 }),
    // Knit face mask / neck gaiter: matte, slightly fuzzy.
    gaiter: new THREE.MeshPhysicalMaterial({ color: L.gaiter || trim, roughness: 0.95, sheen: 1, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x3a3d42) }),
    pants: new THREE.MeshPhysicalMaterial({ map: pantsTexture(L.pantsDesign, pants, trim), roughness: 0.85, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x8899aa), normalMap: fabricNormal('twill'), normalScale: new THREE.Vector2(0.6, 0.6), side: THREE.DoubleSide }),
    bootShell: new THREE.MeshStandardMaterial({ color: L.boot, roughness: 0.32, metalness: 0.05, ...env }),
    bootDark: new THREE.MeshStandardMaterial({ color: 0x1c1f23, roughness: 0.45 }),
    buckle: new THREE.MeshStandardMaterial({ color: 0xc0c6cc, roughness: 0.25, metalness: 0.9, ...env }),
    skiBase: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.3 }),
    skiEdge: new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.25, metalness: 0.9, ...env }),
    skiTop: new THREE.MeshStandardMaterial({ map: topsheetTexture(L.skiDesign, L.skiColor), roughness: 0.25, metalness: 0.05, ...env }),
    binding: new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.35, metalness: 0.5 }),
    bindingHi: new THREE.MeshStandardMaterial({ color: L.skiColor, roughness: 0.4 }),
    helmet: new THREE.MeshStandardMaterial({ color: helmet, roughness: 0.28, metalness: 0.05, ...env }),
    lens: new THREE.MeshStandardMaterial({ map: lensTexture(L.lens), roughness: 0.08, metalness: 0.55, emissive: (LENSES[L.lens] || LENSES.sunset)[3], side: THREE.DoubleSide, ...(envMap ? { envMap, envMapIntensity: 1.2 } : {}) }),
    frame: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.5, side: THREE.DoubleSide }),
    strap: new THREE.MeshStandardMaterial({ color: jacket, roughness: 0.7, side: THREE.DoubleSide }),
    glove: new THREE.MeshPhysicalMaterial({ color: 0x17191c, roughness: 0.68, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x56606c), normalMap: fabricNormal('twill'), normalScale: new THREE.Vector2(0.5, 0.5) }),
    gloveCuff: new THREE.MeshStandardMaterial({ color: 0x232629, roughness: 0.55 }),
    pole: new THREE.MeshStandardMaterial({ color: 0xc9d1d9, roughness: 0.25, metalness: 0.85, ...env }),
    // Skin: the tone times per-vertex colour (lips, cold cheeks, stubble),
    // with a warm sheen standing in for light under the skin.
    skin: new THREE.MeshPhysicalMaterial({ color: L.skin, vertexColors: true, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xff7a5c), clearcoat: 0.08, clearcoatRoughness: 0.6 }),
    hair: new THREE.MeshPhysicalMaterial({ color: L.hairColor, roughness: 0.75, side: THREE.DoubleSide, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(L.hairColor).lerp(new THREE.Color(0xffffff), 0.35) }),
  };

  const root = new THREE.Group(); // feet on the snow
  root.name = 'player-skier';
  const skins = [];

  // --- Feet: ski, binding and boot shell stay flat; the boot cuff and leg
  // hang off the ankle above.
  const skiGeo = skiGeometry();
  const skiMats = [M.skiEdge, M.skiEdge, M.skiTop, M.skiBase, M.skiEdge, M.skiEdge];
  const legs = [];
  // The hips come first so the pant legs can be skinned to them: bound with
  // the legs hanging straight down and the hips right on top of them.
  const hips = joint(root, 0, ANKLE_Y + SHIN + THIGH, 0);
  // Pants stack over the boot: the baggier the fit, the lower the hem sits.
  const hemY = pf > 1.3 ? -0.075 : pf > 1.1 ? -0.055 : pf > 0.95 ? -0.03 : 0.03;
  for (const side of [-1, 1]) {
    const foot = joint(root, side * STANCE, 0, 0);
    const ski = mesh(skiGeo, skiMats, foot, 0, 0.012, 0.04);
    // Binding: plate, toe piece, heel piece with its accent, tucked brakes.
    mesh(softBox(0.072, 0.02, 0.5, 0.006, 1), M.binding, ski, 0, 0.018, -0.02);
    mesh(softBox(0.082, 0.05, 0.09, 0.015, 2), M.binding, ski, 0, 0.045, 0.18);
    mesh(softBox(0.086, 0.072, 0.115, 0.018, 2), M.binding, ski, 0, 0.056, -0.215);
    mesh(new THREE.BoxGeometry(0.03, 0.012, 0.11), M.bindingHi, ski, 0, 0.094, -0.215);
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.008, 0.008, 0.12), M.binding, ski, s * 0.05, 0.03, -0.13);
    // Boot: a dark rubber sole with toe and heel lugs under a rounded shell.
    mesh(softBox(0.108, 0.035, 0.315, 0.01, 2), M.bootDark, foot, 0, 0.055, 0.03);
    mesh(bootShellGeometry(), M.bootShell, foot, 0, 0, 0.035);
    mesh(softBox(0.06, 0.03, 0.06, 0.012, 2), M.bootDark, foot, 0, 0.06, 0.185); // toe lug
    // Instep buckles across the top of the foot.
    for (const z of [0.07, 0.13]) mesh(softBox(0.1, 0.012, 0.022, 0.005, 1), M.buckle, foot, 0, 0.148, z);

    const ankle = joint(foot, 0, ANKLE_Y, 0);
    // Cuff (oval, a touch taller at the back) and the tongue up the front.
    mesh(cyl(0.07, 0.078, 0.25, 18).scale(1, 1, 1.18).translate(0, 0.055, -0.005), M.bootShell, ankle);
    mesh(softBox(0.07, 0.22, 0.03, 0.012, 2), M.bootDark, ankle, 0, 0.07, 0.085);
    for (const y of [0.0, 0.09]) mesh(softBox(0.06, 0.014, 0.022, 0.005, 1), M.buckle, ankle, side * 0.03, y, 0.08);
    mesh(cyl(0.083, 0.083, 0.035, 18, 1, true).scale(1, 1, 1.18), M.bindingHi, ankle, 0, 0.17, -0.005); // power strap
    // Hinge rivets where the cuff pivots on the shell, and the spoiler up the back.
    for (const s of [-1, 1]) mesh(cyl(0.014, 0.014, 0.008, 10).rotateZ(Math.PI / 2), M.buckle, ankle, s * 0.074, 0.0, -0.01);
    mesh(softBox(0.08, 0.14, 0.02, 0.008, 1), M.bootDark, ankle, 0, 0.1, -0.098);

    const knee = joint(ankle, 0, SHIN, 0);
    // One pant leg from the stacked hem over the boot to the seat, skinned
    // to the shin, thigh and hips: it bends smoothly at the knee, and the
    // top stays sewn to the seat when the knee comes up to the chest.
    // Loose at the hem, roomier over the knee, filling out up the thigh.
    const tp = Math.sqrt(pf);
    const top = SHIN + THIGH;
    skinN(
      skins,
      garment(
        [
          [0.118 * pf, hemY], [0.124 * pf, hemY + 0.03], [0.112 * pf, hemY + 0.065], [0.12 * pf, hemY + 0.1], [0.108 * pf, 0.13],
          [0.103 * pf, 0.26], [0.099 * pf, 0.38], [0.104 * pf, SHIN - 0.02], [0.106 * pf, SHIN + 0.06], [0.114 * pf, SHIN + 0.2],
          [0.128 * tp, SHIN + 0.35], [0.134 * tp, SHIN + THIGH - 0.01], [0.12 * tp, SHIN + THIGH + 0.07],
        ],
        { sz: 1.05, rings: 44, wrinkle: 0.04, seed: side * 3 + 1 },
      ),
      M.pants,
      ankle,
      [ankle, knee, hips],
      (x, y) => {
        const k = smoothstep(y, SHIN - 0.09, SHIN + 0.09);
        const h = 0.9 * smoothstep(y, top - 0.17, top + 0.06);
        return [1 - k, k * (1 - h), k * h];
      },
    );
    // A pad of fabric over the kneecap keeps the knee round when it bends hard.
    if (LOD >= 0.5) mesh(sphere(0.088 * pf, 16, 12).scale(1, 0.9, 0.9), M.pants, knee, 0, 0.0, 0.03 * pf);
    legs.push({ foot, ski, ankle, knee, side });
  }

  // --- Torso from the hips, with the head and arms.
  // Seat of the pants, a little wider than deep.
  const sp = Math.sqrt(pf);
  mesh(garment([[0.0, -0.13], [0.12 * sp, -0.115], [0.16 * sp, -0.05], [0.162 * sp, 0.03], [0.14 * sp, 0.1], [0.0, 0.12]], { sx: 1.1, sz: 0.8, rings: 16 }), M.pants, hips);
  const spine = joint(hips, 0, 0.04, 0);
  // Jacket shell: a long, boxy cut that hangs over the seat with a slight
  // flare at the hem, broad dropped shoulders, chest a little forward.
  const hem = -0.25 - fit.hem;
  const shoulderW = (y) => 1 + 0.14 * THREE.MathUtils.smoothstep(y, 0.05, 0.42) - 0.12 * THREE.MathUtils.smoothstep(y, 0.47, 0.56);
  const depth = (y) => 0.74 + 0.12 * (1 - THREE.MathUtils.smoothstep(y, 0.0, 0.2));
  // Skinned to the hips and the spine: the hem hangs from the hips while
  // the chest leans and twists with the spine, creasing at the waist. The
  // bottom of the jacket also hangs from a hem bone that swings with the
  // airflow and with whatever throws the body about (secondary motion).
  const hemBone = joint(hips, 0, -0.04, 0);
  skinN(
    skins,
    garment(
      [[0.222 * jf, hem], [0.226 * jf, hem + 0.035], [0.214 * jf, hem + 0.09], [0.208 * jf, -0.04], [0.204 * jf, 0.1], [0.21 * jf, 0.24], [0.215 * jf, 0.36], [0.208 * jf, 0.45], [0.17 * jf, 0.515], [0.11, 0.55], [0.085, 0.56]],
      { segs: 28, rings: 40, sx: shoulderW, sz: depth, wrinkle: 0.025, seed: 9 },
    ).translate(0, 0.04, 0),
    M.jacket,
    hips,
    [hips, spine, hemBone],
    (x, y) => {
      const k = smoothstep(y, -0.06, 0.2);
      const h = 1 - smoothstep(y, hem + 0.02, -0.07);
      return [(1 - k) * (1 - h), k, (1 - k) * h];
    },
  );
  // Funnel collar: zipped right up under a pulled-up mask, folded down to
  // the chin when the mask is round the neck so the face shows.
  const maskUp = L.mask === 'up';
  mesh(
    garment(maskUp ? [[0.1, -0.02], [0.098, 0.05], [0.104, 0.11], [0.108, 0.12]] : [[0.1, -0.02], [0.099, 0.02], [0.102, 0.04], [0.104, 0.048]], { sz: 1.02, rings: 8, segs: 20, wrinkle: 0.02, seed: 5 }),
    M.sleeve,
    spine,
    0,
    TORSO - 0.01,
    0.01,
  );
  // Hood down: bunched on the shoulders behind the collar.
  // It hinges at the collar and bounces a little (secondary motion).
  const hoodSway = new THREE.Group();
  hoodSway.position.set(0, TORSO + 0.005, -0.04);
  spine.add(hoodSway);
  if (L.hood !== 'up') {
    mesh(torus(0.1, 0.045, 10, 18, Math.PI * 1.1).rotateX(Math.PI / 2 + 0.35).rotateY(Math.PI - 0.15 * Math.PI), M.sleeve, hoodSway, 0, 0, 0);
    mesh(sphere(0.1, 16, 10).scale(1.25, 0.55, 0.6), M.sleeve, hoodSway, 0, -0.035, -0.08);
  }
  // Backpack: a slim park pack riding high on the back, with shoulder
  // straps over the jacket and a sternum strap.
  const packSway = new THREE.Group();
  if (L.pack === 'pack') {
    const packM = new THREE.MeshPhysicalMaterial({ color: 0x23272c, roughness: 0.8, sheen: 0.5, sheenColor: new THREE.Color(0x667788) });
    // The bag hangs from the top of the shoulder straps and shifts a little.
    packSway.position.set(0, 0.46, -0.2);
    spine.add(packSway);
    mesh(softBox(0.3, 0.42, 0.13, 0.05, 3), packM, packSway, 0, 0.27 - 0.46, -0.015);
    mesh(softBox(0.24, 0.16, 0.05, 0.02, 2), packM, packSway, 0, 0.17 - 0.46, -0.09); // front pocket
    mesh(new THREE.BoxGeometry(0.2, 0.012, 0.02), M.trim, packSway, 0, 0.255 - 0.46, -0.116); // pocket zip
    for (const s of [-1, 1]) {
      // Over the shoulder and down the chest.
      mesh(torus(0.17, 0.016, 6, 14, Math.PI * 0.95).scale(0.6, 1, 1).rotateY(Math.PI / 2).rotateX(-0.15), packM, spine, s * 0.105, 0.33, -0.01);
      mesh(softBox(0.05, 0.22, 0.02, 0.008, 1), packM, spine, s * 0.1, 0.27, 0.168);
    }
    mesh(new THREE.BoxGeometry(0.2, 0.025, 0.02), M.trim, spine, 0, 0.32, 0.178);
  }
  const neck = joint(spine, 0, TORSO + 0.03, 0.01);
  const head = new THREE.Group();
  neck.add(head);
  mesh(headGeometry({ face: L.face, hair: L.hair, hairColor: L.hairColor }), M.skin, head);
  if (L.hair === 'flow') mesh(hairFlow(), M.hair, head);
  if (maskUp) {
    // Face mask pulled up over the nose to the goggles.
    mesh(garment([[0.098, -0.03], [0.1, 0.02], [0.104, 0.07], [0.095, 0.1], [0.07, 0.12]], { sz: 1.08, rings: 12, segs: 20, wrinkle: 0.03, seed: 4 }), M.gaiter, head, 0, 0, 0.012);
  } else {
    // Neck gaiter pushed down: a bunched knit tube round the neck, above the collar.
    mesh(garment([[0.074, -0.06], [0.082, -0.036], [0.08, -0.014], [0.071, 0.004], [0.058, 0.013]], { sz: 1.05, rings: 12, segs: 22, wrinkle: 0.09, seed: 4 }), M.gaiter, head, 0, 0, -0.004);
  }
  // Helmet: low-profile shell dropping over the ears, with a small brim.
  mesh(sphere(0.138, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1.0, 0.94, 1.12), M.helmet, head, 0, 0.12, -0.008);
  for (const s of [-1, 1]) mesh(sphere(0.06, 14, 10).scale(0.42, 1, 1.05), M.helmet, head, s * 0.128, 0.09, -0.015);
  mesh(cyl(0.152, 0.155, 0.014, 28, 1, false, -0.85, 1.7).scale(1, 1, 1.12), M.helmet, head, 0, 0.185, -0.008);
  // Vent slots across the crown, and the chin strap from ear to ear under the jaw.
  if (LOD >= 0.5) {
    for (const vx of [-0.05, 0, 0.05]) {
      const vent = mesh(softBox(0.016, 0.01, 0.07, 0.004, 1), M.frame, head, vx, 0.2 + (vx ? -0.012 : 0), 0.0);
      vent.rotation.set(-0.15, 0, -vx * 4);
    }
    const strapPts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = -Math.PI / 2 + t * Math.PI; // side to side round the front
      const ux = Math.sin(a) * 0.95;
      const uy = -0.35 - 0.55 * Math.cos(a) ** 2;
      const uz = 0.12 + 0.3 * Math.cos(a) ** 2;
      const n = Math.hypot(ux, uy, uz);
      const q = headPoint(ux / n, uy / n, uz / n, L.face === 'beard' ? 1 : 0);
      strapPts.push(q.sub(HEAD_C).multiplyScalar(1.07).add(HEAD_C));
    }
    strapPts.unshift(new THREE.Vector3(-0.118, 0.07, -0.015));
    strapPts.push(new THREE.Vector3(0.118, 0.07, -0.015));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strapPts), lod(40, 8), 0.0045, 5), M.frame, head);
  }
  // Big frameless spherical goggles, wider than the face, strap round the helmet.
  const gy = 0.125;
  mesh(sphereBand(0.148, Math.PI / 2 - 1.2, 2.4, Math.PI / 2 - 0.33, 0.66).scale(1.05, 1, 1.16), M.frame, head, 0, gy, 0.0);
  mesh(sphereBand(0.152, Math.PI / 2 - 1.12, 2.24, Math.PI / 2 - 0.29, 0.58).scale(1.05, 1, 1.16), M.lens, head, 0, gy, 0.0);
  mesh(cyl(0.145, 0.145, 0.042, 28, 1, true, 1.2, Math.PI * 2 - 2.4).scale(1.02, 1, 1.12), M.strap, head, 0, gy + 0.008, -0.008);
  // Hood up, over the helmet: open at the face.
  if (L.hood === 'up') {
    mesh(
      sphere(0.168, 28, 16, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.78).scale(1.04, 1.02, 1.1),
      M.sleeve,
      head,
      0,
      0.115,
      -0.012,
    );
    mesh(garment([[0.15, -0.08], [0.16, 0.0], [0.16, 0.06]], { sx: 1.1, sz: 1.05, rings: 6, segs: 22, wrinkle: 0.05, seed: 7 }), M.sleeve, head, 0, 0.0, -0.03);
  }

  // --- Arms: shoulder -> upper arm -> elbow -> forearm -> hand.
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(spine, side * 0.2, TORSO - 0.1, -0.005);
    mesh(sphere(0.088 * jf, 18, 12), M.sleeve, shoulder);
    const elbow = joint(shoulder, 0, -UPPER_ARM, 0);
    // One sleeve from the shoulder to a roomy cuff over the glove, skinned
    // to the upper arm and forearm so it bends at the elbow.
    const U = UPPER_ARM;
    skinN(
      skins,
      garment(
        [
          [0.072 * jf, -U - FOREARM + 0.005], [0.074 * jf, -U - FOREARM + 0.03], [0.064 * jf, -U - FOREARM + 0.08], [0.068 * jf, -U - 0.08],
          [0.072 * jf, -U], [0.076 * jf, -U + 0.07], [0.082 * jf, -0.08], [0.085 * jf, 0.0], [0.07 * jf, 0.05],
        ],
        { wrinkle: 0.05, seed: side * 2 + 11, segs: 18, rings: 30 },
      ),
      M.sleeve,
      shoulder,
      [shoulder, elbow, spine],
      // The cap of the sleeve stays partly with the chest, so the armpit
      // stretches like cloth when the arm swings up instead of opening.
      (x, y) => {
        const e = smoothstep(-y, U - 0.07, U + 0.07);
        const s = 0.55 * smoothstep(y, -0.05, 0.06) * smoothstep(-x * side, -0.02, 0.06);
        return [(1 - e) * (1 - s), e, (1 - e) * s];
      },
    );
    // Elbow pad of fabric so a hard bend stays round.
    if (LOD >= 0.5) mesh(sphere(0.064 * jf, 14, 10), M.sleeve, elbow);
    const hand = joint(elbow, 0, -FOREARM, 0);
    // Glove: a padded gauntlet over the sleeve cuff, cinched at the wrist,
    // and the fist itself closed round the pole grip (it turns with the
    // grip, so the fingers always wrap the pole).
    mesh(LOD < 0.5 ? cyl(0.064, 0.05, 0.1, 6) : garment([[0.05, -0.05], [0.054, -0.02], [0.06, 0.03], [0.064, 0.05]], { rings: 6, segs: 16, wrinkle: 0.04, seed: side + 20 }), M.glove, hand, 0, -0.005, 0);
    if (LOD >= 0.5) mesh(torus(0.054, 0.006, 5, 16).rotateX(Math.PI / 2), M.gloveCuff, hand, 0, -0.03, 0);
    const grip = new THREE.Group();
    grip.position.set(0, -0.06, 0.01);
    hand.add(grip);
    mesh(fistGeometry(side), M.glove, grip);
    // Pole: grip handle, strap loop, tapered shaft, basket near the tip.
    const pole = new THREE.Group();
    grip.add(pole);
    mesh(cyl(0.017, 0.02, 0.15, 10), M.trim, pole, 0, 0.02, 0);
    mesh(torus(0.022, 0.004, 4, 12, Math.PI).rotateY(Math.PI / 2), M.trim, pole, 0, 0.1, 0);
    mesh(cyl(0.009, 0.006, 1.1, 8).translate(0, -0.55, 0), M.pole, pole);
    mesh(cyl(0.038, 0.038, 0.008, 12), M.trim, pole, 0, -1.0, 0);
    mesh(new THREE.ConeGeometry(0.006, 0.04, 6).rotateX(Math.PI), M.buckle, pole, 0, -1.12, 0);
    arms.push({ shoulder, elbow, hand, grip, pole, side });
  }
  bindSkins(root, skins);

  // --- Two-bone IK: put the hand at `target` (in the spine's frame) with the
  // elbow pointing toward `pole`.
  const IK = { d: v3(), u: v3(), p: v3(), X: v3(), Y: v3(), Z: v3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), qp: new THREE.Quaternion() };
  function reach(A, target, pole) {
    const S = A.shoulder.position;
    const d = IK.d.subVectors(target, S);
    const reachMax = (UPPER_ARM + FOREARM) * 0.995;
    const D = Math.min(reachMax, Math.max(0.12, d.length()));
    d.normalize();
    // Upper arm swung off the shoulder-hand line toward the pole.
    const alpha = Math.acos(THREE.MathUtils.clamp((UPPER_ARM ** 2 + D ** 2 - FOREARM ** 2) / (2 * UPPER_ARM * D), -1, 1));
    const p = IK.p.copy(pole).addScaledVector(d, -pole.dot(d));
    if (p.lengthSq() < 1e-6) p.set(0, 0, -1);
    p.normalize();
    const u = IK.u.copy(d).multiplyScalar(Math.cos(alpha)).addScaledVector(p, Math.sin(alpha));
    // Shoulder frame: limb runs down -Y, the forearm folds toward +Z.
    const Y = IK.Y.copy(u).negate();
    const Z = IK.Z.copy(d).addScaledVector(u, -d.dot(u));
    if (Z.lengthSq() < 1e-6) Z.copy(p).negate();
    Z.normalize();
    const X = IK.X.crossVectors(Y, Z).normalize();
    A.shoulder.quaternion.setFromRotationMatrix(IK.m.makeBasis(X, Y, Z));
    const inner = Math.acos(THREE.MathUtils.clamp((UPPER_ARM ** 2 + FOREARM ** 2 - D ** 2) / (2 * UPPER_ARM * FOREARM), -1, 1));
    A.elbow.rotation.set(-(Math.PI - inner), 0, 0);
  }
  // Point a pole along `dir` (root frame).
  const DOWN = new THREE.Vector3(0, -1, 0);
  const qRoot = new THREE.Quaternion();
  function aimPole(A, dir) {
    A.hand.updateWorldMatrix(true, false);
    A.hand.getWorldQuaternion(IK.qp);
    root.getWorldQuaternion(qRoot);
    IK.q.setFromUnitVectors(DOWN, dir.clone().normalize()).premultiply(qRoot);
    A.grip.quaternion.copy(IK.qp.invert().multiply(IK.q));
  }

  // --- Pose. Inputs 0..1 unless noted.
  //   crouch   knees bent (absorbing, loading a pop)
  //   tuck     racing tuck
  //   fold     knees pulled up in the air (grabs, big spins)
  //   air      0 = feet planted, 1 = hips fixed at the centre of mass
  //   grab     0..1 reaching for the ski; grabType mute|safety|japan|tail
  //   airArms  arms out for balance in the air
  //   seated   sitting on a chairlift
  //   lean     body inclination into the turn (rad); the upper body angulates
  //   twist    upper body turned from the skis (rad), e.g. in a hockey stop
  //   look     head turn (rad)
  //   plantL/R pole plants
  //   wobble   arms flailing on a sketchy landing
  //   t        clock for the flail
  //   fallen   lying in the snow after a crash: legs long, arms flung out
  //   flow     airspeed (m/s): the jacket hem and hood stream back
  //   accX/Y/Z what the body feels (acceleration minus gravity, m/s^2) in
  //            the rider's frame: loose kit hangs against it
  const p = {
    flow: 0, accX: 0, accY: 9.81, accZ: 0,
    crouch: 0.25, tuck: 0, fold: 0, air: 0, grab: 0, grabType: 'mute', airArms: 0, seated: 0,
    lean: 0, twist: 0, look: 0, plantL: 0, plantR: 0, wobble: 0, t: 0, press: 0, fallen: 0, check: 0, checkSide: 1, wide: 0,
  };
  const tgt = v3();
  const tw = v3();
  const poleV = v3();
  const dir = v3();
  const hipPos = v3();
  const off = v3();
  const grabTgt = v3();

  // Hip offset above a foot for shin tilt s and thigh angle a (from vertical,
  // negative = hip behind the knee).
  function legOffset(s, a, out) {
    return out.set(0, ANKLE_Y + Math.cos(s) * SHIN + Math.cos(a) * THIGH, Math.sin(s) * SHIN + Math.sin(a) * THIGH);
  }

  // --- Secondary motion: each loose part is a damped spring toward the
  // angle it would hang at, given the felt force and the airflow, with a
  // flutter that grows with speed.
  const SWAY = {
    // fwd: how far it may swing forward (into the body) before it would clip.
    hem: { gain: 1, flow: 0.012, max: 0.55, fwd: 0.14, k: 70, c: 9, flut: 0.05 },
    hood: { gain: 0.5, flow: 0.007, max: 0.4, fwd: 0.15, k: 55, c: 6, flut: 0.03 },
    pack: { gain: 0.3, flow: 0, max: 0.25, fwd: 0.1, k: 40, c: 7, flut: 0 },
  };
  const sway = { hem: { x: 0, z: 0, vx: 0, vz: 0 }, hood: { x: 0, z: 0, vx: 0, vz: 0 }, pack: { x: 0, z: 0, vx: 0, vz: 0 } };
  let swayT = null;
  function stepSway(seated) {
    const dt = swayT === null ? 0 : THREE.MathUtils.clamp(p.t - swayT, 0, 0.05);
    swayT = p.t;
    const fy = Math.max(1, p.accY);
    const felt = Math.min(1, Math.hypot(p.accX, p.accY, p.accZ) / 4); // weightless in the air: nothing to hang against
    const still = seated || p.fallen > 0.5;
    const tx0 = still ? 0 : Math.atan2(p.accZ, fy) * felt;
    const tz0 = still ? 0 : Math.atan2(-p.accX, fy) * felt;
    const fl = still ? 0 : p.flow;
    for (const [name, c] of Object.entries(SWAY)) {
      const s = sway[name];
      const flut = c.flut * (fl / 20) ** 2 * Math.sin(p.t * (19 + 7 * c.gain) + c.k);
      const tx = THREE.MathUtils.clamp(tx0 * c.gain + c.flow * fl + flut, -c.fwd, c.max);
      const tz = THREE.MathUtils.clamp(tz0 * c.gain + flut * 0.6, -c.max, c.max);
      if (dt > 0) {
        s.vx += ((tx - s.x) * c.k - s.vx * c.c) * dt;
        s.vz += ((tz - s.z) * c.k - s.vz * c.c) * dt;
        s.x = THREE.MathUtils.clamp(s.x + s.vx * dt, -c.fwd * 1.2, c.max * 1.2); // overshoot, but never into the body
        s.z += s.vz * dt;
      }
    }
    hemBone.rotation.set(sway.hem.x, 0, sway.hem.z);
    hoodSway.rotation.set(sway.hood.x * 0.6, 0, sway.hood.z);
    packSway.rotation.set(sway.pack.x, 0, sway.pack.z);
  }

  function pose(next) {
    Object.assign(p, next);
    const seated = p.seated > 0.5;
    stepSway(seated);
    const crouch = Math.min(1, p.crouch + 0.6 * p.tuck);
    const grabbing = !seated && p.grab > 0;
    const gSide = grabHand(p.grabType);
    const [gx, gz] = grabPoint(p.grabType, gSide);
    const gLeg = gx < 0 ? 0 : 1;
    const tail = p.grabType === 'tail';
    // Leg angles: shin tilt s and thigh angle a (see legOffset).
    let s0;
    let a0;
    if (seated) {
      s0 = 0.05;
      a0 = -1.5;
    } else {
      const bend = 0.35 + 1.25 * crouch;
      s0 = 0.55 * bend;
      a0 = s0 - bend;
      const fold = Math.min(1, p.fold + 0.8 * p.grab);
      s0 += (0.85 - s0) * fold;
      a0 += (-1.65 - a0) * fold;
      if (p.fallen > 0) {
        // Lying back with the knees up and the skis flat on the snow.
        s0 += (0.2 - s0) * p.fallen;
        a0 += (-2.1 - a0) * p.fallen;
      }
    }
    legOffset(s0, a0, off);
    // Hips: planted feet put them at `off`; in the air they sit at HIP_AIR.
    const airK = seated ? 1 : p.air;
    if (seated) hipPos.set(0, ANKLE_Y + SHIN, -THIGH);
    else hipPos.set(0, off.y + (HIP_AIR - off.y) * airK, off.z * (1 - airK));
    hips.position.copy(hipPos);

    // Body shape. For a grab this is solved below: the grabbed leg is pulled
    // up to the hand first (knee to the chest, or the foot kicked back for a
    // tail grab), and only then does the back bend (or straighten) to close
    // the gap, so the skier stays as upright as the grab allows.
    const fwd0 = seated ? -0.12 : (1 - p.fallen) * 0.28 + 0.35 * crouch + 0.5 * p.tuck + 0.45 * Math.min(1, p.fold) + 0.15 * p.press - 0.45 * p.check;
    const gTwist = grabbing ? p.grab * (p.grabType === 'mute' ? 0.4 : tail ? 0.45 : -0.15) : 0;
    const tweak = grabbing ? grabTweak(p.grabType) * p.grab : 0;
    function shape(pull, fwd) {
      for (let i = 0; i < 2; i++) {
        const L = legs[i];
        let s = s0;
        let a = a0;
        if (grabbing && i === gLeg && pull > 0) {
          const k = pull * p.grab;
          s += ((tail ? 1.5 : 1.35) - s) * k;
          a += ((tail ? -1.45 : -1.95) - a) * k;
        }
        legOffset(s, a, off);
        // A pitched foot (tweaked ski, or flat on the snow after a fall)
        // carries the whole leg with it, so turn the offset the same way.
        const pitch = seated ? 0.35 : tweak + 1.4 * p.fallen;
        if (!seated) off.applyAxisAngle(X_AXIS, pitch);
        // A wider stance (a snowboarder's) splays the feet; the legs lean
        // in from them to meet the hips.
        L.foot.position.set(L.side * (STANCE + p.wide + 0.12 * p.fallen), hipPos.y - off.y, hipPos.z - off.z);
        L.foot.rotation.set(pitch, 0, 0);
        const splay = p.wide ? Math.atan2(p.wide, Math.max(0.3, off.y)) : 0;
        L.ankle.rotation.set(s, 0, -p.lean * 0.18 + L.side * (0.2 * p.fallen + splay));
        L.knee.rotation.set(a - s, 0, 0);
      }
      if (seated) spine.rotation.set(fwd, 0, 0);
      else spine.rotation.set(fwd, p.twist * 0.6 + gTwist, p.lean * 0.45);
      root.updateMatrixWorld(true);
    }
    const gArm = arms.find((A) => A.side === gSide);
    function grabTarget() {
      // A point beside the ski's edge, in the ski's own frame so a tweaked
      // ski carries the hand with it; returned in the spine's frame.
      const L = legs[gLeg];
      grabTgt.set((gx < 0 ? -1 : 1) * 0.075, 0.1, gz + 0.04);
      L.foot.localToWorld(grabTgt);
      spine.worldToLocal(grabTgt);
      return grabTgt.distanceTo(gArm.shoulder.position) <= (UPPER_ARM + FOREARM) * 0.97;
    }
    let pull = 0;
    let fwd = grabbing ? (tail ? fwd0 * (1 - 0.4 * p.grab) : fwd0 + 0.2 * p.grab) : fwd0;
    shape(pull, fwd);
    if (grabbing) {
      for (let k = 0; k < 14 && !grabTarget(); k++) {
        if (pull < 1) pull = Math.min(1, pull + 0.2);
        else fwd = tail ? Math.max(0.05, fwd - 0.08) : fwd + 0.07;
        shape(pull, fwd);
      }
    }

    // Arms by hand targets in the spine's frame.
    for (const A of arms) {
      const sd = A.side;
      let plant = sd > 0 ? p.plantL : p.plantR;
      if (seated) {
        tgt.set(sd * 0.17, 0.02, 0.3);
        plant = 0;
      } else {
        // Athletic stance: hands forward, a little wide, above the belt.
        tgt.set(sd * 0.3, 0.2, 0.34);
        if (p.tuck > 0) tgt.lerp(tw.set(sd * 0.13, 0.22, 0.42), p.tuck);
        if (plant > 0) tgt.lerp(tw.set(sd * 0.32, 0.12, 0.44), plant);
        if (p.airArms > 0) tgt.lerp(tw.set(sd * 0.6, 0.4, 0.12), p.airArms);
        if (p.fallen > 0) tgt.lerp(tw.set(sd * 0.62, 0.42, 0.06), p.fallen);
        // Hand drag: the downhill hand reaches back to the snow beside the hip.
        if (p.check > 0 && sd === p.checkSide) tgt.lerp(tw.set(sd * 0.44, -0.3, -0.1), p.check);
        else if (p.check > 0) tgt.lerp(tw.set(sd * 0.5, 0.35, 0.3), p.check * 0.7);
        if (p.wobble > 0) {
          const ph = p.t * 13 + sd * 1.7;
          tgt.lerp(tw.set(sd * (0.45 + 0.2 * Math.sin(ph)), 0.35 + 0.25 * Math.cos(ph), 0.15 * Math.sin(ph * 0.7)), p.wobble);
        }
      }
      if (grabbing && sd === gSide) tgt.lerp(grabTgt, p.grab);
      else if (grabbing) tgt.lerp(tw.set(sd * 0.6, 0.38, tail ? 0.2 : -0.08), p.grab); // free arm out for balance
      // Elbows point out and back.
      poleV.set(sd * 0.8, -0.3, -0.6);
      reach(A, tgt, poleV);
    }
    // Head up, eyes on the landing, after any extra bend for a grab.
    neck.rotation.set(-spine.rotation.x * 0.75 + (seated ? 0.1 : 0), p.look + p.twist * 0.3, -spine.rotation.z * 0.5);
    // Poles trail back and down; a plant swings the tip forward to the snow.
    root.updateMatrixWorld(true);
    for (const A of arms) {
      const sd = A.side;
      const plant = seated ? 0 : sd > 0 ? p.plantL : p.plantR;
      if (seated) dir.set(sd * 0.1, -0.6, 1);
      else if (p.tuck > 0.5) dir.set(sd * 0.1, -0.25, -1);
      else dir.set(sd * 0.15, -1, -0.65).lerp(tw.set(sd * 0.2, -1, 0.35), plant);
      if (p.airArms > 0 && !seated) dir.lerp(tw.set(sd * 0.4, -1, -0.4), p.airArms * 0.5);
      // While grabbing, both poles swing back out of the way, along the ski.
      if (grabbing) dir.lerp(tw.set(sd * 0.35, -0.35, -1), p.grab);
      aimPole(A, dir);
    }
  }
  // Ski pitch for each grab (nose down): japan and tail grabs pull the tails up behind.
  function grabTweak(type) {
    return type === 'japan' ? 0.4 : type === 'tail' ? 0.6 : type === 'mute' ? 0.15 : 0;
  }
  function grabHand(type) {
    return type === 'tail' ? 1 : -1;
  }
  // Which ski (x sign) and where along it (z) each grab takes hold.
  function grabPoint(type, side) {
    switch (type) {
      case 'safety':
        return [side, 0.0];
      case 'japan':
        return [side, 0.3];
      case 'tail':
        return [side, -0.32];
      default:
        return [-side, 0.22]; // mute: across to the other ski, in front of the boot
    }
  }

  pose({});
  // Skis on or off the boots (they come off in a big crash).
  function setSkis(on) {
    for (const L of legs) L.ski.visible = on;
  }
  // Free the GPU side when this rider is swapped for a new look.
  function dispose() {
    const seen = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const x of [o.geometry, ...[].concat(o.material)]) {
        if (!x || seen.has(x)) continue;
        seen.add(x);
        x.map?.dispose();
        x.dispose();
      }
    });
  }
  LOD = 1;
  return { root, pose, params: p, sway, setSkis, dispose, materials: M, rig: { arms, legs, spine, hips } };
}

// --- Crowd figures baked from the same model: pose it, then freeze every
// part into plain geometry in the root's frame, sorted into the four
// buckets the crowd draws (jacket and pants take each person's colours as
// white vertices; gear, skin and lenses keep their own colours; the helmet
// takes a helmet colour). Skinned garments are baked in their posed shape.
export function bakeSkier(poseParams = {}, { detail = 0.4, look = {}, skis = true, poles = true, minPart = 0.035 } = {}) {
  const model = createSkierModel({ look: { fit: 'baggy', jacketDesign: 'solid', pantsDesign: 'solid', ...look }, detail });
  model.setSkis(skis);
  for (const A of model.rig.arms) A.pole.visible = poles;
  model.pose(poseParams);
  model.root.updateMatrixWorld(true);
  const M = model.materials;
  const bucket = (mat) => {
    if (mat === M.jacket || mat === M.sleeve) return ['jacket', 0xffffff];
    if (mat === M.pants) return ['gear', 0xffffff];
    if (mat === M.helmet) return ['helmet', 0xffffff];
    if (mat === M.lens) return ['skin', 0xff7a1a];
    if (mat === M.skiTop || Array.isArray(mat)) return ['skin', 0x1d2024];
    if (mat === M.strap || mat === M.trim) return ['skin', 0x1a1d21];
    return ['skin', mat.color ? mat.color.getHex() : 0x1a1d21];
  };
  const out = { jacket: [], gear: [], skin: [], helmet: [] };
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  model.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let vis = true;
    for (let q = o.parent; q; q = q.parent) if (q.visible === false) vis = false;
    if (!vis) return;
    const src = o.geometry;
    // Buckles, brakes and baskets can't be seen on a figure in the crowd.
    if (!src.boundingSphere) src.computeBoundingSphere();
    if (src.boundingSphere.radius < minPart) return;
    const g = new THREE.BufferGeometry();
    const n = src.attributes.position.count;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i);
      if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
      v.applyMatrix4(o.matrixWorld);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (src.index) g.setIndex(src.index.clone());
    else g.setIndex([...Array(n).keys()]);
    g.computeVertexNormals();
    const [key, hexC] = bucket(o.material);
    c.setHex(hexC);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out[key].push(g);
  });
  // Where the hips ended up (for seating a rider on a chair).
  const hipsAt = new THREE.Vector3();
  model.rig.hips.getWorldPosition(hipsAt);
  model.dispose();
  out.hips = hipsAt;
  return out;
}
