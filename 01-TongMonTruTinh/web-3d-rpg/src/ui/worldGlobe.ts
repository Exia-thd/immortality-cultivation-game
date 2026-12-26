import { getOpenWorldRegion, OPEN_WORLD_REGIONS, OPEN_ZONE_PLAYABLE_RADIUS, type OpenWorldRegionId } from '../core/openWorldGenerator';
import { getZoneVillages } from '../core/wilds';
import type { MapHitTarget } from './worldMapRenderer';

const RAD = Math.PI / 180;
/** Degrees on the globe between the middle of a zone and its edge. */
const ZONE_DEGREES = 13;

interface Territory {
  id: OpenWorldRegionId;
  icon: string;
  lon: number;
  lat: number;
  stroke: string;
  low: readonly [number, number, number];
  high: readonly [number, number, number];
}

/** Where the six zones lie on the globe. Neighbours follow the portals: west to east, south to north. */
export const TERRITORIES: readonly Territory[] = [
  { id: 'sanctuary', icon: '🏯', lon: -41, lat: -11, stroke: '#34d399', low: [0.22, 0.46, 0.25], high: [0.5, 0.56, 0.4] },
  { id: 'bamboo_forest', icon: '🎋', lon: -3, lat: -19, stroke: '#4ade80', low: [0.1, 0.36, 0.17], high: [0.32, 0.5, 0.26] },
  { id: 'peach_valley', icon: '🌸', lon: -36, lat: 25, stroke: '#f472b6', low: [0.52, 0.38, 0.38], high: [0.78, 0.52, 0.56] },
  { id: 'snow_peaks', icon: '❄️', lon: 1, lat: 31, stroke: '#7dd3fc', low: [0.62, 0.7, 0.75], high: [0.94, 0.97, 1] },
  { id: 'volcanic_basin', icon: '🌋', lon: 35, lat: -15, stroke: '#fb923c', low: [0.34, 0.2, 0.15], high: [0.62, 0.27, 0.12] },
  { id: 'thunder_ruins', icon: '⚡', lon: 39, lat: 23, stroke: '#c084fc', low: [0.34, 0.3, 0.46], high: [0.56, 0.5, 0.7] },
];

/** Lands beyond the six zones: scenery with names, nothing to enter yet. */
const FAR_LANDS: ReadonlyArray<{ name: string; lon: number; lat: number; size: number }> = [
  { name: 'BẮC MINH BĂNG NGUYÊN', lon: 60, lat: 74, size: 21 },
  { name: 'TÂY MẠC HOANG THỔ', lon: -98, lat: 14, size: 23 },
  { name: 'NAM CƯƠNG VẠN YÊU', lon: -78, lat: -46, size: 19 },
  { name: 'ĐÔNG HẢI TIÊN CHÂU', lon: 92, lat: 4, size: 12 },
  { name: 'THƯƠNG LAN CỔ LỤC', lon: 152, lat: 30, size: 25 },
  { name: 'HẮC UYÊN CHI ĐỊA', lon: 158, lat: -32, size: 21 },
  { name: 'NAM CỰC HUYỀN BĂNG', lon: 20, lat: -80, size: 20 },
  { name: 'BỒNG LAI ĐẢO', lon: 73, lat: -34, size: 6 },
];

const SEAS: ReadonlyArray<{ name: string; lon: number; lat: number }> = [
  { name: 'Đông Hải', lon: 66, lat: 3 },
  { name: 'Nam Minh', lon: 6, lat: -48 },
  { name: 'Tây Hải', lon: -69, lat: 6 },
  { name: 'Bắc Hải', lon: -30, lat: 56 },
];

const LINKS: ReadonlyArray<readonly [OpenWorldRegionId, OpenWorldRegionId]> = [
  ['sanctuary', 'peach_valley'],
  ['sanctuary', 'bamboo_forest'],
  ['peach_valley', 'snow_peaks'],
  ['bamboo_forest', 'snow_peaks'],
  ['bamboo_forest', 'volcanic_basin'],
  ['snow_peaks', 'thunder_ruins'],
  ['volcanic_basin', 'thunder_ruins'],
];

type Vec3 = readonly [number, number, number];
const direction = (lon: number, lat: number): Vec3 => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
const list = (values: readonly number[]): string => values.map((v) => v.toFixed(4)).join(',');
const vec3 = (v: readonly number[]): string => `vec3(${list(v)})`;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize; uniform vec2 uView; uniform float uRadius; uniform float uTime; uniform float uPick; uniform float uHover;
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
  vec2 q=(gl_FragCoord.xy-.5*uSize)/uRadius;
  float r2=dot(q,q);
  vec3 sun=normalize(vec3(-.55,.6,.62));
  if(r2>1.){
    float d=sqrt(r2)-1.;
    vec2 cell=floor(gl_FragCoord.xy/3.);
    float star=step(.9965,hash(vec3(cell,7.)))*(.35+.65*hash(vec3(cell,2.)))*(.7+.3*sin(uTime*1.5+cell.x));
    float neb=fbm(vec3(gl_FragCoord.xy/uSize.y*2.6,2.));
    vec3 sky=mix(vec3(.012,.022,.05),vec3(.07,.06,.15),smoothstep(.35,.75,neb))+star*vec3(.95,.92,.8);
    float side=.45+.55*max(0.,dot(normalize(q),normalize(sun.xy)));
    sky+=vec3(.3,.66,.86)*exp(-d*13.)*.75*side+vec3(.95,.78,.42)*exp(-d*70.)*.5*side;
    gl_FragColor=vec4(sky,1.); return; }
  vec3 n=vec3(q,sqrt(1.-r2));
  float cy=cos(uView.y), sy=sin(uView.y), cx=cos(uView.x), sx=sin(uView.x);
  vec3 t=vec3(n.x, n.y*cy+n.z*sy, -n.y*sy+n.z*cy);
  vec3 p=vec3(t.x*cx+t.z*sx, t.y, -t.x*sx+t.z*cx);
  float e=elevation(p);
  vec3 east=normalize(cross(vec3(0,1,0),p)+1e-5), north=cross(p,east);
  float s=.006;
  float ge=(elevation(normalize(p+east*s))-e)/s, gn=(elevation(normalize(p+north*s))-e)/s;
  float land=smoothstep(-.004,.006,e);
  vec3 lt=vec3(sun.x, sun.y*cy+sun.z*sy, -sun.y*sy+sun.z*cy);
  vec3 lp=vec3(lt.x*cx+lt.z*sx, lt.y, -lt.x*sx+lt.z*cx);
  vec3 bump=normalize(p-(east*ge+north*gn)*mix(.012,.12,land));
  float light=max(0.,dot(bump,lp));
  float lat=abs(p.y);
  /* Which zone owns this spot; the wobble keeps borders from being straight. */
  vec3 w=normalize(p+(vec3(fbm(p*5.),fbm(p*5.+9.),fbm(p*5.+21.))-.5)*.22);
  float d1=9., d2=9.; int own=0;
  for(int i=0;i<ZONES;i++){ float d=acos(clamp(dot(w,zoneDir(i)),-1.,1.)); if(d<d1){ d2=d1; d1=d; own=i; } else if(d<d2) d2=d; }
  float mine=smoothstep(.02,.09,home(p));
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
  sea+=vec3(.05,.1,.11)*smoothstep(.56,.72,fbm(p*18.+vec3(uTime*.03,0,0)));
  vec3 col=mix(sea,ground,land);
  float edge=(1.-smoothstep(.004,.012,d2-d1))*mine*land;
  col=mix(col,vec3(.98,.82,.45),edge*.6);
  float pick=float(own==int(uPick+.5))*mine*land, hov=float(own==int(uHover+.5))*mine*land*step(-.5,uHover);
  col+=col*(pick*.28+hov*.2)+vec3(.25,.18,.05)*pick*(1.-smoothstep(.0,.045,d2-d1));
  col*=.26+.98*light;
  float lon=atan(p.x,p.z), la=asin(clamp(p.y,-1.,1.));
  vec2 g=abs(fract(vec2(lon,la)/.2618+.5)-.5)*.2618; g.x*=cos(la);
  float px=1.2/uRadius;
  col+=vec3(.5,.42,.22)*.12*(1.-smoothstep(px*.5,px*1.4,min(g.x,g.y)));
  float shine=pow(max(0.,dot(reflect(-lp,normalize(p-(east*ge+north*gn)*.02)),normalize(vec3(-sx*cy,sy,cx*cy)))),38.);
  col+=vec3(1.,.93,.75)*shine*.35*(1.-land);
  /* A drifting sea of clouds, thinner over the six zones so they stay readable. */
  vec3 cp=p*3.2+vec3(uTime*.012,0,uTime*.008); cp+=(fbm(p*2.3+uTime*.006)-.5)*2.2;
  float cloud=smoothstep(.53,.74,fbm(cp))*mix(.85,.22,smoothstep(.05,.3,home(p)));
  cloud*=1.-smoothstep(2.,5.,uRadius/uSize.y*2.2)*.75;
  col=mix(col,vec3(.96,.97,1.)*(.3+.85*max(0.,dot(p,lp))),cloud);
  float rim=pow(1.-n.z,3.2);
  col=mix(col,vec3(.36,.7,.9)*(.35+.8*max(0.,dot(n,sun))),rim*.75);
  gl_FragColor=vec4(pow(col,vec3(.92)),1.);
}`;

interface GlobeGl {
  canvas: HTMLCanvasElement;
  draw: (w: number, h: number, view: GlobeView, radius: number, time: number, pick: number, hover: number) => void;
}

let shared: GlobeGl | null | undefined;

/** One small WebGL surface for the whole session; the map window copies its picture. */
function getGl(): GlobeGl | null {
  if (shared !== undefined) return shared;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return (shared = null);
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error('World globe shader:', gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return (shared = null);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  const [size, view, radius, time, pick, hover] = ['uSize', 'uView', 'uRadius', 'uTime', 'uPick', 'uHover'].map(at);
  // After a lost context the plain disc takes over until the game restarts.
  canvas.addEventListener('webglcontextlost', () => (shared = null));
  shared = {
    canvas,
    draw: (w, h, v, r, tm, p, hv) => {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(size, w, h);
      gl.uniform2f(view, v.lon * RAD, v.lat * RAD);
      gl.uniform1f(radius, r);
      gl.uniform1f(time, tm);
      gl.uniform1f(pick, p);
      gl.uniform1f(hover, hv);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return shared;
}

/** The point of the globe facing the viewer, in degrees. */
export interface GlobeView {
  lon: number;
  lat: number;
}

export function globeRadius(height: number, zoom: number): number {
  return height * 0.46 * zoom;
}

/** Screen offset from the middle of the globe, or null on its far side. */
export function projectOnGlobe(lon: number, lat: number, view: GlobeView, radius: number): { x: number; y: number; depth: number } | null {
  const [px, py, pz] = direction(lon - view.lon, lat);
  const c = Math.cos(view.lat * RAD);
  const s = Math.sin(view.lat * RAD);
  const depth = py * s + pz * c;
  return depth > 0.05 ? { x: px * radius, y: -(py * c - pz * s) * radius, depth } : null;
}

export function territoryOf(id: OpenWorldRegionId): { lon: number; lat: number } {
  return TERRITORIES.find((t) => t.id === id)!;
}

/** Degrees on the globe for a place inside a zone. */
function placeOnGlobe(t: Territory, x: number, z: number): { lon: number; lat: number } {
  const k = ZONE_DEGREES / OPEN_ZONE_PLAYABLE_RADIUS;
  return { lon: t.lon + (x * k) / Math.cos(t.lat * RAD), lat: t.lat - z * k };
}

export interface GlobeOptions {
  currentZoneId: OpenWorldRegionId;
  isOpenWorld: boolean;
  selectedZoneId: OpenWorldRegionId;
  hoveredId: string | null;
  unlockedWaypoints: ReadonlySet<string>;
  playerPos?: { x: number; z: number };
  zoom: number;
  view: GlobeView;
  time: number;
}

/** Villages appear on the globe from this zoom on, and can then be clicked. */
const VILLAGE_ZOOM = 2.6;

/** The world as a globe: painted by the GPU, with names and symbols on top. Returns what can be clicked. */
export function renderWorldGlobe(canvas: HTMLCanvasElement, o: GlobeOptions): MapHitTarget[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const W = canvas.width;
  const H = canvas.height;
  const radius = globeRadius(H, o.zoom);
  const targets: MapHitTarget[] = [];
  const gl = getGl();
  if (gl) {
    gl.draw(W, H, o.view, radius, o.time, TERRITORIES.findIndex((t) => t.id === o.selectedZoneId), TERRITORIES.findIndex((t) => t.id === o.hoveredId));
    ctx.drawImage(gl.canvas, 0, 0);
  } else {
    ctx.fillStyle = '#050d18';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#12455c';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  const at = (lon: number, lat: number): { x: number; y: number; depth: number } | null => {
    const p = projectOnGlobe(lon, lat, o.view, radius);
    return p && { x: W / 2 + p.x, y: H / 2 + p.y, depth: p.depth };
  };
  const text = (s: string, x: number, y: number, font: string, fill: string): void => {
    ctx.font = font;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(6,12,24,0.8)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(s, x, y);
  };
  ctx.save();
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  const grow = Math.min(1.7, Math.sqrt(Math.max(1, o.zoom)));
  for (const l of FAR_LANDS) {
    const p = at(l.lon, l.lat);
    if (!p) continue;
    ctx.globalAlpha = Math.min(1, p.depth * 1.8) * 0.8;
    text(l.name, p.x, p.y, `700 ${Math.round(12 * grow)}px 'Noto Serif', Georgia, serif`, '#f3e3b8');
    text('chưa khai mở', p.x, p.y + 15 * grow, `italic 500 ${Math.round(10 * grow)}px sans-serif`, '#cbd5e1');
  }
  for (const s of SEAS) {
    const p = at(s.lon, s.lat);
    if (!p) continue;
    ctx.globalAlpha = Math.min(1, p.depth * 1.6) * 0.65;
    text(s.name, p.x, p.y, `italic 600 ${Math.round(13 * grow)}px 'Noto Serif', Georgia, serif`, '#a5dbe8');
  }
  ctx.globalAlpha = 1;

  // Roads between the gates.
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(253,224,130,0.75)';
  for (const [aId, bId] of LINKS) {
    const a = territoryOf(aId);
    const b = territoryOf(bId);
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 16; i++) {
      const p = at(a.lon + ((b.lon - a.lon) * i) / 16, a.lat + ((b.lat - a.lat) * i) / 16);
      if (p && pen) ctx.lineTo(p.x, p.y);
      else if (p) ctx.moveTo(p.x, p.y);
      pen = p !== null;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const t of TERRITORIES) {
    const p = at(t.lon, t.lat);
    if (!p) continue;
    const region = OPEN_WORLD_REGIONS.find((r) => r.id === t.id)!;
    const isHere = o.isOpenWorld && o.currentZoneId === t.id;
    const bright = o.hoveredId === t.id || o.selectedZoneId === t.id;
    ctx.globalAlpha = Math.min(1, p.depth * 2.2);
    targets.push({
      kind: 'region',
      id: t.id,
      label: region.name,
      sublabel: `${region.recommendedLevel} · ${region.recommendedRealm} — Nhấp để mở bản đồ vùng · Nhấp đúp để Truyền Tống`,
      zoneId: t.id,
      x: p.x,
      y: p.y,
      radius: radius * Math.sin(ZONE_DEGREES * RAD) * 0.95,
      unlocked: o.unlockedWaypoints.has(`wp-${t.id}`),
    });
    if (o.zoom >= VILLAGE_ZOOM) {
      for (const v of getZoneVillages(t.id)) {
        const place = placeOnGlobe(t, v.x, v.z);
        const q = at(place.lon, place.lat);
        if (!q || q.x < -20 || q.x > W + 20 || q.y < -20 || q.y > H + 20) continue;
        const id = `wp-${v.id}`;
        const known = o.unlockedWaypoints.has(id);
        ctx.beginPath();
        ctx.arc(q.x, q.y, o.hoveredId === id ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = known ? '#38bdf8' : '#f5e6bf';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(6,12,24,0.85)';
        ctx.stroke();
        if (o.zoom >= 3.6 || o.hoveredId === id) text(v.name.vi, q.x, q.y - 9, '600 11px sans-serif', '#fdf4d8');
        targets.push({ kind: 'waypoint', id, label: v.name.vi, sublabel: 'Nhấp để Truyền Tống tới thôn', zoneId: t.id, x: q.x, y: q.y, radius: 10, unlocked: known });
      }
    }
    ctx.font = `${Math.round(24 * grow)}px sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.icon, p.x, p.y - 8 * grow);
    text(getOpenWorldRegion(t.id).name, p.x, p.y + 12 * grow, `800 ${Math.round(14 * grow)}px sans-serif`, bright ? '#fde047' : '#ffffff');
    text(`T${region.tierLevel} · ${region.recommendedLevel}`, p.x, p.y + 28 * grow, `700 ${Math.round(11 * grow)}px sans-serif`, t.stroke);

    if (isHere) {
      const here = o.playerPos ? placeOnGlobe(t, o.playerPos.x, o.playerPos.z) : t;
      const q = at(here.lon, here.lat) ?? p;
      const wave = (o.time * 0.7) % 1;
      ctx.strokeStyle = `rgba(56,189,248,${1 - wave})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 7 + wave * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(q.x, q.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      text('Bạn ở đây', q.x, p.y - 34 * grow, `700 ${Math.round(11 * grow)}px sans-serif`, '#7dd3fc');
    }
  }
  ctx.restore();
  return targets;
}
