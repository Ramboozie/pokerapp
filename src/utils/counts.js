export const DEFAULT_PLAYERS_DEALT = 8
export const MIN_PLAYERS_DEALT = 2
export const MAX_PLAYERS_DEALT = 10

// Turns typed text (or a number) into a whole number inside [min, max].
// Empty or non-numeric input returns `fallback` so a half-typed field never corrupts the value.
export function clampCount(raw, min, max, fallback) {
  if (raw === '' || raw == null) return fallback
  const n = Math.round(Number(raw))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}
