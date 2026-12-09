// Atmosphere around the skier: wind-blown snowflakes drifting through a box
// that follows the camera, and speed lines that streak past at high speed.
// Both are animated entirely in their shaders (no per-frame CPU work beyond
// a few uniforms) and capped in count by FX in tuning.js.

import * as THREE from 'three';
import { FX } from '../tuning.js';

function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function flakes() {
  const N = FX.FLAKES;
  const r = rand(7);
  const seed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    seed[i * 4] = r();
    seed[i * 4 + 1] = r();
    seed[i * 4 + 2] = r();
    seed[i * 4 + 3] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      box: { value: FX.FLAKE_BOX },
      wind: { value: new THREE.Vector3(...FX.WIND) },
      centre: { value: new THREE.Vector3() },
      opacity: { value: 0 },
      scale: { value: 600 },
    },
    vertexShader: `
      attribute vec4 seed;
      uniform float time, box, scale;
      uniform vec3 wind, centre;
      varying float vA;
      void main() {
        // Each flake falls and drifts with the wind, wobbling as it goes;
        // the box wraps around the camera so the field never runs out.
        vec3 drift = wind * (0.7 + 0.6 * seed.w) + vec3(0.0, -0.9 - 0.6 * seed.w, 0.0);
        vec3 p = seed.xyz * box + drift * time;
        p.x += 0.35 * sin(time * (1.3 + seed.w) + seed.y * 40.0);
        p.z += 0.35 * cos(time * (1.1 + seed.w) + seed.x * 40.0);
        p = mod(p - centre + box * 0.5, box) - box * 0.5 + centre;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        // Fade at the edges of the box and right at the lens.
        vA = smoothstep(0.6, 2.0, d) * (1.0 - smoothstep(box * 0.3, box * 0.5, length(p - centre)));
        gl_PointSize = (0.03 + 0.03 * seed.w) * scale / max(d, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float opacity;
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.15, 0.5, r)) * vA * opacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(1.0), a);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  return pts;
}

// Speed lines: short streaks on a cylinder around the view axis, in camera
// space, rushing toward the lens at a rate set by the skier's speed.
function streaks() {
  const N = FX.STREAKS;
  const r = rand(11);
  const seed = new Float32Array(N * 2 * 4);
  const end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const s = [r(), r(), r(), r()];
    for (let e = 0; e < 2; e++) {
      seed.set(s, (i * 2 + e) * 4);
      end[i * 2 + e] = e;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, len: { value: 1 }, strength: { value: 0 } },
    vertexShader: `
      attribute vec4 seed;
      attribute float end;
      uniform float travel, len;
      varying float vA;
      void main() {
        float ang = seed.x * 6.2831853;
        float rad = 1.6 + 3.2 * seed.y;
        float L = 34.0;
        float z = -1.0 - mod(seed.z * L - travel * (0.8 + 0.4 * seed.w), L);
        z += end * len * (0.6 + 0.8 * seed.w);
        vec3 p = vec3(cos(ang) * rad, sin(ang) * rad * 0.7, z);
        // Bright at the head (nearest the lens), fading along the tail.
        vA = (0.15 + 0.85 * end) * smoothstep(-L, -L * 0.6, z) * (1.0 - smoothstep(-4.0, -0.5, z));
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float strength;
      varying float vA;
      void main() {
        gl_FragColor = vec4(vec3(1.0), vA * strength * 0.35);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 3;
  return lines;
}

export function createWeather(scene) {
  const snow = flakes();
  const lines = streaks();
  scene.add(snow, lines);
  let time = 0;
  let travel = 0;
  let snowOn = 0;
  let lineOn = 0;
  // active: skiing (the effects are for the rider's-eye view). speed in m/s.
  function update(dt, camera, { active, speed = 0 }) {
    time += dt;
    snowOn += ((active ? 1 : 0) - snowOn) * Math.min(1, dt * 2);
    const want = active ? THREE.MathUtils.smoothstep(speed, FX.STREAK_FROM, FX.STREAK_FULL) : 0;
    lineOn += (want - lineOn) * Math.min(1, dt * 4);
    travel += speed * dt;
    const fu = snow.material.uniforms;
    fu.time.value = time;
    fu.centre.value.copy(camera.position);
    fu.opacity.value = 0.75 * snowOn;
    fu.scale.value = window.innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    snow.visible = snowOn > 0.01;
    const lu = lines.material.uniforms;
    lu.travel.value = travel;
    lu.len.value = 0.8 + speed * 0.08;
    lu.strength.value = lineOn;
    lines.visible = lineOn > 0.01;
  }
  return { update, snow, lines };
}
