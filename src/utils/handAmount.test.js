import { describe, it, expect } from 'vitest'
import { suggestAmount, cleanAmount, hasAmount, amountKind } from './handAmount.js'
import { analyzeHand, parseStakes } from './pokerUtils.js'

const ctx = { players: ['BTN', 'BB'], sb: 1, bb: 2, straddle: 0, straddleActor: null, stacks: {}, headsUpTable: false }
const run = (sa) => analyzeHand({ preflop: [], flop: [], turn: [], river: [], ...sa }, ctx)

describe('suggestAmount', () => {
  it('win after a called bet is the opponent money', () => {
    const a = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'call' }], flop: [{ actor: 'BB', type: 'check' }, { actor: 'BTN', type: 'bet', size: 10 }, { actor: 'BB', type: 'call' }] })
    expect(a.pot.total).toBe(33)
    expect(suggestAmount('won', a, 'BTN')).toBe(17)
    expect(suggestAmount('lost', a, 'BB')).toBe(16)
  })
  it('a win when everyone folds is the blinds that were in the pot', () => {
    const a = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'fold' }] })
    expect(suggestAmount('won', a, 'BTN')).toBe(3)
  })
  it('a loss does not count an uncalled bet that came back to you', () => {
    const a = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'call' }], flop: [{ actor: 'BB', type: 'check' }, { actor: 'BTN', type: 'bet', size: 10 }, { actor: 'BB', type: 'raise', size: 40 }, { actor: 'BTN', type: 'call' }], turn: [{ actor: 'BB', type: 'bet', size: 30 }] })
    expect(suggestAmount('won', a, 'BB')).toBeGreaterThan(0)
    expect(suggestAmount('lost', a, 'BTN')).toBe(46)
  })
  it('bluff results use the same sign rules', () => {
    const a = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'fold' }] })
    expect(suggestAmount('bluff-success', a, 'BTN')).toBe(3)
  })
  it('a fold loses what you had put in, even just the blind', () => {
    const bb = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'fold' }] })
    expect(suggestAmount('folded', bb, 'BB')).toBe(2)
    const called = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'call' }], flop: [{ actor: 'BB', type: 'check' }, { actor: 'BTN', type: 'bet', size: 10 }, { actor: 'BB', type: 'fold' }] })
    expect(suggestAmount('folded', called, 'BB')).toBe(6)
  })
  it('a fold by the player who raised and was never called back only loses the called part', () => {
    const a = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'raise', size: 20 }, { actor: 'BTN', type: 'fold' }] })
    expect(suggestAmount('folded', a, 'BTN')).toBe(6)
  })
  it('has no suggestion for chops, nothing put in, or unknown seats', () => {
    const a = run({ preflop: [{ actor: 'BTN', type: 'raise', size: 6 }, { actor: 'BB', type: 'call' }] })
    expect(suggestAmount('chopped', a, 'BTN')).toBeNull()
    expect(suggestAmount('won', a, 'CO')).toBeNull()
    expect(suggestAmount('won', null, 'BTN')).toBeNull()
  })
})

describe('amounts follow the blinds of the session', () => {
  const run = (stakes, players, sa, extra = {}) => {
    const { sb, bb, straddle } = parseStakes(stakes)
    return analyzeHand({ preflop: [], flop: [], turn: [], river: [], ...sa }, { players, sb, bb, straddle: extra.straddle ? straddle : 0, straddleActor: extra.straddle ? extra.straddleActor : null, stacks: {}, headsUpTable: false })
  }
  const open = [{ actor: 'BTN', type: 'raise', size: 15 }]

  it('1/2: BB folding to an open loses the $2 big blind', () => {
    expect(suggestAmount('folded', run('1/2', ['BTN', 'BB'], { preflop: [...open, { actor: 'BB', type: 'fold' }] }), 'BB')).toBe(2)
  })
  it('2/5: the same fold loses the $5 big blind', () => {
    expect(suggestAmount('folded', run('2/5', ['BTN', 'BB'], { preflop: [...open, { actor: 'BB', type: 'fold' }] }), 'BB')).toBe(5)
  })
  it('2/5: the small blind folding loses the $2 small blind', () => {
    expect(suggestAmount('folded', run('2/5', ['BTN', 'SB'], { preflop: [...open, { actor: 'SB', type: 'fold' }] }), 'SB')).toBe(2)
  })
  it('2/5: the opener wins the blinds nobody called, including the dead small blind', () => {
    // BB $5 + dead SB $2 = $7 profit
    expect(suggestAmount('won', run('2/5', ['BTN', 'BB'], { preflop: [...open, { actor: 'BB', type: 'fold' }] }), 'BTN')).toBe(7)
  })
  it('2/5: a called raise that is lost costs the full call', () => {
    const a = run('2/5', ['BTN', 'BB'], { preflop: [...open, { actor: 'BB', type: 'call' }] })
    expect(suggestAmount('lost', a, 'BB')).toBe(15)
    expect(suggestAmount('won', a, 'BTN')).toBe(17)
  })
  it('a hand folded before putting anything in has no suggestion', () => {
    expect(suggestAmount('folded', run('2/5', ['BTN', 'CO'], { preflop: [{ actor: 'CO', type: 'fold' }, ...open] }), 'CO')).toBeNull()
  })
})

describe('helpers', () => {
  it('cleans typed amounts', () => {
    expect(cleanAmount('$1,250.5')).toBe(1250.5)
    expect(cleanAmount('0')).toBeNull()
    expect(cleanAmount('-5')).toBeNull()
    expect(cleanAmount('abc')).toBeNull()
  })
  it('knows which results carry an amount', () => {
    expect(hasAmount('won')).toBe(true)
    expect(hasAmount('bluff-fail')).toBe(true)
    expect(hasAmount('folded')).toBe(true)
    expect(amountKind('folded')).toBe('loss')
    expect(hasAmount('chopped')).toBe(false)
    expect(amountKind('lost')).toBe('loss')
  })
})
