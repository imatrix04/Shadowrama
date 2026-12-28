import { describe, expect, it } from 'vitest'
import { assistantContent, readContent } from '../../electron/mistral'
import type { ThinkingBlock } from '../../electron/mistral'

const empty = (): ThinkingBlock => ({ type: 'thinking', thinking: [] })
const think = (text: string) => ({ type: 'thinking', thinking: [{ type: 'text', text }] })

describe('adaptateur Mistral', () => {
  it('lit une réponse en chaîne simple', () => {
    const thinking = empty()
    expect(readContent('Bonjour', thinking)).toBe('Bonjour')
    expect(thinking.thinking).toEqual([])
  })

  it('sépare la réflexion du texte et recolle les fragments', () => {
    const thinking = empty()
    expect(readContent([think('Je ')], thinking)).toBe('')
    expect(readContent([think('réfléchis'), { type: 'text', text: 'Voilà' }], thinking)).toBe('Voilà')
    expect(thinking.thinking).toEqual([{ type: 'text', text: 'Je réfléchis' }])
  })

  it('ignore un contenu absent', () => {
    expect(readContent(null, empty())).toBe('')
    expect(readContent(undefined, empty())).toBe('')
  })

  it("renvoie la réflexion avec le message de l'assistant", () => {
    const block = { type: 'thinking', thinking: [{ type: 'text', text: 'x' }] }
    expect(assistantContent([block], 'Fait')).toEqual([block, { type: 'text', text: 'Fait' }])
    expect(assistantContent([block], '')).toEqual([block])
  })

  it('garde une chaîne pour les autres fournisseurs', () => {
    expect(assistantContent([{ type: 'text' }], 'Fait')).toBe('Fait')
    expect(assistantContent([{ type: 'tool_use' }], '')).toBeNull()
  })
})
