import type { Converter, ConverterOption } from '../converters/registry'
import { DropZone, formatBytes } from './dropzone'

function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c))
}

export class ConverterCard {
  private el: HTMLElement
  private converter: Converter
  private selectedInput: string
  private selectedOutput: string
  private dropzone: DropZone | null = null
  private options: Record<string, unknown> = {}
  private currentFile: File | null = null

  constructor(container: HTMLElement, converter: Converter) {
    this.el = container
    this.converter = converter
    this.selectedInput = converter.inputFormats[0]
    this.selectedOutput = converter.outputFormats[0]
    this.initOptions()
    this.render()
  }

  private initOptions() {
    for (const opt of this.converter.options ?? []) {
      this.options[opt.id] = opt.default
    }
  }

  private render() {
    this.el.innerHTML = `
      <div class="card" data-id="${this.converter.id}">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(this.converter.name)}</h3>
          <span class="card-badge card-badge--${this.converter.category}">${this.converter.category}</span>
        </div>
        <p class="card-desc">${escapeHtml(this.converter.description)}</p>

        <div class="format-row">
          <div class="format-select-wrap">
            <label>Input</label>
            <select class="format-select input-select">
              ${this.converter.inputFormats.map(f => `<option value="${f}">${f.toUpperCase()}</option>`).join('')}
            </select>
          </div>
          <div class="format-arrow">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </div>
          <div class="format-select-wrap">
            <label>Output</label>
            <select class="format-select output-select">
              ${this.converter.outputFormats.map(f => `<option value="${f}">${f.toUpperCase()}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="dropzone-container"></div>

        ${this.renderOptions()}

        <div class="card-error" hidden></div>

        <button class="btn-convert" disabled>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
          </svg>
          Convert
        </button>

        <div class="progress-area" hidden>
          <div class="progress-bar-track">
            <div class="progress-bar-fill" style="width:0%"></div>
          </div>
          <div class="progress-text">Converting... 0%</div>
          <details class="log-details">
            <summary>FFmpeg log</summary>
            <pre class="log-output"></pre>
          </details>
        </div>

        <div class="output-area" hidden>
          <div class="output-preview"></div>
          <div class="output-meta"></div>
          <button class="btn-download">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Download
          </button>
          <button class="btn-reset">Convert another file</button>
        </div>
      </div>
    `

    const dzContainer = this.el.querySelector('.dropzone-container') as HTMLElement
    this.dropzone = new DropZone(dzContainer, {
      accept: this.converter.inputFormats,
      onFile: (file) => {
        this.currentFile = file
        const btn = this.el.querySelector('.btn-convert') as HTMLButtonElement
        btn.disabled = false
        this.hideError()
      },
      onError: (msg) => this.showError(msg),
    })

    this.bindEvents()
    this.updateOptionsVisibility()
  }

  private renderOptions(): string {
    const opts = this.converter.options
    if (!opts || opts.length === 0) return ''

    return `
      <details class="options-details">
        <summary>Options</summary>
        <div class="options-panel">
          ${opts.map(opt => this.renderOption(opt)).join('')}
        </div>
      </details>
    `
  }

  private renderOption(opt: ConverterOption): string {
    const showClass = opt.showWhen ? 'option-row option-conditional' : 'option-row'
    const dataAttr = opt.showWhen ? `data-show-for="${opt.showWhen.outputFormat.join(',')}"` : ''

    if (opt.type === 'select') {
      return `
        <div class="${showClass}" ${dataAttr} data-option-id="${opt.id}">
          <label>${escapeHtml(opt.label)}</label>
          <select class="opt-select" data-id="${opt.id}">
            ${(opt.options ?? []).map(o => `<option value="${o.value}" ${o.value === opt.default ? 'selected' : ''}>${escapeHtml(String(o.label))}</option>`).join('')}
          </select>
        </div>
      `
    }

    if (opt.type === 'range') {
      return `
        <div class="${showClass}" ${dataAttr} data-option-id="${opt.id}">
          <label>${escapeHtml(opt.label)} <span class="range-value" data-for="${opt.id}">${opt.default}</span></label>
          <input type="range" class="opt-range" data-id="${opt.id}"
            min="${opt.min ?? 0}" max="${opt.max ?? 100}" step="${opt.step ?? 1}"
            value="${opt.default}" />
        </div>
      `
    }

    if (opt.type === 'number') {
      return `
        <div class="${showClass}" ${dataAttr} data-option-id="${opt.id}">
          <label>${escapeHtml(opt.label)}</label>
          <input type="number" class="opt-number" data-id="${opt.id}"
            min="${opt.min ?? 0}" ${opt.max !== undefined ? `max="${opt.max}"` : ''}
            value="${opt.default}" />
        </div>
      `
    }

    return ''
  }

  private bindEvents() {
    const inputSel = this.el.querySelector('.input-select') as HTMLSelectElement
    const outputSel = this.el.querySelector('.output-select') as HTMLSelectElement
    const btnConvert = this.el.querySelector('.btn-convert') as HTMLButtonElement
    const btnReset = this.el.querySelector('.btn-reset') as HTMLButtonElement

    inputSel.addEventListener('change', () => {
      this.selectedInput = inputSel.value
      this.dropzone?.updateAccept([this.selectedInput])
    })

    outputSel.addEventListener('change', () => {
      this.selectedOutput = outputSel.value
      this.updateOptionsVisibility()
    })

    // Option inputs
    this.el.querySelectorAll('.opt-select').forEach(el => {
      el.addEventListener('change', (e) => {
        const sel = e.target as HTMLSelectElement
        this.options[sel.dataset['id']!] = sel.value
      })
    })

    this.el.querySelectorAll('.opt-range').forEach(el => {
      el.addEventListener('input', (e) => {
        const inp = e.target as HTMLInputElement
        this.options[inp.dataset['id']!] = inp.value
        const label = this.el.querySelector(`.range-value[data-for="${inp.dataset['id']}"]`)
        if (label) label.textContent = inp.value
      })
    })

    this.el.querySelectorAll('.opt-number').forEach(el => {
      el.addEventListener('change', (e) => {
        const inp = e.target as HTMLInputElement
        this.options[inp.dataset['id']!] = inp.value
      })
    })

    btnConvert.addEventListener('click', () => this.doConvert())
    btnReset?.addEventListener('click', () => this.reset())
  }

  private updateOptionsVisibility() {
    this.el.querySelectorAll('.option-conditional').forEach(row => {
      const el = row as HTMLElement
      const formats = el.dataset['showFor']?.split(',') ?? []
      el.style.display = formats.includes(this.selectedOutput) ? '' : 'none'
    })
  }

  private async doConvert() {
    if (!this.currentFile) return

    this.hideError()
    const btn = this.el.querySelector('.btn-convert') as HTMLButtonElement
    btn.disabled = true

    const progressArea = this.el.querySelector('.progress-area') as HTMLElement
    const progressFill = this.el.querySelector('.progress-bar-fill') as HTMLElement
    const progressText = this.el.querySelector('.progress-text') as HTMLElement
    const logOutput = this.el.querySelector('.log-output') as HTMLElement
    progressArea.hidden = false
    logOutput.textContent = ''

    const outputArea = this.el.querySelector('.output-area') as HTMLElement
    outputArea.hidden = true

    const startSize = this.currentFile.size

    try {
      const blob = await this.converter.convert(
        this.currentFile,
        this.selectedOutput,
        this.options,
        (n) => {
          progressFill.style.width = `${n}%`
          progressText.textContent = `Converting... ${Math.round(n)}%`
        },
        (msg) => {
          logOutput.textContent += msg + '\n'
          logOutput.scrollTop = logOutput.scrollHeight
        }
      )

      progressArea.hidden = true
      this.showOutput(blob, startSize)
    } catch (err) {
      progressArea.hidden = true
      btn.disabled = false
      this.showError(err instanceof Error ? err.message : String(err))
    }
  }

  private showOutput(blob: Blob, originalSize: number) {
    const outputArea = this.el.querySelector('.output-area') as HTMLElement
    const preview = this.el.querySelector('.output-preview') as HTMLElement
    const meta = this.el.querySelector('.output-meta') as HTMLElement
    const btnDownload = this.el.querySelector('.btn-download') as HTMLButtonElement

    outputArea.hidden = false

    // Preview
    const url = URL.createObjectURL(blob)
    const fmt = this.selectedOutput
    preview.innerHTML = ''

    if (blob.type.startsWith('image/')) {
      const img = document.createElement('img')
      img.src = url
      img.className = 'preview-img'
      img.alt = 'Converted image preview'
      preview.appendChild(img)
    } else if (blob.type.startsWith('video/')) {
      const video = document.createElement('video')
      video.src = url
      video.controls = true
      video.className = 'preview-video'
      preview.appendChild(video)
    } else if (blob.type.startsWith('audio/')) {
      const audio = document.createElement('audio')
      audio.src = url
      audio.controls = true
      preview.appendChild(audio)
    } else if (blob.type.startsWith('text/') || blob.type.includes('json') || blob.type.includes('yaml') || blob.type.includes('xml') || blob.type.includes('toml')) {
      blob.text().then(text => {
        const pre = document.createElement('pre')
        pre.className = 'preview-text'
        pre.textContent = text.slice(0, 2000) + (text.length > 2000 ? '\n...(truncated)' : '')
        preview.appendChild(pre)
      })
    }

    // Size comparison
    const savings = originalSize > 0 ? ((1 - blob.size / originalSize) * 100).toFixed(1) : null
    const savingsHtml = savings && Number(savings) > 0
      ? `<span class="size-savings">-${savings}% smaller</span>`
      : savings && Number(savings) < 0
        ? `<span class="size-larger">+${Math.abs(Number(savings))}% larger</span>`
        : ''

    meta.innerHTML = `
      <div class="size-compare">
        <span>${formatBytes(originalSize)} → ${formatBytes(blob.size)}</span>
        ${savingsHtml}
      </div>
    `

    btnDownload.onclick = () => {
      const a = document.createElement('a')
      a.href = url
      a.download = `converted.${fmt}`
      a.click()
    }
  }

  private showError(msg: string) {
    const err = this.el.querySelector('.card-error') as HTMLElement
    err.hidden = false
    err.textContent = msg
  }

  private hideError() {
    const err = this.el.querySelector('.card-error') as HTMLElement
    err.hidden = true
  }

  private reset() {
    this.currentFile = null
    this.dropzone?.reset()
    const btn = this.el.querySelector('.btn-convert') as HTMLButtonElement
    btn.disabled = true
    const outputArea = this.el.querySelector('.output-area') as HTMLElement
    outputArea.hidden = true
    this.hideError()
  }
}

