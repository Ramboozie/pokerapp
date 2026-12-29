import { describe, it, expect } from 'vitest'
import { GAME_STYLES, toggleGameStyle, gameStyleLabel } from './gameStyle.js'

describe('game style', () => {
  it('offers tight, passive, loose and splashy', () => {
    expect(GAME_STYLES.map(g => g.id)).toEqual(['tight', 'passive', 'loose', 'splashy'])
  })
  it('toggles an option on and off', () => {
    const on = toggleGameStyle([], 'splashy')
    expect(on).toEqual(['splashy'])
    expect(toggleGameStyle(on, 'splashy')).toEqual([])
  })
  it('allows combinations like loose + passive', () => {
    expect(toggleGameStyle(toggleGameStyle([], 'loose'), 'passive')).toEqual(['loose', 'passive'])
  })
  it('tight and loose cannot both be selected', () => {
    expect(toggleGameStyle(['tight', 'passive'], 'loose')).toEqual(['passive', 'loose'])
    expect(toggleGameStyle(['loose'], 'tight')).toEqual(['tight'])
  })
  it('handles missing input and builds a readable label', () => {
    expect(toggleGameStyle(undefined, 'tight')).toEqual(['tight'])
    expect(gameStyleLabel(['loose', 'splashy'])).toBe('Loose · Splashy')
    expect(gameStyleLabel(undefined)).toBe('')
  })
})
