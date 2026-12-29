// One safety copy of the data, taken just before a Restore or an Add-from-backup changes it, so a wrong
// move can be undone. Undo swaps the copy with the current data, so undoing is itself undoable.
import { STORAGE_KEY } from './backup.js'

export const SNAPSHOT_KEY = 'pokerapp-before-restore'

const defaultStorage = () => (typeof localStorage !== 'undefined' ? localStorage : null)
const countsOf = raw => {
  try { const d = JSON.parse(raw); return { sessions: (d.sessions || []).length, hands: (d.hands || []).length } } catch { return { sessions: 0, hands: 0 } }
}

// Returns true when the copy was stored (false if the browser is out of space).
export function saveSnapshot(reason, storage = defaultStorage(), now = new Date()) {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return true   // nothing to protect
    storage.setItem(SNAPSHOT_KEY, JSON.stringify({ savedAt: now.toISOString(), reason, raw }))
    return true
  } catch { return false }
}

export function getSnapshot(storage = defaultStorage()) {
  try {
    const s = JSON.parse(storage.getItem(SNAPSHOT_KEY) || 'null')
    return s && s.raw ? { savedAt: s.savedAt, reason: s.reason, ...countsOf(s.raw) } : null
  } catch { return null }
}

export function dropSnapshot(storage = defaultStorage()) {
  try { storage.removeItem(SNAPSHOT_KEY) } catch { /* ignore */ }
}

// Puts the saved copy back as the current data and keeps what was current as the new copy.
export function undoToSnapshot(storage = defaultStorage(), now = new Date()) {
  const s = JSON.parse(storage.getItem(SNAPSHOT_KEY) || 'null')
  if (!s || !s.raw) return false
  const current = storage.getItem(STORAGE_KEY)
  storage.setItem(STORAGE_KEY, s.raw)
  if (current) storage.setItem(SNAPSHOT_KEY, JSON.stringify({ savedAt: now.toISOString(), reason: 'undo', raw: current }))
  else storage.removeItem(SNAPSHOT_KEY)
  return true
}
