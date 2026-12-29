import { saveTextFile } from './fileExport.js'

export const STORAGE_KEY = 'poker-notes-v1'
export const LAST_BACKUP_KEY = 'pokerapp-last-backup'
export const REMINDER_DAYS = 3
export const REMINDER_HANDS = 30

const pad = n => String(n).padStart(2, '0')
export const localDateStamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const backupFilename = (d = new Date()) => `poker-notes-backup-${localDateStamp(d)}.json`

export function getLastBackup() {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_BACKUP_KEY) || 'null')
    return v && v.at ? v : null
  } catch { return null }
}

export function recordBackup(handCount, now = new Date()) {
  try { localStorage.setItem(LAST_BACKUP_KEY, JSON.stringify({ at: now.toISOString(), handCount })) } catch { /* ignore */ }
}

// level: 'empty' (nothing to protect) | 'never' | 'due' | 'ok'
export function backupStatus({ lastBackup, handsNow, now = new Date() }) {
  if (!handsNow) return { level: 'empty', days: null, newHands: 0 }
  if (!lastBackup) return { level: 'never', days: null, newHands: handsNow }
  const days = Math.floor((now - new Date(lastBackup.at)) / 86400000)
  const newHands = Math.max(0, handsNow - (lastBackup.handCount || 0))
  const due = newHands > 0 && (days >= REMINDER_DAYS || newHands >= REMINDER_HANDS)
  return { level: due ? 'due' : 'ok', days, newHands }
}

// Backs up everything stored by the app. Resolves to 'shared' | 'downloaded' | 'cancelled'.
export async function runBackup(rawOverride) {
  const raw = rawOverride ?? (localStorage.getItem(STORAGE_KEY) || '{}')
  const result = await saveTextFile(backupFilename(), 'application/json', raw)
  if (result !== 'cancelled') {
    let count = 0
    try { count = (JSON.parse(raw).hands || []).length } catch { /* ignore */ }
    recordBackup(count)
  }
  return result
}
