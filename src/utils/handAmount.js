// Suggested win/loss amount for a hand, worked out from the logged actions.
// amount is the NET size of the win or loss (what you made or lost on the hand), always positive;
// the result (won / bluff-success = win; lost / bluff-fail / folded = loss) gives it its sign.

const WIN = new Set(['won', 'bluff-success'])
const LOSS = new Set(['lost', 'bluff-fail', 'folded'])   // a fold loses whatever you had already put in, even just the blind

export const hasAmount = (result) => WIN.has(result) || LOSS.has(result)
export const amountKind = (result) => (WIN.has(result) ? 'win' : LOSS.has(result) ? 'loss' : null)

const round2 = (n) => Math.round(n * 100) / 100

// analysis = analyzeHand(...) result; hero = hero's seat. Returns a number, or null when it cannot be worked out.
export function suggestAmount(result, analysis, hero) {
  const kind = amountKind(result)
  if (!kind || !analysis || !analysis.commit || !(hero in analysis.commit)) return null
  const commits = Object.values(analysis.commit).sort((a, b) => b - a)
  const heroCommit = analysis.commit[hero]
  const heroHadUncalled = commits.length >= 2 && heroCommit === commits[0] && commits[0] > commits[1]
  const invested = heroCommit - (heroHadUncalled ? analysis.pot.refund || 0 : 0)
  const value = kind === 'loss' ? invested : analysis.pot.total - invested
  return value > 0 ? round2(value) : null
}

// Keeps what was typed only if it is a positive number; '' otherwise.
export function cleanAmount(text) {
  const n = Number(String(text).replace(/[$,\s]/g, ''))
  return Number.isFinite(n) && n > 0 ? round2(n) : null
}
