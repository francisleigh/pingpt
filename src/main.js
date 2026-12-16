import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from './server.js';
import { makePinterestClient } from './pinterest.js';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const port = Number(process.env.PORT || 3000);
const origin = `http://localhost:${port}`;
const appId = process.env.PINTEREST_APP_ID || '';
const appSecret = process.env.PINTEREST_APP_SECRET || '';
const configured = Boolean(appId && appSecret);

const pinterest = makePinterestClient({
  appId,
  appSecret,
  redirectUri: process.env.PINTEREST_REDIRECT_URI || `${origin}/auth/callback`,
});

// Bound to loopback so PinGPT is never reachable from other machines.
createServer({ pinterest, configured }).listen(port, '127.0.0.1', () => {
  console.log(`PinGPT is running at ${origin}`);
  if (!configured) console.log('PINTEREST_APP_ID / PINTEREST_APP_SECRET are not set: copy .env.example to .env and fill them in.');
  if (process.platform === 'darwin' && !process.env.NO_OPEN) spawn('open', [origin], { stdio: 'ignore', detached: true }).unref();
});
