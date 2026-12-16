import { togglePin, inTray, loadTray, saveTray } from './tray.js';

const $ = (id) => document.getElementById(id);
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
let tray = loadTray(storage);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

function showNotice(message) {
  $('notice').textContent = message || '';
  $('notice').hidden = !message;
}

async function api(path) {
  const res = await fetch(path);
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/me') {
    showNotice(body.error);
    renderSignedOut();
    throw new Error(body.error);
  }
  if (!res.ok) throw new Error(body.error || `PinGPT error ${res.status}`);
  return body;
}

function setTray(next) {
  tray = next;
  saveTray(storage, tray);
  renderTray();
  document.querySelectorAll('.pin').forEach((n) => n.classList.toggle('selected', inTray(tray, n.dataset.id)));
}

function renderTray() {
  $('tray').hidden = tray.length === 0;
  $('tray-count').textContent = `${tray.length} pin${tray.length === 1 ? '' : 's'} ready for generation`;
  $('tray-items').replaceChildren(...tray.map((pin) =>
    el('button', { className: 'tray-thumb', title: `Remove ${pin.title || 'pin'}`, onclick: () => setTray(togglePin(tray, pin)) },
      el('img', { src: pin.thumbUrl, alt: pin.title || 'Selected pin' }))));
}

function renderSignedOut(configured = true) {
  $('account').replaceChildren();
  const main = [el('p', { textContent: 'Sign in with your Pinterest account to browse your boards and pick pins.' })];
  main.push(configured
    ? el('a', { className: 'button', href: '/auth/login', textContent: 'Sign in with Pinterest' })
    : el('p', { className: 'muted', textContent: 'PinGPT is not configured yet: set PINTEREST_APP_ID and PINTEREST_APP_SECRET in .env, then restart (see README).' }));
  $('main').replaceChildren(el('section', { className: 'signin' }, ...main));
}

async function signOut() {
  await fetch('/auth/logout', { method: 'POST' });
  setTray([]);
  showNotice('');
  renderSignedOut();
}

async function renderBoards() {
  $('main').replaceChildren(el('p', { className: 'muted', textContent: 'Loading your boards…' }));
  try {
    const { boards } = await api('/api/boards');
    if (boards.length === 0) {
      $('main').replaceChildren(el('p', { textContent: 'This Pinterest account has no boards yet.' }));
      return;
    }
    $('main').replaceChildren(el('h2', { textContent: 'Your boards' }), el('div', { className: 'grid' }, ...boards.map((b) =>
      el('button', { className: 'board', onclick: () => renderBoard(b) },
        b.coverUrl ? el('img', { src: b.coverUrl, alt: '' }) : el('div', { className: 'cover-blank' }),
        el('span', { className: 'board-name', textContent: b.name }),
        el('span', { className: 'muted', textContent: `${b.pinCount} pins` })))));
  } catch (err) {
    $('main').replaceChildren(el('p', { className: 'error', textContent: err.message }));
  }
}

function pinTile(pin) {
  return el('button', {
    className: `pin${inTray(tray, pin.id) ? ' selected' : ''}`,
    title: pin.title,
    onclick: () => setTray(togglePin(tray, pin)),
  }, el('img', { src: pin.gridUrl, alt: pin.title || 'Pin', loading: 'lazy' }));
}

async function renderBoard(board) {
  const grid = el('div', { className: 'pins' });
  const more = el('button', { className: 'button secondary', textContent: 'Load more pins', hidden: true });
  const status = el('p', { className: 'muted', textContent: 'Loading pins…' });
  $('main').replaceChildren(
    el('button', { className: 'link', textContent: '← All boards', onclick: renderBoards }),
    el('h2', { textContent: board.name }), status, grid, more);

  const load = async (bookmark) => {
    more.hidden = true;
    try {
      const page = await api(`/api/boards/${encodeURIComponent(board.id)}/pins${bookmark ? `?bookmark=${encodeURIComponent(bookmark)}` : ''}`);
      grid.append(...page.pins.map(pinTile));
      status.textContent = grid.children.length ? 'Click a pin to add it to the tray; click again to remove it.' : 'This board has no image pins.';
      more.hidden = !page.bookmark;
      more.onclick = () => load(page.bookmark);
    } catch (err) {
      status.className = 'error';
      status.textContent = err.message;
    }
  };
  await load();
}

async function start() {
  const params = new URLSearchParams(location.search);
  if (params.get('error')) showNotice(params.get('error'));
  if (location.search) history.replaceState(null, '', '/app');
  renderTray();

  const me = await api('/api/me');
  if (!me.signedIn) return renderSignedOut(me.configured);
  $('account').replaceChildren(
    el('span', { textContent: `Signed in as ${me.username}` }),
    el('button', { className: 'button secondary', textContent: 'Sign out', onclick: signOut }));
  renderBoards();
}

start().catch((err) => showNotice(err.message));
