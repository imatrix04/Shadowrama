import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Select from './Select'
import Tooltip from './Tooltip'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.useFakeTimers()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() => root.render(
    <>
      <span title="Description">
        <Select value="a" options={[{ value: 'a', label: 'A' }]} onChange={() => {}} />
      </span>
      <Tooltip />
    </>,
  ))
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const trigger = () => host.querySelector('button')!
const tooltip = () => host.querySelector('[role="tooltip"]')
const hover = () => act(() => {
  trigger().dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  vi.advanceTimersByTime(1000)
})

describe('Tooltip', () => {
  it("s'affiche au survol d'un sélecteur fermé", () => {
    hover()
    expect(tooltip()?.textContent).toBe('Description')
  })

  it('reste masquée tant que la liste est ouverte', () => {
    act(() => {
      trigger().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      trigger().click()
    })
    hover()
    expect(tooltip()).toBeNull()
  })
})
