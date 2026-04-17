import { registry } from '../converters/index'
import type { Converter } from '../converters/registry'
import { ConverterCard } from './card'

type Category = 'all' | 'video' | 'audio' | 'image' | 'data'

export class App {
  private el: HTMLElement
  private activeCategory: Category = 'all'
  private cardInstances: Map<string, ConverterCard> = new Map()

  constructor(container: HTMLElement) {
    this.el = container
    this.render()
  }

  private render() {
    this.el.innerHTML = `
      <header class="app-header">
        <div class="header-inner">
          <a href="/" class="logo" aria-label="Converter home">
            <span class="logo-icon">⇄</span>
            <span class="logo-text">converter</span>
          </a>
          <nav class="header-nav">
            <span class="privacy-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
              </svg>
              100% client-side
            </span>
            <button class="theme-toggle" aria-label="Toggle theme" title="Toggle dark/light theme">
              <svg class="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="5"/>
                <line x1="12" y1="1" x2="12" y2="3"/>
                <line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/>
                <line x1="21" y1="12" x2="23" y2="12"/>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
              <svg class="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            </button>
          </nav>
        </div>
      </header>

      <main class="app-main">
        <section class="hero">
          <h1>Convert files privately</h1>
          <p>Everything runs in your browser. No uploads, no servers, no tracking.</p>
        </section>

        <nav class="category-tabs" role="tablist" aria-label="Filter by category">
          ${(['all', 'video', 'audio', 'image', 'data'] as Category[]).map(cat => `
            <button class="tab ${cat === this.activeCategory ? 'tab--active' : ''}"
              role="tab"
              aria-selected="${cat === this.activeCategory}"
              data-category="${cat}">
              ${this.catIcon(cat)}
              ${cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          `).join('')}
        </nav>

        <div class="cards-grid"></div>
      </main>

      <footer class="app-footer">
        <p>Open source · No ads · No tracking · <a href="https://github.com/bkmashiro/converter" target="_blank" rel="noopener">GitHub</a></p>
      </footer>
    `

    this.renderCards()
    this.bindEvents()
  }

  private catIcon(cat: Category): string {
    const icons: Record<Category, string> = {
      all: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
      video: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>',
      audio: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
      image: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
      data: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
    }
    return icons[cat] ?? ''
  }

  private renderCards() {
    const grid = this.el.querySelector('.cards-grid') as HTMLElement
    grid.innerHTML = ''
    this.cardInstances.clear()

    const converters = this.activeCategory === 'all'
      ? registry.getAll()
      : registry.getByCategory(this.activeCategory as Converter['category'])

    if (converters.length === 0) {
      grid.innerHTML = '<p class="empty-state">No converters in this category.</p>'
      return
    }

    for (const conv of converters) {
      const wrapper = document.createElement('div')
      wrapper.className = 'card-wrapper'
      grid.appendChild(wrapper)
      const instance = new ConverterCard(wrapper, conv)
      this.cardInstances.set(conv.id, instance)
    }
  }

  private bindEvents() {
    // Theme toggle
    const toggle = this.el.querySelector('.theme-toggle') as HTMLButtonElement
    const saved = localStorage.getItem('theme')
    if (saved === 'light') document.documentElement.dataset['theme'] = 'light'

    toggle.addEventListener('click', () => {
      const isLight = document.documentElement.dataset['theme'] === 'light'
      document.documentElement.dataset['theme'] = isLight ? '' : 'light'
      localStorage.setItem('theme', isLight ? 'dark' : 'light')
    })

    // Category tabs
    this.el.querySelectorAll('.tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = (btn as HTMLElement).dataset['category'] as Category
        this.activeCategory = cat

        this.el.querySelectorAll('.tab').forEach(b => {
          b.classList.remove('tab--active')
          b.setAttribute('aria-selected', 'false')
        })
        btn.classList.add('tab--active')
        btn.setAttribute('aria-selected', 'true')

        this.renderCards()
      })
    })
  }
}
