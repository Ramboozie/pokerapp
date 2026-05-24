// Shared card constants used across pickers and renderers.

export const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

// Rank rows for the picker UI (broadway / mid / low)
export const RANK_ROWS = [
  ['A', 'K', 'Q', 'J'],
  ['T', '9', '8', '7'],
  ['6', '5', '4', '3', '2'],
]

export const SUITS = [
  { id: 's', sym: '♠', cls: 'text-gray-200'    },
  { id: 'h', sym: '♥', cls: 'text-red-400'     },
  { id: 'd', sym: '♦', cls: 'text-red-400'     },
  { id: 'c', sym: '♣', cls: 'text-emerald-400' },
]

export const SUIT_BY_ID = Object.fromEntries(SUITS.map(s => [s.id, s]))

// Helper: is rank+suit already used in usedCards (optionally ignoring a specific card)?
export const isCardUsed = (usedCards, rank, suit, ignoreCard = null) =>
  usedCards.some(c =>
    c !== ignoreCard && c.rank === rank && c.suit === suit
  )
