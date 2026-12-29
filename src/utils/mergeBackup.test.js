import { describe, it, expect } from 'vitest'
import { parseBackupText, planMerge, applyMerge, isNothingNew, describeReplace, replaceConfirmText } from './mergeBackup.js'

const S = (id, extra = {}) => ({ id, startedAt: `2026-12-0${id.slice(1)}T18:00:00.000Z`, endedAt: `2026-12-0${id.slice(1)}T22:00:00.000Z`, stakes: '2/5', venue: 'Room', ...extra })
const H = (id, sessionId, extra = {}) => ({ id, sessionId, timestamp: '2026-12-01T19:00:00.000Z', position: 'BTN', ...extra })

const current = { sessions: [S('s1'), S('s2')], hands: [H('h1', 's1'), H('h2', 's2')], tells: [], activeSessionId: null }

describe('parseBackupText', () => {
  it('accepts a backup', () => {
    expect(parseBackupText(JSON.stringify(current)).data.sessions).toHaveLength(2)
  })
  it('rejects non-JSON and files that are not backups', () => {
    expect(parseBackupText('nope').error).toMatch(/valid JSON/)
    expect(parseBackupText('{}').error).toMatch(/not a pokerapp backup/)
    expect(parseBackupText('{"sessions":[]}').error).toMatch(/not a pokerapp backup/)
    expect(parseBackupText('null').error).toBeTruthy()
  })
  it('tolerates a missing tells list', () => {
    expect(parseBackupText('{"sessions":[],"hands":[]}').data.tells).toEqual([])
  })
})

describe('planMerge', () => {
  it('adds only sessions and hands that are not here yet', () => {
    const file = { sessions: [S('s1'), S('s3')], hands: [H('h1', 's1'), H('h3', 's3'), H('h4', 's3')], tells: [] }
    const plan = planMerge(current, file)
    expect(plan.sessions.map(s => s.id)).toEqual(['s3'])
    expect(plan.hands.map(h => h.id)).toEqual(['h3', 'h4'])
    expect(plan.summary).toMatchObject({ sessionsAlreadyHere: 1, handsAlreadyHere: 1, newHands: 2, handsInExistingSessions: 0 })
    expect(plan.summary.newSessions).toEqual([expect.objectContaining({ id: 's3', hands: 2 })])
  })

  it('your current copy wins when the same session or hand is in both', () => {
    const file = { sessions: [S('s1', { venue: 'CHANGED' })], hands: [H('h1', 's1', { position: 'UTG' })], tells: [] }
    const plan = planMerge(current, file)
    expect(isNothingNew(plan)).toBe(true)
    const merged = applyMerge(current, plan)
    expect(merged.sessions.find(s => s.id === 's1').venue).toBe('Room')
    expect(merged.hands.find(h => h.id === 'h1').position).toBe('BTN')
  })

  it('adds extra hands to a session that already exists here, and reports them', () => {
    const file = { sessions: [S('s1')], hands: [H('h1', 's1'), H('h9', 's1')], tells: [] }
    const plan = planMerge(current, file)
    expect(plan.sessions).toEqual([])
    expect(plan.hands.map(h => h.id)).toEqual(['h9'])
    expect(plan.summary.handsInExistingSessions).toBe(1)
  })

  it('skips hands whose session is nowhere to be found', () => {
    const file = { sessions: [], hands: [H('h7', 'ghost')], tells: [] }
    const plan = planMerge(current, file)
    expect(plan.hands).toEqual([])
    expect(plan.summary.handsSkipped).toBe(1)
  })

  it('adds an unfinished session as finished, ended at its last hand, and never touches the live session', () => {
    const live = { ...S('s5'), endedAt: null }
    const file = { sessions: [live], hands: [H('h5', 's5', { timestamp: '2026-12-05T20:30:00.000Z' }), H('h6', 's5', { timestamp: '2026-12-05T21:10:00.000Z' })], tells: [], activeSessionId: 's5' }
    const withLive = { ...current, activeSessionId: 's2' }
    const plan = planMerge(withLive, file)
    expect(plan.sessions[0].endedAt).toBe('2026-12-05T21:10:00.000Z')
    expect(plan.summary.unfinishedClosed).toBe(1)
    expect(applyMerge(withLive, plan).activeSessionId).toBe('s2')
  })

  it('an unfinished session with no hands ends when it started', () => {
    const live = { ...S('s5'), endedAt: null }
    expect(planMerge(current, { sessions: [live], hands: [], tells: [] }).sessions[0].endedAt).toBe(live.startedAt)
  })

  it('ignores duplicates inside the file and entries without an id', () => {
    const file = { sessions: [S('s3'), S('s3'), { stakes: '1/2' }, null], hands: [H('h3', 's3'), H('h3', 's3'), { sessionId: 's3' }], tells: [] }
    const plan = planMerge(current, file)
    expect(plan.sessions).toHaveLength(1)
    expect(plan.hands).toHaveLength(1)
  })

  it('adds tells that belong to known sessions', () => {
    const file = { sessions: [S('s3')], hands: [], tells: [{ id: 't1', sessionId: 's3' }, { id: 't2', sessionId: 'ghost' }] }
    expect(planMerge(current, file).tells.map(t => t.id)).toEqual(['t1'])
  })

  it('applyMerge keeps everything already here and does not mutate the input', () => {
    const before = JSON.stringify(current)
    const file = { sessions: [S('s3')], hands: [H('h3', 's3')], tells: [] }
    const merged = applyMerge(current, planMerge(current, file))
    expect(merged.sessions.map(s => s.id)).toEqual(['s1', 's2', 's3'])
    expect(merged.hands.map(h => h.id)).toEqual(['h1', 'h2', 'h3'])
    expect(JSON.stringify(current)).toBe(before)
  })

  it('merging the same file twice adds nothing the second time', () => {
    const file = { sessions: [S('s3')], hands: [H('h3', 's3')], tells: [] }
    const once = applyMerge(current, planMerge(current, file))
    expect(isNothingNew(planMerge(once, file))).toBe(true)
  })
})

describe('describeReplace / replaceConfirmText', () => {
  const file = { sessions: [S('s1')], hands: [H('h1', 's1')] }
  it('counts what a full restore would remove', () => {
    expect(describeReplace(current, file)).toEqual({ currentSessions: 2, currentHands: 2, fileSessions: 1, fileHands: 1, sessionsLost: 1, handsLost: 1 })
  })
  it('warns only when something would be lost', () => {
    expect(replaceConfirmText(describeReplace(current, file))).toMatch(/WARNING: 1 session and 1 hand you have now/)
    expect(replaceConfirmText(describeReplace(current, current))).not.toMatch(/WARNING/)
  })
})
