import { describe, it, expect } from 'vitest'
import { parsePreviewWidth, PREVIEW_WIDTHS, DEFAULT_PREVIEW_WIDTH } from './previewWidth.js'

describe('parsePreviewWidth', () => {
  it('accepts every preset, as number or string', () => {
    PREVIEW_WIDTHS.forEach(({ px }) => {
      expect(parsePreviewWidth(px)).toBe(px)
      expect(parsePreviewWidth(String(px))).toBe(px)
    })
  })
  it('falls back to the default for anything else', () => {
    ;[null, undefined, '', 'abc', 0, 1234, '999'].forEach(v => expect(parsePreviewWidth(v)).toBe(DEFAULT_PREVIEW_WIDTH))
  })
  it('the default is the existing 480px column, so nothing changes until a size is picked', () => {
    expect(DEFAULT_PREVIEW_WIDTH).toBe(480)
  })
})
