import { describe, expect, it } from 'vitest'
import { DESIGN_LEVELS, effectiveLevel, parseDesignLevel } from './designLevel'
import { systemPrompt } from './prompt'

describe('niveau de mise en scène', () => {
  it('retombe sur « dynamique » pour une valeur inconnue', () => {
    expect(parseDesignLevel('sobre')).toBe('sobre')
    for (const raw of [null, undefined, '', 'extrême', 3]) expect(parseDesignLevel(raw)).toBe('dynamique')
  })

  it('ne garde « spectaculaire » qu’avec le mode Ultra Design', () => {
    expect(effectiveLevel('spectaculaire', true)).toBe('spectaculaire')
    expect(effectiveLevel('spectaculaire', false)).toBe('dynamique')
    expect(effectiveLevel('sobre', false)).toBe('sobre')
  })

  it('donne un prompt propre à chaque niveau, avec les garde-fous communs', () => {
    const prompts = DESIGN_LEVELS.map(l => systemPrompt(l.value))
    expect(new Set(prompts).size).toBe(3)
    for (const prompt of prompts) {
      expect(prompt).toContain('# Sécurité')
      expect(prompt).toContain('Contraste')
    }
  })
})
