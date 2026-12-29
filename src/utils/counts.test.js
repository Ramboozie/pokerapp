import { describe, it, expect } from 'vitest'
import { clampCount, DEFAULT_PLAYERS_DEALT, MIN_PLAYERS_DEALT, MAX_PLAYERS_DEALT } from './counts.js'

describe('clampCount', () => {
  it('keeps valid numbers, typed as text or numbers', () => {
    expect(clampCount('6', 2, 10, 8)).toBe(6)
    expect(clampCount(9, 2, 10, 8)).toBe(9)
  })
  it('clamps to the range', () => {
    expect(clampCount('1', 2, 10, 8)).toBe(2)
    expect(clampCount('0', 2, 10, 8)).toBe(2)
    expect(clampCount('99', 2, 10, 8)).toBe(10)
    expect(clampCount('-5', 2, 10, 8)).toBe(2)
  })
  it('rounds decimals', () => {
    expect(clampCount('6.4', 2, 10, 8)).toBe(6)
    expect(clampCount('6.6', 2, 10, 8)).toBe(7)
  })
  it('returns the fallback for empty or non-numeric input', () => {
    expect(clampCount('', 2, 10, 8)).toBe(8)
    expect(clampCount(null, 2, 10, 8)).toBe(8)
    expect(clampCount('abc', 2, 10, 8)).toBe(8)
  })
  it('defaults: 8 players, between 2 and 10', () => {
    expect([DEFAULT_PLAYERS_DEALT, MIN_PLAYERS_DEALT, MAX_PLAYERS_DEALT]).toEqual([8, 2, 10])
  })
})
