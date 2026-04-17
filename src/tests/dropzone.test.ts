import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DropZone } from '../ui/dropzone'
import { formatBytes } from '../ui/dropzone'

// jsdom gives us basic DOM support
function makeContainer(): HTMLElement {
  const div = document.createElement('div')
  document.body.appendChild(div)
  return div
}

describe('formatBytes', () => {
  it('formats bytes', () => {
    expect(formatBytes(500)).toBe('500 B')
  })

  it('formats kilobytes', () => {
    expect(formatBytes(2048)).toBe('2.0 KB')
  })

  it('formats megabytes', () => {
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB')
  })
})

describe('DropZone', () => {
  let container: HTMLElement
  let onFile: ReturnType<typeof vi.fn>
  let onError: ReturnType<typeof vi.fn>
  let dropzone: DropZone

  beforeEach(() => {
    container = makeContainer()
    onFile = vi.fn()
    onError = vi.fn()
    dropzone = new DropZone(container, {
      accept: ['mp4', 'mov'],
      onFile,
      onError,
    })
  })

  it('renders drop zone into container', () => {
    expect(container.querySelector('.dropzone')).not.toBeNull()
  })

  it('renders accepted formats', () => {
    const formats = container.querySelector('.dropzone-formats')
    expect(formats?.textContent).toContain('MP4')
    expect(formats?.textContent).toContain('MOV')
  })

  it('accepts valid file type via input change', () => {
    const input = container.querySelector('.dropzone-input') as HTMLInputElement
    const file = new File([''], 'video.mp4', { type: 'video/mp4' })
    Object.defineProperty(input, 'files', { value: [file] })
    input.dispatchEvent(new Event('change'))
    expect(onFile).toHaveBeenCalledWith(file)
    expect(onError).not.toHaveBeenCalled()
  })

  it('rejects invalid file type', () => {
    const input = container.querySelector('.dropzone-input') as HTMLInputElement
    const file = new File([''], 'doc.pdf', { type: 'application/pdf' })
    Object.defineProperty(input, 'files', { value: [file] })
    input.dispatchEvent(new Event('change'))
    expect(onFile).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('.pdf'))
  })

  it('accepts file via drag and drop', () => {
    const zone = container.querySelector('.dropzone') as HTMLElement
    const file = new File([''], 'clip.mov', { type: 'video/quicktime' })
    // jsdom doesn't support DragEvent; dispatch a plain Event with dataTransfer patched
    const dropEvent = new Event('drop', { bubbles: true }) as DragEvent
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [file] },
      configurable: true,
    })
    Object.defineProperty(dropEvent, 'preventDefault', { value: vi.fn() })
    zone.dispatchEvent(dropEvent)
    expect(onFile).toHaveBeenCalledWith(file)
  })

  it('adds dragover class on dragover', () => {
    const zone = container.querySelector('.dropzone') as HTMLElement
    const dragover = new Event('dragover', { bubbles: true }) as DragEvent
    Object.defineProperty(dragover, 'preventDefault', { value: vi.fn() })
    zone.dispatchEvent(dragover)
    expect(zone.classList.contains('dragover')).toBe(true)
  })

  it('removes dragover class on dragleave', () => {
    const zone = container.querySelector('.dropzone') as HTMLElement
    const dragover = new Event('dragover', { bubbles: true }) as DragEvent
    Object.defineProperty(dragover, 'preventDefault', { value: vi.fn() })
    zone.dispatchEvent(dragover)
    const leaveEvent = new Event('dragleave', { bubbles: true }) as DragEvent
    Object.defineProperty(leaveEvent, 'relatedTarget', { value: document.body })
    zone.dispatchEvent(leaveEvent)
    expect(zone.classList.contains('dragover')).toBe(false)
  })

  it('getFile returns null initially', () => {
    expect(dropzone.getFile()).toBeNull()
  })

  it('getFile returns file after drop', () => {
    const input = container.querySelector('.dropzone-input') as HTMLInputElement
    const file = new File([''], 'video.mp4', { type: 'video/mp4' })
    Object.defineProperty(input, 'files', { value: [file] })
    input.dispatchEvent(new Event('change'))
    expect(dropzone.getFile()).toBe(file)
  })

  it('reset clears the file', () => {
    const input = container.querySelector('.dropzone-input') as HTMLInputElement
    const file = new File([''], 'video.mp4', { type: 'video/mp4' })
    Object.defineProperty(input, 'files', { value: [file] })
    input.dispatchEvent(new Event('change'))
    dropzone.reset()
    expect(dropzone.getFile()).toBeNull()
  })

  it('updateAccept changes accepted formats', () => {
    dropzone.updateAccept(['gif', 'png'])
    const formats = container.querySelector('.dropzone-formats')
    expect(formats?.textContent).toContain('GIF')
    expect(formats?.textContent).toContain('PNG')
  })

  it('shows file info after file selected', () => {
    const input = container.querySelector('.dropzone-input') as HTMLInputElement
    const file = new File(['hello world'], 'video.mp4', { type: 'video/mp4' })
    Object.defineProperty(input, 'files', { value: [file] })
    input.dispatchEvent(new Event('change'))

    const info = container.querySelector('.dropzone-file-info')
    expect(info?.hidden).toBe(false)
    expect(info?.textContent).toContain('video.mp4')
  })
})
