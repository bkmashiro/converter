export interface DropZoneOptions {
  accept: string[]
  onFile: (file: File) => void
  onError: (msg: string) => void
}

export class DropZone {
  private el: HTMLElement
  private opts: DropZoneOptions
  private currentFile: File | null = null

  constructor(container: HTMLElement, opts: DropZoneOptions) {
    this.opts = opts
    this.el = container
    this.render()
    this.bindEvents()
  }

  private render() {
    this.el.innerHTML = `
      <div class="dropzone" tabindex="0" role="button" aria-label="Drop file or click to browse">
        <div class="dropzone-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </div>
        <p class="dropzone-text">Drop file here or <span class="dropzone-browse">browse</span></p>
        <p class="dropzone-formats">Accepted: ${this.opts.accept.join(', ').toUpperCase()}</p>
        <div class="dropzone-file-info" hidden></div>
        <input type="file" class="dropzone-input" accept="${this.opts.accept.map(e => '.' + e).join(',')}" hidden />
      </div>
    `
  }

  private bindEvents() {
    const zone = this.el.querySelector('.dropzone') as HTMLElement
    const input = this.el.querySelector('.dropzone-input') as HTMLInputElement
    const browse = this.el.querySelector('.dropzone-browse') as HTMLElement

    browse.addEventListener('click', () => input.click())
    zone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') input.click()
    })

    zone.addEventListener('dragover', (e) => {
      e.preventDefault()
      zone.classList.add('dragover')
    })

    zone.addEventListener('dragleave', (e) => {
      if (!zone.contains(e.relatedTarget as Node)) {
        zone.classList.remove('dragover')
      }
    })

    zone.addEventListener('drop', (e) => {
      e.preventDefault()
      zone.classList.remove('dragover')
      const file = e.dataTransfer?.files[0]
      if (file) this.handleFile(file)
    })

    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (file) this.handleFile(file)
    })
  }

  private handleFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!this.opts.accept.includes(ext)) {
      this.opts.onError(`Unsupported file type ".${ext}". Accepted: ${this.opts.accept.join(', ')}`)
      return
    }
    this.currentFile = file
    this.showFileInfo(file)
    this.opts.onFile(file)
  }

  private showFileInfo(file: File) {
    const info = this.el.querySelector('.dropzone-file-info') as HTMLElement
    const size = formatBytes(file.size)
    const zone = this.el.querySelector('.dropzone') as HTMLElement
    zone.classList.add('has-file')
    info.hidden = false
    info.innerHTML = `
      <div class="file-badge">
        <span class="file-name">${escapeHtml(file.name)}</span>
        <span class="file-size">${size}</span>
      </div>
    `
  }

  getFile(): File | null {
    return this.currentFile
  }

  reset() {
    this.currentFile = null
    const zone = this.el.querySelector('.dropzone') as HTMLElement
    zone.classList.remove('has-file')
    const info = this.el.querySelector('.dropzone-file-info') as HTMLElement
    info.hidden = true
    const input = this.el.querySelector('.dropzone-input') as HTMLInputElement
    input.value = ''
  }

  updateAccept(formats: string[]) {
    this.opts.accept = formats
    const zone = this.el.querySelector('.dropzone-formats')
    if (zone) zone.textContent = `Accepted: ${formats.join(', ').toUpperCase()}`
    const input = this.el.querySelector('.dropzone-input') as HTMLInputElement
    input.accept = formats.map(e => '.' + e).join(',')
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(2) + ' MB'
}

function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c))
}

export { formatBytes }
