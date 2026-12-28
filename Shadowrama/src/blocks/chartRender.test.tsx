import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import ChartBlock from './registry/ChartBlock'
import type { ChartBlockData, ChartKind } from '../types'

afterEach(cleanup)

const show = (extra: Partial<ChartBlockData>) => {
  const block = {
    id: 1, type: 'chart', x: 0, y: 0, width: 520, height: 320, chartKind: 'column', textColor: '#ffffff',
    data: [
      { id: 1, label: 'T1', value: 32, color: '#112233' },
      { id: 2, label: 'T2', value: 0, color: '#223344' },
      { id: 3, label: 'T4', value: 78, color: '#445566', highlight: true },
    ],
    ...extra,
  } as ChartBlockData
  return render(<ChartBlock block={block} onUpdate={() => {}} isEditing={false} ultra={false} onStartEdit={() => {}} onStopEdit={() => {}} />).container
}

const KINDS: ChartKind[] = ['column', 'bar', 'line', 'area', 'pie', 'donut']

describe('rendu du graphique', () => {
  it.each(KINDS)('%s : la donnée mise en avant garde sa couleur, les autres la perdent', kind => {
    const html = show({ chartKind: kind, title: 'Ventes', annotation: '+90 % au T4' }).innerHTML
    expect(html).toContain('#445566')
    expect(html).not.toContain('#112233')
    expect(html).toContain('Ventes')
    expect(html).toContain('+90 % au T4')
    expect(html).not.toMatch(/NaN|Infinity/)
  })

  it.each(KINDS)('%s : sans mise en avant, chaque donnée garde sa couleur', kind => {
    const html = show({ chartKind: kind, data: [{ id: 1, label: 'A', value: 1, color: '#112233' }, { id: 2, label: 'B', value: 2, color: '#445566' }] }).innerHTML
    expect(html).toContain('#112233')
    expect(html).toContain('#445566')
  })

  it('affiche le libellé sous le total de l’anneau, seulement s’il existe', () => {
    expect(show({ chartKind: 'donut', totalLabel: 'clients' }).textContent).toContain('clients')
    expect(show({ chartKind: 'donut' }).textContent).toContain('110')
  })

  it('deux exemplaires du même bloc ne partagent pas leurs dégradés', () => {
    const [a, b] = [show({}), show({})].map(c => c.querySelector('linearGradient')?.id)
    expect(a).toBeTruthy()
    expect(a).not.toBe(b)
  })
})
