import { describe, it, expect } from 'vitest'
import { isKeySpot, toggleKeySpot, pruneKeySpots, sortKeySpots } from './keySpots.js'

describe('key spots', () => {
  it('toggles a star on and off', () => {
    const on = toggleKeySpot([], 'river', 2)
    expect(on).toEqual([{ street: 'river', index: 2 }])
    expect(isKeySpot(on, 'river', 2)).toBe(true)
    expect(isKeySpot(on, 'river', 1)).toBe(false)
    expect(isKeySpot(on, 'turn', 2)).toBe(false)
    expect(toggleKeySpot(on, 'river', 2)).toEqual([])
  })

  it('several spots can be starred in one hand', () => {
    let s = toggleKeySpot([], 'flop', 1)
    s = toggleKeySpot(s, 'river', 2)
    expect(s).toHaveLength(2)
  })

  it('handles missing input', () => {
    expect(toggleKeySpot(undefined, 'flop', 0)).toEqual([{ street: 'flop', index: 0 }])
    expect(isKeySpot(undefined, 'flop', 0)).toBe(false)
    expect(pruneKeySpots(undefined, {})).toEqual([])
  })

  it('prune drops stars whose action was undone or cleared', () => {
    const spots = [{ street: 'flop', index: 1 }, { street: 'river', index: 2 }, { street: 'turn', index: 0 }]
    const actions = { preflop: [], flop: [{}, {}], turn: [], river: [{}, {}] }   // river now has only 2 actions
    expect(pruneKeySpots(spots, actions)).toEqual([{ street: 'flop', index: 1 }])
  })

  it('a star on an undone action does not attach to the next action logged at that spot', () => {
    let spots = toggleKeySpot([], 'flop', 1)
    spots = pruneKeySpots(spots, { flop: [{}] })           // undo removed action #1 -> star must go
    expect(spots).toEqual([])
    expect(pruneKeySpots(spots, { flop: [{}, {}] })).toEqual([])   // re-adding an action does not revive it
  })

  it('sorts in hand order', () => {
    const sorted = sortKeySpots([{ street: 'river', index: 0 }, { street: 'flop', index: 3 }, { street: 'flop', index: 1 }, { street: 'preflop', index: 5 }])
    expect(sorted.map(s => `${s.street}${s.index}`)).toEqual(['preflop5', 'flop1', 'flop3', 'river0'])
  })
})
