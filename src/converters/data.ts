import type { Converter, ConverterOption } from './registry'
import yaml from 'js-yaml'
import TOML from '@iarna/toml'
import Papa from 'papaparse'

const dataOptions: ConverterOption[] = [
  {
    id: 'prettyPrint',
    label: 'Pretty Print',
    type: 'select',
    default: 'true',
    options: [
      { value: 'true', label: 'Yes' },
      { value: 'false', label: 'No (minified)' },
    ],
  },
  {
    id: 'indent',
    label: 'Indent Size',
    type: 'select',
    default: '2',
    options: [
      { value: '2', label: '2 spaces' },
      { value: '4', label: '4 spaces' },
    ],
  },
]

async function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsText(file)
  })
}

function parseInput(text: string, ext: string): unknown {
  switch (ext) {
    case 'json': {
      return JSON.parse(text)
    }
    case 'yaml':
    case 'yml': {
      return yaml.load(text)
    }
    case 'toml': {
      return TOML.parse(text)
    }
    case 'csv': {
      const result = Papa.parse(text, { header: true, skipEmptyLines: true })
      if (result.errors.length > 0) {
        throw new Error(`CSV parse error: ${result.errors[0].message}`)
      }
      return result.data
    }
    default:
      throw new Error(`Unsupported input format: ${ext}`)
  }
}

function serializeOutput(
  data: unknown,
  outputFormat: string,
  prettyPrint: boolean,
  indent: number
): string {
  switch (outputFormat) {
    case 'json': {
      return prettyPrint ? JSON.stringify(data, null, indent) : JSON.stringify(data)
    }
    case 'yaml':
    case 'yml': {
      return yaml.dump(data, { indent, lineWidth: prettyPrint ? 80 : -1 })
    }
    case 'toml': {
      if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        throw new Error('TOML output requires an object at the root level (arrays not supported)')
      }
      return TOML.stringify(data as Record<string, TOML.AnyJson>)
    }
    case 'csv': {
      const arr = Array.isArray(data) ? data : [data]
      return Papa.unparse(arr as object[])
    }
    case 'tsv': {
      const arr = Array.isArray(data) ? data : [data]
      return Papa.unparse(arr as object[], { delimiter: '\t' })
    }
    case 'xml': {
      return toXML(data, 'root', indent, prettyPrint)
    }
    default:
      throw new Error(`Unsupported output format: ${outputFormat}`)
  }
}

function toXML(data: unknown, tag: string, indent: number, pretty: boolean, depth = 0): string {
  const pad = pretty ? ' '.repeat(depth * indent) : ''
  const nl = pretty ? '\n' : ''

  if (data === null || data === undefined) {
    return `${pad}<${tag}/>`
  }

  if (typeof data !== 'object') {
    const escaped = String(data)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
    return `${pad}<${tag}>${escaped}</${tag}>`
  }

  if (Array.isArray(data)) {
    return data.map(item => toXML(item, 'item', indent, pretty, depth)).join(nl)
  }

  const children = Object.entries(data as Record<string, unknown>)
    .map(([k, v]) => toXML(v, k, indent, pretty, depth + 1))
    .join(nl)

  return `${pad}<${tag}>${nl}${children}${nl}${pad}</${tag}>`
}

const OUTPUT_MIME: Record<string, string> = {
  json: 'application/json',
  yaml: 'text/yaml',
  yml: 'text/yaml',
  toml: 'application/toml',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  xml: 'application/xml',
}

export const dataConverter: Converter = {
  id: 'data',
  name: 'Data Format Converter',
  description: 'Convert between JSON, YAML, TOML, CSV, XML, and TSV — pure JavaScript, no server',
  inputFormats: ['json', 'yaml', 'yml', 'toml', 'csv'],
  outputFormats: ['json', 'yaml', 'toml', 'csv', 'tsv', 'xml'],
  category: 'data',
  options: dataOptions,

  async convert(input, outputFormat, options, onProgress) {
    onProgress(10)
    const text = await readFileAsText(input)
    onProgress(30)

    const ext = input.name.split('.').pop()?.toLowerCase() ?? 'json'
    const parsed = parseInput(text, ext)
    onProgress(60)

    const prettyPrint = options['prettyPrint'] !== 'false'
    const indent = Number(options['indent'] ?? 2)
    const result = serializeOutput(parsed, outputFormat, prettyPrint, indent)
    onProgress(90)

    const mime = OUTPUT_MIME[outputFormat] ?? 'text/plain'
    onProgress(100)
    return new Blob([result], { type: mime + ';charset=utf-8' })
  },
}

export { parseInput, serializeOutput, toXML, readFileAsText }
