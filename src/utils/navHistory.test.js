import { describe, it, expect } from 'vitest'
import { historyAction, routeFromState, DEFAULT_ROUTE } from './navHistory.js'

const r = (page, params = {}) => ({ page, params })

describe('historyAction', () => {
  it('does nothing when already on that screen', () => {
    expect(historyAction(r('hand'), r('hand'))).toBe('none')
    expect(historyAction(r('session-detail', { id: 'a' }), r('session-detail', { id: 'a' }))).toBe('none')
  })
  it('replaces when moving between main tabs', () => {
    expect(historyAction(r('dashboard'), r('history'))).toBe('replace')
    expect(historyAction(r('history'), r('hand'))).toBe('replace')
  })
  it('pushes when going deeper, so back returns to the previous screen', () => {
    expect(historyAction(r('dashboard'), r('session-setup'))).toBe('push')
    expect(historyAction(r('history'), r('session-detail', { id: 'a' }))).toBe('push')
    expect(historyAction(r('dashboard'), r('end-session'))).toBe('push')
  })
  it('replaces when returning to a main tab from a deeper screen (no stale entries)', () => {
    expect(historyAction(r('end-session'), r('dashboard'))).toBe('replace')
    expect(historyAction(r('session-detail', { id: 'a' }), r('history'))).toBe('replace')
  })
  it('opening a different session detail is a new screen', () => {
    expect(historyAction(r('session-detail', { id: 'a' }), r('session-detail', { id: 'b' }))).toBe('push')
  })
})

describe('routeFromState', () => {
  it('reads a saved route', () => {
    expect(routeFromState({ route: { page: 'hand', params: {} } })).toEqual(r('hand'))
  })
  it('falls back to the dashboard for empty or malformed state', () => {
    expect(routeFromState(null)).toEqual(DEFAULT_ROUTE)
    expect(routeFromState({})).toEqual(DEFAULT_ROUTE)
    expect(routeFromState({ route: { page: 5 } })).toEqual(DEFAULT_ROUTE)
  })
})
