import { describe, it, expect } from 'vitest'
import { SNAPSHOT_KEY, saveSnapshot, getSnapshot, dropSnapshot, undoToSnapshot } from './restoreSnapshot.js'
import { STORAGE_KEY } from './backup.js'

const mem = (init = {}) => {
  const m = new Map(Object.entries(init))
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }
}
const data = (s, h) => JSON.stringify({ sessions: Array(s).fill({ id: 'x' }), hands: Array(h).fill({ id: 'y' }) })

describe('restore safety copy', () => {
  it('saves the current data and reports its size', () => {
    const st = mem({ [STORAGE_KEY]: data(3, 40) })
    expect(saveSnapshot('restore', st)).toBe(true)
    expect(getSnapshot(st)).toMatchObject({ sessions: 3, hands: 40, reason: 'restore' })
  })

  it('succeeds trivially when there is nothing to protect', () => {
    const st = mem()
    expect(saveSnapshot('restore', st)).toBe(true)
    expect(getSnapshot(st)).toBe(null)
  })

  it('reports failure when the browser is out of space, so the caller can warn', () => {
    const st = mem({ [STORAGE_KEY]: data(1, 1) })
    st.setItem = () => { throw new Error('quota') }
    expect(saveSnapshot('restore', st)).toBe(false)
  })

  it('undo puts the copy back and keeps what was current, so undo can be undone', () => {
    const before = data(3, 40), after = data(1, 5)
    const st = mem({ [STORAGE_KEY]: before })
    saveSnapshot('restore', st)
    st.setItem(STORAGE_KEY, after)                 // the restore replaced the data
    expect(undoToSnapshot(st)).toBe(true)
    expect(st.getItem(STORAGE_KEY)).toBe(before)
    expect(getSnapshot(st)).toMatchObject({ sessions: 1, hands: 5, reason: 'undo' })
    expect(undoToSnapshot(st)).toBe(true)          // redo
    expect(st.getItem(STORAGE_KEY)).toBe(after)
  })

  it('undo with no copy does nothing', () => {
    const st = mem({ [STORAGE_KEY]: data(1, 1) })
    expect(undoToSnapshot(st)).toBe(false)
    expect(st.getItem(STORAGE_KEY)).toBe(data(1, 1))
  })

  it('dropSnapshot removes it', () => {
    const st = mem({ [STORAGE_KEY]: data(1, 1) })
    saveSnapshot('restore', st)
    dropSnapshot(st)
    expect(st._m.has(SNAPSHOT_KEY)).toBe(false)
  })
})
