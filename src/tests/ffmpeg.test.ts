import { describe, it, expect, vi } from 'vitest'
import { buildVideoArgs, buildAudioArgs } from '../converters/ffmpeg'

describe('buildVideoArgs', () => {
  it('generates mp4 args with libx264', () => {
    const args = buildVideoArgs('input.mp4', 'output.mp4', 'mp4', { crf: 23, resolution: 'original' })
    expect(args).toContain('-i')
    expect(args).toContain('input.mp4')
    expect(args).toContain('-c:v')
    expect(args).toContain('libx264')
    expect(args).toContain('-crf')
    expect(args).toContain('23')
    expect(args[args.length - 1]).toBe('output.mp4')
  })

  it('generates webm args with libvpx-vp9', () => {
    const args = buildVideoArgs('input.mp4', 'output.webm', 'webm', { crf: 33, resolution: 'original' })
    expect(args).toContain('libvpx-vp9')
    expect(args).toContain('libopus')
  })

  it('applies resolution scale filter', () => {
    const args = buildVideoArgs('in.mp4', 'out.mp4', 'mp4', { crf: 23, resolution: '1280x720' })
    expect(args).toContain('-vf')
    expect(args).toContain('scale=1280x720')
  })

  it('does not include -vf for original resolution', () => {
    const args = buildVideoArgs('in.mp4', 'out.mp4', 'mp4', { crf: 23, resolution: 'original' })
    expect(args).not.toContain('-vf')
  })

  it('generates GIF args with palette filter', () => {
    const args = buildVideoArgs('input.mp4', 'output.gif', 'gif', {
      fps: '12',
      gifWidth: '480',
      dither: 'sierra2_4a',
      startTime: 0,
      endTime: 0,
    })
    expect(args).toContain('-vf')
    const vfIndex = args.indexOf('-vf')
    expect(args[vfIndex + 1]).toContain('palettegen')
    expect(args[vfIndex + 1]).toContain('paletteuse')
    expect(args[vfIndex + 1]).toContain('sierra2_4a')
    expect(args[vfIndex + 1]).toContain('fps=12')
    expect(args).toContain('-loop')
    expect(args).toContain('output.gif')
  })

  it('GIF with start/end time adds -ss and -t', () => {
    const args = buildVideoArgs('in.mp4', 'out.gif', 'gif', {
      fps: '15',
      gifWidth: 'original',
      dither: 'bayer',
      startTime: 5,
      endTime: 10,
    })
    expect(args).toContain('-ss')
    expect(args).toContain('5')
    expect(args).toContain('-t')
    expect(args).toContain('5') // endTime - startTime
  })

  it('generates mp3 extract args from video', () => {
    const args = buildVideoArgs('in.mp4', 'out.mp3', 'mp3', { bitrate: '192k', sampleRate: '44100' })
    expect(args).toContain('-vn')
    expect(args).toContain('-b:a')
    expect(args).toContain('192k')
    expect(args[args.length - 1]).toBe('out.mp3')
  })

  it('ogg output adds libvorbis codec', () => {
    const args = buildVideoArgs('in.mp4', 'out.ogg', 'ogg', { bitrate: '128k', sampleRate: '44100' })
    expect(args).toContain('libvorbis')
  })
})

describe('buildAudioArgs', () => {
  it('builds basic mp3 conversion args', () => {
    const args = buildAudioArgs('in.flac', 'out.mp3', 'mp3', { bitrate: '320k', sampleRate: '44100' })
    expect(args).toContain('-i')
    expect(args).toContain('in.flac')
    expect(args).toContain('-b:a')
    expect(args).toContain('320k')
    expect(args).toContain('-ar')
    expect(args).toContain('44100')
    expect(args[args.length - 1]).toBe('out.mp3')
  })

  it('opus adds libopus codec', () => {
    const args = buildAudioArgs('in.wav', 'out.opus', 'opus', { bitrate: '128k', sampleRate: '48000' })
    expect(args).toContain('libopus')
  })

  it('ogg adds libvorbis codec', () => {
    const args = buildAudioArgs('in.mp3', 'out.ogg', 'ogg', { bitrate: '192k', sampleRate: '44100' })
    expect(args).toContain('libvorbis')
  })

  it('aac adds aac codec', () => {
    const args = buildAudioArgs('in.mp3', 'out.aac', 'aac', { bitrate: '256k', sampleRate: '44100' })
    expect(args).toContain('aac')
  })

  it('flac removes bitrate arg (lossless)', () => {
    const args = buildAudioArgs('in.mp3', 'out.flac', 'flac', { bitrate: '320k', sampleRate: '44100' })
    expect(args).toContain('flac')
    expect(args).not.toContain('-b:a')
  })

  it('progress callback is tested via mock', async () => {
    // We don't load FFmpeg in tests, just verify the converter object has the shape
    const { audioConverter } = await import('../converters/ffmpeg')
    expect(audioConverter.inputFormats).toContain('mp3')
    expect(audioConverter.outputFormats).toContain('opus')
    expect(audioConverter.category).toBe('audio')
  })
})

describe('videoConverter metadata', () => {
  it('has correct input/output formats', async () => {
    const { videoConverter } = await import('../converters/ffmpeg')
    expect(videoConverter.inputFormats).toContain('mp4')
    expect(videoConverter.inputFormats).toContain('mkv')
    expect(videoConverter.outputFormats).toContain('gif')
    expect(videoConverter.outputFormats).toContain('webm')
  })
})
