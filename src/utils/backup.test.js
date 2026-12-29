import { describe, it, expect } from 'vitest'
import { backupStatus, backupFilename, localDateStamp, REMINDER_DAYS, REMINDER_HANDS } from './backup.js'

const day = 86400000
const now = new Date(2026, 11, 20, 12, 0, 0)
const ago = d => new Date(now - d * day).toISOString()

describe('backupStatus', () => {
  it('nothing to protect when there are no hands', () => {
    expect(backupStatus({ lastBackup: null, handsNow: 0, now }).level).toBe('empty')
  })
  it('never backed up, with hands', () => {
    expect(backupStatus({ lastBackup: null, handsNow: 12, now })).toMatchObject({ level: 'never', newHands: 12 })
  })
  it('ok when recent, even with new hands', () => {
    expect(backupStatus({ lastBackup: { at: ago(1), handCount: 10 }, handsNow: 25, now })).toMatchObject({ level: 'ok', days: 1, newHands: 15 })
  })
  it(`due after ${REMINDER_DAYS} days if there are new hands`, () => {
    expect(backupStatus({ lastBackup: { at: ago(REMINDER_DAYS), handCount: 10 }, handsNow: 12, now }).level).toBe('due')
  })
  it('not due after days with no new hands', () => {
    expect(backupStatus({ lastBackup: { at: ago(30), handCount: 10 }, handsNow: 10, now }).level).toBe('ok')
  })
  it(`due as soon as ${REMINDER_HANDS}+ new hands pile up, even the same day`, () => {
    expect(backupStatus({ lastBackup: { at: ago(0), handCount: 10 }, handsNow: 10 + REMINDER_HANDS, now }).level).toBe('due')
  })
  it('deleted hands never produce a negative count', () => {
    expect(backupStatus({ lastBackup: { at: ago(0), handCount: 50 }, handsNow: 10, now }).newHands).toBe(0)
  })
})

describe('backup file name', () => {
  it('uses the local date, so a late-night session is not stamped with tomorrow', () => {
    const late = new Date(2026, 11, 20, 23, 30)
    expect(localDateStamp(late)).toBe('2026-12-20')
    expect(backupFilename(late)).toBe('poker-notes-backup-2026-12-20.json')
  })
})
