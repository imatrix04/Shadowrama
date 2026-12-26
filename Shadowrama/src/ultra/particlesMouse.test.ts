import { afterEach, describe, expect, it, vi } from 'vitest'
import { createParticleField, mergeParticles } from './particles'

// Toutes les particules prennent la même place : au quart gauche, à mi-hauteur.
vi.mock('./particleForm', async original => ({
  ...(await original<typeof import('./particleForm')>()),
  formPoints: (_form: unknown, count: number) => Array.from({ length: count }, () => [0.25, 0.5]),
}))

const WIDTH = 960
const HEIGHT = 540

/** Champ formé, curseur posé en (x, y), après quelques images. */
function offsetsWithCursorAt(x: number, y: number): number[] {
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop: () => {} }), set: () => true })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  let next: FrameRequestCallback = () => {}
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { next = cb; return 1 })
  vi.stubGlobal('cancelAnimationFrame', () => {})

  const canvas = document.createElement('canvas')
  Object.defineProperties(canvas, { clientWidth: { value: WIDTH }, clientHeight: { value: HEIGHT } })
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }) as DOMRect

  const field = createParticleField(canvas, mergeParticles({
    enabled: true, count: 200, form: { kind: 'text', value: 'Bravo', x: 0.5, y: 0.5, size: 0.4 },
    mouse: { mode: 'repel', radius: 120, strength: 1 },
  }), { settled: true })
  window.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y }))
  const start = performance.now()
  for (let i = 1; i <= 10; i++) next(start + i * 16)
  const offsets = field.snapshot().list.map(p => Math.hypot(p.ox, p.oy))
  field.destroy()
  return offsets
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('souris sur un mot formé', () => {
  it('repousse les particules là où elles sont affichées', () => {
    expect(offsetsWithCursorAt(WIDTH * 0.25 + 20, HEIGHT / 2).every(o => o > 5)).toBe(true)
  })

  it('ne touche à rien là où elles étaient avant de former le mot', () => {
    expect(offsetsWithCursorAt(WIDTH * 0.75, HEIGHT / 2).every(o => o === 0)).toBe(true)
  })
})
