// Villain hole cards are stored per seat: villainHands = { BTN: [card, card], BB: [card, card] }.
// `villainCards` (a single hand) is still written for older consumers: it holds the first villain's cards.

export const isCompleteHand = (cards) => !!cards && cards.length === 2 && cards.every(c => c && c.rank && c.suit)

// Keep only seats that are actually villains in this hand and that have at least one card.
export function pruneVillainHands(hands, villainPositions) {
  const out = {}
  villainPositions.forEach(p => { if (hands?.[p]?.length) out[p] = hands[p] })
  return out
}

// The single-hand legacy field: the first villain (in seat-selection order) who has cards.
export function legacyVillainCards(hands, villainPositions) {
  const first = villainPositions.find(p => hands?.[p]?.length)
  return first ? hands[first] : []
}

// Next villain (after `current`, wrapping) whose hand is not complete yet; null when all are done.
export function nextVillainNeedingCards(villainPositions, hands, current = null) {
  const n = villainPositions.length
  const start = current == null ? 0 : villainPositions.indexOf(current) + 1
  for (let i = 0; i < n; i++) {
    const p = villainPositions[(start + i) % n]
    if (p !== current && !isCompleteHand(hands?.[p])) return p
  }
  return null
}

// Every card currently held by any villain except `exceptSeat` (so a picker can block duplicates).
export const villainCardsExcept = (hands, exceptSeat) =>
  Object.entries(hands || {}).filter(([p]) => p !== exceptSeat).flatMap(([, c]) => c)
