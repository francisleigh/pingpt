const OAUTH_URL = 'https://www.pinterest.com/oauth/';
const API = 'https://api.pinterest.com/v5';
const SCOPES = ['user_accounts:read', 'boards:read', 'pins:read'];
const MAX_BOARD_PAGES = 10;

export class PinterestError extends Error {
  constructor(status, pinterestMessage) {
    super(`Pinterest ${status}: ${pinterestMessage}`);
    this.status = status;
    this.pinterestMessage = pinterestMessage;
  }
}

async function parse(res) {
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { message: text }; }
  if (!res.ok) {
    const message = [body.code, body.message, body.error, body.error_description]
      .filter((v) => v !== undefined && v !== null && v !== res.status).join(' ');
    throw new PinterestError(res.status, message || res.statusText);
  }
  return body;
}

export function makePinterestClient({ appId, appSecret, redirectUri, fetch = globalThis.fetch }) {
  const get = async (token, path) => parse(await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } }));

  return {
    authorizeUrl(state) {
      const url = new URL(OAUTH_URL);
      url.search = new URLSearchParams({
        client_id: appId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: SCOPES.join(','),
        state,
      }).toString();
      return url.toString();
    },

    async exchangeCode(code) {
      const res = await fetch(`${API}/oauth/token`, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${appId}:${appSecret}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }).toString(),
      });
      const body = await parse(res);
      return { accessToken: body.access_token };
    },

    async getUser(token) {
      const body = await get(token, '/user_account');
      return { username: body.username };
    },

    async listBoards(token) {
      const boards = [];
      let bookmark;
      for (let page = 0; page < MAX_BOARD_PAGES; page++) {
        const qs = new URLSearchParams({ page_size: '100', ...(bookmark ? { bookmark } : {}) });
        const body = await get(token, `/boards?${qs}`);
        boards.push(...(body.items || []).map(mapBoard));
        bookmark = body.bookmark;
        if (!bookmark) break;
      }
      return boards;
    },

    async listPins(token, boardId, bookmark) {
      const qs = new URLSearchParams({ page_size: '50', ...(bookmark ? { bookmark } : {}) });
      const body = await get(token, `/boards/${encodeURIComponent(boardId)}/pins?${qs}`);
      return { pins: (body.items || []).map(mapPin).filter((p) => p.imageUrl), bookmark: body.bookmark || null };
    },
  };
}

export function mapBoard(b) {
  return { id: b.id, name: b.name, pinCount: b.pin_count ?? 0, coverUrl: b.media?.image_cover_url ?? null };
}

export function mapPin(p) {
  const images = p.media?.images || {};
  const cover = p.media?.cover_image_url;
  const pick = (...sizes) => sizes.map((s) => images[s]?.url).find(Boolean) || cover || null;
  return {
    id: p.id,
    title: p.title || p.alt_text || '',
    thumbUrl: pick('150x150', '400x300', '600x'),
    imageUrl: pick('1200x', 'originals', '600x'),
    gridUrl: pick('600x', '400x300', '1200x'),
  };
}

export function describeError(err) {
  if (!(err instanceof PinterestError)) return 'PinGPT could not reach Pinterest. Check your connection and try again.';
  if (/PINNER_DATA_ACCESS_DENIED/.test(err.pinterestMessage)) {
    return 'Pinterest won\'t let PinGPT read this account\'s boards (PINNER_DATA_ACCESS_DENIED). ' +
      'Pinterest blocks newly registered apps from reading personal accounts. ' +
      'Convert this Pinterest account to a free business account, or sign in with one, then try again.';
  }
  switch (err.status) {
    case 401:
      return 'Your Pinterest sign-in has expired or was revoked. Please sign in again.';
    case 403:
      return `Pinterest refused access (${err.pinterestMessage}). ` +
        'This usually means the Pinterest app is not yet approved for Trial access, or the sign-in did not grant the boards and pins scopes.';
    case 429:
      return 'Pinterest\'s rate limit for this app has been reached. Wait a while and try again.';
    default:
      return `Pinterest returned an error (${err.status}): ${err.pinterestMessage}`;
  }
}
