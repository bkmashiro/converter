import { describe, it, expect } from 'vitest'
import { parseInput, serializeOutput, toXML, readFileAsText } from '../converters/data'
import yaml from 'js-yaml'
import TOML from '@iarna/toml'

// ---- helpers ----
function makeFile(content: string, name: string): File {
  return new File([content], name, { type: 'text/plain' })
}

// ---- readFileAsText ----
describe('readFileAsText', () => {
  it('reads a text file', async () => {
    const file = makeFile('hello world', 'test.txt')
    const text = await readFileAsText(file)
    expect(text).toBe('hello world')
  })
})

// ---- parseInput ----
describe('parseInput', () => {
  it('parses JSON', () => {
    expect(parseInput('{"a":1}', 'json')).toEqual({ a: 1 })
  })

  it('parses YAML', () => {
    const result = parseInput('a: 1\nb: hello', 'yaml')
    expect(result).toEqual({ a: 1, b: 'hello' })
  })

  it('parses TOML', () => {
    const result = parseInput('[section]\nkey = "value"', 'toml')
    expect(result).toEqual({ section: { key: 'value' } })
  })

  it('parses CSV with headers', () => {
    const csv = 'name,age\nAlice,30\nBob,25'
    const result = parseInput(csv, 'csv') as object[]
    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ name: 'Alice', age: '30' })
  })

  it('throws on invalid JSON', () => {
    expect(() => parseInput('{bad json}', 'json')).toThrow()
  })

  it('throws on unsupported format', () => {
    expect(() => parseInput('data', 'xml')).toThrow(/Unsupported input format/)
  })
})

// ---- serializeOutput ----
describe('serializeOutput', () => {
  const obj = { name: 'Alice', age: 30, tags: ['a', 'b'] }

  it('JSON → YAML roundtrip', () => {
    const yamlStr = serializeOutput(obj, 'yaml', true, 2)
    const back = yaml.load(yamlStr)
    expect(back).toEqual(obj)
  })

  it('JSON → TOML roundtrip', () => {
    const simple = { name: 'Alice', age: 30 }
    const tomlStr = serializeOutput(simple, 'toml', true, 2)
    const back = TOML.parse(tomlStr)
    expect(back).toEqual(simple)
  })

  it('JSON → CSV', () => {
    const arr = [{ a: 1, b: 2 }, { a: 3, b: 4 }]
    const csv = serializeOutput(arr, 'csv', true, 2)
    expect(csv).toContain('a,b')
    expect(csv).toContain('1,2')
  })

  it('JSON → TSV', () => {
    const arr = [{ x: 'hello', y: 'world' }]
    const tsv = serializeOutput(arr, 'tsv', true, 2)
    expect(tsv).toContain('\t')
  })

  it('JSON → XML', () => {
    const simple = { greeting: 'Hello', count: 3 }
    const xml = serializeOutput(simple, 'xml', true, 2)
    expect(xml).toContain('<greeting>Hello</greeting>')
    expect(xml).toContain('<count>3</count>')
  })

  it('pretty JSON uses indentation', () => {
    const json = serializeOutput({ a: 1 }, 'json', true, 2)
    expect(json).toContain('\n')
    expect(json).toContain('  ')
  })

  it('minified JSON has no newlines', () => {
    const json = serializeOutput({ a: 1 }, 'json', false, 2)
    expect(json).not.toContain('\n')
  })

  it('TOML rejects arrays at root', () => {
    expect(() => serializeOutput([1, 2, 3], 'toml', true, 2)).toThrow()
  })

  it('throws on unsupported output format', () => {
    expect(() => serializeOutput({}, 'docx', true, 2)).toThrow(/Unsupported output format/)
  })
})

// ---- XML helper ----
describe('toXML', () => {
  it('handles null', () => {
    const result = toXML(null, 'empty', 2, false)
    expect(result).toBe('<empty/>')
  })

  it('handles primitive values', () => {
    const result = toXML('hello', 'msg', 2, false)
    expect(result).toBe('<msg>hello</msg>')
  })

  it('escapes special chars', () => {
    const result = toXML('<b>&"', 'tag', 2, false)
    expect(result).toContain('&lt;b&gt;&amp;')
  })

  it('handles arrays', () => {
    const result = toXML([1, 2], 'num', 2, false)
    expect(result).toContain('<item>1</item>')
    expect(result).toContain('<item>2</item>')
  })

  it('handles nested objects', () => {
    const result = toXML({ child: { value: 42 } }, 'root', 2, true)
    expect(result).toContain('<child>')
    expect(result).toContain('<value>42</value>')
  })
})

async function blobToText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsText(blob)
  })
}

// ---- Full converter roundtrip ----
describe('dataConverter integration', () => {
  it('JSON file → YAML blob roundtrip', async () => {
    const { dataConverter } = await import('../converters/data')
    const input = makeFile(JSON.stringify({ hello: 'world' }), 'data.json')
    const blob = await dataConverter.convert(input, 'yaml', { prettyPrint: 'true', indent: '2' }, () => {})
    const text = await blobToText(blob)
    const parsed = yaml.load(text)
    expect(parsed).toEqual({ hello: 'world' })
  })

  it('JSON file → TOML blob roundtrip', async () => {
    const { dataConverter } = await import('../converters/data')
    const input = makeFile(JSON.stringify({ name: 'test', version: 1 }), 'data.json')
    const blob = await dataConverter.convert(input, 'toml', { prettyPrint: 'true', indent: '2' }, () => {})
    const text = await blobToText(blob)
    const parsed = TOML.parse(text)
    expect(parsed).toEqual({ name: 'test', version: 1 })
  })

  it('CSV file → JSON blob', async () => {
    const { dataConverter } = await import('../converters/data')
    const csv = 'id,name\n1,Alice\n2,Bob'
    const input = makeFile(csv, 'data.csv')
    const blob = await dataConverter.convert(input, 'json', { prettyPrint: 'true', indent: '2' }, () => {})
    const text = await blobToText(blob)
    const parsed = JSON.parse(text)
    expect(Array.isArray(parsed)).toBe(true)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].name).toBe('Alice')
  })

  it('calls onProgress', async () => {
    const { dataConverter } = await import('../converters/data')
    const input = makeFile('{"x":1}', 'data.json')
    const progress: number[] = []
    await dataConverter.convert(input, 'yaml', {}, (n) => progress.push(n))
    expect(progress.length).toBeGreaterThan(0)
    expect(progress[progress.length - 1]).toBe(100)
  })

  it('invalid JSON input throws', async () => {
    const { dataConverter } = await import('../converters/data')
    const input = makeFile('{bad', 'data.json')
    await expect(dataConverter.convert(input, 'yaml', {}, () => {})).rejects.toThrow()
  })
})
