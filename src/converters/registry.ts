export interface ConverterOption {
  id: string
  label: string
  type: 'select' | 'number' | 'range' | 'text'
  default: string | number
  options?: Array<{ value: string | number; label: string }>
  min?: number
  max?: number
  step?: number
  showWhen?: { outputFormat: string[] }
}

export interface Converter {
  id: string
  name: string
  description: string
  inputFormats: string[]
  outputFormats: string[]
  category: 'video' | 'audio' | 'image' | 'data'
  options?: ConverterOption[]
  convert(
    input: File,
    outputFormat: string,
    options: Record<string, unknown>,
    onProgress: (n: number) => void,
    onLog?: (msg: string) => void
  ): Promise<Blob>
}

export class ConverterRegistry {
  private converters: Map<string, Converter> = new Map()

  register(converter: Converter): void {
    this.converters.set(converter.id, converter)
  }

  getAll(): Converter[] {
    return Array.from(this.converters.values())
  }

  getById(id: string): Converter | undefined {
    return this.converters.get(id)
  }

  getByCategory(category: Converter['category']): Converter[] {
    return this.getAll().filter(c => c.category === category)
  }

  findForFile(file: File): Converter[] {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    return this.getAll().filter(c => c.inputFormats.includes(ext))
  }

  findForFormat(inputExt: string): Converter[] {
    return this.getAll().filter(c => c.inputFormats.includes(inputExt.toLowerCase()))
  }
}

export const registry = new ConverterRegistry()
