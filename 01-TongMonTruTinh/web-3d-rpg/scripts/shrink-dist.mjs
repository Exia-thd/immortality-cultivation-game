/**
 * Makes the built game smaller: PNG pictures inside the models of `dist` become WebP, at most 2048 px wide, and the
 * face shapes (morph targets), which the game throws away while loading, are left out.
 * Models of shelved heroes (src/data/heroes/shelved.ts) may not be published and are taken out of the build.
 * Only the build is changed; the models in `public` stay as they were made. Results are kept in node_modules/.cache,
 * so the next build takes seconds.
 *
 *   node scripts/shrink-dist.mjs [folder]     (default: dist/models)
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = process.argv[2] ?? 'dist/models';
const CACHE = 'node_modules/.cache/shrink-dist';
/** Part of every cache name: change it together with the settings below. */
const SETTINGS = 'webp90-2048';
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

sharp.concurrency(1);
mkdirSync(CACHE, { recursive: true });

async function toWebp(png) {
  const kept = join(CACHE, `${createHash('sha1').update(SETTINGS).update(png).digest('hex')}.webp`);
  if (existsSync(kept)) return readFileSync(kept);
  const webp = await sharp(png)
    .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
    // `exact` keeps the colour under fully clear pixels, which filtering would otherwise blend in as black.
    .webp({ quality: 90, alphaQuality: 100, exact: true, effort: 4 })
    .toBuffer();
  writeFileSync(kept, webp);
  return webp;
}

function readGlb(file) {
  const data = readFileSync(file);
  if (data.toString('latin1', 0, 4) !== 'glTF') return null;
  let json = null;
  let bin = null;
  for (let at = 12; at < data.length; ) {
    const length = data.readUInt32LE(at);
    const type = data.readUInt32LE(at + 4);
    const body = data.subarray(at + 8, at + 8 + length);
    if (type === JSON_CHUNK) json = JSON.parse(body.toString('utf8'));
    else if (type === BIN_CHUNK) bin = body;
    at += 8 + length;
  }
  return json && bin ? { json, bin, size: data.length } : null;
}

const padded = (buffer, fill) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)]);

function chunk(type, body) {
  const head = Buffer.alloc(8);
  head.writeUInt32LE(body.length, 0);
  head.writeUInt32LE(type, 4);
  return Buffer.concat([head, body]);
}

function writeGlb(file, json, bin) {
  const chunks = Buffer.concat([chunk(JSON_CHUNK, padded(Buffer.from(JSON.stringify(json)), 0x20)), chunk(BIN_CHUNK, bin)]);
  const head = Buffer.alloc(12);
  head.write('glTF', 0, 'latin1');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + chunks.length, 8);
  writeFileSync(file, Buffer.concat([head, chunks]));
}

/** Takes the morph targets out and returns the numbers of the buffer views nothing uses any more. */
function dropMorphTargets(json) {
  const primitives = (json.meshes ?? []).flatMap((m) => m.primitives);
  const morphs = new Set(primitives.flatMap((p) => p.targets ?? []).flatMap((t) => Object.values(t)));
  if (morphs.size === 0) return new Set();
  for (const m of json.meshes) delete m.weights;
  for (const n of json.nodes ?? []) delete n.weights;
  for (const p of primitives) delete p.targets;
  for (const p of primitives) for (const a of [p.indices, ...Object.values(p.attributes)]) morphs.delete(a);
  for (const s of json.skins ?? []) morphs.delete(s.inverseBindMatrices);
  for (const a of json.animations ?? []) for (const s of a.samplers) for (const i of [s.input, s.output]) morphs.delete(i);

  const viewsOf = (a) => [a.bufferView, a.sparse?.indices.bufferView, a.sparse?.values.bufferView];
  const unused = new Set([...morphs].flatMap((i) => viewsOf(json.accessors[i])));
  // Their numbers stay in the list, so that nothing else has to be counted anew; without a view they are empty.
  for (const i of morphs) {
    delete json.accessors[i].bufferView;
    delete json.accessors[i].byteOffset;
    delete json.accessors[i].sparse;
  }
  for (const a of json.accessors) for (const v of viewsOf(a)) unused.delete(v);
  for (const i of json.images ?? []) unused.delete(i.bufferView);
  unused.delete(undefined);
  return unused;
}

/** Every `bufferView` in the file gets the number it has after the unused views are gone. */
function renumberViews(node, numbers) {
  if (Array.isArray(node)) node.forEach((n) => renumberViews(n, numbers));
  else if (node && typeof node === 'object')
    for (const [key, value] of Object.entries(node)) {
      if (key === 'bufferView' && typeof value === 'number') node[key] = numbers.get(value);
      else renumberViews(value, numbers);
    }
}

async function shrink(file) {
  const glb = readGlb(file);
  if (!glb) return [0, 0];
  const { json, bin, size } = glb;
  const changed = new Map();
  for (const [i, image] of (json.images ?? []).entries()) {
    if (image.mimeType !== 'image/png' || image.bufferView === undefined) continue;
    const view = json.bufferViews[image.bufferView];
    const png = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    const webp = await toWebp(png);
    if (webp.length < png.length) changed.set(i, webp);
  }
  const unused = dropMorphTargets(json);
  if (changed.size === 0 && unused.size === 0) return [size, size];

  const views = new Map([...changed].map(([i, webp]) => [json.images[i].bufferView, webp]));
  for (const i of changed.keys()) json.images[i].mimeType = 'image/webp';
  for (const texture of json.textures ?? []) {
    if (!changed.has(texture.source)) continue;
    texture.extensions = { ...texture.extensions, EXT_texture_webp: { source: texture.source } };
    delete texture.source;
  }
  if (changed.size > 0) for (const list of ['extensionsUsed', 'extensionsRequired']) json[list] = [...new Set([...(json[list] ?? []), 'EXT_texture_webp'])];

  // Every other view of the main buffer is copied as it is, and each starts on a multiple of four.
  const parts = [];
  let length = 0;
  const add = (body) => {
    const at = length;
    const whole = padded(body, 0);
    parts.push(whole);
    length += whole.length;
    return at;
  };
  const numbers = new Map();
  const kept = json.bufferViews.filter((_, i) => !unused.has(i) && numbers.set(i, numbers.size));
  json.bufferViews.forEach((view, i) => {
    if (unused.has(i)) return;
    const packed = view.extensions?.EXT_meshopt_compression;
    const holder = packed && packed.buffer === 0 ? packed : view;
    if (holder.buffer !== 0) return;
    const body = views.get(i) ?? bin.subarray(holder.byteOffset ?? 0, (holder.byteOffset ?? 0) + holder.byteLength);
    holder.byteOffset = add(body);
    holder.byteLength = body.length;
  });
  json.bufferViews = kept;
  renumberViews(json, numbers);
  json.buffers[0].byteLength = length;
  writeGlb(file, json, Buffer.concat(parts));
  return [size, 20 + length];
}

/** The model files of the shelved heroes, as paths below the models folder. */
function shelvedModels() {
  const list = readFileSync('src/data/heroes/shelved.ts', 'utf8');
  const manifest = readFileSync('src/data/assetManifest.ts', 'utf8');
  return [...list.matchAll(/^ {2}(\w+): '\w+',/gm)].map(([, hero]) => {
    const model = /modelKey: '(\w+)'/.exec(readFileSync(`src/data/heroes/${hero}.ts`, 'utf8'))?.[1];
    const file = new RegExp(`\\b${model}: '/models/([^']+)'`).exec(manifest)?.[1];
    if (!file) throw new Error(`No model file found for the shelved hero ${hero}`);
    return file;
  });
}

const shelved = shelvedModels();
for (const file of shelved) rmSync(join(ROOT, file), { force: true });
console.log(`${shelved.length} shelved models left out`);

const files = readdirSync(ROOT, { recursive: true })
  .map((f) => join(ROOT, f))
  .filter((f) => /\.(glb|vrm)$/i.test(f));
let before = 0;
let after = 0;
const queue = [...files];
const workers = Math.max(1, Math.min(6, Math.floor(cpus().length / 2)));
await Promise.all(
  Array.from({ length: workers }, async () => {
    for (let file = queue.pop(); file; file = queue.pop()) {
      const [from, to] = await shrink(file);
      before += from;
      after += to;
    }
  }),
);
console.log(`${files.length} models: ${(before / 1e6).toFixed(0)} MB -> ${(after / 1e6).toFixed(0)} MB`);
