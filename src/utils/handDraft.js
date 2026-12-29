// Saves the hand currently being logged, so a phone call, an app switch, a reload or a stray tap on
// another tab does not lose it. Only ever holds ONE draft, tied to the session it was started in.
export const DRAFT_KEY = 'pokerapp-hand-draft-v1'
const VERSION = 1

export function draftHasContent(f) {
  if (!f) return false
  const anyActions = Object.values(f.streetActions || {}).some(a => a && a.length)
  const anyBoard = Object.values(f.boardCards || {}).some(a => a && a.length)
  return !!(f.position || (f.heroCards && f.heroCards.length) || (f.villainPositions && f.villainPositions.length)
    || anyActions || anyBoard || f.result || (f.notes && f.notes.trim()) || (f.description && f.description.trim()))
}

export function packDraft(sessionId, fields, now = new Date()) {
  return JSON.stringify({ v: VERSION, sessionId, savedAt: now.toISOString(), fields })
}

// Returns { fields, savedAt } or null (missing, unreadable, another session, or another version).
export function parseDraft(raw, sessionId) {
  if (!raw) return null
  try {
    const d = JSON.parse(raw)
    if (!d || d.v !== VERSION || d.sessionId !== sessionId || !d.fields || typeof d.fields !== 'object') return null
    return { fields: d.fields, savedAt: d.savedAt }
  } catch { return null }
}

const defaultStorage = () => (typeof localStorage !== 'undefined' ? localStorage : null)

export function loadDraft(sessionId, storage = defaultStorage()) {
  if (!storage || !sessionId) return null
  try { return parseDraft(storage.getItem(DRAFT_KEY), sessionId) } catch { return null }
}

export function clearDraft(storage = defaultStorage()) {
  try { storage?.removeItem(DRAFT_KEY) } catch { /* ignore */ }
}

// Writes the draft, or removes it when the form is empty. Never throws (a full phone must not break logging).
export function saveDraft(sessionId, fields, storage = defaultStorage(), now = new Date()) {
  if (!storage || !sessionId) return
  try {
    if (draftHasContent(fields)) storage.setItem(DRAFT_KEY, packDraft(sessionId, fields, now))
    else storage.removeItem(DRAFT_KEY)
  } catch { /* ignore */ }
}
