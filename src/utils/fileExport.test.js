import { describe, it, expect } from 'vitest'
import { pickExportMethod, saveTextFile } from './fileExport.js'

// Minimal fake browser. `share`/`canShare` presence and pointer type are configurable.
function fakeEnv({ share, canShare = () => true, coarse = true } = {}) {
  const log = { clicks: 0, appended: 0, removed: 0, revoked: 0, timers: [], shared: null }
  const a = { style: {}, click() { log.clicks++ }, remove() { log.removed++ } }
  const nav = {}
  if (share) { nav.share = async (d) => { log.shared = d; return share(d) }; nav.canShare = canShare }
  return {
    log,
    navigator: nav,
    document: { createElement: () => a, body: { appendChild: () => { log.appended++ } } },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => { log.revoked++ } },
    Blob: class { constructor(parts, opts) { this.parts = parts; this.type = opts?.type } },
    File: class { constructor(parts, name, opts) { this.name = name; this.type = opts?.type } },
    matchMedia: () => ({ matches: coarse }),
    setTimeout: (fn, ms) => { log.timers.push({ fn, ms }) },
    a,
  }
}

describe('pickExportMethod', () => {
  it('shares only on touch devices that can share files', () => {
    expect(pickExportMethod({ canShareFiles: true, coarsePointer: true })).toBe('share')
    expect(pickExportMethod({ canShareFiles: true, coarsePointer: false })).toBe('download')
    expect(pickExportMethod({ canShareFiles: false, coarsePointer: true })).toBe('download')
  })
})

describe('saveTextFile', () => {
  it('uses the share sheet on a phone that supports it', async () => {
    const env = fakeEnv({ share: async () => {} })
    expect(await saveTextFile('b.json', 'application/json', '{}', env)).toBe('shared')
    expect(env.log.shared.files[0].name).toBe('b.json')
    expect(env.log.clicks).toBe(0)
  })

  it('reports cancelled (and does NOT also download) when the share sheet is dismissed', async () => {
    const env = fakeEnv({ share: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e } })
    expect(await saveTextFile('b.json', 'application/json', '{}', env)).toBe('cancelled')
    expect(env.log.clicks).toBe(0)
  })

  it('falls back to a download if sharing fails for another reason', async () => {
    const env = fakeEnv({ share: async () => { throw new Error('share failed') } })
    expect(await saveTextFile('b.json', 'application/json', '{}', env)).toBe('downloaded')
    expect(env.log.clicks).toBe(1)
  })

  it('downloads on desktop even if sharing exists', async () => {
    const env = fakeEnv({ share: async () => {}, coarse: false })
    expect(await saveTextFile('b.csv', 'text/csv', 'a,b', env)).toBe('downloaded')
    expect(env.log.shared).toBe(null)
  })

  it('downloads when the browser cannot share files at all', async () => {
    const env = fakeEnv({})
    expect(await saveTextFile('b.csv', 'text/csv', 'a,b', env)).toBe('downloaded')
  })

  it('attaches the link, and only releases it after a delay (so Safari does not cancel the download)', async () => {
    const env = fakeEnv({})
    await saveTextFile('b.csv', 'text/csv', 'a,b', env)
    expect(env.log.appended).toBe(1)
    expect(env.log.revoked).toBe(0)
    expect(env.log.timers[0].ms).toBeGreaterThanOrEqual(1000)
    env.log.timers[0].fn()
    expect(env.log.revoked).toBe(1)
    expect(env.log.removed).toBe(1)
  })
})
