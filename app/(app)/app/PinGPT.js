'use client';

import { useCallback, useEffect, useState } from 'react';
import { togglePin, inTray, loadTray, saveTray } from '@/lib/tray';

const storage = () => { try { return window.localStorage; } catch { return null; } };

class Unauthorized extends Error {}

async function api(path) {
  const res = await fetch(path);
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/me') throw new Unauthorized(body.error);
  if (!res.ok) throw new Error(body.error || `PinGPT error ${res.status}`);
  return body;
}

function SignedOut({ configured }) {
  return (
    <section className="signin">
      <p>Sign in with your Pinterest account to browse your boards and pick pins.</p>
      {configured
        ? <a className="button" href="/auth/login">Sign in with Pinterest</a>
        : <p className="muted">PinGPT is not configured yet: set PINTEREST_APP_ID and PINTEREST_APP_SECRET in .env, then restart (see README).</p>}
    </section>
  );
}

function Boards({ call, onOpen }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    call('/api/boards').then(({ boards }) => setState({ boards }), (err) => setState({ error: err.message }));
  }, [call]);

  if (state.loading) return <p className="muted">Loading your boards…</p>;
  if (state.error) return <p className="error">{state.error}</p>;
  if (state.boards.length === 0) return <p>This Pinterest account has no boards yet.</p>;
  return (
    <>
      <h2>Your boards</h2>
      <div className="grid">
        {state.boards.map((b) => (
          <button key={b.id} className="board" onClick={() => onOpen(b)}>
            {b.coverUrl ? <img src={b.coverUrl} alt="" /> : <div className="cover-blank" />}
            <span className="board-name">{b.name}</span>
            <span className="muted">{b.pinCount} pins</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Board({ board, call, tray, onToggle, onBack }) {
  const [pins, setPins] = useState([]);
  const [bookmark, setBookmark] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (from) => {
    setBookmark(null);
    try {
      const qs = from ? `?bookmark=${encodeURIComponent(from)}` : '';
      const page = await call(`/api/boards/${encodeURIComponent(board.id)}/pins${qs}`);
      setPins((prev) => [...prev, ...page.pins]);
      setBookmark(page.bookmark);
      setLoaded(true);
    } catch (err) {
      setError(err.message);
    }
  }, [board.id, call]);

  useEffect(() => { load(); }, [load]);

  let status = 'Loading pins…';
  if (loaded) status = pins.length ? 'Click a pin to add it to the tray; click again to remove it.' : 'This board has no image pins.';

  return (
    <>
      <button className="link" onClick={onBack}>← All boards</button>
      <h2>{board.name}</h2>
      <p className={error ? 'error' : 'muted'}>{error || status}</p>
      <div className="pins">
        {pins.map((pin) => (
          <button key={pin.id} className={`pin${inTray(tray, pin.id) ? ' selected' : ''}`} title={pin.title} onClick={() => onToggle(pin)}>
            <img src={pin.gridUrl} alt={pin.title || 'Pin'} loading="lazy" />
          </button>
        ))}
      </div>
      {bookmark && <button className="button secondary" onClick={() => load(bookmark)}>Load more pins</button>}
    </>
  );
}

function Tray({ tray, onToggle }) {
  if (tray.length === 0) return null;
  return (
    <aside id="tray" aria-label="Selected pins">
      <div className="tray-head">
        <strong>{tray.length} pin{tray.length === 1 ? '' : 's'} ready for generation</strong>
        <span>Click a thumbnail to remove it.</span>
      </div>
      <div className="tray-items">
        {tray.map((pin) => (
          <button key={pin.id} className="tray-thumb" title={`Remove ${pin.title || 'pin'}`} onClick={() => onToggle(pin)}>
            <img src={pin.thumbUrl} alt={pin.title || 'Selected pin'} />
          </button>
        ))}
      </div>
    </aside>
  );
}

export default function PinGPT() {
  const [me, setMe] = useState(null);
  const [notice, setNotice] = useState('');
  const [tray, setTrayState] = useState([]);
  const [board, setBoard] = useState(null);

  const setTray = useCallback((next) => {
    setTrayState(next);
    saveTray(storage(), next);
  }, []);

  const toggle = useCallback((pin) => setTrayState((prev) => {
    const next = togglePin(prev, pin);
    saveTray(storage(), next);
    return next;
  }), []);

  const call = useCallback(async (path) => {
    try {
      return await api(path);
    } catch (err) {
      if (err instanceof Unauthorized) {
        setNotice(err.message);
        setMe((prev) => ({ configured: prev?.configured ?? true, signedIn: false }));
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    setTrayState(loadTray(storage()));
    const error = new URLSearchParams(location.search).get('error');
    if (error) setNotice(error);
    if (location.search) history.replaceState(null, '', '/app');
    api('/api/me').then(setMe, (err) => setNotice(err.message));
  }, []);

  async function signOut() {
    await fetch('/auth/logout', { method: 'POST' });
    setTray([]);
    setNotice('');
    setBoard(null);
    setMe({ configured: true, signedIn: false });
  }

  let main = null;
  if (me && !me.signedIn) main = <SignedOut configured={me.configured} />;
  else if (me && board) main = <Board key={board.id} board={board} call={call} tray={tray} onToggle={toggle} onBack={() => setBoard(null)} />;
  else if (me) main = <Boards call={call} onOpen={setBoard} />;

  return (
    <>
      <header>
        <h1>PinGPT</h1>
        <div id="account">
          {me?.signedIn && (
            <>
              <span>Signed in as {me.username}</span>
              <button className="button secondary" onClick={signOut}>Sign out</button>
            </>
          )}
        </div>
      </header>
      {notice && <div className="notice" role="alert">{notice}</div>}
      <main>{main}</main>
      <Tray tray={tray} onToggle={toggle} />
    </>
  );
}
