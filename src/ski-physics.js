// Pure physics helpers for ski.js: how much speed a landing keeps, and the
// solid things on the map the rider can run into. Nothing here moves or
// changes the map; it only reads where things already are.

import { PHYSICS } from './tuning.js';

// Share of the speed along the snow kept through a touchdown, given the
// speed into the snow (`impact`, m/s) and the speed along it (`along`, m/s).
// A slope-matched landing has little impact and keeps almost everything;
// a flat or steep mismatch drags in proportion, and past what the knees can
// absorb the loss grows quickly.
export function landingKeep(impact, along) {
  const { LAND_MU, LAND_KNEES, LAND_HEAVY, LAND_KEEP_MIN } = PHYSICS;
  if (along < 0.5) return 1;
  const i = Math.max(0, impact);
  const heavy = Math.max(0, i - LAND_KNEES);
  const lost = LAND_MU * i + LAND_HEAVY * heavy * heavy;
  return Math.max(LAND_KEEP_MIN, 1 - lost / along);
}

// Solid obstacles, bucketed on a 16 m grid.
//   towers:    [{ top: {x, y, z}, height }]   lift towers (from buildLifts)
//   buildings: [{ wx, wz, w, d, wyaw, y, h }] building parts (world.buildings)
//   gates:     [{ x, z }]                      race gate poles (from the course)
// hit(x, y, z) returns the deepest overlap: { kind, name, nx, nz, depth, soft }
// with (nx, nz) pointing out of the obstacle toward the rider, or null.
export function createObstacles({ towers = [], buildings = [], gates = [] }) {
  const { RIDER_R, TOWER_R, GATE_R } = PHYSICS;
  const CELL = 16;
  const cells = new Map();
  const key = (i, j) => i * 100003 + j;
  function add(o, x0, z0, x1, z1) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(o);
      }
    }
  }
  for (const t of towers) {
    const r = TOWER_R + RIDER_R;
    const base = t.top.y - t.height;
    const o = { type: 'circle', kind: 'tower', name: 'Lift tower!', x: t.top.x, z: t.top.z, r, y0: base - 2, y1: t.top.y };
    add(o, o.x - r, o.z - r, o.x + r, o.z + r);
  }
  for (const b of buildings) {
    if (!(b.w > 0 && b.d > 0)) continue;
    // Local +x is (cos yaw, -sin yaw), local +z is (sin yaw, cos yaw) (world.js).
    const o = {
      type: 'box', kind: 'building', name: 'Building!', x: b.wx, z: b.wz,
      hw: b.w / 2 + RIDER_R, hd: b.d / 2 + RIDER_R, c: Math.cos(b.wyaw), s: Math.sin(b.wyaw),
      y0: (b.y ?? 0) - 3, y1: (b.y ?? 0) + (b.h ?? 6),
    };
    const R = Math.hypot(o.hw, o.hd);
    add(o, o.x - R, o.z - R, o.x + R, o.z + R);
  }
  for (const g of gates) {
    const r = GATE_R + RIDER_R;
    const o = { type: 'circle', kind: 'gate', name: 'Gate', soft: true, x: g.x, z: g.z, r, y0: -Infinity, y1: Infinity };
    add(o, o.x - r, o.z - r, o.x + r, o.z + r);
  }

  const out = { kind: '', name: '', nx: 0, nz: 0, depth: 0, soft: false };
  function hit(x, y, z) {
    const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    let best = null;
    for (const o of list) {
      if (y < o.y0 || y > o.y1) continue;
      let nx, nz, depth;
      if (o.type === 'circle') {
        const dx = x - o.x;
        const dz = z - o.z;
        const d = Math.hypot(dx, dz);
        if (d >= o.r) continue;
        depth = o.r - d;
        nx = d > 1e-4 ? dx / d : 1;
        nz = d > 1e-4 ? dz / d : 0;
      } else {
        const dx = x - o.x;
        const dz = z - o.z;
        const lx = dx * o.c - dz * o.s;
        const lz = dx * o.s + dz * o.c;
        const px = o.hw - Math.abs(lx);
        const pz = o.hd - Math.abs(lz);
        if (px <= 0 || pz <= 0) continue;
        // Push out through the nearest side.
        let ux = 0;
        let uz = 0;
        if (px < pz) {
          depth = px;
          ux = Math.sign(lx) || 1;
        } else {
          depth = pz;
          uz = Math.sign(lz) || 1;
        }
        nx = ux * o.c + uz * o.s;
        nz = -ux * o.s + uz * o.c;
      }
      if (!best || depth > out.depth) {
        best = o;
        out.kind = o.kind;
        out.name = o.name;
        out.soft = !!o.soft;
        out.nx = nx;
        out.nz = nz;
        out.depth = depth;
      }
    }
    return best ? out : null;
  }
  return { hit, count: towers.length + buildings.length + gates.length };
}
