import { useEffect, useState } from 'react'
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveTheme } from '../../design/themes'
import type { ChartBlockData } from '../../types'
import ChartStudio from './ChartStudio'

afterEach(cleanup)

const theme = resolveTheme({ id: 'prestige' })!
let block: ChartBlockData
const calls = { begin: vi.fn(), revert: vi.fn(), close: vi.fn() }

function Host() {
  const [state, setState] = useState<ChartBlockData>({
    id: 1, type: 'chart', x: 0, y: 0, width: 640, height: 360, chartKind: 'column', look: 'theme', animated: false,
    data: [{ id: 1, label: 'T3', value: 40 }, { id: 2, label: 'T4', value: 60, highlight: true }],
  } as ChartBlockData)
  useEffect(() => { block = state })
  return (
    <ChartStudio
      block={state} theme={theme} onGestureStart={calls.begin} onRevert={calls.revert} onClose={calls.close}
      onUpdate={(_, changes) => setState(s => ({ ...s, ...changes }) as ChartBlockData)}
    />
  )
}
const open = () => { Object.values(calls).forEach(c => c.mockClear()); render(<Host />) }
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } })
const paste = (el: HTMLElement, text: string) => {
  const event = createEvent.paste(el, { clipboardData: { getData: () => text } })
  fireEvent(el, event)
}

describe('atelier graphique', () => {
  it('écrire dans la ligne vide ajoute une donnée et garde le focus', () => {
    open()
    const cell = screen.getByLabelText('Nom de la nouvelle donnée')
    cell.focus()
    type(cell, 'T5')
    expect(block.data.map(d => d.label)).toEqual(['T3', 'T4', 'T5'])
    expect(document.activeElement).toBe(cell)
    expect(screen.getByLabelText('Nom de la nouvelle donnée')).not.toBe(cell)
    expect(calls.begin).toHaveBeenCalledTimes(1)
  })

  it('lit les nombres à la française et descend avec Entrée', () => {
    open()
    const cell = screen.getByLabelText('Valeur de « T3 »')
    fireEvent.focus(cell)
    type(cell, '1 200,5 k€')
    expect(block.data[0].value).toBe(1200.5)
    fireEvent.keyDown(cell, { key: 'Enter' })
    expect(document.activeElement).toBe(screen.getByLabelText('Valeur de « T4 »'))
    fireEvent.blur(cell)
    expect(block.unit).toBe('k€')
    type(cell, 'abc')
    expect(cell.getAttribute('aria-invalid')).toBe('true')
    expect(block.data[0].value).toBe(1200.5)
  })

  it('colle un tableau, puis le rétablit', () => {
    open()
    paste(screen.getByRole('dialog'), 'Paris\t10\nLyon\t30')
    expect(block.data.map(d => [d.label, d.value, !!d.highlight])).toEqual([['Paris', 10, false], ['Lyon', 30, true]])
    fireEvent.click(screen.getByText('Rétablir'))
    expect(block.data.map(d => d.label)).toEqual(['T3', 'T4'])
  })

  it('compose l\'annotation avec le chiffre et la phrase', () => {
    open()
    expect(screen.getByLabelText('Chiffre').getAttribute('placeholder')).toMatch(/\+50/)
    type(screen.getByLabelText('Phrase'), 'au T4')
    expect(block.data[1].note).toBe('au T4')
    type(screen.getByLabelText('Chiffre'), '+90 %')
    expect(block.data[1].note).toBe('+90 % au T4')
    type(screen.getByLabelText('Chiffre'), 'beaucoup')
    expect(block.data[1].note).toBe('au T4')
  })

  it('met plusieurs données en avant, dans l\'ordre voulu, chacune avec son message', () => {
    open()
    fireEvent.click(screen.getByLabelText('Mettre en avant « T3 »'))
    expect(block.data.map(d => d.rank)).toEqual([2, 1])
    type(screen.getAllByLabelText('Phrase')[1], 'le creux')
    fireEvent.keyDown(screen.getByLabelText(/Changer la place de « T3 »/), { key: 'ArrowUp' })
    expect(block.data.map(d => d.rank)).toEqual([1, 2])
    expect(block.data[0].note).toBe('le creux')
    expect((screen.getAllByLabelText('Phrase')[0] as HTMLInputElement).value).toBe('le creux')
    fireEvent.click(screen.getByLabelText('Ne plus mettre en avant « T4 »'))
    expect(block.data.map(d => !!d.highlight)).toEqual([true, false])
  })

  it('un tableau vidé ne casse rien', () => {
    open()
    fireEvent.click(screen.getByText('Tout vider'))
    expect(block.data).toEqual([])
    expect(screen.getByText('Double-cliquez pour saisir vos données')).toBeTruthy()
  })

  it('Annuler ne défait que s\'il y a eu un changement ; Échap garde le travail', () => {
    open()
    fireEvent.click(screen.getByText('Annuler'))
    expect(calls.revert).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: /Courbe/ }))
    expect(block.chartKind).toBe('line')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(calls.close).toHaveBeenCalledTimes(2)
    expect(calls.revert).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Annuler'))
    expect(calls.revert).toHaveBeenCalledTimes(1)
  })
})
