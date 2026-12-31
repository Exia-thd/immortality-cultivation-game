import { realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const port = Number(process.env.ADE_PORT || process.env.PORT || 4100);

/** Dev server only: receives the pictures of `src/dev/zoneCapture.ts` and stores them in `captures/`. */
function captureReceiver(): Plugin {
  return {
    name: 'capture-receiver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__capture', (req, res) => {
        const reply = (code: number): void => {
          res.statusCode = code;
          res.end();
        };
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
        const path = /^\/([\w-]+)\/([\w-]+)\.(jpg|json)$/.exec(req.url ?? '');
        if (!local || req.method !== 'POST' || !path) return reply(403);
        const parts: Buffer[] = [];
        req.on('data', (c: Buffer) => parts.push(c));
        req.on('end', () => {
          const body = Buffer.concat(parts);
          const dir = join(server.config.root, 'captures', path[1]);
          const data = path[3] === 'jpg' ? Buffer.from(body.toString().split(',')[1] ?? '', 'base64') : body;
          mkdir(dir, { recursive: true })
            .then(() => writeFile(join(dir, `${path[2]}.${path[3]}`), data))
            .then(() => reply(204), () => reply(500));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [captureReceiver()],
  // Windows terminals may start in `c:\` instead of `C:\`. The bundler then takes the two spellings for two
  // packages and ships Three.js twice, and the shader patches of atmosphere.ts miss the copy that draws.
  root: realpathSync.native(process.cwd()),
  server: {
    port,
    host: true,
    strictPort: false,
  },
  preview: {
    port,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
