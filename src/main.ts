import { el } from '@/el'
import {
  createGame,
  setDirection,
  startRound,
  step,
  tickIntervalMs,
  togglePause,
} from '@/game'
import type { Direction } from '@/game'
import './style.css'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('Missing #app')

const COLUMNS = 24
const ROWS = 18
const CELL = 24

const state = createGame(COLUMNS, ROWS)

const scoreNode = el('strong', { class: 'game__score', text: '0' })
const bestNode = el('strong', { class: 'game__best', text: String(state.best) })

const canvas = el('canvas', { class: 'game__canvas' })
canvas.width = COLUMNS * CELL
canvas.height = ROWS * CELL
function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context unavailable')
  return context
}

const context = requireContext(canvas)

const overlay = el('div', { class: 'game__overlay' })
const stage = el('section', { class: 'game__stage' }, canvas, overlay)

const header = el(
  'header',
  { class: 'game__header' },
  el('h1', { class: 'game__title', text: 'Snake' }),
  el(
    'div',
    { class: 'game__stats' },
    el('p', { class: 'game__stat' }, 'Score ', scoreNode),
    el('p', { class: 'game__stat' }, 'Best ', bestNode),
  ),
)

const footer = el(
  'footer',
  { class: 'game__footer' },
  el('p', {
    class: 'game__controls',
    text: 'Arrow keys or WASD to steer · Space to pause · Enter to start',
  }),
)

app.replaceChildren(el('main', { class: 'game' }, header, stage, footer))

const rootStyle = getComputedStyle(document.documentElement)

function color(name: string, fallback: string): string {
  const value = rootStyle.getPropertyValue(name).trim()
  return value || fallback
}

const colors = {
  board: color('--board', '#0b1120'),
  grid: color('--grid', '#16213a'),
  snake: color('--snake', '#4ade80'),
  head: color('--snake-head', '#86efac'),
  food: color('--food', '#f87171'),
}

function renderHud(): void {
  scoreNode.textContent = String(state.score)
  bestNode.textContent = String(state.best)
}

function renderOverlay(): void {
  if (state.status === 'running') {
    overlay.classList.add('game__overlay--hidden')
    overlay.replaceChildren()
    return
  }

  overlay.classList.remove('game__overlay--hidden')

  if (state.status === 'paused') {
    overlay.replaceChildren(
      el('h2', { class: 'game__overlay-title', text: 'Paused' }),
      el('p', { class: 'game__overlay-hint', text: 'Press Space to resume' }),
    )
    return
  }

  if (state.status === 'over') {
    const newBest = state.score > 0 && state.score === state.best
    overlay.replaceChildren(
      el('h2', { class: 'game__overlay-title', text: 'Game over' }),
      el('p', { class: 'game__overlay-score', text: `Score ${state.score}` }),
      ...(newBest ? [el('p', { class: 'game__overlay-best', text: 'New best!' })] : []),
      el('p', { class: 'game__overlay-hint', text: 'Press Space or Enter to play again' }),
    )
    return
  }

  overlay.replaceChildren(
    el('p', {
      class: 'game__overlay-hint',
      text: 'Eat the food to grow. Avoid the walls and your own tail.',
    }),
    el('p', { class: 'game__overlay-start', text: 'Press Space or Enter to start' }),
  )
}

function begin(): void {
  startRound(state)
  renderHud()
  renderOverlay()
}

function draw(): void {
  const width = canvas.width
  const height = canvas.height
  context.fillStyle = colors.board
  context.fillRect(0, 0, width, height)

  context.strokeStyle = colors.grid
  context.lineWidth = 1
  context.beginPath()
  for (let x = 1; x < COLUMNS; x += 1) {
    const px = x * CELL + 0.5
    context.moveTo(px, 0)
    context.lineTo(px, height)
  }
  for (let y = 1; y < ROWS; y += 1) {
    const py = y * CELL + 0.5
    context.moveTo(0, py)
    context.lineTo(width, py)
  }
  context.stroke()

  const foodX = state.food.x * CELL + CELL / 4
  const foodY = state.food.y * CELL + CELL / 4
  context.fillStyle = colors.food
  context.fillRect(foodX, foodY, CELL / 2, CELL / 2)

  for (let i = state.snake.length - 1; i >= 0; i -= 1) {
    const segment = state.snake[i]
    context.fillStyle = i === 0 ? colors.head : colors.snake
    context.fillRect(segment.x * CELL + 1, segment.y * CELL + 1, CELL - 2, CELL - 2)
  }
}

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  W: 'up',
  A: 'left',
  S: 'down',
  D: 'right',
}

document.addEventListener('keydown', (event) => {
  const direction = KEY_DIRECTIONS[event.key]
  if (direction !== undefined) {
    event.preventDefault()
    if (state.status === 'running') {
      setDirection(state, direction)
    } else if (state.status === 'ready') {
      begin()
      setDirection(state, direction)
    }
    return
  }

  if (event.code === 'Space') {
    event.preventDefault()
    if (state.status === 'running' || state.status === 'paused') {
      togglePause(state)
      renderOverlay()
    } else {
      begin()
    }
    return
  }

  if (event.key === 'Enter') {
    if (state.status === 'ready' || state.status === 'over') {
      begin()
    }
  }
})

overlay.addEventListener('click', () => {
  if (state.status === 'paused') {
    togglePause(state)
    renderOverlay()
  } else if (state.status === 'ready' || state.status === 'over') {
    begin()
  }
})

let lastTime = performance.now()
let accumulator = 0

function loop(now: number): void {
  const delta = Math.min(now - lastTime, 250)
  lastTime = now

  if (state.status === 'running') {
    accumulator += delta
    const interval = tickIntervalMs(state)
    while (accumulator >= interval) {
      accumulator -= interval
      const previousScore = state.score
      const result = step(state)
      if (result === 'over') {
        renderHud()
        renderOverlay()
        break
      }
      if (state.score !== previousScore) {
        renderHud()
      }
    }
  } else {
    accumulator = 0
  }

  draw()
  requestAnimationFrame(loop)
}

renderHud()
renderOverlay()
draw()
requestAnimationFrame(loop)
