import * as THREE from 'three';

/** Colours of loose rocks in the current zone. */
export const stoneUniforms = {
  uStoneColor: { value: new THREE.Color(0x8a8a80) },
  uStoneMoss: { value: new THREE.Color(0x709a4e) },
};

export function setStonePalette(terrain: { cliff: number; meadow: number; albedo: number }): void {
  // Loose rock is weathered: paler than the cliff it came from, and never near black.
  const stone = stoneUniforms.uStoneColor.value.setHex(terrain.cliff);
  const hsl = { h: 0, s: 0, l: 0 };
  stone.getHSL(hsl);
  stone.setHSL(hsl.h, hsl.s * 0.8, Math.max(0.42, hsl.l * 1.12));
  stoneUniforms.uStoneMoss.value.setHex(terrain.meadow).multiplyScalar(terrain.albedo * 0.8);
}

/**
 * Paints a scanned rock in the zone's stone colour. The scan keeps its cracks and grain as brightness
 * around its own mean, so dark scans no longer read as black lumps. `lit` adds moss on top faces.
 */
export function applyStonePaint(material: THREE.Material, lit = true): void {
  // Some scans carry baked shade as vertex colours, which turned their sides black.
  (material as THREE.MeshStandardMaterial).vertexColors = false;
  (material as THREE.MeshStandardMaterial).metalness = 0;
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, stoneUniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uStoneColor;\nuniform vec3 uStoneMoss;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        #ifdef USE_MAP
        {
          const vec3 LUM = vec3( 0.299, 0.587, 0.114 );
          float mean = max( dot( textureLod( map, vMapUv, 12.0 ).rgb, LUM ), 0.01 );
          float grain = clamp( dot( diffuseColor.rgb, LUM ) / mean, 0.25, 2.2 );
          diffuseColor.rgb = uStoneColor * pow( grain, 0.62 );
          ${lit
            ? `vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
          float moss = smoothstep( 0.55, 0.9, dot( normalize( vNormal ), upV ) + ( grain - 1.0 ) * 0.25 );
          diffuseColor.rgb = mix( diffuseColor.rgb, uStoneMoss * ( 0.55 + 0.45 * grain ), moss * 0.6 );`
            : ''}
        }
        #else
          diffuseColor.rgb = uStoneColor;
        #endif`
      );
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|stone${lit ? 1 : 0}`;
  material.userData.stonePaint = true;
}
