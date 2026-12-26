// Paints the world map's globe into public/textures/globe with a hidden Chrome.
// Usage: npm run dev (in another terminal), then: node scripts/bake-globe.mjs [http://localhost:4100]
// CHROME can name another Chrome or Edge.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const site = process.argv[2] ?? 'http://localhost:4100';
const out = path.resolve(import.meta.dirname, '../public/textures/globe');
const profile = mkdtempSync(path.join(tmpdir(), 'globe-'));
const port = 9800;
const chrome = spawn(
  process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `${site}/scripts/globeBake.ts`],
  { stdio: 'ignore' }
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let socket;
  for (let i = 0; i < 60 && !socket; i++) {
    await sleep(250);
    const pages = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json(), () => []);
    const page = pages.find((p) => p.type === 'page' && p.url.startsWith(site));
    if (page) socket = new WebSocket(page.webSocketDebuggerUrl);
  }
  if (!socket) throw new Error('Chrome did not open the page');
  await new Promise((r) => (socket.onopen = r));
  await sleep(1500);
  const answer = await new Promise((resolve) => {
    socket.onmessage = (m) => resolve(JSON.parse(m.data));
    const expression = `import('${site}/scripts/globeBake.ts').then((m) => m.bakeGlobe())`;
    socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  const { result, exceptionDetails } = answer.result;
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  mkdirSync(out, { recursive: true });
  for (const [name, url] of Object.entries(result.value)) {
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(path.join(out, `${name}.webp`), bytes);
    console.log(`${name}.webp ${(bytes.length / 1024).toFixed(0)} KB`);
  }
  socket.send(JSON.stringify({ id: 2, method: 'Browser.close' }));
  await sleep(1500);
} finally {
  chrome.kill();
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch {
    console.warn(`Left a temporary folder behind: ${profile}`);
  }
}
