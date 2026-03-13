import { describe, it, expect } from 'vitest'
import { getNextActions, compoundLabel, formatStreetSeq, getStreetState } from './pokerUtils.js'

// ── getStreetState ────────────────────────────────────────────────────────────

describe('getStreetState', () => {
  const players3 = ['UTG', 'BTN', 'BB']  // preflop order: UTG, BTN, BB

  it('preflop: UTG acts first — only call/raise available (no fold yet)', () => {
    const { currentActor, availableActions, isComplete } = getStreetState([], players3, true)
    expect(currentActor).toBe('UTG')
    expect(availableActions).toEqual(['call', 'raise'])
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

  it('preflop: after first raise, BTN still gets call/raise (no fold yet)', () => {
    const actions = [{ actor: 'UTG', type: 'raise', size: 20 }]
    const { currentActor, availableActions } = getStreetState(actions, players3, true)
    expect(currentActor).toBe('BTN')
    expect(availableActions).toEqual(['call', 'raise'])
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
    expect(formatStreetSeq(actions)).toBe('H:bet(50) V:call')
  })

  it('formats a 3-bet sequence', () => {
    const actions = [
      { actor: 'H', type: 'bet', size: 20 },
      { actor: 'V', type: 'raise', size: 60 },
      { actor: 'H', type: 'raise', size: 180 },
    ]
    expect(formatStreetSeq(actions)).toBe('H:bet(20) V:3-bet(60) H:4-bet(180)')
  })

  it('formats actions with no size', () => {
    const actions = [
      { actor: 'H', type: 'check' },
      { actor: 'V', type: 'check' },
    ]
    expect(formatStreetSeq(actions)).toBe('H:check V:check')
  })
})
