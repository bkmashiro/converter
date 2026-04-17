import type { Converter, ConverterOption } from './registry'

const imageOptions: ConverterOption[] = [
  {
    id: 'quality',
    label: 'Quality (1-100)',
    type: 'range',
    default: 85,
    min: 1,
    max: 100,
    step: 1,
  },
  {
    id: 'maxWidth',
    label: 'Max Width (px, 0 = original)',
    type: 'number',
    default: 0,
    min: 0,
    max: 8192,
  },
  {
    id: 'maxHeight',
    label: 'Max Height (px, 0 = original)',
    type: 'number',
    default: 0,
    min: 0,
    max: 8192,
  },
]

const mimeForFormat: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
}

function validateOptions(quality: number): void {
  if (quality < 1 || quality > 100) {
    throw new Error(`Quality must be between 1 and 100, got ${quality}`)
  }
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export const imageConverter: Converter = {
  id: 'image',
  name: 'Image Converter',
  description: 'Convert and optimize images using Canvas API — runs entirely in your browser',
  inputFormats: ['png', 'jpeg', 'jpg', 'webp', 'bmp', 'gif', 'avif', 'svg'],
  outputFormats: ['png', 'jpeg', 'webp', 'avif'],
  category: 'image',
  options: imageOptions,

  async convert(input, outputFormat, options, onProgress) {
    const quality = Number(options['quality'] ?? 85)
    const maxWidth = Number(options['maxWidth'] ?? 0)
    const maxHeight = Number(options['maxHeight'] ?? 0)

    validateOptions(quality)
    onProgress(10)

    const url = URL.createObjectURL(input)
    try {
      const img = await loadImage(url)
      onProgress(40)

      let w = img.naturalWidth
      let h = img.naturalHeight

      if (maxWidth > 0 && w > maxWidth) {
        h = Math.round(h * (maxWidth / w))
        w = maxWidth
      }
      if (maxHeight > 0 && h > maxHeight) {
        w = Math.round(w * (maxHeight / h))
        h = maxHeight
      }

      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Failed to get 2D canvas context')

      ctx.drawImage(img, 0, 0, w, h)
      onProgress(70)

      const mime = mimeForFormat[outputFormat] ?? 'image/png'
      const qualityNorm = ['png'].includes(outputFormat) ? undefined : quality / 100

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b)
            else reject(new Error(`Canvas toBlob failed for format ${outputFormat}`))
          },
          mime,
          qualityNorm
        )
      })

      onProgress(100)
      return blob
    } finally {
      URL.revokeObjectURL(url)
    }
  },
}

export { validateOptions, mimeForFormat }
