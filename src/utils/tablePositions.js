import { POSITIONS } from '../constants/gameConstants.js'

// Which seats exist depends on how many players were dealt in. Names follow the usual live-poker
// convention: as the table shrinks, seats drop out from the early/middle positions first.
//   2: dealer (shown as SB) + BB    3: SB BB BTN    4: SB BB CO BTN    5: + UTG
//   6: UTG HJ CO BTN SB BB    7: + MP    8 or more: all eight seats (the app has no names beyond these)
const BY_SIZE = {
  2: ['SB', 'BB'],
  3: ['SB', 'BB', 'BTN'],
  4: ['SB', 'BB', 'CO', 'BTN'],
  5: ['SB', 'BB', 'UTG', 'CO', 'BTN'],
  6: ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'],
  7: ['SB', 'BB', 'UTG', 'MP', 'HJ', 'CO', 'BTN'],
}

export const positionsForTable = (n) => BY_SIZE[n] || POSITIONS

// Heads-up the dealer is also the small blind. The app stores that seat as 'SB'.
export const isHeadsUpTable = (n) => n === 2
export const positionLabel = (pos, n) => (isHeadsUpTable(n) && pos === 'SB' ? 'Dealer (SB)' : pos)

// Seats that can post a straddle: anyone except the blinds. None heads-up.
export const straddleSeatsForTable = (n) => positionsForTable(n).filter(p => p !== 'SB' && p !== 'BB')
// UTG is the normal straddle; if that seat doesn't exist at this table size, the first eligible seat.
export const defaultStraddleSeat = (n) => {
  const seats = straddleSeatsForTable(n)
  return seats.includes('UTG') ? 'UTG' : (seats[0] || '')
}

// Smallest table size (2..8) that has every one of these seats. Used to keep generated data consistent.
export function smallestTableFor(positions) {
  for (let n = 2; n <= 8; n++) {
    const seats = positionsForTable(n)
    if (positions.every(p => seats.includes(p))) return n
  }
  return 8
}
