import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BlockData, Slide } from '../../types'
import { DEFAULT_NUMBERING } from '../../utils/numbering'
import PresentationMode from './PresentationMode'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = '' })

const text = (id: number, content: string, x: number, extra: object = {}) =>
  ({ id, type: 'text', content, x, y: 0, width: 200, height: 50, ...extra }) as BlockData

it('enchaîne un morphing, dans les deux sens, sans rien laisser derrière lui', () => {
  const slides: Slide[] = [
    // La sortie d'un bloc emporté par le morphing ne doit ni jouer ni retarder la suite.
    { id: 1, transition: { preset: 'curtain' }, blocks: [text(1, 'Commun', 0, { motion: { out: { preset: 'fade-out', delay: 5 } } }), text(2, 'Seul', 300)] },
    { id: 2, transition: { preset: 'morph' }, blocks: [text(11, 'Commun', 600, { motion: { in: { preset: 'fade' } } }), text(12, 'Nouveau', 0)] },
  ]
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(<PresentationMode slides={slides} numbering={DEFAULT_NUMBERING} ultra onClose={() => {}} />))
  const ids = () => [...host.querySelectorAll('[data-block-id]')].map(el => Number(el.getAttribute('data-block-id')))
  const press = (key: string) => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key })) })

  press('ArrowRight')
  expect(new Set(ids())).toEqual(new Set([1, 2, 11, 12]))
  act(() => { vi.advanceTimersByTime(1100) })
  expect(ids()).toEqual([11, 12])
  const common = host.querySelector<HTMLElement>('[data-block-id="11"]')!
  expect(common.style.left).toBe('600px')
  expect(common.style.opacity).toBe('1')

  press('ArrowLeft')
  act(() => { vi.advanceTimersByTime(1100) })
  expect(ids()).toEqual([1, 2])
  act(() => root.unmount())
})

it('raconte un graphique au clic avant de changer de diapositive, et le retrouve fini en reculant', () => {
  const chart = {
    id: 5, type: 'chart', x: 0, y: 0, width: 640, height: 360, chartKind: 'column', look: 'theme', animDelay: 0,
    data: [{ id: 1, label: 'T3', value: 41 }, { id: 2, label: 'T4', value: 78, highlight: true }],
  } as BlockData
  const slides: Slide[] = [{ id: 1, theme: { id: 'braise' }, blocks: [chart] }, { id: 2, blocks: [text(9, 'Suite', 0)] }]
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(<PresentationMode slides={slides} numbering={DEFAULT_NUMBERING} ultra onClose={() => {}} />))
  const press = (key: string) => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key })) })
  const wait = () => act(() => { vi.advanceTimersByTime(4000) })
  const big = () => !!host.querySelector('text')?.closest('svg')?.textContent?.includes('+90')

  // Le graphique prend la matière du thème de sa diapositive.
  expect(host.querySelector('[data-fill]')?.getAttribute('data-fill')).toBe('ember')
  wait()
  expect(host.querySelector('[data-hot]')).toBeNull()
  press('ArrowRight'); wait()
  expect(host.querySelector('[data-hot]')).not.toBeNull()
  expect(big()).toBe(false)
  press('ArrowRight'); wait()
  expect(big()).toBe(true)
  press('ArrowRight'); wait()
  expect(host.querySelector('[data-block-id="9"]')).not.toBeNull()
  press('ArrowLeft'); wait()
  expect(big()).toBe(true)
  press('ArrowLeft'); wait()
  expect(big()).toBe(false)
  act(() => root.unmount())
})
