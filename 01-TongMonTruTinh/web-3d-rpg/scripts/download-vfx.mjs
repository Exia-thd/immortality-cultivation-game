import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VFX_DIR = path.resolve(__dirname, '../public/textures/vfx');

const KENNEY_BASE =
  'https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/addons/kenney_particle_pack';

const VFX_TEXTURES = [
  'spark_01.png',
  'spark_04.png',
  'spark_05.png',
  'spark_06.png',
  'scorch_01.png',
  'scorch_02.png',
  'scorch_03.png',
  'magic_04.png',
  'magic_05.png',
  'smoke_07.png',
  'flare_01.png',
  'light_02.png',
];

async function main() {
  fs.mkdirSync(VFX_DIR, { recursive: true });
  let total = 0;
  for (const name of VFX_TEXTURES) {
    const dest = path.join(VFX_DIR, name);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1024) {
      total += fs.statSync(dest).size;
      console.log(`[skip] ${name}`);
      continue;
    }
    const res = await fetch(`${KENNEY_BASE}/${name}`, {
      headers: { 'User-Agent': 'ThanhVanBiCanh3D-VfxDownloader/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${name}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
    total += buf.length;
    console.log(`[ok]   ${name} (${(buf.length / 1024).toFixed(0)} KB)`);
  }
  console.log(`All ${VFX_TEXTURES.length} CC0 VFX textures ready! Total: ${(total / 1024).toFixed(0)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
