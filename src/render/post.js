// Post-processing: a soft bloom on only the brightest highlights (sun glints
// on the snow, goggle lenses, the sun-lit tops of things). Tone mapping and
// colour output move from the renderer into the final OutputPass, so the
// picture with bloom off matches the plain renderer exactly. When disabled,
// the composer is skipped and the renderer draws straight to the screen.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LIGHTING } from '../tuning.js';

const STORE = 'skibachelor.bloom.v1';
const touchDevice = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

export function createPost(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  // Multisampled float target so edges stay antialiased and highlights keep
  // their range for the bloom.
  const target = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  // Bloom at quarter resolution (the pass halves whatever size it's given,
  // and we halve it again): it's blurry anyway, and it's the costly part.
  // Measured: about +12% frame cost over no bloom, against +30% at half size.
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), LIGHTING.BLOOM_STRENGTH, LIGHTING.BLOOM_RADIUS, LIGHTING.BLOOM_THRESHOLD);
  const bloomSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => bloomSize(Math.max(1, w / 2), Math.max(1, h / 2));
  bloom.setSize(size.x * pr, size.y * pr);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE) || 'null');
  } catch {
    /* no storage */
  }
  let enabled = typeof saved === 'boolean' ? saved : LIGHTING.BLOOM && !touchDevice();

  function setSize(w, h) {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
  function render() {
    if (enabled) composer.render();
    else renderer.render(scene, camera);
  }
  return {
    render,
    setSize,
    bloom,
    get enabled() {
      return enabled;
    },
    set enabled(v) {
      enabled = !!v;
      try {
        localStorage.setItem(STORE, JSON.stringify(enabled));
      } catch {
        /* private mode */
      }
    },
  };
}
