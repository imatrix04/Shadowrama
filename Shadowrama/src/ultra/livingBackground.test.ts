import { describe, expect, it } from 'vitest'
import { composeSlide } from '../design/compositions'
import { THEMES } from '../design/themes'
import type { BlockData } from '../types'
import { parseManifestSlides } from '../utils/fileManager'
import { viewBlock } from './effectStyle'
import { DEFAULT_LIVING, normalizeLiving } from './livingBackground'

describe('normalizeLiving', () => {
  it('borne les valeurs et écarte ce qui est illisible', () => {
    expect(normalizeLiving({ kind: 'volcan' })).toBeUndefined()
    expect(normalizeLiving('aurora')).toBeUndefined()
    expect(normalizeLiving({ kind: 'waves' })).toEqual({ ...DEFAULT_LIVING, kind: 'waves' })
    expect(normalizeLiving({ kind: 'rays', colors: ['rgb(255, 0, 0)', 'nope', 3], speed: 99, opacity: -1, grain: 'x' }))
      .toEqual({ kind: 'rays', colors: ['#ff0000'], speed: 4, opacity: 0.05, grain: 0 })
  })
})

it('chaque thème a un fond vivant visible sur ses moments forts, réservé au mode Ultra', () => {
  for (const theme of THEMES) {
    const build = (ultra: boolean) => composeSlide('hero', 'centre', { title: 'Bonjour' }, { theme, level: 'spectaculaire', ultra, index: 0 }, { id: theme.id }).slide
    expect(build(true).background?.living?.opacity, theme.id).toBeGreaterThanOrEqual(0.1)
    expect(build(false).background?.living).toBeUndefined()
  }
})

describe('compatibilité', () => {
  const open = (slide: object) => parseManifestSlides(JSON.stringify({ version: 2, slides: [{ id: 1, blocks: [], ...slide }] }))[0]

  it('ouvre un ancien fichier sans fond vivant, relit un nouveau et répare un réglage invalide', () => {
    expect(open({ background: { type: 'color', color: '#112233' } }).background).not.toHaveProperty('living')
    const living = { ...DEFAULT_LIVING, kind: 'grid' as const }
    expect(open({ background: { type: 'color', color: '#112233', living } }).background?.living).toEqual(living)
    expect(open({ background: { type: 'color', color: '#112233', living: { kind: 'x' } } }).background).not.toHaveProperty('living')
  })

  it('ignore l’accent en mode simple sans l’effacer du bloc', () => {
    const block = { id: 1, type: 'text', content: 'x', x: 0, y: 0, width: 9, height: 9, motion: { emphasis: { preset: 'pulse' } } } as unknown as BlockData
    expect(viewBlock(block, false).motion?.emphasis).toBeUndefined()
    expect(viewBlock(block, true).motion?.emphasis).toEqual({ preset: 'pulse' })
    expect(block.motion?.emphasis).toEqual({ preset: 'pulse' })
  })
})
