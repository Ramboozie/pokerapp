/**
 * Feature flags — flip false → true to enable a feature per tier.
 * Free: always on. Basic/Premium: controlled here until auth + tier checks are wired up.
 */
export const FEATURES = {
  // ── FREE ──────────────────────────────────────────────────────────────────
  handLogging:        true,   // core hand logger
  sessionManagement:  true,   // start / end sessions
  csvExport:          true,   // per-session CSV export
  exportAll:          true,   // export all sessions to one CSV
  backupRestore:      true,   // JSON backup / restore
  sessionStats:       true,   // Stats tab on Session Detail  ← Slice 1
  bankrollDashboard:  true,   // session P&L dashboard (free)

  // ── BASIC (paid) ──────────────────────────────────────────────────────────
  exportFilters:      false,  // filter CSV by date / venue / stakes before export
  handTagging:        false,  // tag / mark hands for review
  aggregateStats:     false,  // cross-session aggregate stats page

  // ── PREMIUM ───────────────────────────────────────────────────────────────
  cloudSync:              false, // cloud backup + multi-device sync
  advancedAnalytics:      false, // range analysis, equity tools, AI suggestions
  positionReadBreakdowns: false, // in-app position & read breakdowns
  socialFeatures:         false, // share hands, leaderboards, community
}
