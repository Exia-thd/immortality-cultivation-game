import * as THREE from 'three';
import { TIME_OF_DAY, type SkyTime, type ZonePalette } from '../data/zones/palettes';

/**
 * One lighting and haze model for the whole scene.
 *
 * Three.js built-in shaders are extended at chunk level, so terrain, trees, buildings, islands,
 * monsters and particles share the same distance curve and horizon colour without patching every
 * material. The extra uniforms are typed arrays on purpose: Three.js copies those by reference when
 * it creates a material, which makes a single write visible to every material.
 */
const shared = {
  /** xyz: sun direction in world space. */
  atmoSun: new Float32Array([0.68, 0.52, 0.44]),
  /** Scattered light around the sun, in the colour space of the fog colour. */
  atmoGlow: new Float32Array([1, 0.9, 0.75]),
  /** x: 1 in open zones, 0 indoors · y: fog base height · z: fog height falloff · w: snow cover. */
  atmoParams: new Float32Array([0, 0, 34, 0]),
  /** Flat ambient light on toon characters. */
  toonAmbient: new Float32Array([0.42, 0.42, 0.48]),
  toonRim: new Float32Array([1, 0.9, 0.74]),
};

export const atmosphereUniforms = {
  atmoSun: { value: shared.atmoSun },
  atmoGlow: { value: shared.atmoGlow },
  atmoParams: { value: shared.atmoParams },
  toonAmbient: { value: shared.toonAmbient },
  toonRim: { value: shared.toonRim },
};

/** GLSL: haze between the camera and `world`. Returns rgb = haze colour, a = amount. */
const HAZE_GLSL = /* glsl */ `
vec4 atmoHaze( vec3 world, vec3 hazeColor, float density ) {
  vec3 ray = world - cameraPosition;
  float d = length( ray );
  // Exponential height fog integrated along the ray: valleys fill up, summits stay readable.
  float h0 = clamp( ( cameraPosition.y - atmoParams.y ) / atmoParams.z, -1.0, 8.0 );
  float h1 = clamp( ( world.y - atmoParams.y ) / atmoParams.z, -1.0, 8.0 );
  float dh = h1 - h0;
  float low = abs( dh ) < 0.02 ? exp( - h0 ) : ( exp( - h0 ) - exp( - h1 ) ) / dh;
  float tau = max( 0.0, d - 35.0 ) * density * ( 0.42 + 0.62 * min( low, 1.8 ) );
  float amount = min( 1.0 - exp( - tau ), 0.94 );
  float glow = pow( max( dot( ray / max( d, 0.001 ), atmoSun ), 0.0 ), 7.0 );
  return vec4( mix( hazeColor, atmoGlow, glow * 0.45 ), amount );
}
`;

const COMMON_EXTRA = /* glsl */ `
uniform vec3 atmoSun;
uniform vec3 atmoGlow;
uniform vec4 atmoParams;
uniform vec3 toonAmbient;
uniform vec3 toonRim;
`;

/**
 * GLSL: shadow of the sun from three nested maps, sharpest first. Each layer fades into the next over
 * the outer part of its box, and the last one fades out.
 */
const CASCADE_GLSL = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
float sunLayerEdge( const in vec4 c ) {
  vec2 d = abs( c.xy / c.w - 0.5 ) * 2.0;
  return smoothstep( 0.84, 0.97, max( d.x, d.y ) );
}
float sunLayer0() {
  return getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
}
float sunLayer1() {
  return getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
}
float sunLayer2() {
  return getShadow( directionalShadowMap[ 2 ], directionalLightShadows[ 2 ].shadowMapSize, directionalLightShadows[ 2 ].shadowIntensity, directionalLightShadows[ 2 ].shadowBias, directionalLightShadows[ 2 ].shadowRadius, vDirectionalShadowCoord[ 2 ] );
}
float sunCascadeShadow() {
  float e0 = sunLayerEdge( vDirectionalShadowCoord[ 0 ] );
  if ( e0 <= 0.0 ) return sunLayer0();
  float e1 = sunLayerEdge( vDirectionalShadowCoord[ 1 ] );
  float wide;
  if ( e1 <= 0.0 ) wide = sunLayer1();
  else {
    float e2 = sunLayerEdge( vDirectionalShadowCoord[ 2 ] );
    float last = e2 >= 1.0 ? 1.0 : mix( sunLayer2(), 1.0, e2 );
    wide = e1 >= 1.0 ? last : mix( sunLayer1(), last, e1 );
  }
  return e0 >= 1.0 ? wide : mix( sunLayer0(), wide, e0 );
}
#endif
`;

let installed = false;

/** Open zones cast three sun shadows for one shining sun (see SunCascades); caves have one and keep the stock code. */
function installSunCascades(): void {
  THREE.ShaderChunk.shadowmap_pars_fragment += CASCADE_GLSL;
  const src = THREE.ShaderChunk.lights_fragment_begin;
  const block = /(directionalLightShadow = directionalLightShadows\[ i \];\s*)(directLight\.color \*=[^;]+;)(\s*#endif\s*)(RE_Direct\([^;]+;)/;
  if (!block.test(src)) throw new Error('Shader chunk lights_fragment_begin changed upstream: sun shadow block not found');
  THREE.ShaderChunk.lights_fragment_begin = src.replace(
    block,
    (_all, pick: string, stock: string, end: string, shade: string) => `${pick}
		#if NUM_DIR_LIGHT_SHADOWS == 3
			#if UNROLLED_LOOP_INDEX == 0
				directLight.color *= receiveShadow ? sunCascadeShadow() : 1.0;
			#endif
		#else
			${stock}
		#endif
		${end}
		#if ! ( NUM_DIR_LIGHT_SHADOWS == 3 && UNROLLED_LOOP_INDEX > 0 )
			${shade}
		#endif`
  );
}

function patch(chunk: keyof typeof THREE.ShaderChunk, find: string, replace: string): void {
  const src = THREE.ShaderChunk[chunk];
  if (!src.includes(find)) throw new Error(`Shader chunk ${chunk} changed upstream: "${find}" not found`);
  THREE.ShaderChunk[chunk] = src.replace(find, replace);
}

/** Extends the built-in shaders. Must run before the first material is compiled; repeated calls are no-ops. */
export function installAtmosphere(): void {
  if (installed) return;
  installed = true;
  const chunks = THREE.ShaderChunk;

  chunks.common += COMMON_EXTRA;
  patch('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogWorld;');
  // Rows of mat3(viewMatrix) are the camera axes, so `v * M` rotates a view-space vector back to world space.
  patch(
    'fog_vertex',
    'vFogDepth = - mvPosition.z;',
    'vFogDepth = - mvPosition.z;\n\tvFogWorld = cameraPosition + mvPosition.xyz * mat3( viewMatrix );'
  );
  patch('fog_pars_fragment', 'varying float vFogDepth;', `varying float vFogDepth;\n\tvarying vec3 vFogWorld;\n${HAZE_GLSL}`);
  patch(
    'fog_fragment',
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    /* glsl */ `vec3 hazeCol = fogColor;
	#ifdef FOG_EXP2
		if ( atmoParams.x > 0.5 ) {
			vec4 haze = atmoHaze( vFogWorld, fogColor, fogDensity );
			hazeCol = haze.rgb;
			fogFactor = haze.a;
		}
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeCol, fogFactor );`
  );

  installSunCascades();

  // --- Shared light ramp -------------------------------------------------------------------------
  chunks.lights_physical_pars_fragment =
    /* glsl */ `
#ifdef TOON_FACE
varying vec3 vToonFaceFwd;
#endif
float toonRamp( const in vec3 n, const in vec3 l ) {
  float x = dot( n, l );
  #if defined( TOON_FLAT )
    return 0.86;
  #elif defined( TOON_FACE )
    // Shade the whole face from the head direction; small normal details never cast blotches.
    float f = dot( normalize( normalize( vToonFaceFwd ) + n * 0.45 ), l );
    return mix( 0.34, 1.0, smoothstep( -0.18, 0.12, f ) );
  #elif defined( TOON_CHARACTER )
    return 0.62 * smoothstep( 0.0, 0.07, x ) + 0.38 * smoothstep( 0.44, 0.52, x );
  #else
    // Scenery keeps soft PBR light, bent toward the same two-tone look.
    x = saturate( x );
    return mix( x, 0.88 * smoothstep( 0.02, 0.5, x ), 0.6 );
  #endif
}
` + chunks.lights_physical_pars_fragment;
  patch(
    'lights_physical_pars_fragment',
    'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
    'float dotNL = toonRamp( geometryNormal, directLight.direction );'
  );
  chunks.lights_physical_fragment =
    /* glsl */ `
#if ! defined( TOON_CHARACTER ) && ! defined( NO_SNOW )
  if ( atmoParams.w > 0.01 ) {
    float upness = ( normal * mat3( viewMatrix ) ).y;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.69, 0.78 ), smoothstep( 0.25, 0.7, upness ) * atmoParams.w );
  }
#endif
` + chunks.lights_physical_fragment;
  chunks.lights_fragment_end += /* glsl */ `
#ifdef TOON_CHARACTER
{
  vec3 tV = normalize( vViewPosition );
  vec3 tSun = normalize( ( viewMatrix * vec4( atmoSun, 0.0 ) ).xyz );
  float tNV = saturate( dot( normal, tV ) );
  // Shadow side: flat tinted ambient instead of a noisy environment map.
  reflectedLight.indirectDiffuse = material.diffuseColor * toonAmbient;
  reflectedLight.indirectSpecular *= 0.3;
  reflectedLight.directSpecular *= 0.3;
  #if ! defined( TOON_FLAT ) && ! defined( TOON_FACE )
    float tRim = smoothstep( 0.62, 0.74, 1.0 - tNV ) * ( 0.3 + 0.7 * smoothstep( -0.3, 0.5, dot( normal, tSun ) ) );
    reflectedLight.directDiffuse += toonRim * tRim * TOON_CHARACTER * ( 0.25 + 0.75 * material.diffuseColor );
  #endif
  #ifdef TOON_HAIR
    vec3 tUp = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
    vec3 tT = normalize( tUp - normal * dot( tUp, normal ) + vec3( 0.0001 ) );
    float tTH = dot( tT, normalize( tSun + tV ) );
    float tBand = smoothstep( 0.80, 0.92, pow( max( 0.0, 1.0 - tTH * tTH ), 18.0 ) ) * smoothstep( 0.15, 0.5, tNV );
    reflectedLight.directSpecular += toonRim * tBand * 0.16 * ( 0.35 + material.diffuseColor * 2.0 );
  #endif
}
#endif
`;
  // Head direction for face shading, taken from the skinned head bone.
  chunks.skinning_pars_vertex += '\n#ifdef TOON_FACE\nvarying vec3 vToonFaceFwd;\n#endif\n';
  chunks.skinnormal_vertex += /* glsl */ `
#if defined( TOON_FACE ) && defined( USE_SKINNING )
  vToonFaceFwd = normalMatrix * ( skinMatrix * vec4( 0.0, 0.0, TOON_FACE, 0.0 ) ).xyz;
#endif
`;

  for (const lib of Object.values(THREE.ShaderLib)) Object.assign(lib.uniforms, atmosphereUniforms);
}

installAtmosphere();

export interface AtmosphereState {
  zenith: THREE.Color;
  horizon: THREE.Color;
  glow: THREE.Color;
  sun: THREE.Color;
  rim: THREE.Color;
  shadowTint: THREE.Color;
  tint: number;
  sunIntensity: number;
  ambientIntensity: number;
}

export function createAtmosphereState(): AtmosphereState {
  return {
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    glow: new THREE.Color(),
    sun: new THREE.Color(),
    rim: new THREE.Color(),
    shadowTint: new THREE.Color(),
    tint: 0,
    sunIntensity: 1,
    ambientIntensity: 1,
  };
}

const tmp = new THREE.Color();

/** Zone palette shifted to the given time of day and darkened by a heavenly tribulation (0..1). */
export function resolveAtmosphere(p: ZonePalette, time: SkyTime, tribulation: number, out: AtmosphereState): AtmosphereState {
  out.zenith.setHex(p.sky.zenith);
  out.horizon.setHex(p.sky.horizon);
  out.glow.setHex(p.sky.sunGlow);
  out.sun.setHex(p.light.sun);
  out.rim.setHex(p.toon.rim);
  out.shadowTint.setHex(p.toon.shadowTint);
  out.tint = p.sky.tint;
  out.sunIntensity = p.light.sunIntensity;
  out.ambientIntensity = p.light.ambient;
  const shift = TIME_OF_DAY[time];
  if (shift) {
    out.zenith.lerp(tmp.setHex(shift.zenith), shift.mix);
    out.horizon.lerp(tmp.setHex(shift.horizon), shift.mix);
    out.glow.lerp(tmp.setHex(shift.glow), shift.mix);
    out.sun.setHex(shift.sun);
    out.rim.setHex(shift.rim);
    out.tint = Math.max(p.sky.tint * 0.9, shift.tint);
    out.sunIntensity *= shift.sunScale;
    // Nights stay readable: deep shadows are for the day.
    out.ambientIntensity = shift.ambientScale * (time === 'night' ? 1 : p.light.ambient);
  }
  if (tribulation > 0.01) {
    out.zenith.lerp(tmp.setHex(0x0a0f24), tribulation * 0.8);
    out.horizon.lerp(tmp.setHex(0x1d2442), tribulation * 0.78);
    out.tint = Math.max(out.tint, tribulation * 0.95);
    out.sunIntensity *= 1 - tribulation * 0.68;
    out.ambientIntensity *= 1 - tribulation * 0.45;
  }
  return out;
}

let directOutput = false;

/** The "fast" preset draws straight to the screen, where Three.js mixes fog after the sRGB conversion. */
export function setAtmosphereDirectOutput(direct: boolean): void {
  directOutput = direct;
}

/** Pushes the open-zone state to every material. */
export function applyOutdoorAtmosphere(state: AtmosphereState, sunDir: THREE.Vector3, snow: number): void {
  sunDir.toArray(shared.atmoSun);
  tmp.copy(state.glow);
  if (directOutput) tmp.convertLinearToSRGB();
  tmp.toArray(shared.atmoGlow);
  shared.atmoParams[0] = 1;
  shared.atmoParams[3] = snow;
  setToonLight(state.shadowTint, state.rim, 0.56 * Math.max(state.ambientIntensity, 0.46) ** 0.4);
}

/** Caves and halls: plain distance fog, no height fog, no snow. */
export function applyIndoorAtmosphere(ambientSky: number, sunDir: THREE.Vector3, level: number): void {
  sunDir.toArray(shared.atmoSun);
  shared.atmoParams[0] = 0;
  shared.atmoParams[3] = 0;
  setToonLight(tmp.setHex(ambientSky), new THREE.Color(0xffe7bd), level);
}

function setToonLight(shadowTint: THREE.Color, rim: THREE.Color, level: number): void {
  // Normalise the tint so its hue never changes the overall brightness.
  const max = Math.max(shadowTint.r, shadowTint.g, shadowTint.b, 0.001);
  for (const [i, c] of [shadowTint.r, shadowTint.g, shadowTint.b].entries()) {
    shared.toonAmbient[i] = level * (0.45 + 0.55 * (c / max));
  }
  rim.toArray(shared.toonRim);
}
