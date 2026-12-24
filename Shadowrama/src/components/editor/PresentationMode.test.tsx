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
