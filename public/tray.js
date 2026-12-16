const KEY = 'pingpt.tray';

export function inTray(tray, id) {
  return tray.some((p) => p.id === id);
}

export function togglePin(tray, pin) {
  return inTray(tray, pin.id) ? tray.filter((p) => p.id !== pin.id) : [...tray, pin];
}

export function loadTray(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTray(storage, tray) {
  try { storage.setItem(KEY, JSON.stringify(tray)); } catch { /* storage unavailable: tray lives for this page only */ }
}
