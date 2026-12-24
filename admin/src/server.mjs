import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { captureAdminCrash, startAdminCrashReports } from './crash-reports.mjs';
import { loadEnvFile, readEnv } from './env.mjs';
import { sendJson, sendPublic } from './http.mjs';
import { handleApi } from './routes.mjs';
import { loadStore } from './store.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = join(ROOT, 'public');
loadEnvFile(join(ROOT, '..', '.env'));
const crashConfig = startAdminCrashReports(PUBLIC_DIR);
const PORT = Number(process.env.ADMIN_PORT ?? 4177);
const HOST = readEnv('VERCEL') !== '' ? '0.0.0.0' : '127.0.0.1';

const state = loadStore();

async function onRequest(request, response) {
  const url = new URL(request.url ?? '/', `http://${HOST}:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(state, request, response, url);
      return;
    }
    sendPublic(PUBLIC_DIR, url.pathname, response);
  } catch (error) {
    await captureAdminCrash(crashConfig, error);
    sendJson(response, 500, { error: error instanceof Error ? error.message : 'Server error' });
  }
}

const server = createServer((request, response) => {
  void onRequest(request, response);
});

server.listen(PORT, HOST, () => {
  process.stdout.write(`Trellis admin dashboard listening on http://${HOST}:${PORT}\n`);
});
