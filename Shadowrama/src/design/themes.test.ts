import { describe, expect, it } from 'vitest'
import { getPreset } from '../ultra/presets'
import { PARTICLE_PRESETS } from '../ultra/particles'
import { getSlideTransition } from '../ultra/slideTransitions'
import { findFont } from '../utils/fonts'
import { contrastRatio, inkOn, parseColor } from './contrast'
import { THEMES, normalizeTheme, resolveTheme } from './themes'

describe('thèmes', () => {
  it.each(THEMES.map(t => [t.id, t] as const))('%s : palette lisible et références valides', (_id, theme) => {
    const c = theme.colors
    for (const bg of [c.bg, c.bgEnd, c.surface]) {
      expect(contrastRatio(c.text, bg), `texte sur ${bg}`).toBeGreaterThanOrEqual(7)
      expect(contrastRatio(c.muted, bg), `secondaire sur ${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(c.accent, bg), `accent sur ${bg}`).toBeGreaterThanOrEqual(3)
      expect(contrastRatio(c.accent2, bg), `accent2 sur ${bg}`).toBeGreaterThanOrEqual(3)
    }
    for (const accent of [c.accent, c.accent2]) expect(contrastRatio(inkOn(accent), accent)).toBeGreaterThanOrEqual(4.5)

    expect(findFont(theme.fonts.title)?.id).toBe(theme.fonts.title)
    expect(findFont(theme.fonts.body)?.id).toBe(theme.fonts.body)
    expect(PARTICLE_PRESETS.some(p => p.id === theme.particles.preset)).toBe(true)
    for (const id of Object.values(theme.transitions)) expect(getSlideTransition(id), id).toBeDefined()
    for (const id of Object.values(theme.motions).flat()) expect(getPreset(id)?.phase, id).toBe('in')
  })

  it('chaque thème a son propre style de graphique', () => {
    const looks = THEMES.map(t => JSON.stringify([t.chart.fill, t.chart.cap, t.chart.number]))
    expect(new Set(looks).size).toBe(THEMES.length)
  })

  it('ajuste une couleur de marque illisible sur le fond', () => {
    const theme = resolveTheme({ id: 'minuit', accent: '#101030' })!
    expect(contrastRatio(theme.colors.accent, theme.colors.bg)).toBeGreaterThanOrEqual(3)
    expect(resolveTheme({ id: 'minuit', accent: '#ff8800' })!.colors.accent).toBe('#ff8800')
  })

  it('écarte un thème inconnu et des couleurs invalides', () => {
    expect(normalizeTheme({ id: 'inconnu' })).toBeUndefined()
    expect(normalizeTheme('minuit')).toBeUndefined()
    expect(normalizeTheme({ id: 'ocean', accent: 'rouge', accent2: '#ABC' })).toEqual({ id: 'ocean', accent2: '#aabbcc' })
  })

  it('lit les formats de couleur des blocs', () => {
    expect(parseColor('rgba(10, 20, 30, 0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 })
    expect(parseColor('#ff000080')?.a).toBeCloseTo(0.5, 1)
    expect(parseColor('var(--x)')).toBeNull()
  })
})
