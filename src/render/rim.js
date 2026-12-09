// A faint rim light: a fresnel edge glow, cool like the sky, added after
// lighting so the rider separates from bright snow in flat light. Strength
// and colour come from LIGHTING in tuning.js.

import { LIGHTING } from '../tuning.js';

export function addRim(mat, strength = LIGHTING.RIM) {
  if (!mat || mat.userData.rim || !(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) return mat;
  mat.userData.rim = true;
  const [r, g, b] = LIGHTING.RIM_COLOR;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
      {
        float fres = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        gl_FragColor.rgb += vec3(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)}) * pow(fres, 3.0) * ${strength.toFixed(3)};
      }`,
    );
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (key ? key() : '') + '|rim';
  return mat;
}
