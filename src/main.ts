import './styles/main.css'
import './converters/index'
import { App } from './ui/app'

const container = document.getElementById('app')
if (!container) throw new Error('No #app element found')

new App(container)
