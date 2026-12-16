import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePinterestClient, mapPin, mapBoard, describeError, PinterestError } from '../src/pinterest.js';

const config = { appId: 'app-1', appSecret: 'shh', redirectUri: 'http://localhost:3000/auth/callback' };

function fakeFetch(responses) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const r = responses.shift();
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
  };
  fn.calls = calls;
  return fn;
}

test('authorizeUrl points at Pinterest OAuth with read scopes and state', () => {
  const client = makePinterestClient({ ...config, fetch: fakeFetch([]) });
  const url = new URL(client.authorizeUrl('state-123'));
  assert.equal(url.origin + url.pathname, 'https://www.pinterest.com/oauth/');
  assert.equal(url.searchParams.get('client_id'), 'app-1');
  assert.equal(url.searchParams.get('redirect_uri'), config.redirectUri);
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('state'), 'state-123');
  assert.deepEqual(url.searchParams.get('scope').split(','), ['user_accounts:read', 'boards:read', 'pins:read']);
});

test('exchangeCode posts the code with basic auth to the token endpoint', async () => {
  const fetch = fakeFetch([{ body: { access_token: 'tok', refresh_token: 'ref', expires_in: 100 } }]);
  const client = makePinterestClient({ ...config, fetch });
  const token = await client.exchangeCode('the-code');
  assert.equal(token.accessToken, 'tok');
  const { url, init } = fetch.calls[0];
  assert.equal(url, 'https://api.pinterest.com/v5/oauth/token');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.Authorization, 'Basic ' + Buffer.from('app-1:shh').toString('base64'));
  const body = new URLSearchParams(init.body);
  assert.equal(body.get('grant_type'), 'authorization_code');
  assert.equal(body.get('code'), 'the-code');
  assert.equal(body.get('redirect_uri'), config.redirectUri);
});

test('listBoards follows bookmarks and sends the bearer token', async () => {
  const fetch = fakeFetch([
    { body: { items: [{ id: 'b1', name: 'Kitchen', pin_count: 3, media: { image_cover_url: 'c1' } }], bookmark: 'next' } },
    { body: { items: [{ id: 'b2', name: 'Lounge' }], bookmark: null } },
  ]);
  const client = makePinterestClient({ ...config, fetch });
  const boards = await client.listBoards('tok');
  assert.deepEqual(boards.map((b) => b.id), ['b1', 'b2']);
  assert.equal(fetch.calls[0].init.headers.Authorization, 'Bearer tok');
  assert.match(fetch.calls[1].url, /bookmark=next/);
});

test('API errors become PinterestError carrying status and Pinterest message', async () => {
  const fetch = fakeFetch([{ status: 403, body: { code: 403, message: 'PINNER_DATA_ACCESS_DENIED: nope' } }]);
  const client = makePinterestClient({ ...config, fetch });
  await assert.rejects(client.listBoards('tok'), (err) => {
    assert.ok(err instanceof PinterestError);
    assert.equal(err.status, 403);
    assert.match(err.pinterestMessage, /PINNER_DATA_ACCESS_DENIED/);
    return true;
  });
});

test('mapPin prefers large images and keeps a thumbnail', () => {
  const pin = mapPin({
    id: 'p1', title: 'Green tiles', alt_text: 'tiles',
    media: { images: { '150x150': { url: 's' }, '600x': { url: 'm' }, '1200x': { url: 'l' } } },
  });
  assert.deepEqual(pin, { id: 'p1', title: 'Green tiles', thumbUrl: 's', imageUrl: 'l', gridUrl: 'm' });
});

test('mapPin falls back to a video cover image', () => {
  const pin = mapPin({ id: 'p2', media: { media_type: 'video', cover_image_url: 'cov' } });
  assert.equal(pin.imageUrl, 'cov');
  assert.equal(pin.thumbUrl, 'cov');
});

test('mapBoard keeps name, pin count and cover', () => {
  assert.deepEqual(mapBoard({ id: 'b', name: 'N', pin_count: 4, media: { image_cover_url: 'c' } }),
    { id: 'b', name: 'N', pinCount: 4, coverUrl: 'c' });
});

test('describeError explains each Pinterest refusal in plain words', () => {
  const cases = [
    [403, 'PINNER_DATA_ACCESS_DENIED', /business account/],
    [403, 'Forbidden', /not yet approved/],
    [401, 'bad token', /sign in again/i],
    [429, 'slow down', /rate limit/],
    [500, 'boom', /Pinterest returned an error \(500\): boom/],
  ];
  for (const [status, message, expected] of cases) {
    assert.match(describeError(new PinterestError(status, message)), expected, `${status} ${message}`);
  }
});
