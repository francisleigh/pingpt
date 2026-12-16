import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describeError, PinterestError } from './pinterest.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const STATIC = {
  '/': ['home.html', 'text/html; charset=utf-8'],
  '/app': ['index.html', 'text/html; charset=utf-8'],
  '/privacy': ['privacy.html', 'text/html; charset=utf-8'],
  '/terms': ['terms.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/tray.js': ['tray.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
};
const COOKIE = 'pingpt_sid';

const newId = () => randomBytes(32).toString('hex');

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers });
  res.end();
}

const errorRedirect = (res, message) => redirect(res, '/app?' +new URLSearchParams({ error: message }));

export function createServer({ pinterest, configured }) {
  const sessions = new Map();

  function sessionOf(req) {
    const match = /(?:^|;\s*)pingpt_sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
    return match && sessions.has(match[1]) ? { id: match[1], data: sessions.get(match[1]) } : null;
  }

  function startSession(data) {
    const id = newId();
    sessions.set(id, data);
    return { 'Set-Cookie': `${COOKIE}=${id}; HttpOnly; SameSite=Lax; Path=/` };
  }

  async function pinterestCall(res, session, fn) {
    try {
      json(res, 200, await fn(session.data.token));
    } catch (err) {
      if (err instanceof PinterestError && err.status === 401) sessions.delete(session.id);
      const status = err instanceof PinterestError && [401, 403, 429].includes(err.status) ? err.status : 502;
      json(res, status, { error: describeError(err) });
    }
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const session = sessionOf(req);
    const signedIn = Boolean(session?.data.token);

    if (req.method === 'GET' && STATIC[url.pathname]) {
      const [file, type] = STATIC[url.pathname];
      res.writeHead(200, { 'Content-Type': type });
      return res.end(await readFile(PUBLIC_DIR + file));
    }

    if (req.method === 'GET' && url.pathname === '/api/me') {
      return json(res, 200, signedIn
        ? { configured, signedIn, username: session.data.username }
        : { configured, signedIn });
    }

    if (req.method === 'GET' && url.pathname === '/auth/login') {
      if (!configured) return errorRedirect(res, 'PinGPT is not configured yet: set PINTEREST_APP_ID and PINTEREST_APP_SECRET in .env (see README).');
      if (session) sessions.delete(session.id);
      const state = newId();
      return redirect(res, pinterest.authorizeUrl(state), startSession({ state }));
    }

    if (req.method === 'GET' && url.pathname === '/auth/callback') {
      const expected = session?.data.state;
      if (url.searchParams.get('error')) return errorRedirect(res, 'You declined the Pinterest sign-in, so PinGPT is still signed out.');
      if (!expected || url.searchParams.get('state') !== expected) {
        return errorRedirect(res, 'The Pinterest sign-in could not be verified. Please try signing in again.');
      }
      try {
        const { accessToken } = await pinterest.exchangeCode(url.searchParams.get('code') || '');
        const { username } = await pinterest.getUser(accessToken);
        sessions.set(session.id, { token: accessToken, username });
        return redirect(res, '/app');
      } catch (err) {
        sessions.delete(session.id);
        return errorRedirect(res, describeError(err));
      }
    }

    if (req.method === 'POST' && url.pathname === '/auth/logout') {
      if (session) sessions.delete(session.id);
      res.writeHead(204, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` });
      return res.end();
    }

    if (url.pathname.startsWith('/api/')) {
      if (!signedIn) return json(res, 401, { error: 'Sign in with Pinterest first.' });
      if (req.method === 'GET' && url.pathname === '/api/boards') {
        return pinterestCall(res, session, async (token) => ({ boards: await pinterest.listBoards(token) }));
      }
      const pins = /^\/api\/boards\/([^/]+)\/pins$/.exec(url.pathname);
      if (req.method === 'GET' && pins) {
        return pinterestCall(res, session, (token) =>
          pinterest.listPins(token, decodeURIComponent(pins[1]), url.searchParams.get('bookmark') || undefined));
      }
    }

    json(res, 404, { error: 'Not found' });
  }

  return http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error(err);
      if (!res.headersSent) json(res, 500, { error: 'Something went wrong inside PinGPT.' });
      else res.end();
    });
  });
}
