import { getOpenWorldRegion, levelLabel, OPEN_WORLD_REGIONS, OPEN_ZONE_PLAYABLE_RADIUS, type OpenWorldRegionId, ZONE_PORTALS } from '../core/openWorldGenerator';
import { getZoneVillages } from '../core/wilds';
import { loc } from '../core/english';
import { FAR_ZONES } from '../data/zones/far';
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

/** Where the zones lie on the globe, in the order of OPEN_WORLD_REGIONS. Neighbours follow the portals: west to east, south to north. */
export const TERRITORIES: readonly Territory[] = [
  { id: 'sanctuary', icon: '🏯', lon: -41, lat: -11, stroke: '#34d399', low: [0.22, 0.46, 0.25], high: [0.5, 0.56, 0.4] },
  { id: 'bamboo_forest', icon: '🎋', lon: -3, lat: -19, stroke: '#4ade80', low: [0.1, 0.36, 0.17], high: [0.32, 0.5, 0.26] },
  { id: 'peach_valley', icon: '🌸', lon: -36, lat: 25, stroke: '#f472b6', low: [0.52, 0.38, 0.38], high: [0.78, 0.52, 0.56] },
  { id: 'snow_peaks', icon: '❄️', lon: 1, lat: 31, stroke: '#7dd3fc', low: [0.62, 0.7, 0.75], high: [0.94, 0.97, 1] },
  { id: 'volcanic_basin', icon: '🌋', lon: 35, lat: -15, stroke: '#fb923c', low: [0.34, 0.2, 0.15], high: [0.62, 0.27, 0.12] },
  { id: 'thunder_ruins', icon: '⚡', lon: 39, lat: 23, stroke: '#c084fc', low: [0.34, 0.3, 0.46], high: [0.56, 0.5, 0.7] },
  ...FAR_ZONES.map(({ id, globe }) => ({ id, ...globe })),
];

/** Lands beyond the zones: scenery with names, nothing to enter yet. */
export const FAR_LANDS: ReadonlyArray<{ name: string; lon: number; lat: number; size: number }> = [
  { name: 'BẮC MINH BĂNG NGUYÊN', lon: 60, lat: 74, size: 21 },
  { name: 'TÂY MẠC HOANG THỔ', lon: -98, lat: 14, size: 23 },
  { name: 'VẠN YÊU SƠN MẠCH', lon: -100, lat: -42, size: 19 },
  { name: 'THƯƠNG LAN CỔ LỤC', lon: -150, lat: 20, size: 20 },
  { name: 'HẮC UYÊN CHI ĐỊA', lon: -150, lat: -25, size: 16 },
  { name: 'NAM CỰC HUYỀN BĂNG', lon: 20, lat: -84, size: 15 },
];

const SEAS: ReadonlyArray<{ name: string; lon: number; lat: number }> = [
  { name: 'Đông Hải', lon: 98, lat: 5 },
  { name: 'Nam Minh', lon: -80, lat: -68 },
  { name: 'Tây Hải', lon: -69, lat: 6 },
  { name: 'Bắc Hải', lon: -30, lat: 56 },
];

/** Every pair of zones joined by gates, once. */
const LINKS: ReadonlyArray<readonly [OpenWorldRegionId, OpenWorldRegionId]> = OPEN_WORLD_REGIONS.flatMap(({ id }, i) =>
  ZONE_PORTALS[id].filter((p) => OPEN_WORLD_REGIONS.findIndex((r) => r.id === p.toZone) > i).map((p) => [id, p.toZone] as const)
);

type Vec3 = readonly [number, number, number];
const direction = (lon: number, lat: number): Vec3 => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize, uView; uniform float uRadius, uTime; uniform int uPick, uHover;
uniform sampler2D uColor, uBumpE, uBumpN, uLand, uCloud, uNoise, uZones;
out vec4 outColor;
float hash(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 q=(gl_FragCoord.xy-.5*uSize)/uRadius;
  float r=length(q);
  vec3 sun=normalize(vec3(-.55,.6,.62));

  /* Space around the globe. */
  float d=max(0.,r-1.);
  vec2 cell=floor(gl_FragCoord.xy/3.);
  float star=step(.9965,hash(cell))*(.35+.65*hash(cell+71.))*(.7+.3*sin(uTime*1.5+cell.x));
  float neb=textureLod(uNoise,gl_FragCoord.xy/uSize.y*.14+.1,0.).r*.5+.25;
  vec3 sky=mix(vec3(.012,.022,.05),vec3(.07,.06,.15),smoothstep(.35,.75,neb))+star*vec3(.95,.92,.8);
  float side=.45+.55*max(0.,dot(q/max(r,1e-3),normalize(sun.xy)));
  sky+=vec3(.3,.66,.86)*exp(-d*13.)*.75*side+vec3(.95,.78,.42)*exp(-d*70.)*.5*side;

  /* The globe, turned to face uView. */
  vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
  if(r>1.) n=vec3(q/r,0.);
  float cy=cos(uView.y), sy=sin(uView.y), cx=cos(uView.x), sx=sin(uView.x);
  vec3 t=vec3(n.x, n.y*cy+n.z*sy, -n.y*sy+n.z*cy);
  vec3 p=vec3(t.x*cx+t.z*sx, t.y, -t.x*sx+t.z*cx);
  vec3 lt=vec3(sun.x, sun.y*cy+sun.z*sy, -sun.y*sy+sun.z*cy);
  vec3 lp=vec3(lt.x*cx+lt.z*sx, lt.y, -lt.x*sx+lt.z*cx);
  float lon=atan(p.x,p.z), la=asin(clamp(p.y,-1.,1.));
  vec2 uv=vec2(lon/6.2831853,la/3.1415927)+.5;
  /* Where longitude wraps round, its slope is taken from a copy that wraps on the other side. */
  float other=fract(uv.x+.5);
  vec2 gx=dFdx(uv), gy=dFdy(uv);
  if(fwidth(uv.x)>fwidth(other)){ gx.x=dFdx(other); gy.x=dFdy(other); }
  float land=textureGrad(uLand,uv,gx,gy).r;
  vec2 g=(vec2(textureGrad(uBumpE,uv,gx,gy).r,textureGrad(uBumpN,uv,gx,gy).r)-.502)/.6;
  /* Red names the zone, green is .6 inside it and rises to 1 along its border. */
  float zone=textureGrad(uZones,uv,gx,gy).g;
  ivec2 grain0=textureSize(uZones,0);
  int own=int(texelFetch(uZones,min(ivec2(uv*vec2(grain0)),grain0-1),0).r*255./12.+.5);
  vec3 east=normalize(cross(vec3(0,1,0),p)+1e-5), north=cross(p,east);
  vec3 tilt=east*g.x+north*g.y;
  float light=max(0.,dot(normalize(p-tilt),lp));
  vec3 col=textureGrad(uColor,uv,gx,gy).rgb;
  /* Fine grain that the picture is too coarse for once the player zooms in. */
  float close=smoothstep(1.,3.,uRadius/uSize.y);
  float grain=textureGrad(uNoise,uv*vec2(12.,6.),gx*12.,gy*6.).r-.5;
  col*=1.+grain*.45*close*land;
  col+=vec3(.05,.1,.11)*smoothstep(.62,.94,textureGrad(uNoise,uv+vec2(uTime*.0006,0.),gx,gy).r)*(1.-land);
  float pick=own==uPick?zone:0., hov=own==uHover?zone:0.;
  col+=col*(min(1.,pick/.6)*.28+min(1.,hov/.6)*.2)+vec3(.25,.18,.05)*max(0.,pick-.6)*2.5;
  col*=.26+.98*light;
  vec2 grid=abs(fract(vec2(lon,la)/.2618+.5)-.5)*.2618; grid.x*=cos(la);
  float px=1.2/uRadius;
  col+=vec3(.5,.42,.22)*.12*(1.-smoothstep(px*.5,px*1.4,min(grid.x,grid.y)));
  float shine=pow(max(0.,dot(reflect(-lp,normalize(p-tilt*1.6)),normalize(vec3(-sx*cy,sy,cx*cy)))),38.);
  col+=vec3(1.,.93,.75)*shine*.35*(1.-land);
  /* Two layers of cloud drift past each other, thinner over the zones so they stay readable. */
  float over=min(1.,zone/.6);
  float puff=textureGrad(uCloud,uv+vec2(uTime*.0011,0.),gx,gy).r+(textureGrad(uCloud,uv+vec2(.37-uTime*.0007,0.),gx,gy).r-.5)*.4;
  float cloud=smoothstep(.56,.98,puff)*mix(.85,.22,over);
  cloud*=1.-smoothstep(2.,5.,uRadius/uSize.y*2.2)*.75;
  col=mix(col,vec3(.96,.97,1.)*(.3+.85*max(0.,dot(p,lp))),cloud);
  float rim=pow(1.-n.z,3.2);
  col=mix(col,vec3(.36,.7,.9)*(.35+.8*max(0.,dot(n,sun))),rim*.75);
  col=pow(max(col,0.),vec3(.92));
  outColor=vec4(mix(col,sky,smoothstep(-.75,.75,(r-1.)*uRadius)),1.);
}`;

/** Pictures in public/textures/globe with their uniforms, painted beforehand by scripts/bake-globe.mjs. */
const GLOBE_TEXTURES: ReadonlyArray<{ file: string; uniform: string; gray: boolean }> = [
  { file: 'color', uniform: 'uColor', gray: false },
  { file: 'bump-east', uniform: 'uBumpE', gray: true },
  { file: 'bump-north', uniform: 'uBumpN', gray: true },
  { file: 'land', uniform: 'uLand', gray: true },
  { file: 'cloud', uniform: 'uCloud', gray: true },
  { file: 'noise', uniform: 'uNoise', gray: true },
  { file: 'zones', uniform: 'uZones', gray: false },
];

interface GlobeGl {
  canvas: HTMLCanvasElement;
  draw: (w: number, h: number, view: GlobeView, radius: number, time: number, pick: number, hover: number) => void;
}

let shared: GlobeGl | null = null;
let loading: Promise<void> | null = null;
let steps = 0;

/** 0..1 while the globe is being prepared; 1 once it can be drawn, or once it is clear that it never will be. */
export function globeProgress(): number {
  return Math.min(1, steps / (GLOBE_TEXTURES.length + 1));
}

/** Prepares the globe without holding up the game. Safe to call many times. */
export function loadGlobe(): Promise<void> {
  loading ??= build()
    .catch((error: unknown) => console.error('World globe:', error))
    .finally(() => (steps = Infinity));
  return loading;
}

const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 12));

/** One WebGL surface for the whole session; the map window copies its picture. */
async function build(): Promise<void> {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);

  // The driver compiles while the pictures arrive.
  let uploads: Promise<void> = Promise.resolve();
  await Promise.all(
    GLOBE_TEXTURES.map(async ({ file, gray }, unit) => {
      const response = await fetch(`/textures/globe/${file}.webp`);
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      const picture = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      uploads = uploads.then(pause).then(() => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        if (gray) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        picture.close();
        steps++;
      });
      await uploads;
    })
  );
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await pause();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  GLOBE_TEXTURES.forEach((t, unit) => gl.uniform1i(at(t.uniform), unit));
  const [size, view, radius, time, picked, hovered] = ['uSize', 'uView', 'uRadius', 'uTime', 'uPick', 'uHover'].map(at);
  // After a lost context the plain disc takes over until the game restarts.
  canvas.addEventListener('webglcontextlost', () => (shared = null));
  const draw: GlobeGl['draw'] = (w, h, v, r, tm, pick, hover) => {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(size, w, h);
    gl.uniform2f(view, v.lon * RAD, v.lat * RAD);
    gl.uniform1f(radius, r);
    gl.uniform1f(time, tm);
    gl.uniform1i(picked, pick);
    gl.uniform1i(hovered, hover);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // The first draw does the driver's last work; better here than when the window opens.
  draw(64, 64, { lon: 0, lat: 0 }, 30, 0, -1, -1);
  shared = { canvas, draw };
}

/** The point of the globe facing the viewer, in degrees. */
export interface GlobeView {
  lon: number;
  lat: number;
}

export function globeRadius(height: number, zoom: number): number {
  return height * 0.46 * zoom;
}

/** The interface font: it has every Vietnamese capital, which the serif fallbacks lack. */
const LABEL_FONT = "'Be Vietnam Pro', 'Segoe UI', sans-serif";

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
  const gl = shared;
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
  const text = (raw: string, x: number, y: number, font: string, fill: string): void => {
    const s = loc(raw);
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
  // Names never cover one another: each takes its room, and one that finds none is left out.
  const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const claim = (s: string, x: number, top: number, bottom: number, font: string): boolean => {
    ctx.font = font;
    const half = ctx.measureText(s).width / 2 + 3;
    const box = { x0: x - half, y0: top, x1: x + half, y1: bottom };
    if (taken.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0)) return false;
    taken.push(box);
    return true;
  };
  const nameFont = `800 ${Math.round(14 * grow)}px ${LABEL_FONT}`;
  const shown = TERRITORIES.flatMap((t) => {
    const p = at(t.lon, t.lat);
    return p ? [{ t, p }] : [];
  });
  for (const { p } of shown) taken.push({ x0: p.x - 12 * grow, y0: p.y - 30 * grow, x1: p.x + 12 * grow, y1: p.y - 2 * grow });
  /** Baseline of each zone's name; zones without room keep only their icon. */
  const nameY = new Map<string, number>();
  const rank = (id: string, depth: number): number =>
    (o.selectedZoneId === id ? 8 : 0) + (o.hoveredId === id ? 4 : 0) + (o.isOpenWorld && o.currentZoneId === id ? 2 : 0) + depth;
  for (const { t, p } of [...shown].sort((a, b) => rank(b.t.id, b.p.depth) - rank(a.t.id, a.p.depth))) {
    const name = getOpenWorldRegion(t.id).name;
    const y = [p.y + 12 * grow, p.y - 50 * grow, p.y + 26 * grow].find((v) => claim(name, p.x, v - 13 * grow, v + 19 * grow, nameFont));
    if (y !== undefined) nameY.set(t.id, y);
  }
  for (const l of FAR_LANDS) {
    const p = at(l.lon, l.lat);
    if (!p) continue;
    const landFont = `700 ${Math.round(12 * grow)}px ${LABEL_FONT}`;
    if (!claim(l.name, p.x, p.y - 12 * grow, p.y + 18 * grow, landFont)) continue;
    ctx.globalAlpha = Math.min(1, p.depth * 1.8) * 0.8;
    text(l.name, p.x, p.y, landFont, '#f3e3b8');
    text('chưa khai mở', p.x, p.y + 15 * grow, `italic 500 ${Math.round(10 * grow)}px ${LABEL_FONT}`, '#cbd5e1');
  }
  for (const s of SEAS) {
    const p = at(s.lon, s.lat);
    if (!p) continue;
    const seaFont = `italic 600 ${Math.round(13 * grow)}px ${LABEL_FONT}`;
    if (!claim(s.name, p.x, p.y - 13 * grow, p.y + 5 * grow, seaFont)) continue;
    ctx.globalAlpha = Math.min(1, p.depth * 1.6) * 0.65;
    text(s.name, p.x, p.y, seaFont, '#a5dbe8');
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

  for (const { t, p } of shown) {
    const region = OPEN_WORLD_REGIONS.find((r) => r.id === t.id)!;
    const isHere = o.isOpenWorld && o.currentZoneId === t.id;
    const bright = o.hoveredId === t.id || o.selectedZoneId === t.id;
    ctx.globalAlpha = Math.min(1, p.depth * 2.2);
    targets.push({
      kind: 'region',
      id: t.id,
      label: region.name,
      sublabel: `${levelLabel(region)} · ${region.recommendedRealm} — Nhấp để mở bản đồ vùng · Nhấp đúp để Truyền Tống`,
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
    const labelY = nameY.get(t.id);
    if (labelY !== undefined) {
      text(getOpenWorldRegion(t.id).name, p.x, labelY, nameFont, bright ? '#fde047' : '#ffffff');
      text(`T${region.tierLevel} · ${levelLabel(region)}`, p.x, labelY + 16 * grow, `700 ${Math.round(11 * grow)}px ${LABEL_FONT}`, t.stroke);
    }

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
