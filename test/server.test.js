import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../src/server.js';
import { PinterestError } from '../src/pinterest.js';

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

async function start(pinterest = fakePinterest(), configured = true) {
  const server = createServer({ pinterest, configured });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const req = async (path, init = {}) => {
    const res = await fetch(base + path, { redirect: 'manual', ...init, headers: { cookie, ...(init.headers || {}) } });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return res;
  };
  return { req, close: () => server.close() };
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
  const { req, close } = await start();
  const me = await (await req('/api/me')).json();
  assert.deepEqual(me, { configured: true, signedIn: false });
  close();
});

test('OAuth round trip signs in, survives reload, and sign-out clears it', async () => {
  const { req, close } = await start();
  await signIn(req);
  assert.deepEqual(await (await req('/api/me')).json(), { configured: true, signedIn: true, username: 'alex' });
  assert.equal((await (await req('/api/me')).json()).signedIn, true);
  const out = await req('/auth/logout', { method: 'POST' });
  assert.equal(out.status, 204);
  assert.equal((await (await req('/api/me')).json()).signedIn, false);
  close();
});

test('callback with a wrong state is refused', async () => {
  const { req, close } = await start();
  await req('/auth/login');
  const cb = await req('/auth/callback?code=good&state=forged');
  assert.match(cb.headers.get('location'), /^\/app\?error=/);
  assert.equal((await (await req('/api/me')).json()).signedIn, false);
  close();
});

test('callback where the user declined shows a plain error', async () => {
  const { req, close } = await start();
  await req('/auth/login');
  const cb = await req('/auth/callback?error=access_denied');
  const msg = new URLSearchParams(cb.headers.get('location').split('?')[1]).get('error');
  assert.match(msg, /declined/);
  close();
});

test('boards and pins are served once signed in', async () => {
  const { req, close } = await start();
  assert.equal((await req('/api/boards')).status, 401);
  await signIn(req);
  const boards = await (await req('/api/boards')).json();
  assert.equal(boards.boards[0].name, 'Kitchen');
  const pins = await (await req('/api/boards/b1/pins')).json();
  assert.deepEqual(pins, { pins: [{ id: 'b1-p', thumbUrl: 't' }], bookmark: 'more' });
  const more = await (await req('/api/boards/b1/pins?bookmark=more')).json();
  assert.equal(more.bookmark, null);
  close();
});

test('a Pinterest refusal is reported in plain words, not as an empty list', async () => {
  const { req, close } = await start(fakePinterest({
    listBoards: async () => { throw new PinterestError(403, 'PINNER_DATA_ACCESS_DENIED'); },
  }));
  await signIn(req);
  const res = await req('/api/boards');
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.match(body.error, /business account/);
  assert.equal(body.boards, undefined);
  close();
});

test('an expired Pinterest token signs the visitor out', async () => {
  const { req, close } = await start(fakePinterest({
    listBoards: async () => { throw new PinterestError(401, 'expired'); },
  }));
  await signIn(req);
  const res = await req('/api/boards');
  assert.equal(res.status, 401);
  assert.equal((await (await req('/api/me')).json()).signedIn, false);
  close();
});

test('unconfigured app says so and refuses to start sign-in', async () => {
  const { req, close } = await start(fakePinterest(), false);
  assert.deepEqual(await (await req('/api/me')).json(), { configured: false, signedIn: false });
  const login = await req('/auth/login');
  assert.match(login.headers.get('location'), /^\/app\?error=/);
  close();
});

test('serves the site pages and the app, and blocks path traversal', async () => {
  const { req, close } = await start();
  const pages = [['/', /What PinGPT does/], ['/app', /id="tray"/], ['/privacy', /Privacy policy/], ['/terms', /Terms of service/]];
  for (const [path, marker] of pages) {
    const page = await req(path);
    assert.equal(page.status, 200, path);
    assert.match(await page.text(), marker, path);
  }
  assert.equal((await req('/../package.json')).status, 404);
  assert.equal((await req('/%2e%2e/package.json')).status, 404);
  close();
});
