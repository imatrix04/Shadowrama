import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { THEMES } from '../../design/themes'
import ThemePanel from './ThemePanel'

afterEach(() => { document.body.innerHTML = '' })

it('montre tous les thèmes et applique celui choisi, à tout ou à une diapositive', () => {
  const onApply = vi.fn()
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(<ThemePanel slideIndex={1} current={{ id: 'papier' }} ultra={false} onApply={onApply} />))

  const cards = [...host.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')]
  expect(cards).toHaveLength(THEMES.length + 1)
  for (const theme of THEMES) expect(host.textContent).toContain(theme.label)
  expect(cards.filter(c => c.getAttribute('aria-pressed') === 'true')).toHaveLength(1)

  act(() => cards[1].click())
  act(() => host.querySelectorAll<HTMLButtonElement>('[role=radio]')[1].click())
  act(() => cards[1].click())
  act(() => cards[0].click())
  expect(onApply.mock.calls).toEqual([[THEMES[0].id, 'all'], [THEMES[0].id, 'slide'], [null, 'slide']])

  act(() => root.render(<ThemePanel slideIndex={1} current={undefined} ultra={false} onApply={onApply} />))
  expect(host.querySelector('[aria-pressed=true]')?.textContent).toContain('Aucun')
  act(() => root.unmount())
})
