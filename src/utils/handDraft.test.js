import { describe, it, expect } from 'vitest'
import { DRAFT_KEY, draftHasContent, packDraft, parseDraft, loadDraft, saveDraft, clearDraft } from './handDraft.js'

const memStorage = () => {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }
}
const blank = { position: '', heroCards: [], villainPositions: [], streetActions: { preflop: [], flop: [], turn: [], river: [] }, boardCards: { flop: [], turn: [], river: [] }, result: '', notes: '' }

describe('draftHasContent', () => {
  it('an untouched form is not worth saving', () => {
    expect(draftHasContent(blank)).toBe(false)
    expect(draftHasContent(null)).toBe(false)
  })
  it('anything entered counts', () => {
    expect(draftHasContent({ ...blank, position: 'BTN' })).toBe(true)
    expect(draftHasContent({ ...blank, heroCards: [{ rank: 'A', suit: 's' }] })).toBe(true)
    expect(draftHasContent({ ...blank, notes: 'tight player' })).toBe(true)
    expect(draftHasContent({ ...blank, streetActions: { ...blank.streetActions, flop: [{}] } })).toBe(true)
    expect(draftHasContent({ ...blank, boardCards: { ...blank.boardCards, flop: [{}] } })).toBe(true)
  })
  it('whitespace-only notes do not count', () => {
    expect(draftHasContent({ ...blank, notes: '   ' })).toBe(false)
  })
})

describe('draft storage', () => {
  const fields = { ...blank, position: 'BB', numPlayers: 3, streetActions: { ...blank.streetActions, preflop: [{ actor: 'BB', type: 'raise', size: 15 }] } }

  it('round-trips a draft for the same session', () => {
    const s = memStorage()
    saveDraft('s1', fields, s)
    expect(loadDraft('s1', s).fields).toEqual(fields)
  })
  it('ignores a draft from a different session', () => {
    const s = memStorage()
    saveDraft('s1', fields, s)
    expect(loadDraft('s2', s)).toBe(null)
  })
  it('saving an empty form removes the stored draft', () => {
    const s = memStorage()
    saveDraft('s1', fields, s)
    saveDraft('s1', blank, s)
    expect(s._m.has(DRAFT_KEY)).toBe(false)
  })
  it('clearDraft removes it', () => {
    const s = memStorage()
    saveDraft('s1', fields, s)
    clearDraft(s)
    expect(loadDraft('s1', s)).toBe(null)
  })
  it('unreadable or wrong-version data is ignored, not thrown', () => {
    expect(parseDraft('{not json', 's1')).toBe(null)
    expect(parseDraft(JSON.stringify({ v: 99, sessionId: 's1', fields }), 's1')).toBe(null)
    expect(parseDraft(JSON.stringify({ v: 1, sessionId: 's1' }), 's1')).toBe(null)
    expect(parseDraft(null, 's1')).toBe(null)
  })
  it('a full or blocked storage never throws', () => {
    const broken = { getItem() { throw new Error('x') }, setItem() { throw new Error('quota') }, removeItem() { throw new Error('x') } }
    expect(() => saveDraft('s1', fields, broken)).not.toThrow()
    expect(() => clearDraft(broken)).not.toThrow()
    expect(loadDraft('s1', broken)).toBe(null)
  })
  it('records when it was saved', () => {
    const when = new Date(2026, 11, 20, 21, 5)
    expect(parseDraft(packDraft('s1', fields, when), 's1').savedAt).toBe(when.toISOString())
  })
})
