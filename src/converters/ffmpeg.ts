import type { Converter, ConverterOption } from './registry'

let ffmpegInstance: unknown = null
let ffmpegLoaded = false
let ffmpegLoading = false
let loadCallbacks: Array<(err?: Error) => void> = []

async function getFFmpeg(onLog?: (msg: string) => void) {
  if (ffmpegLoaded && ffmpegInstance) return ffmpegInstance

  if (ffmpegLoading) {
    return new Promise<unknown>((resolve, reject) => {
      loadCallbacks.push((err) => {
        if (err) reject(err)
        else resolve(ffmpegInstance)
      })
    })
  }

  ffmpegLoading = true

  const { FFmpeg } = await import('@ffmpeg/ffmpeg')
  const { toBlobURL } = await import('@ffmpeg/util')

  const ff = new FFmpeg()
  if (onLog) {
    ff.on('log', ({ message }) => onLog(message))
  }

  const baseURL = 'https://unpkg.com/@ffmpeg/core-st@0.12.6/dist/esm'
  await ff.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  })

  ffmpegInstance = ff
  ffmpegLoaded = true
  ffmpegLoading = false
  loadCallbacks.forEach(cb => cb())
  loadCallbacks = []

  return ff
}

const gifOptions: ConverterOption[] = [
  {
    id: 'fps',
    label: 'Frame Rate',
    type: 'select',
    default: '12',
    options: [
      { value: '8', label: '8 fps' },
      { value: '12', label: '12 fps' },
      { value: '15', label: '15 fps' },
      { value: '24', label: '24 fps' },
    ],
    showWhen: { outputFormat: ['gif'] },
  },
  {
    id: 'gifWidth',
    label: 'Width',
    type: 'select',
    default: 'original',
    options: [
      { value: 'original', label: 'Original' },
      { value: '240', label: '240px' },
      { value: '360', label: '360px' },
      { value: '480', label: '480px' },
      { value: '640', label: '640px' },
    ],
    showWhen: { outputFormat: ['gif'] },
  },
  {
    id: 'startTime',
    label: 'Start Time (s)',
    type: 'number',
    default: 0,
    min: 0,
    showWhen: { outputFormat: ['gif'] },
  },
  {
    id: 'endTime',
    label: 'End Time (s, 0 = full)',
    type: 'number',
    default: 0,
    min: 0,
    showWhen: { outputFormat: ['gif'] },
  },
  {
    id: 'dither',
    label: 'Dither Algorithm',
    type: 'select',
    default: 'sierra2_4a',
    options: [
      { value: 'bayer', label: 'Bayer' },
      { value: 'sierra2_4a', label: 'Sierra2 (recommended)' },
    ],
    showWhen: { outputFormat: ['gif'] },
  },
]

const videoOptions: ConverterOption[] = [
  {
    id: 'crf',
    label: 'Quality (CRF, lower = better)',
    type: 'range',
    default: 23,
    min: 0,
    max: 51,
    step: 1,
  },
  {
    id: 'resolution',
    label: 'Resolution',
    type: 'select',
    default: 'original',
    options: [
      { value: 'original', label: 'Original' },
      { value: '1920x1080', label: '1080p' },
      { value: '1280x720', label: '720p' },
      { value: '854x480', label: '480p' },
      { value: '640x360', label: '360p' },
    ],
  },
  ...gifOptions,
]

const audioOptions: ConverterOption[] = [
  {
    id: 'bitrate',
    label: 'Bitrate',
    type: 'select',
    default: '192k',
    options: [
      { value: '64k', label: '64 kbps' },
      { value: '128k', label: '128 kbps' },
      { value: '192k', label: '192 kbps' },
      { value: '256k', label: '256 kbps' },
      { value: '320k', label: '320 kbps' },
    ],
  },
  {
    id: 'sampleRate',
    label: 'Sample Rate',
    type: 'select',
    default: '44100',
    options: [
      { value: '22050', label: '22050 Hz' },
      { value: '44100', label: '44100 Hz' },
      { value: '48000', label: '48000 Hz' },
    ],
  },
]

function buildVideoArgs(
  inputName: string,
  outputName: string,
  outputFormat: string,
  options: Record<string, unknown>
): string[] {
  const args: string[] = ['-i', inputName]

  if (outputFormat === 'gif') {
    const fps = options['fps'] ?? '12'
    const width = options['gifWidth'] ?? 'original'
    const dither = options['dither'] ?? 'sierra2_4a'
    const startTime = Number(options['startTime'] ?? 0)
    const endTime = Number(options['endTime'] ?? 0)

    if (startTime > 0) args.push('-ss', String(startTime))
    if (endTime > 0) args.push('-t', String(endTime - startTime))

    const scaleFilter = width === 'original' ? 'scale=trunc(iw/2)*2:-1' : `scale=${width}:-1`
    const paletteFilter = `${scaleFilter},fps=${fps}`

    // Two-pass GIF: palette generation + use
    return [
      ...args.slice(0, args.length),
      '-vf', `${paletteFilter},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=${dither}`,
      '-loop', '0',
      outputName,
    ]
  }

  if (outputFormat === 'mp3' || outputFormat === 'wav' || outputFormat === 'ogg') {
    const bitrate = options['bitrate'] ?? '192k'
    const sampleRate = options['sampleRate'] ?? '44100'
    args.push('-vn', '-b:a', String(bitrate), '-ar', String(sampleRate))
    if (outputFormat === 'ogg') args.push('-c:a', 'libvorbis')
    args.push(outputName)
    return args
  }

  const crf = options['crf'] ?? 23
  const resolution = options['resolution'] ?? 'original'

  if (resolution !== 'original') {
    args.push('-vf', `scale=${resolution}`)
  }

  if (outputFormat === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0', '-c:a', 'libopus')
  } else {
    args.push('-c:v', 'libx264', '-crf', String(crf), '-preset', 'fast', '-c:a', 'aac')
  }

  args.push(outputName)
  return args
}

function buildAudioArgs(
  inputName: string,
  outputName: string,
  outputFormat: string,
  options: Record<string, unknown>
): string[] {
  const args: string[] = ['-i', inputName]
  const bitrate = options['bitrate'] ?? '192k'
  const sampleRate = options['sampleRate'] ?? '44100'

  args.push('-b:a', String(bitrate), '-ar', String(sampleRate))

  if (outputFormat === 'opus') {
    args.push('-c:a', 'libopus')
  } else if (outputFormat === 'ogg') {
    args.push('-c:a', 'libvorbis')
  } else if (outputFormat === 'aac') {
    args.push('-c:a', 'aac')
  } else if (outputFormat === 'flac') {
    args.push('-c:a', 'flac')
    args.splice(args.indexOf('-b:a'), 2) // FLAC is lossless, remove bitrate
  }

  args.push(outputName)
  return args
}

export const videoConverter: Converter = {
  id: 'video',
  name: 'Video Converter',
  description: 'Convert video files using FFmpeg.wasm — runs entirely in your browser',
  inputFormats: ['mp4', 'mov', 'avi', 'webm', 'mkv', '3gp'],
  outputFormats: ['mp4', 'webm', 'gif', 'mp3', 'wav', 'ogg'],
  category: 'video',
  options: videoOptions,

  async convert(input, outputFormat, options, onProgress, onLog) {
    const { fetchFile } = await import('@ffmpeg/util')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ff = await getFFmpeg(onLog) as any

    ff.on('progress', ({ progress }: { progress: number }) => {
      onProgress(Math.min(progress * 100, 99))
    })

    const inputName = `input.${input.name.split('.').pop()}`
    const outputName = `output.${outputFormat}`

    await ff.writeFile(inputName, await fetchFile(input))

    const args = buildVideoArgs(inputName, outputName, outputFormat, options)
    await ff.exec(args)

    const data = await ff.readFile(outputName) as Uint8Array
    await ff.deleteFile(inputName)
    await ff.deleteFile(outputName)

    onProgress(100)

    const mimeTypes: Record<string, string> = {
      mp4: 'video/mp4',
      webm: 'video/webm',
      gif: 'image/gif',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
    }

    // FFmpeg.wasm returns Uint8Array<ArrayBufferLike> which may be SharedArrayBuffer;
    // copy to plain ArrayBuffer to satisfy Blob constructor typechecks at runtime.
    const plain = new Uint8Array((data as Uint8Array).buffer instanceof ArrayBuffer
      ? (data as Uint8Array).buffer as ArrayBuffer
      : new Uint8Array(data as Uint8Array).buffer)
    return new Blob([plain], { type: mimeTypes[outputFormat] ?? 'application/octet-stream' })
  },
}

export const audioConverter: Converter = {
  id: 'audio',
  name: 'Audio Converter',
  description: 'Convert audio files using FFmpeg.wasm — runs entirely in your browser',
  inputFormats: ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'opus'],
  outputFormats: ['mp3', 'wav', 'ogg', 'flac', 'aac', 'opus'],
  category: 'audio',
  options: audioOptions,

  async convert(input, outputFormat, options, onProgress, onLog) {
    const { fetchFile } = await import('@ffmpeg/util')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ff = await getFFmpeg(onLog) as any

    ff.on('progress', ({ progress }: { progress: number }) => {
      onProgress(Math.min(progress * 100, 99))
    })

    const inputExt = input.name.split('.').pop() ?? 'mp3'
    const inputName = `input.${inputExt}`
    const outputName = `output.${outputFormat}`

    await ff.writeFile(inputName, await fetchFile(input))

    const args = buildAudioArgs(inputName, outputName, outputFormat, options)
    await ff.exec(args)

    const data = await ff.readFile(outputName) as Uint8Array
    await ff.deleteFile(inputName)
    await ff.deleteFile(outputName)

    onProgress(100)

    const mimeTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      flac: 'audio/flac',
      aac: 'audio/aac',
      opus: 'audio/opus',
    }

    const plainAudio = new Uint8Array((data as Uint8Array).buffer instanceof ArrayBuffer
      ? (data as Uint8Array).buffer as ArrayBuffer
      : new Uint8Array(data as Uint8Array).buffer)
    return new Blob([plainAudio], { type: mimeTypes[outputFormat] ?? 'audio/mpeg' })
  },
}

export { buildVideoArgs, buildAudioArgs }
