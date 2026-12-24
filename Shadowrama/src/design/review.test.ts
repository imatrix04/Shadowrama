import { describe, expect, it } from 'vitest'
import type { BlockData, Slide } from '../types'
import { reviewDeck, reviewSlide } from './review'

const calm = { ultra: true, level: 'sobre' as const }
const text = (id: number, over: object = {}) => ({
  id, type: 'text', x: 60, y: 60, width: 400, height: 60, content: 'Bonjour', fontSize: 20, color: '#ffffff', ...over,
}) as BlockData
const shape = (id: number, over: object = {}) => ({
  id, type: 'shape', shape: 'rectangle', x: 40, y: 40, width: 440, height: 100, backgroundColor: '#222222', ...over,
}) as BlockData
const slide = (blocks: BlockData[], over: Partial<Slide> = {}): Slide => ({ id: 1, background: { type: 'color', color: '#101020' }, blocks, ...over })
const messages = (s: Slide, ctx: Parameters<typeof reviewSlide>[2] = calm) => reviewSlide(s, 0, ctx).map(i => i.message).join('\n')

describe('contrôle qualité', () => {
  it('ne dit rien d’une diapositive saine', () => {
    expect(messages(slide([shape(1), text(2)]))).toBe('')
  })

  it('signale un débordement de la diapositive, sauf pour une forme de décor', () => {
    expect(messages(slide([text(1, { x: 700 })]))).toMatch(/dépasse de la diapositive de 140 px/)
    expect(messages(slide([shape(1, { x: 800 })]))).toBe('')
  })

  it('signale un texte qui ne tient pas et propose une taille', () => {
    const long = 'Un texte bien trop long pour ce petit bloc étroit'
    expect(messages(slide([text(1, { content: long, width: 200, height: 90, fontSize: 40 })]))).toMatch(/ne tient pas .* passe à \d+ px/)
  })

  it('juge le contraste sur ce qui est réellement derrière le texte', () => {
    expect(messages(slide([text(1, { color: '#222233' })]))).toMatch(/contraste/)
    expect(messages(slide([shape(1, { backgroundColor: '#ffffff' }), text(2)]))).toMatch(/contraste/)
    // Une carte presque transparente laisse voir le fond sombre.
    expect(messages(slide([shape(1, { backgroundColor: 'rgba(255, 255, 255, 0.05)' }), text(2)]))).toBe('')
    // Les deux bouts d'un dégradé comptent.
    const background = { type: 'gradient' as const, color: '#101020', gradient: { from: '#101020', to: '#f0f0f0', angle: 90 } }
    expect(messages(slide([text(1)], { background }))).toMatch(/contraste/)
    expect(messages(slide([text(1)], { background }), { ultra: false, level: 'sobre' })).toBe('')
  })

  it('demande un voile sur une image de fond', () => {
    const background = { type: 'image' as const, image: 'media/a.png' }
    expect(messages(slide([text(1)], { background }))).toMatch(/voile/)
    expect(messages(slide([text(1)], { background: { ...background, overlay: { color: '#000000', opacity: 0.7 } } }))).toBe('')
  })

  it('signale les chevauchements et les textes cachés', () => {
    expect(messages(slide([text(1), text(2, { y: 66 })]))).toMatch(/se chevauchent/)
    expect(messages(slide([text(1), shape(2)]))).toMatch(/cache le texte/)
    expect(messages(slide([text(1, { zIndex: 5 }), shape(2)]))).toBe('')
  })

  it('signale mouvements et transitions manquants, sauf en sobre', () => {
    const deck = [slide([text(1)]), slide([text(2)])]
    const found = reviewDeck(deck, { ultra: false, level: 'dynamique' })
    expect(found.filter(i => /sans entrée animée/.test(i.message)).map(i => i.slide)).toEqual([1, 2])
    expect(found.filter(i => /Pas de transition/.test(i.message)).map(i => i.slide)).toEqual([2])
    expect(reviewDeck(deck, calm)).toEqual([])
  })

  it('signale deux compositions identiques de suite', () => {
    const deck = [slide([text(1)], { composition: 'cards' }), slide([text(2)], { composition: 'cards' })]
    expect(reviewDeck(deck, calm)[0]).toMatchObject({ slide: 2, severity: 'avis' })
  })
})
