import { createHandlers } from './handlers.js';
import { makePinterestClient } from './pinterest.js';

function build() {
  const appId = process.env.PINTEREST_APP_ID || '';
  const appSecret = process.env.PINTEREST_APP_SECRET || '';
  const port = Number(process.env.PORT || 3000);
  const pinterest = makePinterestClient({
    appId,
    appSecret,
    redirectUri: process.env.PINTEREST_REDIRECT_URI || `http://localhost:${port}/auth/callback`,
  });
  return createHandlers({ pinterest, configured: Boolean(appId && appSecret) });
}

// Kept on globalThis so the in-memory sessions survive dev-mode module reloads.
export const handlers = (globalThis.__pingpt ??= build());
