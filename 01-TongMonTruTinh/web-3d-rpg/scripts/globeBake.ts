import { FAR_LANDS, TERRITORIES } from '../src/ui/worldGlobe';

/**
 * Paints the pictures in public/textures/globe. Runs only from scripts/bake-globe.mjs, never in the game:
 * this shader takes many seconds to compile. Run it again after moving a zone or a far land.
 */
const RAD = Math.PI / 180;
const direction = (lon: number, lat: number): number[] => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
const list = (values: readonly number[]): string => values.map((v) => v.toFixed(4)).join(',');
const vec3 = (v: readonly number[]): string => `vec3(${list(v)})`;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize; uniform int uMode;
const int ZONES = ${TERRITORIES.length};
const int LANDS = ${FAR_LANDS.length};
vec3 zoneDir(int i){ ${TERRITORIES.map((t, i) => `if(i==${i}) return ${vec3(direction(t.lon, t.lat))};`).join(' ')} return vec3(0.); }
vec3 zoneLow(int i){ ${TERRITORIES.map((t, i) => `if(i==${i}) return ${vec3(t.low)};`).join(' ')} return vec3(0.); }
vec3 zoneHigh(int i){ ${TERRITORIES.map((t, i) => `if(i==${i}) return ${vec3(t.high)};`).join(' ')} return vec3(0.); }
vec4 landSpot(int i){ ${FAR_LANDS.map((l, i) => `if(i==${i}) return vec4(${list(direction(l.lon, l.lat))},${(l.size * RAD).toFixed(4)});`).join(' ')} return vec4(0.); }
float hash(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*noise(p); p=p*2.03+vec3(17.1,9.2,4.7); a*=.5; } return s; }
float ridge(vec3 p){ float s=0., a=.55; for(int i=0;i<4;i++){ float n=1.-abs(noise(p)*2.-1.); s+=a*n*n; p=p*2.1+vec3(5.3,1.9,8.1); a*=.5; } return s; }
float home(vec3 p){ float m=0.; for(int i=0;i<ZONES;i++){ float d=acos(clamp(dot(p,zoneDir(i)),-1.,1.)); m=max(m,1.-d/.56); } return min(m,.74); }
/* Above 0 is land. */
float elevation(vec3 p){
  float m=home(p);
  for(int i=0;i<LANDS;i++){ vec4 l=landSpot(i); float d=acos(clamp(dot(p,l.xyz),-1.,1.)); m=max(m,1.-d/(l.w*1.5)); }
  float e=(m-.42)*1.15+(fbm(p*3.4+3.)-.5)*1.05;
  e=max(e,(fbm(p*9.+40.)-.69)*1.6);
  if(e>0.) e+=ridge(p*8.)*smoothstep(0.,.3,e)*.34;
  return e; }
void main(){
  float lon=(gl_FragCoord.x/uSize.x-.5)*6.2831853, la=(gl_FragCoord.y/uSize.y-.5)*3.1415927;
  vec3 p=vec3(cos(la)*sin(lon),sin(la),cos(la)*cos(lon));
  if(uMode==4){ vec3 cp=p*3.2+(fbm(p*2.3)-.5)*2.2; gl_FragColor=vec4(vec3((fbm(cp)-.25)*2.),1.); return; }
  if(uMode==5){ gl_FragColor=vec4(vec3((fbm(p*18.)-.25)*2.),1.); return; }
  float e=elevation(p);
  float land=smoothstep(-.004,.006,e);
  if(uMode==3){ gl_FragColor=vec4(vec3(land),1.); return; }
  if(uMode==1||uMode==2){
    vec3 east=normalize(cross(vec3(0,1,0),p)+1e-5), north=cross(p,east);
    float s=.006, g=(elevation(normalize(p+(uMode==1?east:north)*s))-e)/s;
    gl_FragColor=vec4(vec3(.5+g*mix(.012,.12,land)*.6),1.); return; }
  float lat=abs(p.y);
  /* Which zone owns this spot; the wobble keeps borders from being straight. */
  vec3 w=normalize(p+(vec3(fbm(p*5.),fbm(p*5.+9.),fbm(p*5.+21.))-.5)*.22);
  float d1=9., d2=9.; int own=0;
  for(int i=0;i<ZONES;i++){ float d=acos(clamp(dot(w,zoneDir(i)),-1.,1.)); if(d<d1){ d2=d1; d1=d; own=i; } else if(d<d2) d2=d; }
  float mine=smoothstep(.02,.09,home(p));
  if(uMode==6){
    /* Red: which zone, in steps of 12. Green: .6 inside it, rising to 1 along its border. */
    float m=mine*land*(.6+.4*(1.-smoothstep(.0,.045,d2-d1)));
    gl_FragColor=vec4(float(own)*12./255.,m,0.,1.); return; }
  float wet=fbm(p*4.+60.);
  float high=smoothstep(.12,.62,e+wet*.12-.05);
  vec3 wildLand=mix(vec3(.55,.45,.27),vec3(.2,.38,.2),smoothstep(.42,.56,wet+.12*lat));
  wildLand=mix(wildLand,vec3(.45,.41,.36),high);
  wildLand=mix(wildLand,vec3(.88,.93,.97),smoothstep(.72,.86,lat+wet*.1));
  vec3 ground=mix(wildLand*.82,mix(zoneLow(own),zoneHigh(own),high),mine);
  ground*=.86+.28*fbm(p*26.);
  ground=mix(ground,vec3(.95,.97,1.),smoothstep(.55,.8,e)*.7*(1.-mine));
  ground=mix(vec3(.8,.72,.5),ground,smoothstep(0.,.035,e));
  vec3 sea=mix(vec3(.13,.5,.56),vec3(.02,.13,.27),smoothstep(0.,.34,-e));
  vec3 col=mix(sea,ground,land);
  float edge=(1.-smoothstep(.004,.012,d2-d1))*mine*land;
  gl_FragColor=vec4(mix(col,vec3(.98,.82,.45),edge*.6),1.);
}`;

/** Name, shader mode, width (height is half), WebP quality. Names match GLOBE_TEXTURES in worldGlobe.ts. */
const PICTURES: ReadonlyArray<readonly [string, number, number, number]> = [
  ['color', 0, 4096, 0.88],
  ['bump-east', 1, 2048, 0.9],
  ['bump-north', 2, 2048, 0.9],
  ['land', 3, 2048, 0.9],
  ['cloud', 4, 1024, 0.9],
  ['noise', 5, 1024, 0.9],
  // Lossless: a blurred zone number would name another zone.
  ['zones', 6, 2048, 1],
];

/** Every picture as a data URL, north at the top. */
export async function bakeGlobe(): Promise<Record<string, string>> {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true })!;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const out: Record<string, string> = {};
  gl.enable(gl.SCISSOR_TEST);
  for (const [name, mode, width, quality] of PICTURES) {
    canvas.width = width;
    canvas.height = width / 2;
    gl.viewport(0, 0, width, width / 2);
    gl.uniform2f(gl.getUniformLocation(program, 'uSize'), width, width / 2);
    gl.uniform1i(gl.getUniformLocation(program, 'uMode'), mode);
    // In tiles, so that no single draw is long enough for the driver to give up on.
    for (let y = 0; y < width / 2; y += 256) {
      for (let x = 0; x < width; x += 256) {
        gl.scissor(x, y, 256, 256);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.finish();
      }
    }
    out[name] = canvas.toDataURL('image/webp', quality);
  }
  return out;
}
