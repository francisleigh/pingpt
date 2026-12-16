import { randomBytes } from 'node:crypto';
import { describeError, PinterestError } from './pinterest.js';

const COOKIE = 'pingpt_sid';

const newId = () => randomBytes(32).toString('hex');

function json(status, body, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function redirect(location, headers = {}) {
  return new Response(null, { status: 302, headers: { Location: location, ...headers } });
}

const errorRedirect = (message) => redirect('/app?' + new URLSearchParams({ error: message }));

export function createHandlers({ pinterest, configured, sessions = new Map() }) {
  function sessionOf(request) {
    const match = /(?:^|;\s*)pingpt_sid=([a-f0-9]+)/.exec(request.headers.get('cookie') || '');
    return match && sessions.has(match[1]) ? { id: match[1], data: sessions.get(match[1]) } : null;
  }

  function startSession(data) {
    const id = newId();
    sessions.set(id, data);
    return { 'Set-Cookie': `${COOKIE}=${id}; HttpOnly; SameSite=Lax; Path=/` };
  }

  async function pinterestCall(request, fn) {
    const session = sessionOf(request);
    if (!session?.data.token) return json(401, { error: 'Sign in with Pinterest first.' });
    try {
      return json(200, await fn(session.data.token));
    } catch (err) {
      if (err instanceof PinterestError && err.status === 401) sessions.delete(session.id);
      const status = err instanceof PinterestError && [401, 403, 429].includes(err.status) ? err.status : 502;
      return json(status, { error: describeError(err) });
    }
  }

  return {
    me(request) {
      const session = sessionOf(request);
      return session?.data.token
        ? json(200, { configured, signedIn: true, username: session.data.username })
        : json(200, { configured, signedIn: false });
    },

    login(request) {
      if (!configured) return errorRedirect('PinGPT is not configured yet: set PINTEREST_APP_ID and PINTEREST_APP_SECRET in .env (see README).');
      const session = sessionOf(request);
      if (session) sessions.delete(session.id);
      const state = newId();
      return redirect(pinterest.authorizeUrl(state), startSession({ state }));
    },

    async callback(request) {
      const params = new URL(request.url).searchParams;
      const session = sessionOf(request);
      const expected = session?.data.state;
      if (params.get('error')) return errorRedirect('You declined the Pinterest sign-in, so PinGPT is still signed out.');
      if (!expected || params.get('state') !== expected) {
        return errorRedirect('The Pinterest sign-in could not be verified. Please try signing in again.');
      }
      try {
        const { accessToken } = await pinterest.exchangeCode(params.get('code') || '');
        const { username } = await pinterest.getUser(accessToken);
        sessions.set(session.id, { token: accessToken, username });
        return redirect('/app');
      } catch (err) {
        sessions.delete(session.id);
        return errorRedirect(describeError(err));
      }
    },

    logout(request) {
      const session = sessionOf(request);
      if (session) sessions.delete(session.id);
      return new Response(null, { status: 204, headers: { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` } });
    },

    boards(request) {
      return pinterestCall(request, async (token) => ({ boards: await pinterest.listBoards(token) }));
    },

    pins(request, boardId) {
      const bookmark = new URL(request.url).searchParams.get('bookmark') || undefined;
      return pinterestCall(request, (token) => pinterest.listPins(token, boardId, bookmark));
    },
  };
}
