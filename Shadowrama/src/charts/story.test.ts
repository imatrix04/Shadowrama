import { describe, expect, it } from 'vitest'
import type { BlockData, ChartBlockData, ChartKind } from '../types'
import { THEMES } from '../design/themes'
import { restyleSlide } from '../design/restyle'
import { resolveTheme } from '../design/themes'
import { parseManifestSlides } from '../utils/fileManager'
import { resolveLook } from './look'
import { chartScene } from './scene'
import { NOT_STARTED, advance, autoStep, chartHeadline, isAt, phasesAt, slideSteps, stagesAt, storyBeats, storySeconds } from './story'
import type { Beat, Phases } from './story'

const chart = (extra: Partial<ChartBlockData> = {}) => ({
  id: 1, type: 'chart', x: 0, y: 0, width: 640, height: 360, chartKind: 'column', look: 'theme',
  data: [{ id: 1, label: 'T3', value: 41 }, { id: 2, label: 'T4', value: 78, highlight: true }],
  ...extra,
}) as ChartBlockData

const plain = (text: string | undefined) => text?.replace(/[\u00a0\u202f]/g, ' ')

describe('chiffre géant', () => {
  it.each([
    ['+90 % au T4', '+90 %', 'au T4'],
    ['1 200 k€ de plus', '1 200 k€', 'de plus'],
    ['3 clients sur 4', '3', 'clients sur 4'],
    ['x2,5 en un an', 'x2,5', 'en un an'],
    ['4 kilos perdus', '4', 'kilos perdus'],
  ])('« %s » : le nombre en grand, la suite en légende', (annotation, text, caption) => {
    const h = chartHeadline(chart({ annotation }))!
    expect(plain(h.text)).toBe(text)
    expect(h.caption).toBe(caption)
    expect(h.at(1)).toBe(h.text)
  })

  it('se calcule quand l’annotation n’a pas de nombre', () => {
    expect(plain(chartHeadline(chart())!.text)).toBe('+90 %')
    expect(chartHeadline(chart({ annotation: 'Record battu' }))!.caption).toBe('Record battu')
    expect(plain(chartHeadline(chart({ chartKind: 'donut' }))!.text)).toBe('66 %')
    // Des barres comparent des éléments sans ordre : pas d'évolution inventée.
    expect(plain(chartHeadline(chart({ chartKind: 'bar', unit: 'k€' }))!.text)).toBe('78 k€')
    const down = chart({ data: [{ id: 1, label: 'A', value: 50 }, { id: 2, label: 'B', value: 25, highlight: true }] })
    expect(plain(chartHeadline(down)!.text)).toBe('−50 %')
    const fromZero = chart({ data: [{ id: 1, label: 'A', value: 0 }, { id: 2, label: 'B', value: 25, highlight: true }] })
    expect(chartHeadline(fromZero)!.text).toBe('25')
    expect(chartHeadline(chart({ data: [{ id: 1, label: 'A', value: 3 }] }))).toBeNull()
  })
})

const several = [
  { id: 1, label: 'T1', value: 20, highlight: true, rank: 2, note: 'le départ' },
  { id: 2, label: 'T2', value: 0, highlight: true },
  { id: 3, label: 'T3', value: 41 },
  { id: 4, label: 'T4', value: 78, highlight: true, rank: 1 },
]

/** Toutes les images jouées jusqu'à l'étape voulue. */
const run = (from: Phases, beat: Beat) => {
  const frames = [from]
  for (let i = 0; i < 400 && !isAt(frames.at(-1)!, beat); i++) frames.push(advance(frames.at(-1)!, beat, 1 / 60, 1.2))
  return frames
}

describe('plusieurs données mises en avant', () => {
  it('se présentent dans leur ordre, puis se réunissent ; une valeur nulle est passée', () => {
    expect(storyBeats({ data: several })).toEqual([
      { lit: [], hero: null }, { lit: [4], hero: null }, { lit: [4], hero: 4 },
      { lit: [1], hero: null }, { lit: [1], hero: 1 }, { lit: [4, 1], hero: null },
    ])
    expect(slideSteps([chart({ data: several })])).toBe(5)
  })

  it('la vue recule avant de changer de donnée, sans rallumer les autres au passage', () => {
    const beats = storyBeats({ data: several })
    const frames = run(phasesAt(beats[2]), beats[4])
    expect(frames.at(-1)).toEqual(phasesAt(beats[4]))
    const turn = frames.findIndex(p => p.on === 1)
    expect(frames[turn].hero).toBe(0)
    for (const p of frames) expect(Object.values(p.heat).reduce((a, b) => a + b, 0)).toBeGreaterThan(0.95)
  })

  it('chacune a son chiffre et son message', () => {
    const block = chart({ data: several, annotation: '+90 % au T4' })
    expect(plain(chartHeadline(block, 3)!.text)).toBe('+90 %')
    expect(chartHeadline(block, 0)).toMatchObject({ text: '20', caption: 'le départ' })
  })

  it('en automatique, passe par toutes les étapes et laisse à la diapositive le temps de finir', () => {
    const beats = storyBeats({ data: several })
    const seen = Array.from({ length: 200 }, (_, i) => autoStep(beats, i / 10))
    expect([...new Set(seen)]).toEqual([0, 1, 2, 3, 4, 5])
    expect(storySeconds([chart({ data: several })])).toBeGreaterThan(seen.indexOf(5) / 10)
    expect(storySeconds([chart({ story: 'none' })])).toBe(0)
  })
})

describe('récit', () => {
  it('atteint chaque étape et sait en revenir', () => {
    const beats = storyBeats(chart())
    expect(beats).toHaveLength(3)
    expect(run(NOT_STARTED, beats[2]).at(-1)).toEqual(phasesAt(beats[2]))
    expect(run(phasesAt(beats[2]), beats[0]).at(-1)).toEqual(phasesAt(beats[0]))
  })

  it('compte les clics et raconte les graphiques l’un après l’autre', () => {
    const blocks = [chart({ id: 7, y: 200 }), chart({ id: 8, y: 0 }), { id: 9, type: 'text' }] as BlockData[]
    expect(slideSteps(blocks)).toBe(4)
    expect([...stagesAt(blocks, 3)]).toEqual([[8, 2], [7, 1]])
    for (const quiet of [chart({ look: 'classic' }), chart({ look: undefined }), chart({ story: 'none' }), chart({ story: 'auto' }), chart({ data: [{ id: 1, label: 'a', value: 1 }] })]) {
      expect(slideSteps([quiet])).toBe(0)
    }
  })
})

describe('mise en scène', () => {
  const kinds: ChartKind[] = ['column', 'bar', 'line', 'area', 'pie', 'donut']
  const datasets = [
    chart().data,
    [{ id: 1, label: 'Seule', value: 5, highlight: true }],
    several,
    [{ id: 1, label: 'Zéro', value: 0 }, { id: 2, label: 'Tout', value: 9, highlight: true }],
    Array.from({ length: 24 }, (_, i) => ({ id: i, label: `Mois ${i}`, value: i * 1000, highlight: i === 23 || undefined })),
  ]

  it.each(kinds)('%s : tout reste valide et dans le cadre, à chaque étape', chartKind => {
    for (const theme of THEMES) for (const data of datasets) for (const [width, height] of [[640, 360], [220, 160]]) {
      const block = chart({ chartKind, data, width, height, title: 'Un titre plutôt long pour ce graphique', showGrid: true, unit: 'k€', totalLabel: 'Total' })
      const beats = storyBeats(block)
      for (const phases of [NOT_STARTED, { ...NOT_STARTED, grow: 0.4 }, { ...phasesAt(beats[2]), hero: 0.5 }, ...beats.map(phasesAt)]) {
        const scene = chartScene(block, theme.chart, { ...theme.fonts, boldTitles: theme.boldTitles }, phases)
        expect(JSON.stringify(scene)).not.toMatch(/NaN|Infinity|null,null/)
        for (const m of scene.marks) expect(m.d).not.toMatch(/NaN|Infinity|undefined/)
      }
      const { headline } = chartScene(block, theme.chart, { ...theme.fonts, boldTitles: theme.boldTitles }, phasesAt(beats[2]))
      expect(headline!.opacity).toBe(1)
      expect(headline!.y - headline!.size * 0.8).toBeGreaterThan(-1)
      expect(headline!.y).toBeLessThan(height)
    }
  })
})

describe('styles et thèmes', () => {
  it('suit le thème, sauf style choisi à la main', () => {
    const ocean = resolveTheme({ id: 'ocean' })!
    expect(resolveLook('theme', ocean.chart)).toBe(ocean.chart)
    expect(resolveLook('neon', ocean.chart).fill).toBe('tube')
  })

  it('un ancien graphique garde son aspect à l’ouverture, et prend celui du thème qu’on lui applique', () => {
    const file = JSON.stringify({ version: 2, slides: [{ id: 1, blocks: [{ ...chart(), look: undefined }, { ...chart({ id: 2 }), look: 'radar', story: 'x' }] }] })
    const [slide] = parseManifestSlides(file)
    expect(slide.blocks.map(b => (b as ChartBlockData).look)).toEqual(['classic', 'classic'])
    expect(slide.blocks[1]).not.toHaveProperty('story')
    const themed = restyleSlide(slide, undefined, resolveTheme({ id: 'braise' })!, true)
    expect((themed.blocks[0] as ChartBlockData).look).toBe('theme')
  })

  it('garde le style choisi à la main quand le thème change', () => {
    const themed = restyleSlide({ id: 1, blocks: [chart({ look: 'neon' })] }, undefined, resolveTheme({ id: 'papier' })!, true)
    expect((themed.blocks[0] as ChartBlockData).look).toBe('neon')
  })
})
