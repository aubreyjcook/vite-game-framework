export type Direction = 'up' | 'down' | 'left' | 'right'

export type GameStatus = 'ready' | 'running' | 'paused' | 'over'

export interface Point {
  x: number
  y: number
}

export interface GameState {
  status: GameStatus
  snake: Point[]
  direction: Direction
  queuedDirection: Direction
  food: Point
  score: number
  best: number
  columns: number
  rows: number
}

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

const BEST_KEY = 'snake.best'

function loadBest(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY)
    const value = raw === null ? 0 : Number(raw)
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  } catch {
    return 0
  }
}

function saveBest(value: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(value))
  } catch {
    // Storage unavailable; the session still keeps the best score in memory.
  }
}

function move(point: Point, direction: Direction): Point {
  switch (direction) {
    case 'up':
      return { x: point.x, y: point.y - 1 }
    case 'down':
      return { x: point.x, y: point.y + 1 }
    case 'left':
      return { x: point.x - 1, y: point.y }
    case 'right':
      return { x: point.x + 1, y: point.y }
  }
}

function placeFood(state: GameState): void {
  const occupied = new Set(state.snake.map((point) => `${point.x},${point.y}`))
  const free: Point[] = []
  for (let y = 0; y < state.rows; y += 1) {
    for (let x = 0; x < state.columns; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y })
    }
  }
  state.food = free[Math.floor(Math.random() * free.length)] ?? { x: 0, y: 0 }
}

function resetRound(state: GameState): void {
  const centerX = Math.floor(state.columns / 2)
  const centerY = Math.floor(state.rows / 2)
  state.snake = [
    { x: centerX, y: centerY },
    { x: centerX - 1, y: centerY },
    { x: centerX - 2, y: centerY },
  ]
  state.direction = 'right'
  state.queuedDirection = 'right'
  state.score = 0
  placeFood(state)
}

export function createGame(columns: number, rows: number): GameState {
  const state: GameState = {
    status: 'ready',
    snake: [],
    direction: 'right',
    queuedDirection: 'right',
    food: { x: 0, y: 0 },
    score: 0,
    best: loadBest(),
    columns,
    rows,
  }
  resetRound(state)
  return state
}

function endGame(state: GameState): GameStatus {
  state.status = 'over'
  if (state.score > state.best) {
    state.best = state.score
    saveBest(state.best)
  }
  return state.status
}

export function startRound(state: GameState): void {
  resetRound(state)
  state.status = 'running'
}

export function togglePause(state: GameState): void {
  if (state.status === 'running') {
    state.status = 'paused'
  } else if (state.status === 'paused') {
    state.status = 'running'
  }
}

export function setDirection(state: GameState, direction: Direction): void {
  if (direction === OPPOSITE[state.queuedDirection]) return
  state.queuedDirection = direction
}

export function step(state: GameState): GameStatus {
  if (state.status !== 'running') return state.status

  state.direction = state.queuedDirection
  const head = state.snake[0]
  const next = move(head, state.direction)

  const hitWall =
    next.x < 0 || next.x >= state.columns || next.y < 0 || next.y >= state.rows
  if (hitWall) return endGame(state)

  const eatsFood = next.x === state.food.x && next.y === state.food.y
  const body = eatsFood ? state.snake : state.snake.slice(0, -1)
  const hitSelf = body.some((segment) => segment.x === next.x && segment.y === next.y)
  if (hitSelf) return endGame(state)

  state.snake.unshift(next)
  if (eatsFood) {
    state.score += 10
    placeFood(state)
  } else {
    state.snake.pop()
  }
  return state.status
}

export function tickIntervalMs(state: GameState): number {
  return Math.max(70, 140 - state.score)
}
