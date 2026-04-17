import { describe, it, expect, vi, beforeEach } from 'vitest'
import { validateOptions, mimeForFormat } from '../converters/image'

// jsdom provides a basic canvas but toBlob may need mocking
describe('validateOptions', () => {
  it('accepts quality in range', () => {
    expect(() => validateOptions(1)).not.toThrow()
    expect(() => validateOptions(85)).not.toThrow()
    expect(() => validateOptions(100)).not.toThrow()
  })

  it('rejects quality below 1', () => {
    expect(() => validateOptions(0)).toThrow(/Quality must be between/)
  })

  it('rejects quality above 100', () => {
    expect(() => validateOptions(101)).toThrow(/Quality must be between/)
  })
})

describe('mimeForFormat', () => {
  it('maps known formats', () => {
    expect(mimeForFormat['png']).toBe('image/png')
    expect(mimeForFormat['jpeg']).toBe('image/jpeg')
    expect(mimeForFormat['webp']).toBe('image/webp')
    expect(mimeForFormat['avif']).toBe('image/avif')
  })

  it('jpg maps to image/jpeg', () => {
    expect(mimeForFormat['jpg']).toBe('image/jpeg')
  })
})

describe('imageConverter', () => {
  beforeEach(() => {
    // Mock canvas to avoid needing real browser rendering
    vi.stubGlobal('HTMLCanvasElement', class {
      width = 0
      height = 0
      getContext() {
        return {
          drawImage: vi.fn(),
        }
      }
      toBlob(cb: (b: Blob | null) => void, _mime: string, _quality?: number) {
        cb(new Blob(['fake-image-data'], { type: _mime }))
      }
    })

    // Mock Image
    vi.stubGlobal('Image', class {
      naturalWidth = 100
      naturalHeight = 80
      set src(_: string) {
        setTimeout(() => this.onload?.(), 0)
      }
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
    })

    // Mock URL.createObjectURL / revokeObjectURL
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:mock',
      revokeObjectURL: vi.fn(),
    })

    // Mock document.createElement to return our mock canvas
    const origCreate = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') {
        const c = origCreate('canvas')
        // Override toBlob and getContext on actual element
        ;(c as HTMLCanvasElement).toBlob = (cb, mime) => {
          cb(new Blob(['fake'], { type: mime }))
        }
        return c
      }
      return origCreate(tag)
    })
  })

  it('validates output options via convert', async () => {
    const { imageConverter } = await import('../converters/image')
    const file = new File(['fake'], 'img.png', { type: 'image/png' })
    // quality 0 should throw
    await expect(
      imageConverter.convert(file, 'jpeg', { quality: 0 }, () => {})
    ).rejects.toThrow(/Quality/)
  })

  it('accepted output formats', async () => {
    const { imageConverter } = await import('../converters/image')
    expect(imageConverter.outputFormats).toContain('png')
    expect(imageConverter.outputFormats).toContain('jpeg')
    expect(imageConverter.outputFormats).toContain('webp')
  })

  it('accepted input formats include svg and gif', async () => {
    const { imageConverter } = await import('../converters/image')
    expect(imageConverter.inputFormats).toContain('svg')
    expect(imageConverter.inputFormats).toContain('gif')
  })
})
