import { describe, it, expect } from 'vitest'
import { positionsForTable, positionLabel, isHeadsUpTable, smallestTableFor } from './tablePositions.js'
import { analyzeHand, getStreetState } from './pokerUtils.js'

describe('seats by table size', () => {
  it('4 players: SB BB CO BTN', () => {
    expect(positionsForTable(4)).toEqual(['SB', 'BB', 'CO', 'BTN'])
  })
  it('heads-up: just the dealer (SB) and BB', () => {
    expect(positionsForTable(2)).toEqual(['SB', 'BB'])
    expect(isHeadsUpTable(2)).toBe(true)
    expect(isHeadsUpTable(3)).toBe(false)
  })
  it('3, 5, 6 and 7 handed drop seats from the early/middle first', () => {
    expect(positionsForTable(3)).toEqual(['SB', 'BB', 'BTN'])
    expect(positionsForTable(5)).toEqual(['SB', 'BB', 'UTG', 'CO', 'BTN'])
    expect(positionsForTable(6)).toEqual(['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'])
    expect(positionsForTable(7)).toEqual(['SB', 'BB', 'UTG', 'MP', 'HJ', 'CO', 'BTN'])
  })
  it('8 and above: all eight seats the app knows', () => {
    const all = ['SB', 'BB', 'UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN']
    ;[8, 9, 10].forEach(n => expect(positionsForTable(n)).toEqual(all))
  })
  it('every smaller table is a subset of the full one', () => {
    const all = positionsForTable(8)
    for (let n = 2; n <= 7; n++) positionsForTable(n).forEach(p => expect(all).toContain(p))
  })
  it('the dealer seat is labelled as such only heads-up', () => {
    expect(positionLabel('SB', 2)).toBe('Dealer (SB)')
    expect(positionLabel('SB', 6)).toBe('SB')
    expect(positionLabel('BB', 2)).toBe('BB')
  })
  it('smallestTableFor finds the smallest table that has all the seats', () => {
    expect(smallestTableFor(['BTN', 'BB'])).toBe(3)
    expect(smallestTableFor(['SB', 'BB'])).toBe(2)
    expect(smallestTableFor(['CO', 'BTN', 'BB'])).toBe(4)
    expect(smallestTableFor(['UTG+1', 'BTN'])).toBe(8)
  })
})

describe('heads-up table: dealer (SB) vs BB', () => {
  const ctx = { players: ['SB', 'BB'], sb: 2, bb: 5, headsUpTable: true }

  it('the dealer acts first preflop', () => {
    const st = analyzeHand({}, ctx).streets.preflop
    expect(st.currentActor).toBe('SB')
    expect(st.availableActions).toEqual(['fold', 'call', 'raise'])
  })

  it('the BB acts first after the flop and the dealer acts last', () => {
    const a = analyzeHand({ preflop: [{ actor: 'SB', type: 'raise', size: 15 }, { actor: 'BB', type: 'call' }] }, ctx)
    expect(a.streets.flop.currentActor).toBe('BB')
    const b = analyzeHand({ preflop: [{ actor: 'SB', type: 'raise', size: 15 }, { actor: 'BB', type: 'call' }], flop: [{ actor: 'BB', type: 'check' }] }, ctx)
    expect(b.streets.flop.currentActor).toBe('SB')
  })

  it('without the heads-up flag, SB and BB in a bigger game keep the normal order (SB first)', () => {
    const st = analyzeHand({ preflop: [{ actor: 'SB', type: 'call' }, { actor: 'BB', type: 'check' }] },
      { players: ['SB', 'BB'], sb: 2, bb: 5 }).streets.flop
    expect(st.currentActor).toBe('SB')
  })

  it('getStreetState honours the heads-up order directly', () => {
    expect(getStreetState([], ['SB', 'BB'], false, new Set(), { headsUpTable: true }).currentActor).toBe('BB')
    expect(getStreetState([], ['SB', 'BB'], false, new Set()).currentActor).toBe('SB')
  })

  it('blinds are right heads-up: dealer posts the small blind, BB posts the big blind', () => {
    const a = analyzeHand({}, ctx)
    expect(a.commit).toEqual({ SB: 2, BB: 5 })
  })
})

import { straddleSeatsForTable, defaultStraddleSeat } from './tablePositions.js'
import { getLastBlindActor } from './pokerUtils.js'

describe('straddle seats', () => {
  it('anyone but the blinds can straddle; nobody heads-up', () => {
    expect(straddleSeatsForTable(8)).toEqual(['UTG', 'UTG+1', 'MP', 'HJ', 'CO', 'BTN'])
    expect(straddleSeatsForTable(4)).toEqual(['CO', 'BTN'])
    expect(straddleSeatsForTable(3)).toEqual(['BTN'])
    expect(straddleSeatsForTable(2)).toEqual([])
  })
  it('defaults to UTG, or the first eligible seat when UTG does not exist', () => {
    expect(defaultStraddleSeat(8)).toBe('UTG')
    expect(defaultStraddleSeat(5)).toBe('UTG')
    expect(defaultStraddleSeat(4)).toBe('CO')
    expect(defaultStraddleSeat(2)).toBe('')
  })
  it('the free option goes to the straddler only if they are in the hand', () => {
    expect(getLastBlindActor(['UTG', 'BB'], 'UTG')).toBe('UTG')
    expect(getLastBlindActor(['BTN', 'BB'], 'UTG')).toBe(null)   // straddler not in hand: BB must call
    expect(getLastBlindActor(['BTN', 'BB'], null)).toBe('BB')
  })
})
