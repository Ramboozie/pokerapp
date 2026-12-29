// A "key spot" is the action in a hand that deserves review (e.g. the river call).
// Stored on the hand as keySpots: [{ street: 'river', index: 2 }] — `index` is the position of the
// action inside that street's action list. Any actor's action can be starred.

export const isKeySpot = (spots, street, index) => (spots || []).some(s => s.street === street && s.index === index)

export function toggleKeySpot(spots, street, index) {
  const list = spots || []
  return isKeySpot(list, street, index)
    ? list.filter(s => !(s.street === street && s.index === index))
    : [...list, { street, index }]
}

// Drop stars that no longer point at a logged action (after an undo or a reset), so a star can never
// silently attach itself to a different action that is later logged at the same position.
export const pruneKeySpots = (spots, streetActions) =>
  (spots || []).filter(s => s.index < (streetActions?.[s.street]?.length || 0))

const ORDER = { preflop: 0, flop: 1, turn: 2, river: 3 }
export const sortKeySpots = (spots) =>
  [...(spots || [])].sort((a, b) => (ORDER[a.street] - ORDER[b.street]) || (a.index - b.index))
