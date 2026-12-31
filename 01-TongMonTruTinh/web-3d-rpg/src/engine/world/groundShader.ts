import * as THREE from 'three';
import type { TerrainPaletteUniforms } from '../stylizedShaders';

const f = (n: number): string => n.toFixed(4);

const PARS = /* glsl */ `
varying vec3 vGroundPos;
varying vec3 vGroundNorm;
uniform mediump sampler2DArray uLayers;
uniform vec3 uCliffColor;
uniform vec3 uMeadowColor;
uniform vec3 uPeakColor;
uniform vec3 uShoreColor;
uniform vec3 uTrailColor;
uniform sampler2D uTrailMask;
vec3 groundNormal;
float groundRough;

float gHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float gNoise( vec2 p ) {
  vec2 i = floor( p ), t = fract( p );
  t = t * t * ( 3.0 - 2.0 * t );
  return mix( mix( gHash( i ), gHash( i + vec2( 1.0, 0.0 ) ), t.x ), mix( gHash( i + vec2( 0.0, 1.0 ) ), gHash( i + vec2( 1.0, 1.0 ) ), t.x ), t.y );
}
// r: brightness around 1, g: roughness, ba: sideways normal.
vec4 layer( vec2 uv, float n ) {
  vec4 t = texture( uLayers, vec3( uv, n ) );
  return vec4( t.r * 1.992, t.g, t.ba * 2.0 - 1.0 );
}
// Where two materials meet, the one that stands higher in its picture wins: gravel pokes through grass.
float heightMix( float w, float under, float over ) {
  return smoothstep( 0.0, 1.0, clamp( w + ( over - under ) * 0.9 * w * ( 1.0 - w ) * 4.0, 0.0, 1.0 ) );
}
`;

/**
 * Ground of the open zones: meadow, bare earth, gravel and rock, mixed by slope, water level, trails and
 * noise. The pictures give brightness and relief, the palette gives all colour. Rock is projected from
 * three sides, so cliffs are not stretched.
 */
export function applyGroundLayers(
  material: THREE.MeshStandardMaterial,
  layers: THREE.DataArrayTexture,
  p: TerrainPaletteUniforms & { trail: NonNullable<TerrainPaletteUniforms['trail']> }
): void {
  const color = (hex: number): { value: THREE.Color } => ({ value: new THREE.Color(hex) });
  const uniforms = {
    uLayers: { value: layers },
    uCliffColor: color(p.cliffHex),
    uMeadowColor: color(p.meadowHex),
    uPeakColor: color(p.peakHex),
    uShoreColor: color(p.shoreHex),
    uTrailColor: color(p.trail.colorHex),
    uTrailMask: { value: p.trail.mask },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundPos;\nvarying vec3 vGroundNorm;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGroundPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvGroundNorm = mat3( modelMatrix ) * objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
{
  vec2 at = vGroundPos.xz;
  vec3 up = normalize( vGroundNorm );
  float slope = 1.0 - clamp( up.y, 0.0, 1.0 );
  float broad = gNoise( at * 0.018 );
  float middle = gNoise( at * 0.075 + vec2( 17.3, 9.1 ) );
  float fine = gNoise( at * 0.28 + vec2( 3.7, 29.4 ) );
  float tone = broad * 0.55 + middle * 0.30 + fine * 0.15;

  // Meadow: the picture at two sizes, turned against each other, so that no tile shows from the air.
  vec4 m = layer( at / 5.5, 0.0 );
  vec4 mFar = layer( mat2( 0.82, 0.57, -0.57, 0.82 ) * at / 27.0, 0.0 );
  float mLum = mix( m.r, mFar.r, 0.35 );
  vec3 col = mix( diffuseColor.rgb, uMeadowColor, 0.68 ) * mix( vec3( 0.66, 0.74, 0.72 ), vec3( 1.12, 1.06, 0.92 ), smoothstep( 0.25, 0.75, tone ) );
  col *= mix( 1.0, clamp( mLum, 0.3, 1.8 ), 0.85 ) * 0.74;
  // Dry stalks and earth between the blades take the glare out of the green.
  col = mix( col, vec3( dot( col, vec3( 0.32, 0.56, 0.12 ) ) ) * vec3( 1.1, 1.0, 0.78 ), 0.2 );
  vec2 bump = m.ba;
  groundRough = m.g;

  float lift = ${f(p.wildPeakLift ?? 0)} * smoothstep( 850.0, 1040.0, length( at ) );
  float peak = smoothstep( 26.0, 58.0, vGroundPos.y - lift + ( middle - 0.5 ) * 16.0 );
  col = mix( col, uPeakColor * ( 0.62 + 0.38 * mLum ), peak * 0.75 );

  // Bare earth: on trails, on worn patches and where slopes begin.
  float trail = texture2D( uTrailMask, at / ${f(p.trail.worldSize)} + 0.5 ).r;
  trail = smoothstep( 0.34, 0.62, trail + ( gNoise( at * 0.55 ) - 0.5 ) * 0.38 );
  float worn = smoothstep( 0.66, 0.84, gNoise( at * 0.043 + vec2( 41.0, 7.0 ) ) * 0.55 + gNoise( at * 0.21 ) * 0.45 ) * 0.62;
  worn = max( worn, smoothstep( 0.06, 0.2, slope + ( fine - 0.5 ) * 0.06 ) * 0.8 );
  float earthW = max( trail * 0.95, worn * ( 1.0 - peak ) );
  if ( earthW > 0.01 ) {
    vec4 e = layer( at / 4.0, 1.0 );
    float w = heightMix( earthW, mLum, e.r );
    vec3 soil = mix( uTrailColor, uMeadowColor, 0.3 * ( 1.0 - trail ) ) * mix( 0.5, 0.68, middle );
    col = mix( col, soil * mix( 1.0, clamp( e.r, 0.4, 1.7 ), 0.7 ), w );
    bump = mix( bump, e.ba, w );
    groundRough = mix( groundRough, e.g, w );
  }

  float wet = 0.0;
  ${p.hasWater
    ? `float aboveWater = vGroundPos.y - ${f(p.waterLevel)};
  float gravelW = ( 1.0 - smoothstep( 0.5, 2.1, aboveWater + ( middle - 0.5 ) * 1.4 ) );
  if ( gravelW > 0.01 ) {
    vec4 g = layer( at / 3.2, 3.0 );
    float w = heightMix( gravelW, mLum, g.r );
    col = mix( col, uShoreColor * 0.86 * mix( 1.0, clamp( g.r, 0.35, 1.8 ), 0.85 ), w );
    bump = mix( bump, g.ba, w );
    groundRough = mix( groundRough, g.g, w );
  }
  wet = 1.0 - smoothstep( 0.02, 0.5, aboveWater + ( fine - 0.5 ) * 0.3 );
  col *= mix( 1.0, 0.56, wet );`
    : ''}

  groundNormal = normalize( up + vec3( bump.x, 0.0, - bump.y ) * 0.95 );

  float rockW = smoothstep( 0.17, 0.33, slope + ( fine - 0.5 ) * 0.1 );
  if ( rockW > 0.01 ) {
    vec3 side = pow( abs( up ), vec3( 4.0 ) );
    side /= side.x + side.y + side.z;
    vec4 rx = layer( vec2( vGroundPos.z, - vGroundPos.y ) / 7.0, 2.0 );
    vec4 ry = layer( at / 7.0, 2.0 );
    vec4 rz = layer( vec2( vGroundPos.x, - vGroundPos.y ) / 7.0, 2.0 );
    vec4 r = rx * side.x + ry * side.y + rz * side.z;
    // A second, larger print hides the repeat of the first one.
    vec2 broadFace = side.x > side.z ? vec2( vGroundPos.z, - vGroundPos.y ) : vec2( vGroundPos.x, - vGroundPos.y );
    r.r = mix( r.r, layer( broadFace / 31.0 + 0.37, 2.0 ).r, 0.45 ) * mix( 0.86, 1.12, gNoise( broadFace * 0.13 ) );
    float w = heightMix( rockW, mLum, r.r );
    float strata = sin( vGroundPos.y * 1.7 + middle * 5.0 + broad * 9.0 ) * 0.5 + 0.5;
    vec3 stone = uCliffColor * ( 0.8 + strata * 0.24 ) * mix( 1.0, clamp( r.r, 0.3, 1.8 ), 0.8 );
    // Moss and dust settle on the ledges.
    stone = mix( stone, col, smoothstep( 0.72, 0.9, up.y ) * 0.35 );
    col = mix( col, stone, w );
    vec3 rough3 = vec3( 0.0, rx.a, rx.b ) * side.x + vec3( ry.b, 0.0, - ry.a ) * side.y + vec3( rz.b, rz.a, 0.0 ) * side.z;
    groundNormal = normalize( mix( groundNormal, normalize( up + rough3 * 0.95 ), w ) );
    groundRough = mix( groundRough, r.g, w );
  }
  groundRough = mix( groundRough, 0.34, wet * 0.8 );
  diffuseColor.rgb = col * ${f(p.albedo ?? 1)};
}`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mix( 0.72, 1.0, groundRough );')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * vec4( groundNormal, 0.0 ) ).xyz );');
  };
  material.defines = { ...material.defines, NO_SNOW: '' };
  material.customProgramCacheKey = () => `ground-${p.albedo ?? 1}-${p.hasWater ? p.waterLevel : 'dry'}-${p.wildPeakLift ?? 0}-${p.trail.worldSize}`;
}
