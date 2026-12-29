import { describe, it, expect } from 'vitest'
import {
  getNextActions, compoundLabel, formatStreetSeq, getStreetState,
  parseStakes, getPreflopOrder, getStraddleActor, getLastBlindActor,
  computePot,
} from './pokerUtils.js'

// ── getStreetState ────────────────────────────────────────────────────────────

describe('getStreetState', () => {
  const players3 = ['UTG', 'BTN', 'BB']  // preflop order: UTG, BTN, BB

  it('preflop: UTG acts first — fold/call/raise available', () => {
    const { currentActor, availableActions, isComplete } = getStreetState([], players3, true)
    expect(currentActor).toBe('UTG')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
    expect(isComplete).toBe(false)
  })

  it('preflop: BB gets check/raise when no prior raise', () => {
    const actions = [
      { actor: 'UTG', type: 'call' },
      { actor: 'BTN', type: 'call' },
    ]
    const { currentActor, availableActions } = getStreetState(actions, players3, true)
    expect(currentActor).toBe('BB')
    expect(availableActions).toEqual(['check', 'raise'])
  })

  it('preflop: after first raise, BTN gets fold/call/raise', () => {
    const actions = [{ actor: 'UTG', type: 'raise', size: 20 }]
    const { currentActor, availableActions } = getStreetState(actions, players3, true)
    expect(currentActor).toBe('BTN')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('preflop: after UTG bets and BTN folds, BB acts next', () => {
    const actions = [
      { actor: 'UTG', type: 'bet', size: 20 },
      { actor: 'BTN', type: 'fold' },
    ]
    const { currentActor } = getStreetState(actions, players3, true)
    expect(currentActor).toBe('BB')
  })

  it('preflop: street complete after everyone acts on the bet', () => {
    const actions = [
      { actor: 'UTG', type: 'bet', size: 20 },
      { actor: 'BTN', type: 'call' },
      { actor: 'BB',  type: 'fold' },
    ]
    const { isComplete } = getStreetState(actions, players3, true)
    expect(isComplete).toBe(true)
  })

  it('preflop: street complete after all check', () => {
    const actions = [
      { actor: 'UTG', type: 'check' },
      { actor: 'BTN', type: 'check' },
      { actor: 'BB',  type: 'check' },
    ]
    const { isComplete } = getStreetState(actions, players3, true)
    expect(isComplete).toBe(true)
  })

  it('preflop: after re-raise (2nd raise), fold unlocks for remaining players', () => {
    const actions = [
      { actor: 'UTG', type: 'raise', size: 20 },
      { actor: 'BTN', type: 'raise', size: 60 },
    ]
    const { currentActor, availableActions } = getStreetState(actions, players3, true)
    expect(currentActor).toBe('BB')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('postflop: SB acts first — check/bet available before any bet', () => {
    const players = ['SB', 'BTN', 'BB']
    const { currentActor, availableActions } = getStreetState([], players, false)
    expect(currentActor).toBe('SB')
    expect(availableActions).toEqual(['check', 'bet'])
  })

  it('postflop: fold/call/raise available after a bet', () => {
    const players = ['SB', 'BTN', 'BB']
    const actions = [{ actor: 'SB', type: 'bet', size: 50 }]
    const { currentActor, availableActions } = getStreetState(actions, players, false)
    expect(currentActor).toBe('BB')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('postflop: correct order SB → BB → BTN', () => {
    const players = ['SB', 'BTN', 'BB']
    const a1 = getStreetState([], players, false)
    expect(a1.currentActor).toBe('SB')

    const a2 = getStreetState([{ actor: 'SB', type: 'check' }], players, false)
    expect(a2.currentActor).toBe('BB')

    const a3 = getStreetState([
      { actor: 'SB', type: 'check' },
      { actor: 'BB', type: 'check' },
    ], players, false)
    expect(a3.currentActor).toBe('BTN')
  })

  it('only 1 player left → isComplete', () => {
    const actions = [
      { actor: 'UTG', type: 'bet' },
      { actor: 'BTN', type: 'fold' },
      { actor: 'BB',  type: 'fold' },
    ]
    const { isComplete } = getStreetState(actions, players3, true)
    expect(isComplete).toBe(true)
  })

  it('preflop: limped pot closes after BB calls (takes the option)', () => {
    const actions = [
      { actor: 'UTG', type: 'call' },
      { actor: 'BTN', type: 'call' },
      { actor: 'BB',  type: 'call' },
    ]
    const { isComplete } = getStreetState(actions, players3, true)
    expect(isComplete).toBe(true)
  })

  it('carries over folds from previous streets', () => {
    // BTN folded on preflop; on flop only UTG and BB remain
    const prevFolds = new Set(['BTN'])
    const { currentActor } = getStreetState([], players3, false, prevFolds)
    // postflop order [UTG, BTN, BB] filtered to non-folded = [UTG, BB] → wait
    // POSTFLOP_ORDER = ['SB','BB','UTG',...,'BTN']
    // players3 = ['UTG','BTN','BB'], postflop order: ['BB','UTG','BTN'] filtered to active (BTN folded) = ['BB','UTG']
    expect(currentActor).toBe('BB')
  })
})


// ── getNextActions ────────────────────────────────────────────────────────────

describe('getNextActions', () => {
  it('returns check/bet on empty street', () => {
    expect(getNextActions([])).toEqual(['check', 'bet'])
  })

  it('returns check/bet after one check', () => {
    expect(getNextActions([{ actor: 'H', type: 'check' }])).toEqual(['check', 'bet'])
  })

  it('closes action after two checks', () => {
    expect(getNextActions([
      { actor: 'H', type: 'check' },
      { actor: 'V', type: 'check' },
    ])).toEqual([])
  })

  it('returns fold/call/raise after a bet', () => {
    expect(getNextActions([{ actor: 'H', type: 'bet', size: 50 }])).toEqual(['fold', 'call', 'raise'])
  })

  it('returns fold/call/raise after a raise', () => {
    expect(getNextActions([
      { actor: 'H', type: 'bet', size: 50 },
      { actor: 'V', type: 'raise', size: 150 },
    ])).toEqual(['fold', 'call', 'raise'])
  })

  it('closes action after a call', () => {
    expect(getNextActions([
      { actor: 'H', type: 'bet' },
      { actor: 'V', type: 'call' },
    ])).toEqual([])
  })

  it('closes action after a fold', () => {
    expect(getNextActions([
      { actor: 'H', type: 'bet' },
      { actor: 'V', type: 'fold' },
    ])).toEqual([])
  })
})

// ── compoundLabel ─────────────────────────────────────────────────────────────

describe('compoundLabel', () => {
  it('labels a check as check', () => {
    const actions = [{ actor: 'H', type: 'check' }]
    expect(compoundLabel(actions, 0)).toBe('check')
  })

  it('labels first raise as raise', () => {
    const actions = [
      { actor: 'H', type: 'bet' },
      { actor: 'V', type: 'raise' },
    ]
    expect(compoundLabel(actions, 1)).toBe('raise')
  })

  it('labels second raise as 3-bet', () => {
    const actions = [
      { actor: 'H', type: 'bet' },
      { actor: 'V', type: 'raise' },
      { actor: 'H', type: 'raise' },
    ]
    expect(compoundLabel(actions, 2)).toBe('3-bet')
  })

  it('labels third raise as 4-bet', () => {
    const actions = [
      { actor: 'H', type: 'bet' },
      { actor: 'V', type: 'raise' },
      { actor: 'H', type: 'raise' },
      { actor: 'V', type: 'raise' },
    ]
    expect(compoundLabel(actions, 3)).toBe('4-bet')
  })

  it('labels check-raise correctly', () => {
    const actions = [
      { actor: 'H', type: 'check' },
      { actor: 'V', type: 'bet' },
      { actor: 'H', type: 'raise' },
    ]
    expect(compoundLabel(actions, 2)).toBe('chk-raise')
  })

  it('labels call as call', () => {
    const actions = [
      { actor: 'H', type: 'bet' },
      { actor: 'V', type: 'call' },
    ]
    expect(compoundLabel(actions, 1)).toBe('call')
  })
})

// ── formatStreetSeq ───────────────────────────────────────────────────────────

describe('formatStreetSeq', () => {
  it('returns empty string for empty/null actions', () => {
    expect(formatStreetSeq([])).toBe('')
    expect(formatStreetSeq(null)).toBe('')
    expect(formatStreetSeq(undefined)).toBe('')
  })

  it('formats a simple sequence', () => {
    const actions = [
      { actor: 'H', type: 'bet', size: 50 },
      { actor: 'V', type: 'call' },
    ]
    expect(formatStreetSeq(actions)).toBe('H:bet 50 V:call 50')
  })

  it('formats a 3-bet sequence', () => {
    const actions = [
      { actor: 'H', type: 'bet', size: 20 },
      { actor: 'V', type: 'raise', size: 60 },
      { actor: 'H', type: 'raise', size: 180 },
    ]
    expect(formatStreetSeq(actions)).toBe('H:bet 20 V:raise 60 H:3-bet 180')
  })

  it('formats actions with no size', () => {
    const actions = [
      { actor: 'H', type: 'check' },
      { actor: 'V', type: 'check' },
    ]
    expect(formatStreetSeq(actions)).toBe('H:check V:check')
  })
})

// ── Straddle / 3rd blind behavior ─────────────────────────────────────────────

describe('parseStakes', () => {
  it('parses 2/5 → no straddle', () => {
    expect(parseStakes('2/5')).toEqual({ sb: 2, bb: 5, straddle: 0 })
  })
  it('parses 2/5/10 → straddle = 10', () => {
    expect(parseStakes('2/5/10')).toEqual({ sb: 2, bb: 5, straddle: 10 })
  })
  it('parses .25/.50', () => {
    expect(parseStakes('.25/.50')).toEqual({ sb: 0.25, bb: 0.5, straddle: 0 })
  })
  it('handles empty / undefined', () => {
    expect(parseStakes('')).toEqual({ sb: 0, bb: 0, straddle: 0 })
    expect(parseStakes()).toEqual({ sb: 0, bb: 0, straddle: 0 })
  })
})

describe('getStraddleActor', () => {
  it('returns null when no straddle amount', () => {
    expect(getStraddleActor(['UTG', 'BB'], 0)).toBe(null)
  })
  it('returns null when UTG not in player set (e.g. heads-up)', () => {
    expect(getStraddleActor(['SB', 'BB'], 10)).toBe(null)
  })
  it('returns UTG when straddle present and UTG seated', () => {
    expect(getStraddleActor(['UTG', 'BTN', 'SB', 'BB'], 10)).toBe('UTG')
  })
})

describe('getPreflopOrder with straddle', () => {
  it('rotates UTG to the end when UTG straddles', () => {
    expect(getPreflopOrder('UTG')).toEqual(
      ['UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB', 'UTG']
    )
  })
  it('returns standard order without straddle', () => {
    expect(getPreflopOrder(null)).toEqual(
      ['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
    )
  })
})

describe('getLastBlindActor', () => {
  it('returns straddle actor when present', () => {
    expect(getLastBlindActor(['UTG', 'BB'], 'UTG')).toBe('UTG')
  })
  it('returns BB when no straddle', () => {
    expect(getLastBlindActor(['UTG', 'BB'], null)).toBe('BB')
  })
})

describe('getStreetState with straddle (2/5/10)', () => {
  // 4-handed table: UTG, BTN, SB, BB (UTG posts the $10 straddle)
  const players = ['UTG', 'BTN', 'SB', 'BB']
  const opts = { straddleActor: 'UTG' }

  it('first to act preflop is UTG+1 / next position after straddler (BTN here)', () => {
    const { currentActor, availableActions } = getStreetState([], players, true, new Set(), opts)
    expect(currentActor).toBe('BTN')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('BB does NOT get the option (must call up to straddle or raise)', () => {
    const actions = [
      { actor: 'BTN', type: 'call' },
      { actor: 'SB',  type: 'call' },
    ]
    const { currentActor, availableActions } = getStreetState(actions, players, true, new Set(), opts)
    expect(currentActor).toBe('BB')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('UTG (straddle) acts last and gets check/raise option when no raise', () => {
    const actions = [
      { actor: 'BTN', type: 'call' },
      { actor: 'SB',  type: 'call' },
      { actor: 'BB',  type: 'call' },
    ]
    const { currentActor, availableActions } = getStreetState(actions, players, true, new Set(), opts)
    expect(currentActor).toBe('UTG')
    expect(availableActions).toEqual(['check', 'raise'])
  })

  it('preflop ends when UTG (straddle) checks', () => {
    const actions = [
      { actor: 'BTN', type: 'call' },
      { actor: 'SB',  type: 'call' },
      { actor: 'BB',  type: 'call' },
      { actor: 'UTG', type: 'check' },
    ]
    const { isComplete } = getStreetState(actions, players, true, new Set(), opts)
    expect(isComplete).toBe(true)
  })

  it('after a raise, action goes around and returns through UTG normally', () => {
    const actions = [{ actor: 'BTN', type: 'raise', size: 30 }]
    const { currentActor, availableActions } = getStreetState(actions, players, true, new Set(), opts)
    expect(currentActor).toBe('SB')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('after a raise that everyone calls, UTG can still act and gets fold/call/raise (it was raised over their straddle)', () => {
    const actions = [
      { actor: 'BTN', type: 'raise', size: 30 },
      { actor: 'SB',  type: 'call' },
      { actor: 'BB',  type: 'call' },
    ]
    const { currentActor, availableActions } = getStreetState(actions, players, true, new Set(), opts)
    expect(currentActor).toBe('UTG')
    expect(availableActions).toEqual(['fold', 'call', 'raise'])
  })
})

describe('postflop action rotation (full 8-handed)', () => {
  // POSTFLOP_ORDER = ['SB','BB','UTG','UTG+1','MP','HJ','CO','BTN']
  const players = ['SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN']

  it('SB acts first postflop with full lineup', () => {
    const { currentActor } = getStreetState([], players, false)
    expect(currentActor).toBe('SB')
  })

  it('after MP bets, action wraps around: HJ → CO → BTN → SB → BB → UTG → UTG+1', () => {
    // SB and BB check, UTG and UTG+1 check, then MP bets
    const baseActions = [
      { actor: 'SB',    type: 'check' },
      { actor: 'BB',    type: 'check' },
      { actor: 'UTG',   type: 'check' },
      { actor: 'UTG+1', type: 'check' },
      { actor: 'MP',    type: 'bet', size: 50 },
    ]
    const expectedOrder = ['HJ', 'CO', 'BTN', 'SB', 'BB', 'UTG', 'UTG+1']
    let actions = [...baseActions]
    expectedOrder.forEach(expected => {
      const { currentActor } = getStreetState(actions, players, false)
      expect(currentActor).toBe(expected)
      actions = [...actions, { actor: expected, type: 'call' }]
    })
    // UTG+1 is the last to act; after they call, action is complete
    expect(getStreetState(actions, players, false).isComplete).toBe(true)
  })

  it('re-raise reopens action: action wraps to player just before the re-raiser', () => {
    // MP bets, HJ raises (re-opens). Now action goes CO → BTN → SB → BB → UTG → UTG+1 → MP
    const actions = [
      { actor: 'SB',    type: 'check' },
      { actor: 'BB',    type: 'check' },
      { actor: 'UTG',   type: 'check' },
      { actor: 'UTG+1', type: 'check' },
      { actor: 'MP',    type: 'bet',   size: 50 },
      { actor: 'HJ',    type: 'raise', size: 150 },
    ]
    const { currentActor } = getStreetState(actions, players, false)
    expect(currentActor).toBe('CO')
  })

  it('re-raise: action ends after returning to MP (player just before re-raiser HJ)', () => {
    const actions = [
      { actor: 'MP', type: 'bet',   size: 50 },
      { actor: 'HJ', type: 'raise', size: 150 },
    ]
    // After HJ's re-raise, action goes CO, BTN, SB, BB, UTG, UTG+1, MP
    const order = ['CO', 'BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'MP']
    let acts = [...actions]
    order.forEach(p => {
      acts = [...acts, { actor: p, type: 'call' }]
    })
    expect(getStreetState(acts, players, false).isComplete).toBe(true)
  })
})

describe('preflop action with full 8-handed lineup', () => {
  const players = ['SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN']

  it('without straddle: UTG acts first', () => {
    const { currentActor } = getStreetState([], players, true)
    expect(currentActor).toBe('UTG')
  })

  it('with UTG straddle: UTG+1 acts first', () => {
    const { currentActor } = getStreetState([], players, true, new Set(), { straddleActor: 'UTG' })
    expect(currentActor).toBe('UTG+1')
  })

  it('with UTG straddle: action ends with UTG checking', () => {
    const order = ['UTG+1', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB']
    let acts = order.map(p => ({ actor: p, type: 'call' }))
    acts.push({ actor: 'UTG', type: 'check' })
    const { isComplete } = getStreetState(acts, players, true, new Set(), { straddleActor: 'UTG' })
    expect(isComplete).toBe(true)
  })
})

describe('computePot with straddle (2/5/10)', () => {
  it('seeds pot with sb + bb + straddle when straddle is posted', () => {
    expect(computePot({ preflop: [] }, 2, 5, 10, 'UTG')).toBe(17)
  })

  it('does not include straddle in seed if no straddleActor', () => {
    expect(computePot({ preflop: [] }, 2, 5, 10, null)).toBe(7)
  })

  it('a call preflop costs the straddle amount, not the BB', () => {
    // Seed = 17. BTN calls $10 → +10. Pot = 27.
    const pot = computePot({
      preflop: [{ actor: 'BTN', type: 'call' }],
    }, 2, 5, 10, 'UTG')
    expect(pot).toBe(27)
  })

  it('BB calling adds only the difference (5 to reach the straddle of 10)', () => {
    // Seed = 17. BB call → +5. Pot = 22.
    const pot = computePot({
      preflop: [{ actor: 'BB', type: 'call' }],
    }, 2, 5, 10, 'UTG')
    expect(pot).toBe(22)
  })

  it('UTG (straddle) calling a raise adds (raise - straddle)', () => {
    // Seed = 17. BTN raises to 30 → +30 - 0 = +30 = 47. UTG calls 30 → +30 - 10 = +20. Pot = 67.
    const pot = computePot({
      preflop: [
        { actor: 'BTN', type: 'raise', size: 30 },
        { actor: 'UTG', type: 'call' },
      ],
    }, 2, 5, 10, 'UTG')
    expect(pot).toBe(67)
  })
})
