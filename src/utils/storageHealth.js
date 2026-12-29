// Asks the browser to keep this site's data (so it is not cleared when the phone is low on space) and
// reports how much is used. Both are best effort: not every browser supports them, and Chromium-based
// browsers decide for themselves whether to grant persistence.
export async function requestPersistence() {
  try { return !!(navigator.storage && navigator.storage.persist && await navigator.storage.persist()) } catch { return false }
}

export async function getStorageInfo() {
  const info = { persisted: false, usage: null, quota: null }
  try { if (navigator.storage?.persisted) info.persisted = await navigator.storage.persisted() } catch { /* ignore */ }
  try {
    if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); info.usage = e.usage ?? null; info.quota = e.quota ?? null }
  } catch { /* ignore */ }
  return info
}

export const formatBytes = (n) => n == null ? 'unknown' : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`
