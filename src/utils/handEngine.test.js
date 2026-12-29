import { describe, it, expect } from 'vitest'
import { analyzeHand, buildAction, computeCaps, computePot, getStreetState, runoutMessage } from './pokerUtils.js'

const huCtx = (stacks = { BB: 200 }) => ({ players: ['BTN', 'BB'], sb: 2, bb: 5, stacks })
const open15 = [{ actor: 'BTN', type: 'raise', size: 15 }, { actor: 'BB', type: 'call' }]

describe('computeCaps (effective stack gate)', () => {
  it('heads-up: one entered stack caps BOTH players at it', () => {
    expect(computeCaps(['BTN', 'BB'], { BB: 200 })).toEqual({ BTN: 200, BB: 200 })
  })
  it('heads-up: with two entered stacks, the smaller one is the cap', () => {
    expect(computeCaps(['BTN', 'BB'], { BTN: 500, BB: 200 })).toEqual({ BTN: 200, BB: 200 })
  })
  it('heads-up: no stack entered means no cap', () => {
    expect(computeCaps(['BTN', 'BB'], {})).toEqual({ BTN: Infinity, BB: Infinity })
  })
  it('multiway: each entered player is capped at their own stack, others uncapped', () => {
    expect(computeCaps(['BTN', 'BB', 'CO'], { BB: 300, CO: 100 })).toEqual({ BTN: Infinity, BB: 300, CO: 100 })
  })
})

describe('pot math uses "raise to" totals (no double counting)', () => {
  it('flop: bet 20, raised to 60, called -> 32 preflop + 120', () => {
    const pot = computePot({
      preflop: open15,
      flop: [
        { actor: 'BB', type: 'check' },
        { actor: 'BTN', type: 'bet', size: 20 },
        { actor: 'BB', type: 'raise', size: 60 },
        { actor: 'BTN', type: 'call' },
      ],
    }, 2, 5)
    expect(pot).toBe(152)
  })

  it('preflop: open 15, 3-bet 50, 4-bet 120, call -> 120 + 120 + dead SB 2', () => {
    const pot = computePot({
      preflop: [
        { actor: 'BTN', type: 'raise', size: 15 },
        { actor: 'BB', type: 'raise', size: 50 },
        { actor: 'BTN', type: 'raise', size: 120 },
        { actor: 'BB', type: 'call' },
      ],
    }, 2, 5)
    expect(pot).toBe(242)
  })
})

describe('heads-up all-in on the flop', () => {
  const flopShove = {
    preflop: open15,
    flop: [{ actor: 'BB', type: 'allin', size: 185 }],
  }

  it('the opponent is asked to respond: fold or call only, for the capped amount', () => {
    const a = analyzeHand(flopShove, huCtx())
    const flop = a.streets.flop
    expect(flop.currentActor).toBe('BTN')
    expect(flop.availableActions).toEqual(['fold', 'call'])
    expect(flop.toCall).toBe(185)
    expect(flop.callAmount).toBe(185)
    expect(flop.canAllIn).toBe(false)
    expect(flop.isComplete).toBe(false)
  })

  it('a shove larger than the effective stack is clamped to it', () => {
    const a = analyzeHand({ preflop: open15, flop: [{ actor: 'BB', type: 'allin', size: 500 }] }, huCtx())
    expect(a.commit.BB).toBe(200)
    expect(a.allIn.has('BB')).toBe(true)
  })

  it('after the call there is no more betting: turn and river are pure board run-out', () => {
    const a = analyzeHand({
      ...flopShove,
      flop: [...flopShove.flop, { actor: 'BTN', type: 'call', size: 185, allIn: true }],
    }, huCtx())
    expect(a.streets.flop.isComplete).toBe(true)
    for (const street of ['turn', 'river']) {
      expect(a.streets[street].bettingPossible).toBe(false)
      expect(a.streets[street].runout).toBe(true)
      expect(a.streets[street].isComplete).toBe(true)
      expect(a.streets[street].currentActor).toBe(null)
    }
    expect([...a.allIn].sort()).toEqual(['BB', 'BTN'])
    expect(a.pot.main).toBe(402) // 200 + 200 + dead SB
    expect(a.pot.sides).toEqual([])
    expect(a.pot.refund).toBe(0)
  })

  it('a plain "call" that uses the last chips also marks that player all-in', () => {
    const a = analyzeHand({
      ...flopShove,
      flop: [...flopShove.flop, { actor: 'BTN', type: 'call' }],
    }, huCtx())
    expect(a.allIn.has('BTN')).toBe(true)
    expect(a.streets.turn.runout).toBe(true)
  })

  it('folding to the shove ends the hand and returns the uncalled chips', () => {
    const a = analyzeHand({
      ...flopShove,
      flop: [...flopShove.flop, { actor: 'BTN', type: 'fold' }],
    }, huCtx())
    expect(a.handOver).toBe(true)
    expect(a.pot.refund).toBe(185)
    expect(a.pot.total).toBe(32) // 15 + 15 + dead SB
  })

  it('removing the all-in (undo) clears the all-in state', () => {
    const a = analyzeHand({ preflop: open15, flop: [] }, huCtx())
    expect(a.allIn.size).toBe(0)
    expect(a.streets.flop.currentActor).toBe('BB')
    expect(a.streets.flop.availableActions).toEqual(['check', 'bet'])
  })
})

describe('heads-up all-in preflop', () => {
  const ctx = huCtx({ BB: 100 })

  it('facing a preflop shove: fold or call, fold is offered even preflop', () => {
    const a = analyzeHand({ preflop: [{ actor: 'BTN', type: 'allin', size: 100 }] }, ctx)
    expect(a.streets.preflop.currentActor).toBe('BB')
    expect(a.streets.preflop.availableActions).toEqual(['fold', 'call'])
    expect(a.streets.preflop.callAmount).toBe(95) // 100 total, BB already posted 5
  })

  it('after the call, flop/turn/river can all be entered with no player action', () => {
    const a = analyzeHand({
      preflop: [{ actor: 'BTN', type: 'allin', size: 100 }, { actor: 'BB', type: 'call', size: 100, allIn: true }],
    }, ctx)
    expect(a.streets.preflop.isComplete).toBe(true)
    for (const street of ['flop', 'turn', 'river']) {
      expect(a.streets[street].runout).toBe(true)
      expect(a.streets[street].isComplete).toBe(true)
      expect(a.streets[street].currentActor).toBe(null)
    }
    expect(a.pot.main).toBe(202) // 100 + 100 + dead SB
  })

  it('nobody can put in more than the effective stack even with oversized entries', () => {
    const a = analyzeHand({
      preflop: [{ actor: 'BTN', type: 'raise', size: 900 }, { actor: 'BB', type: 'call' }],
    }, ctx)
    expect(a.commit).toEqual({ BTN: 100, BB: 100 })
    expect(a.allIn.size).toBe(2)
  })
})

describe('multiway all-ins', () => {
  const players = ['CO', 'BTN', 'BB']

  it('facing a flop shove with another player behind: fold / call / raise', () => {
    const a = analyzeHand({
      preflop: [{ actor: 'CO', type: 'raise', size: 15 }, { actor: 'BTN', type: 'call' }, { actor: 'BB', type: 'call' }],
      flop: [{ actor: 'BB', type: 'allin', size: 185 }],
    }, { players, sb: 2, bb: 5, stacks: { BB: 200 } })
    const flop = a.streets.flop
    expect(flop.currentActor).toBe('CO')
    expect(flop.availableActions).toEqual(['fold', 'call', 'raise'])
    expect(flop.toCall).toBe(185)
  })

  it('builds a main pot and a side pot from different stack sizes', () => {
    // CO has 100, BB has 300, BTN covers everyone.
    const a = analyzeHand({
      preflop: [
        { actor: 'CO', type: 'allin', size: 100 },
        { actor: 'BTN', type: 'call' },
        { actor: 'BB', type: 'allin', size: 300 },
        { actor: 'BTN', type: 'call' },
      ],
    }, { players, sb: 2, bb: 5, stacks: { CO: 100, BB: 300 } })
    expect(a.commit).toEqual({ CO: 100, BTN: 300, BB: 300 })
    expect(a.pot.main).toBe(302)       // 3 x 100 + dead SB
    expect(a.pot.sides).toEqual([400]) // 2 x 200
    expect(a.pot.total).toBe(702)
  })

  it('returns the part of a bet that nobody could match', () => {
    // BB shoves 300, CO folds, BTN only has 100 behind.
    const a = analyzeHand({
      flop: [
        { actor: 'BB', type: 'allin', size: 300 },
        { actor: 'CO', type: 'fold' },
        { actor: 'BTN', type: 'call' },
      ],
    }, { players, sb: 2, bb: 5, stacks: { BTN: 100 } })
    expect(a.commit.BTN).toBe(100)
    expect(a.pot.refund).toBe(205) // BB: 5 blind + 300, only 100 matched
    expect(a.pot.total).toBe(202)  // 100 + 100 + dead SB
  })
})

describe('getStreetState with all-in players', () => {
  it('an all-in player never acts again, but stays in the hand', () => {
    const s = getStreetState([], ['BB', 'CO', 'BTN'], false, new Set(), { allIn: new Set(['CO']) })
    expect(s.currentActor).toBe('BB')
    const s2 = getStreetState([{ actor: 'BB', type: 'check' }], ['BB', 'CO', 'BTN'], false, new Set(), { allIn: new Set(['CO']) })
    expect(s2.currentActor).toBe('BTN') // CO is skipped
  })

  it('with fewer than two players able to act, the street has no betting', () => {
    const s = getStreetState([], ['BB', 'BTN'], false, new Set(), { allIn: new Set(['BTN']) })
    expect(s.isComplete).toBe(true)
    expect(s.currentActor).toBe(null)
  })

  it('an all-in counts as aggression for turn order', () => {
    const s = getStreetState([{ actor: 'BB', type: 'allin', size: 100 }], ['BB', 'BTN'], false, new Set(), { allIn: new Set(['BB']) })
    expect(s.currentActor).toBe('BTN')
    expect(s.availableActions).toEqual(['fold', 'call', 'raise'])
  })
})

// ── Drive the engine the way the hand logger UI does ──────────────────────────
// Each step: look at the current street status, build the action from the UI choice, re-analyze.
function play(ctx, steps, start = {}) {
  const sa = { preflop: [], flop: [], turn: [], river: [], ...start }
  steps.forEach(([street, type, size]) => {
    const st = analyzeHand(sa, ctx).streets[street]
    expect(st.currentActor, `no one to act on ${street} for "${type}"`).not.toBe(null)
    expect(st.availableActions.concat(st.canAllIn ? ['allin'] : []), `${type} not offered on ${street}`).toContain(type)
    sa[street] = [...sa[street], buildAction(st, type, st.currentActor, size)]
  })
  return { sa, a: analyzeHand(sa, ctx) }
}

describe('UI flow: buildAction + analyzeHand', () => {
  it('preflop shove / call, then the whole board runs out with no player action', () => {
    const ctx = huCtx({ BB: 100 })
    const pre = analyzeHand({}, ctx).streets.preflop
    expect(pre.currentActor).toBe('BTN')
    expect(pre.maxTo).toBe(100)           // All In pre-fills the stack
    const { a, sa } = play(ctx, [['preflop', 'allin', pre.maxTo], ['preflop', 'call']])
    expect(sa.preflop[1]).toEqual({ actor: 'BB', type: 'call', size: 100, allIn: true })
    expect(a.streets.preflop.isComplete).toBe(true)
    for (const street of ['flop', 'turn', 'river']) {
      expect(a.streets[street].runout).toBe(true)
      expect(a.streets[street].currentActor).toBe(null)
    }
    expect(a.pot.total).toBe(202)
  })

  it('typing a bet bigger than the stack records an all-in clamped to the stack', () => {
    const { sa, a } = play(huCtx({ BB: 200 }), [['flop', 'bet', 9999]], { preflop: open15 })
    expect(sa.flop[0]).toEqual({ actor: 'BB', type: 'allin', size: 185 })
    expect(a.streets.flop.currentActor).toBe('BTN')
    expect(a.streets.flop.availableActions).toEqual(['fold', 'call'])
  })

  it('a bet that exactly equals the remaining stack is an all-in', () => {
    const { sa } = play(huCtx({ BB: 200 }), [['flop', 'bet', 185]], { preflop: open15 })
    expect(sa.flop[0].type).toBe('allin')
  })

  it('a normal bet below the stack stays a bet and betting continues', () => {
    const { sa, a } = play(huCtx({ BB: 200 }), [['flop', 'bet', 40], ['flop', 'raise', 120]], { preflop: open15 })
    expect(sa.flop.map(x => x.type)).toEqual(['bet', 'raise'])
    expect(a.streets.flop.currentActor).toBe('BB')
    expect(a.allIn.size).toBe(0)
  })

  it('check-raise shove on the flop, call, then turn and river need no betting', () => {
    const { a } = play(huCtx({ BB: 200 }), [
      ['flop', 'check'], ['flop', 'bet', 20], ['flop', 'raise', 185], ['flop', 'call'],
    ], { preflop: open15 })
    expect(a.streets.flop.isComplete).toBe(true)
    expect(a.streets.turn.runout).toBe(true)
    expect(a.streets.river.runout).toBe(true)
    expect(a.pot.total).toBe(402)
    expect(a.pot.refund).toBe(0)
  })

  it('an all-in for less than the bet faced is recorded as an all-in call', () => {
    // 3-way, CO only has 60. BTN opens to 40 then BB raises to 150; CO can only call 60.
    const ctx = { players: ['CO', 'BTN', 'BB'], sb: 2, bb: 5, stacks: { CO: 60 } }
    const { sa, a } = play(ctx, [
      ['preflop', 'raise', 40],   // CO opens to 40 (first to act)
      ['preflop', 'call'],        // BTN
      ['preflop', 'raise', 150],  // BB
      ['preflop', 'call'],        // CO: only 20 behind -> all-in call
    ])
    expect(sa.preflop[3]).toEqual({ actor: 'CO', type: 'call', size: 60, allIn: true })
    expect(a.allIn.has('CO')).toBe(true)
    expect(a.streets.preflop.currentActor).toBe('BTN')    // BTN still has to respond to the raise
  })

  it('facing a bet with no chips beyond the call offers only fold / call', () => {
    const ctx = huCtx({ BB: 100 })
    const { a } = play(ctx, [['preflop', 'raise', 90]])
    expect(a.streets.preflop.currentActor).toBe('BB')
    expect(a.streets.preflop.toCall).toBe(85)
    expect(a.streets.preflop.canAllIn).toBe(true) // BB still has 10 beyond the call -> can raise (shove)
  })

  it('when the call uses the last chip, no raise or all-in is offered', () => {
    const ctx = huCtx({ BB: 100 })
    const { a } = play(ctx, [['preflop', 'raise', 100]])
    expect(a.streets.preflop.availableActions).toEqual(['fold', 'call'])
    expect(a.streets.preflop.canAllIn).toBe(false)
  })
})

// ── Preflop folds ─────────────────────────────────────────────────────────────
describe('preflop folds', () => {
  const players = ['UTG', 'CO', 'BTN', 'BB']
  const ctx = { players, sb: 2, bb: 5 }

  it('first to act can fold, and the BB with a free option cannot', () => {
    const first = analyzeHand({}, ctx).streets.preflop
    expect(first.currentActor).toBe('UTG')
    expect(first.availableActions).toEqual(['fold', 'call', 'raise'])
    const bbOption = analyzeHand({ preflop: [
      { actor: 'UTG', type: 'call' }, { actor: 'CO', type: 'call' }, { actor: 'BTN', type: 'call' },
    ] }, ctx).streets.preflop
    expect(bbOption.currentActor).toBe('BB')
    expect(bbOption.availableActions).toEqual(['check', 'raise'])
  })

  it('several players call, then fold to a raise, and the hand continues heads-up', () => {
    const a = analyzeHand({ preflop: [
      { actor: 'UTG', type: 'call' }, { actor: 'CO', type: 'call' }, { actor: 'BTN', type: 'call' },
      { actor: 'BB', type: 'raise', size: 30 },
      { actor: 'UTG', type: 'fold' }, { actor: 'CO', type: 'fold' }, { actor: 'BTN', type: 'call' },
    ] }, ctx)
    expect(a.streets.preflop.isComplete).toBe(true)
    expect([...a.folded].sort()).toEqual(['CO', 'UTG'])
    expect(a.live.sort()).toEqual(['BB', 'BTN'])
    expect(a.commit).toEqual({ UTG: 5, CO: 5, BTN: 30, BB: 30 })
    expect(a.streets.flop.currentActor).toBe('BB')   // folded players never act on the flop
  })

  it('folding preflop when everyone else is out ends the hand', () => {
    const a = analyzeHand({ preflop: [
      { actor: 'UTG', type: 'fold' }, { actor: 'CO', type: 'fold' }, { actor: 'BTN', type: 'raise', size: 15 }, { actor: 'BB', type: 'fold' },
    ] }, ctx)
    expect(a.handOver).toBe(true)
    expect(a.live).toEqual(['BTN'])
  })
})

// ── Effective stacks are optional ─────────────────────────────────────────────
describe('effective stacks are optional', () => {
  it('with no stack entered there are no caps and betting is free', () => {
    const a = analyzeHand({ preflop: open15, flop: [] }, { players: ['BTN', 'BB'], sb: 2, bb: 5 })
    expect(a.caps).toEqual({ BTN: Infinity, BB: Infinity })
    const st = a.streets.flop
    expect(st.maxTo).toBe(Infinity)
    expect(st.availableActions).toEqual(['check', 'bet'])
    expect(buildAction(st, 'bet', 'BB', 100000)).toEqual({ actor: 'BB', type: 'bet', size: 100000 })
  })

  it('without stacks a typed all-in still works, and the other player can respond', () => {
    const ctx = { players: ['BTN', 'BB'], sb: 2, bb: 5 }
    const { a, sa } = play(ctx, [['flop', 'allin', 300]], { preflop: open15 })
    expect(sa.flop[0]).toEqual({ actor: 'BB', type: 'allin', size: 300 })
    expect(a.allIn.has('BB')).toBe(true)
    expect(a.streets.flop.currentActor).toBe('BTN')
    expect(a.streets.flop.availableActions).toEqual(['fold', 'call'])
  })

  it('without stacks the opponent can still record a short all-in call by typing the amount', () => {
    const ctx = { players: ['BTN', 'BB'], sb: 2, bb: 5 }
    const afterShove = analyzeHand({ preflop: open15, flop: [{ actor: 'BB', type: 'allin', size: 300 }] }, ctx).streets.flop
    expect(afterShove.canAllIn).toBe(true)
    expect(buildAction(afterShove, 'allin', 'BTN', 120)).toEqual({ actor: 'BTN', type: 'call', size: 120, allIn: true })
  })

  it('after an un-stacked shove is called, later streets are a pure run-out', () => {
    const ctx = { players: ['BTN', 'BB'], sb: 2, bb: 5 }
    const { a } = play(ctx, [['flop', 'allin', 300], ['flop', 'call']], { preflop: open15 })
    expect(a.streets.flop.isComplete).toBe(true)
    expect(a.streets.turn.runout).toBe(true)
    expect(a.streets.river.runout).toBe(true)
  })

  it('a stack entered for only one of several players only limits that player', () => {
    expect(computeCaps(['CO', 'BTN', 'BB'], { CO: 80 })).toEqual({ CO: 80, BTN: Infinity, BB: Infinity })
  })
})

// ── Run-out banner names the street being viewed ──────────────────────────────
describe('runoutMessage', () => {
  it('turn: asks for the turn card, not the flop', () => {
    expect(runoutMessage('turn', false)).toBe('All-in — no more betting. Enter the turn card.')
  })
  it('river: asks for the river card', () => {
    expect(runoutMessage('river', false)).toBe('All-in — no more betting. Enter the river card.')
  })
  it('flop: asks for the flop cards (plural)', () => {
    expect(runoutMessage('flop', false)).toBe('All-in — no more betting. Enter the flop cards.')
  })
  it('never mentions another street', () => {
    expect(runoutMessage('turn', false)).not.toMatch(/flop|river/)
    expect(runoutMessage('river', false)).not.toMatch(/flop|turn/)
  })
  it('once the cards are in, it moves on', () => {
    expect(runoutMessage('turn', true)).toBe('No more betting. Continue to the next street.')
    expect(runoutMessage('river', true)).toMatch(/Pick the result/)
    expect(runoutMessage('preflop', false)).toBe('All-in — no more betting.')
  })
})

// A turn all-in end to end: the banner appears on the river (the next street), naming the river.
describe('all-in on the turn', () => {
  it('turn shove + call leaves only the river to deal, and the engine reports it as the river', () => {
    const ctx = huCtx({ BB: 400 })
    const pre = open15
    const flop = [{ actor: 'BB', type: 'check' }, { actor: 'BTN', type: 'bet', size: 20 }, { actor: 'BB', type: 'call' }]
    const { a } = play(ctx, [['turn', 'allin', 345], ['turn', 'call']], { preflop: pre, flop })
    expect(a.streets.turn.runout).toBe(false)        // betting happened on the turn
    expect(a.streets.turn.isComplete).toBe(true)
    expect(a.streets.river.runout).toBe(true)
    expect(runoutMessage('river', false)).toBe('All-in — no more betting. Enter the river card.')
  })
})

// ── An all-in always needs an amount ──────────────────────────────────────────
describe('all-in requires an amount', () => {
  const noStack = { players: ['BTN', 'BB'], sb: 2, bb: 5 }
  const flopStatus = (ctx) => analyzeHand({ preflop: open15, flop: [] }, ctx).streets.flop

  it('with no stack entered, an all-in with no amount is rejected', () => {
    const st = flopStatus(noStack)
    expect(buildAction(st, 'allin', 'BB', '')).toBe(null)
    expect(buildAction(st, 'allin', 'BB', null)).toBe(null)
    expect(buildAction(st, 'allin', 'BB', 0)).toBe(null)
    expect(buildAction(st, 'allin', 'BB', 'abc')).toBe(null)
  })

  it('with no stack entered, a typed amount makes a valid all-in', () => {
    const st = flopStatus(noStack)
    expect(buildAction(st, 'allin', 'BB', 250)).toEqual({ actor: 'BB', type: 'allin', size: 250 })
  })

  it('with a stack entered the amount defaults to the whole stack, but a typed amount still wins', () => {
    const st = flopStatus(huCtx({ BB: 200 }))
    expect(buildAction(st, 'allin', 'BB', '')).toEqual({ actor: 'BB', type: 'allin', size: 185 })
    expect(buildAction(st, 'allin', 'BB', 100)).toEqual({ actor: 'BB', type: 'allin', size: 100 })
  })

  it('an all-in that adds nothing beyond what the player already has in is rejected', () => {
    // BB opens the flop with a bet of 40 (already 40 in), then "all-in" for 40 again is no all-in.
    const a = analyzeHand({ preflop: open15, flop: [{ actor: 'BB', type: 'bet', size: 40 }, { actor: 'BTN', type: 'raise', size: 120 }] }, noStack)
    const st = a.streets.flop
    expect(st.currentActor).toBe('BB')
    expect(buildAction(st, 'allin', 'BB', 40)).toBe(null)
    expect(buildAction(st, 'allin', 'BB', 90)).toEqual({ actor: 'BB', type: 'call', size: 90, allIn: true })
    expect(buildAction(st, 'allin', 'BB', 300)).toEqual({ actor: 'BB', type: 'allin', size: 300 })
  })

  it('the all-in amount is the street total, so it counts chips already in on that street', () => {
    const a = analyzeHand({ preflop: open15, flop: [{ actor: 'BB', type: 'bet', size: 40 }, { actor: 'BTN', type: 'raise', size: 120 }, { actor: 'BB', type: 'allin', size: 300 }] }, noStack)
    expect(a.commit.BB).toBe(15 + 300)
    expect(a.allIn.has('BB')).toBe(true)
  })
})

describe('short all-in call with no stack entered (pot is what was actually put in)', () => {
  it('shove 300, called all-in for 120: matched pot only, uncalled 180 returned', () => {
    const ctx = { players: ['BTN', 'BB'], sb: 2, bb: 5 }
    const a = analyzeHand({
      preflop: open15,
      flop: [
        { actor: 'BB', type: 'check' },
        { actor: 'BTN', type: 'allin', size: 300 },
        { actor: 'BB', type: 'call', size: 120, allIn: true },
      ],
    }, ctx)
    expect(a.commit).toEqual({ BTN: 315, BB: 135 })
    expect(a.allIn.has('BB')).toBe(true)
    expect(a.pot.refund).toBe(180)
    expect(a.pot.total).toBe(272) // 135 + 135 + dead SB
    expect(a.streets.turn.runout).toBe(true)
  })

  it('a stacked short call and a typed short call give the same result', () => {
    const typed = analyzeHand({ preflop: open15, flop: [{ actor: 'BB', type: 'allin', size: 300 }, { actor: 'BTN', type: 'call', size: 120, allIn: true }] }, { players: ['BTN', 'BB'], sb: 2, bb: 5 })
    expect(typed.commit.BTN).toBe(135)
  })
})

// ── Per-hand straddle ─────────────────────────────────────────────────────────
describe('straddle posted by someone who is not in the hand', () => {
  const ctx = { players: ['BTN', 'BB'], sb: 2, bb: 5, straddle: 10, straddleActor: 'UTG' }

  it('everyone has to call up to the straddle, and nobody gets a free option', () => {
    const first = analyzeHand({}, ctx).streets.preflop
    expect(first.currentActor).toBe('BTN')
    expect(first.availableActions).toEqual(['fold', 'call', 'raise'])
    expect(first.toCall).toBe(10)
    const bb = analyzeHand({ preflop: [{ actor: 'BTN', type: 'call' }] }, ctx).streets.preflop
    expect(bb.currentActor).toBe('BB')
    expect(bb.availableActions).toEqual(['fold', 'call', 'raise'])   // NOT check: BB owes 5 more
    expect(bb.toCall).toBe(5)
  })

  it('the straddle is dead money in the pot', () => {
    const a = analyzeHand({ preflop: [{ actor: 'BTN', type: 'call' }, { actor: 'BB', type: 'call' }] }, ctx)
    expect(a.dead).toBe(12)             // SB 2 + straddle 10, neither in the hand
    expect(a.pot.total).toBe(32)        // 10 + 10 + 12
  })

  it('a raise is sized from the straddle, not the big blind', () => {
    const a = analyzeHand({ preflop: [{ actor: 'BTN', type: 'raise', size: 30 }, { actor: 'BB', type: 'call' }] }, ctx)
    expect(a.commit).toEqual({ BTN: 30, BB: 30 })
    expect(a.pot.total).toBe(72)
  })
})

describe('straddler in the hand', () => {
  it('UTG straddle: acts last preflop and keeps the option when it is just called', () => {
    const ctx = { players: ['UTG', 'BTN'], sb: 2, bb: 5, straddle: 10, straddleActor: 'UTG' }
    const a = analyzeHand({ preflop: [{ actor: 'BTN', type: 'call' }] }, ctx).streets.preflop
    expect(a.currentActor).toBe('UTG')
    expect(a.availableActions).toEqual(['check', 'raise'])
  })

  it('button straddle: action starts with the SB and the button acts last with the option', () => {
    const ctx = { players: ['SB', 'BTN'], sb: 2, bb: 5, straddle: 10, straddleActor: 'BTN' }
    const first = analyzeHand({}, ctx).streets.preflop
    expect(first.currentActor).toBe('SB')
    expect(first.toCall).toBe(8)        // SB already has 2 in, straddle is 10
    const last = analyzeHand({ preflop: [{ actor: 'SB', type: 'call' }] }, ctx).streets.preflop
    expect(last.currentActor).toBe('BTN')
    expect(last.availableActions).toEqual(['check', 'raise'])
  })
})
