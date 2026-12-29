import { describe, it, expect } from 'vitest'
import { isCompleteHand, pruneVillainHands, legacyVillainCards, nextVillainNeedingCards, villainCardsExcept } from './villainHands.js'

const c = (rank, suit) => ({ rank, suit })
const AA = [c('A', 's'), c('A', 'h')]
const KK = [c('K', 'd'), c('K', 'c')]

describe('villain hands', () => {
  it('a hand is complete only with two cards that both have a suit', () => {
    expect(isCompleteHand(AA)).toBe(true)
    expect(isCompleteHand([c('A', 's')])).toBe(false)
    expect(isCompleteHand([c('A', 's'), c('K', null)])).toBe(false)
    expect(isCompleteHand([])).toBe(false)
    expect(isCompleteHand(undefined)).toBe(false)
  })

  it('prune keeps only current villains that have cards', () => {
    const hands = { BTN: AA, BB: KK, CO: [] }
    expect(pruneVillainHands(hands, ['BTN', 'CO'])).toEqual({ BTN: AA })
    expect(pruneVillainHands({}, ['BTN'])).toEqual({})
  })

  it('the legacy single hand is the first villain with cards', () => {
    expect(legacyVillainCards({ BB: KK, BTN: AA }, ['BTN', 'BB'])).toEqual(AA)
    expect(legacyVillainCards({ BB: KK }, ['BTN', 'BB'])).toEqual(KK)
    expect(legacyVillainCards({}, ['BTN'])).toEqual([])
  })

  it('goes through villains one at a time, skipping finished ones', () => {
    const seats = ['UTG', 'CO', 'BB']
    expect(nextVillainNeedingCards(seats, {})).toBe('UTG')
    expect(nextVillainNeedingCards(seats, { UTG: AA }, 'UTG')).toBe('CO')
    expect(nextVillainNeedingCards(seats, { UTG: AA, CO: KK }, 'CO')).toBe('BB')
    // BB is the one being entered right now, so "next" means any OTHER villain still needing cards
    expect(nextVillainNeedingCards(seats, { UTG: AA, CO: KK }, 'BB')).toBe(null)
  })

  it('returns null once every villain has a complete hand', () => {
    expect(nextVillainNeedingCards(['BTN', 'BB'], { BTN: AA, BB: KK }, 'BB')).toBe(null)
    expect(nextVillainNeedingCards(['BTN', 'BB'], { BTN: AA, BB: KK })).toBe(null)
  })

  it('wraps around to an earlier villain who was skipped', () => {
    expect(nextVillainNeedingCards(['UTG', 'CO', 'BB'], { CO: KK, BB: AA }, 'BB')).toBe('UTG')
  })

  it('other villains cards are blocked in the picker, but not the one being edited', () => {
    expect(villainCardsExcept({ BTN: AA, BB: KK }, 'BB')).toEqual(AA)
    expect(villainCardsExcept({ BTN: AA }, 'BTN')).toEqual([])
  })
})
