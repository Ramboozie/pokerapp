import { describe, it, expect } from 'vitest'
import { CSV_HEADER, buildSessionRows } from './csvExport.js'

const session = { venue: 'Lucky Ace', stakes: '2/5', notes: '', endNotes: '' }
const hand = (extra = {}) => ({
  id: 'h1', timestamp: '2026-12-01T20:00:00.000Z', position: 'BTN', numPlayers: 2,
  villainPositions: ['BB'], heroCards: [], villainCards: [], boardCards: {},
  streetActions: { preflop: [], flop: [], turn: [], river: [] }, result: 'won', notes: '', ...extra,
})

describe('CSV export columns', () => {
  const col = name => CSV_HEADER.indexOf(name)

  it('PLAYERS_DEALT sits right after PLAYERS', () => {
    expect(col('PLAYERS_DEALT')).toBe(col('PLAYERS') + 1)
  })

  it('every row has exactly one cell per header column', () => {
    const rows = buildSessionRows(session, [hand({ playersDealt: 9 }), hand({ id: 'h2' })])
    rows.forEach(r => expect(r.length).toBe(CSV_HEADER.length))
  })

  it('writes the players-dealt value, and leaves it blank when a hand has none (older hands)', () => {
    const [withIt, without] = buildSessionRows(session, [hand({ playersDealt: 9 }), hand({ id: 'h2' })])
    expect(withIt[col('PLAYERS_DEALT')]).toBe(9)
    expect(withIt[col('PLAYERS')]).toBe(2)
    expect(without[col('PLAYERS_DEALT')]).toBe('')
  })
})

describe('straddle columns', () => {
  const col = name => CSV_HEADER.indexOf(name)
  it('STRADDLE_POS and STRADDLE_AMT follow PLAYERS_DEALT', () => {
    expect(col('STRADDLE_POS')).toBe(col('PLAYERS_DEALT') + 1)
    expect(col('STRADDLE_AMT')).toBe(col('PLAYERS_DEALT') + 2)
  })
  it('write the straddle seat and amount, and stay blank when there was none', () => {
    const [yes, no] = buildSessionRows(session, [hand({ straddle: { seat: 'UTG', amount: 10 } }), hand({ id: 'h2' })])
    expect(yes[col('STRADDLE_POS')]).toBe('UTG')
    expect(yes[col('STRADDLE_AMT')]).toBe(10)
    expect(no[col('STRADDLE_POS')]).toBe('')
    expect(no[col('STRADDLE_AMT')]).toBe('')
    expect(yes.length).toBe(CSV_HEADER.length)
  })
})

describe('villain hands columns', () => {
  const col = name => CSV_HEADER.indexOf(name)
  const AA = [{ rank: 'A', suit: 's' }, { rank: 'A', suit: 'h' }]
  const KQ = [{ rank: 'K', suit: 'd' }, { rank: 'Q', suit: null }]

  it('VILLAIN_HANDS sits right after VILLAIN', () => {
    expect(col('VILLAIN_HANDS')).toBe(col('VILLAIN') + 1)
  })
  it('lists every villain with their seat; VILLAIN keeps the first hand for older consumers', () => {
    const [row] = buildSessionRows(session, [hand({ villainPositions: ['BTN', 'BB'], villainCards: AA, villainHands: { BTN: AA, BB: KQ } })])
    expect(row[col('VILLAIN')]).toBe('As Ah')
    expect(row[col('VILLAIN_HANDS')]).toBe('"BTN:As Ah | BB:Kd Q?"')
    expect(row.length).toBe(CSV_HEADER.length)
  })
  it('is blank when no villain hand was entered (and for older hands)', () => {
    const [row] = buildSessionRows(session, [hand()])
    expect(row[col('VILLAIN_HANDS')]).toBe('""')
  })
})

describe('key spots and game style columns', () => {
  const col = name => CSV_HEADER.indexOf(name)
  const sa = {
    preflop: [], flop: [], turn: [],
    river: [{ actor: 'BB', type: 'bet', size: 60 }, { actor: 'BTN', type: 'call' }],
  }
  it('KEY_SPOTS lists the starred actions in hand order', () => {
    const [row] = buildSessionRows(session, [hand({ streetActions: sa, keySpots: [{ street: 'river', index: 1 }, { street: 'river', index: 0 }] })])
    expect(row[col('KEY_SPOTS')]).toBe('"river BB:bet 60 | river BTN:call 60"')
    expect(row.length).toBe(CSV_HEADER.length)
  })
  it('KEY_SPOTS is blank with no stars, and a star on a missing action is ignored', () => {
    const [none, stale] = buildSessionRows(session, [hand(), hand({ id: 'h2', streetActions: sa, keySpots: [{ street: 'turn', index: 3 }] })])
    expect(none[col('KEY_SPOTS')]).toBe('""')
    expect(stale[col('KEY_SPOTS')]).toBe('""')
  })
  it('GAME_STYLE comes from the session, joined with " / "', () => {
    const [row] = buildSessionRows({ ...session, gameStyle: ['loose', 'splashy'] }, [hand()])
    expect(row[col('GAME_STYLE')]).toBe('"loose / splashy"')
    const [blank] = buildSessionRows(session, [hand()])
    expect(blank[col('GAME_STYLE')]).toBe('""')
  })
})

describe('date and time columns use a fixed format on every phone', () => {
  const col = name => CSV_HEADER.indexOf(name)
  it('DATE is YYYY-MM-DD and TIME is 24-hour HH:MM (local time)', () => {
    const ts = new Date(2026, 11, 5, 14, 7).toISOString()
    const [row] = buildSessionRows(session, [hand({ timestamp: ts })])
    expect(row[col('DATE')]).toBe('2026-12-05')
    expect(row[col('TIME')]).toBe('14:07')
  })
  it('pads single digits, and a late-night hand keeps its local date', () => {
    const ts = new Date(2026, 0, 3, 0, 5).toISOString()
    const [row] = buildSessionRows(session, [hand({ timestamp: ts })])
    expect(row[col('DATE')]).toBe('2026-01-03')
    expect(row[col('TIME')]).toBe('00:05')
  })
})
