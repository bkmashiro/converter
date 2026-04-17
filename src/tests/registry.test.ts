import { describe, it, expect, beforeEach } from 'vitest'
import { ConverterRegistry } from '../converters/registry'
import type { Converter } from '../converters/registry'

function makeConverter(overrides: Partial<Converter> = {}): Converter {
  return {
    id: 'test',
    name: 'Test Converter',
    description: 'A test converter',
    inputFormats: ['mp4', 'mov'],
    outputFormats: ['mp3', 'wav'],
    category: 'video',
    convert: async () => new Blob(),
    ...overrides,
  }
}

describe('ConverterRegistry', () => {
  let reg: ConverterRegistry

  beforeEach(() => {
    reg = new ConverterRegistry()
  })

  it('starts empty', () => {
    expect(reg.getAll()).toHaveLength(0)
  })

  it('registers a converter', () => {
    reg.register(makeConverter())
    expect(reg.getAll()).toHaveLength(1)
  })

  it('retrieves a converter by id', () => {
    const conv = makeConverter({ id: 'my-conv' })
    reg.register(conv)
    expect(reg.getById('my-conv')).toBe(conv)
  })

  it('returns undefined for unknown id', () => {
    expect(reg.getById('missing')).toBeUndefined()
  })

  it('filters by category', () => {
    reg.register(makeConverter({ id: 'v1', category: 'video' }))
    reg.register(makeConverter({ id: 'a1', category: 'audio' }))
    reg.register(makeConverter({ id: 'a2', category: 'audio' }))

    expect(reg.getByCategory('video')).toHaveLength(1)
    expect(reg.getByCategory('audio')).toHaveLength(2)
    expect(reg.getByCategory('image')).toHaveLength(0)
  })

  it('finds converters by input format', () => {
    reg.register(makeConverter({ id: 'c1', inputFormats: ['jpg', 'png'] }))
    reg.register(makeConverter({ id: 'c2', inputFormats: ['mp4', 'mkv'] }))

    const found = reg.findForFormat('jpg')
    expect(found).toHaveLength(1)
    expect(found[0].id).toBe('c1')
  })

  it('findForFile uses file extension', () => {
    reg.register(makeConverter({ id: 'c1', inputFormats: ['jpg', 'png'] }))
    const mockFile = new File([''], 'photo.JPG', { type: 'image/jpeg' })
    const found = reg.findForFile(mockFile)
    expect(found).toHaveLength(1)
  })

  it('overwrites on duplicate id', () => {
    reg.register(makeConverter({ id: 'dup', name: 'First' }))
    reg.register(makeConverter({ id: 'dup', name: 'Second' }))
    expect(reg.getAll()).toHaveLength(1)
    expect(reg.getById('dup')?.name).toBe('Second')
  })
})
