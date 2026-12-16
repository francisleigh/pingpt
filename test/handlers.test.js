import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandlers } from '../lib/handlers.js';
import { PinterestError } from '../lib/pinterest.js';

function fakePinterest(overrides = {}) {
  return {
    authorizeUrl: (state) => `https://www.pinterest.com/oauth/?state=${state}`,
    exchangeCode: async (code) => {
      if (code !== 'good') throw new PinterestError(400, 'bad code');
      return { accessToken: 'tok' };
    },
    getUser: async () => ({ username: 'alex' }),
    listBoards: async () => [{ id: 'b1', name: 'Kitchen', pinCount: 2, coverUrl: 'c' }],
    listPins: async (_tok, boardId, bookmark) => ({ pins: [{ id: `${boardId}-p`, thumbUrl: 't' }], bookmark: bookmark ? null : 'more' }),
    ...overrides,
  };
}

function start(pinterest = fakePinterest(), configured = true) {
  const h = createHandlers({ pinterest, configured });
  let cookie = '';
  const routes = [
    ['GET', /^\/api\/me$/, (r) => h.me(r)],
    ['GET', /^\/api\/boards$/, (r) => h.boards(r)],
    ['GET', /^\/api\/boards\/([^/]+)\/pins$/, (r, m) => h.pins(r, decodeURIComponent(m[1]))],
    ['GET', /^\/auth\/login$/, (r) => h.login(r)],
    ['GET', /^\/auth\/callback$/, (r) => h.callback(r)],
    ['POST', /^\/auth\/logout$/, (r) => h.logout(r)],
  ];
  const req = async (path, init = {}) => {
    const request = new Request('http://localhost' + path, { ...init, headers: { cookie } });
    const { pathname } = new URL(request.url);
    for (const [method, pattern, fn] of routes) {
      const m = pattern.exec(pathname);
      if (m && method === request.method) {
        const res = await fn(request, m);
        const set = res.headers.get('set-cookie');
        if (set) cookie = set.split(';')[0];
        return res;
      }
    }
    throw new Error(`No route for ${request.method} ${path}`);
  };
  return { req };
}

async function signIn(req) {
  const login = await req('/auth/login');
  assert.equal(login.status, 302);
  const state = new URL(login.headers.get('location')).searchParams.get('state');
  const cb = await req(`/auth/callback?code=good&state=${state}`);
  assert.equal(cb.status, 302);
  assert.equal(cb.headers.get('location'), '/app');
}

test('signed-out visitor sees signedIn false', async () => {
  const { req } = start();
  assert.deepEqual(await (await req('/api/me')).json(), { configured: true, signedIn: false });
});

test('OAuth round trip signs in, survives reload, and sign-out clears it', async () => {
  const { req } = start();
  await signIn(req);
  assert.deepEqual(await (await req('/api/me')).json(), { configured: true, signedIn: true, username: 'alex' });
  assert.equal((await (await req('/api/me')).json()).signedIn, true);
  const out = await req('/auth/logout', { method: 'POST' });
  assert.equal(out.status, 204);
  assert.equal((await (await req('/api/me')).json()).signedIn, false);
});

test('callback with a wrong state is refused', async () => {
  const { req } = start();
  await req('/auth/login');
  const cb = await req('/auth/callback?code=good&state=forged');
  assert.match(cb.headers.get('location'), /^\/app\?error=/);
  assert.equal((await (await req('/api/me')).json()).signedIn, false);
});

test('callback where the user declined shows a plain error', async () => {
  const { req } = start();
  await req('/auth/login');
  const cb = await req('/auth/callback?error=access_denied');
  const msg = new URLSearchParams(cb.headers.get('location').split('?')[1]).get('error');
  assert.match(msg, /declined/);
});

test('boards and pins are served once signed in', async () => {
  const { req } = start();
  assert.equal((await req('/api/boards')).status, 401);
  await signIn(req);
  const boards = await (await req('/api/boards')).json();
  assert.equal(boards.boards[0].name, 'Kitchen');
  const pins = await (await req('/api/boards/b1/pins')).json();
  assert.deepEqual(pins, { pins: [{ id: 'b1-p', thumbUrl: 't' }], bookmark: 'more' });
  const more = await (await req('/api/boards/b1/pins?bookmark=more')).json();
  assert.equal(more.bookmark, null);
});

test('a Pinterest refusal is reported in plain words, not as an empty list', async () => {
  const { req } = start(fakePinterest({
    listBoards: async () => { throw new PinterestError(403, 'PINNER_DATA_ACCESS_DENIED'); },
  }));
  await signIn(req);
  const res = await req('/api/boards');
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.error, /business account/);
  assert.equal(body.boards, undefined);
});

test('an expired Pinterest token signs the visitor out', async () => {
  const { req } = start(fakePinterest({
    listBoards: async () => { throw new PinterestError(401, 'expired'); },
  }));
  await signIn(req);
  const res = await req('/api/boards');
  assert.equal(res.status, 401);
  assert.equal((await (await req('/api/me')).json()).signedIn, false);
});

test('unconfigured app says so and refuses to start sign-in', async () => {
  const { req } = start(fakePinterest(), false);
  assert.deepEqual(await (await req('/api/me')).json(), { configured: false, signedIn: false });
  const login = await req('/auth/login');
  assert.match(login.headers.get('location'), /^\/app\?error=/);
});
