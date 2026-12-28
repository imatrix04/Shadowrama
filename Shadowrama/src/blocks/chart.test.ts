import { describe, expect, it } from 'vitest'
import { BLOCKS_REGISTRY, getBlockConfig, getBlockProperties, isKnownBlockType } from './index'
import { parseManifestSlides } from '../utils/fileManager'
import {
  arcPath, barPath, chartSummary, chartTone, easeProgress, formatValue, itemProgress, linePath, niceScale,
  normalizeChartData, segmentPath, toggleHighlight,
} from '../utils/chart'
import { executeTool } from '../ai/tools'
import type { ChartBlockData, Slide } from '../types'

const manifest = (blocks: unknown[]) => JSON.stringify({ version: 2, slides: [{ id: 1, blocks }] })
const chart = (extra: Record<string, unknown>) =>
  parseManifestSlides(manifest([{ id: 5, type: 'chart', x: 0, y: 0, width: 500, height: 300, ...extra }]))[0].blocks[0] as ChartBlockData

describe('bloc graphique : enregistrement', () => {
  it('est une fonctionnalité bêta, pas un bloc réservé à Ultra', () => {
    expect(getBlockConfig('chart')?.beta).toBe('chart')
    expect(getBlockConfig('video')?.beta).toBeUndefined()
  })

  it('est un type connu, sans mode Ultra requis', () => {
    expect(isKnownBlockType('chart')).toBe(true)
    expect(getBlockConfig('chart')?.label).toBe('Graphique')
    expect(getBlockConfig('chart')?.ultraOnly).toBeFalsy()
    expect(BLOCKS_REGISTRY.chart).toBeTypeOf('function')
  })

  it('donne à chaque nouveau graphique ses propres identifiants de données', () => {
    const a = getBlockConfig('chart')!.defaultProps as Partial<ChartBlockData>
    const b = getBlockConfig('chart')!.defaultProps as Partial<ChartBlockData>
    const ids = [...a.data!, ...b.data!].map(d => d.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('expose les réglages communs et ceux d’animation', () => {
    const keys = getBlockProperties('chart').map(p => p.key)
    for (const key of ['data', 'chartKind', 'animated', 'animSeconds', 'cascade', 'opacity', 'rotation']) {
      expect(keys).toContain(key)
    }
  })
})

describe('bloc graphique : ouverture d’un projet', () => {
  it('garde des données exploitables même si le fichier est abîmé', () => {
    expect(chart({ data: 'nope' }).data).toHaveLength(1)
    const data = chart({ data: [{ label: 'A', value: -4 }, { label: 7, value: 'x' }, null] }).data
    expect(data).toHaveLength(2)
    expect(data.map(d => d.value)).toEqual([0, 0])
    expect(data.every(d => typeof d.id === 'number' && typeof d.label === 'string')).toBe(true)
  })

  it('conserve les données valides', () => {
    expect(chart({ data: [{ id: 1, label: 'T1', value: 12.5, color: '#fff' }] }).data)
      .toEqual([{ id: 1, label: 'T1', value: 12.5, color: '#fff' }])
  })

  it('ouvre un ancien graphique sans rien lui ajouter', () => {
    const old = chart({ chartKind: 'donut', data: [{ id: 1, label: 'T1', value: 3 }] })
    for (const key of ['title', 'annotation', 'totalLabel']) expect(old).not.toHaveProperty(key)
    expect(old.data[0]).not.toHaveProperty('highlight')
  })

  it('garde les textes et les mises en avant, écarte le reste', () => {
    const block = chart({
      title: 'Ventes', annotation: 12, totalLabel: null,
      data: [{ id: 1, label: 'a', value: 1, highlight: 'oui' }, { id: 2, label: 'b', value: 2, highlight: true, rank: 2, note: 'x3' }, { id: 3, label: 'c', value: 3, highlight: true, rank: 'un', note: 4 }],
    })
    expect(block.title).toBe('Ventes')
    expect(block).not.toHaveProperty('annotation')
    expect(block).not.toHaveProperty('totalLabel')
    expect(block.data.map(d => !!d.highlight)).toEqual([false, true, true])
    expect(block.data[1]).toMatchObject({ rank: 2, note: 'x3' })
    expect(block.data[2]).not.toHaveProperty('rank')
    expect(block.data[2]).not.toHaveProperty('note')
  })
})

describe('utilitaires du graphique', () => {
  it('gradue l’axe en nombres ronds', () => {
    expect(niceScale(78)).toEqual({ max: 80, step: 20 })
    expect(niceScale(100)).toEqual({ max: 100, step: 25 })
    expect(niceScale(0).max).toBeGreaterThan(0)
  })

  it('anime de 0 à 1, avec ou sans cascade', () => {
    for (const kind of ['smooth', 'bounce', 'linear'] as const) {
      expect(easeProgress(kind, 0)).toBeCloseTo(0)
      expect(easeProgress(kind, 1)).toBeCloseTo(1)
    }
    expect(itemProgress(0.5, 3, 4, false)).toBe(0.5)
    expect(itemProgress(0, 3, 4, true)).toBe(0)
    expect(itemProgress(1, 3, 4, true)).toBe(1)
    // La cascade fait démarrer les dernières données plus tard.
    expect(itemProgress(0.5, 3, 4, true)).toBeLessThan(itemProgress(0.5, 0, 4, true))
  })

  it('formate à la française, avec l’unité', () => {
    expect(formatValue(42, '%')).toBe('42%')
    expect(formatValue(1200, 'k€')).toMatch(/^1\s?200 k€$/)
    expect(formatValue(3.14159)).toBe('3,1')
  })

  it('trace des chemins valides', () => {
    expect(linePath([], true)).toBe('')
    expect(linePath([[0, 0], [10, 10]], false)).toBe('M 0 0 L 10 10')
    expect(linePath([[0, 0], [10, 10], [20, 0]], true)).toContain('C')
    expect(arcPath(50, 50, 40, 0, 0, 0)).toBe('')
    expect(arcPath(50, 50, 40, 20, 0, Math.PI * 2)).toMatch(/^M .* Z$/)
  })

  it('arrondit une colonne en haut seulement, sans dépasser sa hauteur', () => {
    expect(barPath(0, 0, 20, 0, 6, 'top')).toBe('')
    expect(barPath(0, 10, 20, 50, 6, 'top')).toBe('M 0 60 V 16 Q 0 10 6 10 H 14 Q 20 10 20 16 V 60 Z')
    expect(barPath(0, 10, 20, 2, 6, 'top')).toContain('V 12 Q')
  })

  it('trace des parts valides quelle que soit leur taille', () => {
    for (const inner of [0, 10, 60]) {
      for (const sweep of [0.001, 0.02, 0.5, 3, Math.PI, 5, 6.2, 6.28]) {
        const d = segmentPath(100, 100, 100, inner, 1, 1 + sweep, 6, 8)
        expect(d, `${inner} / ${sweep}`).toMatch(/^M .* Z$/)
        expect(d, `${inner} / ${sweep}`).not.toMatch(/NaN|Infinity|A -/)
      }
    }
    expect(segmentPath(100, 100, 100, 60, 1, 1, 6, 8)).toBe('')
  })

  it('met des données en avant dans l\'ordre où on les choisit', () => {
    const data = [{ id: 1, label: 'a', value: 1, highlight: true }, { id: 2, label: 'b', value: 2 }]
    const both = toggleHighlight(data, 2)
    expect(both.map(d => d.rank)).toEqual([1, 2])
    expect(toggleHighlight(both, 1)).toEqual([{ id: 1, label: 'a', value: 1 }, { id: 2, label: 'b', value: 2, highlight: true, rank: 1 }])
  })

  it('ne pose de lueur que sur fond sombre', () => {
    expect(chartTone({ backgroundColor: '#ffffff', textColor: '#ffffff' }).glow).toBeNull()
    expect(chartTone({ textColor: '#111111' }).glow).toBeNull()
    expect(chartTone({ textColor: '#ffffff' }).glow).toBe('45%')
    expect(chartTone({}).glow).toBe('var(--chart-glow)')
  })

  it('résume le graphique, titre et annotation compris', () => {
    expect(chartSummary({ title: 'Ventes', annotation: '+90 % au T4', unit: '%', data: [{ id: 1, label: 'T4', value: 78 }] }))
      .toBe('Graphique. Ventes. +90 % au T4. T4 : 78%')
  })

  it('borne le nombre de données', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ label: String(i), value: i }))
    expect(normalizeChartData(many, () => 1)).toHaveLength(24)
  })
})

describe('assistant : bloc graphique', () => {
  const blank = (): Slide[] => [{ id: 1, blocks: [] }]

  it('crée un graphique avec ses données validées', () => {
    const out = executeTool(blank(), 'add_block', {
      slide: 1, type: 'chart',
      props: { chartKind: 'donut', unit: '%', data: [{ label: 'A', value: 60 }, { label: 'B', value: 40, color: '#ff0000' }] },
    }, { ultra: false, features: { chart: true } })
    expect(out.isError, out.result).toBe(false)
    const block = out.slides[0].blocks[0] as ChartBlockData
    expect(block.chartKind).toBe('donut')
    expect(block.data.map(d => d.value)).toEqual([60, 40])
    expect(block.animated).toBe(true)
  })

  it('met une donnée en avant, avec titre et annotation', () => {
    const add = (data: unknown) => executeTool(blank(), 'add_block', {
      slide: 1, type: 'chart', props: { title: 'Ventes', annotation: '+90 % au T4', data },
    }, { ultra: false, features: { chart: true } })
    const out = add([{ label: 'T3', value: 41 }, { label: 'T4', value: 78, highlight: true }])
    expect(out.isError, out.result).toBe(false)
    const block = out.slides[0].blocks[0] as ChartBlockData
    expect(block).toMatchObject({ title: 'Ventes', annotation: '+90 % au T4' })
    expect(block.data.map(d => !!d.highlight)).toEqual([false, true])
    expect(add([{ label: 'a', value: 1, highlight: true }, { label: 'b', value: 1, highlight: true, note: 'x2', rank: 1 }]).isError).toBeFalsy()
    expect(add([{ label: 'a', value: 1, highlight: true, note: 3 }]).isError).toBe(true)
    expect(add([{ label: 'a', value: 1, highlight: 'oui' }]).isError).toBe(true)
  })

  it('refuse le bloc tant que la fonctionnalité bêta est désactivée', () => {
    const slides = blank()
    for (const ctx of [{ ultra: false }, { ultra: true, features: { chart: false } }]) {
      const out = executeTool(slides, 'add_block', { slide: 1, type: 'chart' }, ctx)
      expect(out.isError).toBe(true)
      expect(out.result).toMatch(/bêta/)
      expect(out.slides).toBe(slides)
    }
  })

  it('ne le liste dans get_reference que si la fonctionnalité est activée', () => {
    const types = (features?: { chart: boolean }) =>
      (JSON.parse(executeTool(blank(), 'get_reference', {}, { ultra: false, features }).result).blocks as { type: string }[]).map(b => b.type)
    expect(types()).not.toContain('chart')
    expect(types({ chart: true })).toContain('chart')
  })

  it('refuse des données invalides sans rien modifier', () => {
    const slides = blank()
    for (const data of [[], 'x', [{ label: 'A' }], [{ value: 3 }], [{ label: 'A', value: 1, color: 'rouge' }]]) {
      const out = executeTool(slides, 'add_block', { slide: 1, type: 'chart', props: { data } }, { ultra: false, features: { chart: true } })
      expect(out.isError, JSON.stringify(data)).toBe(true)
      expect(out.slides).toBe(slides)
    }
    expect(executeTool(slides, 'add_block', { slide: 1, type: 'chart', props: { chartKind: 'radar' } }, { ultra: false, features: { chart: true } }).isError).toBe(true)
  })
})
