// "Phone preview" width for viewing the mobile layout on a PC. The app is always a centered
// column no wider than --app-max-width (default 480px). On a real phone the screen is narrower
// than that, so this setting has no effect there (and the picker is hidden).
export const PREVIEW_WIDTHS = [
  { px: 360, name: 'Android', hint: 'Small Android phones (e.g. Galaxy S, older Pixels)' },
  { px: 390, name: 'iPhone', hint: 'Standard iPhone (12 to 15)' },
  { px: 412, name: 'Pixel', hint: 'Pixel / large Galaxy' },
  { px: 430, name: 'iPhone Max', hint: 'iPhone Pro Max / Plus' },
  { px: 480, name: 'Max', hint: 'Widest the app will go (default)' },
]
export const DEFAULT_PREVIEW_WIDTH = 480
export const PREVIEW_STORAGE_KEY = 'pokerapp-preview-width'

export function parsePreviewWidth(raw) {
  const n = Number(raw)
  return PREVIEW_WIDTHS.some(w => w.px === n) ? n : DEFAULT_PREVIEW_WIDTH
}

export function loadPreviewWidth() {
  try { return parsePreviewWidth(localStorage.getItem(PREVIEW_STORAGE_KEY)) } catch { return DEFAULT_PREVIEW_WIDTH }
}

export function applyPreviewWidth(px) {
  document.documentElement.style.setProperty('--app-max-width', `${px}px`)
}

export function savePreviewWidth(px) {
  try { localStorage.setItem(PREVIEW_STORAGE_KEY, String(px)) } catch { /* ignore */ }
  applyPreviewWidth(px)
}
