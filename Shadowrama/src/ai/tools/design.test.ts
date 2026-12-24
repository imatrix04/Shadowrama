import { describe, expect, it } from 'vitest'
import { removeTheme } from '../../design/applyTheme'
import { reviewDeck } from '../../design/review'
import { THEMES } from '../../design/themes'
import type { BlockData, Slide } from '../../types'
import type { ToolContext } from './shared'
import { executeTool } from '.'

const basic: ToolContext = { ultra: false, level: 'dynamique' }
const ultra: ToolContext = { ultra: true, level: 'spectaculaire' }
const blank = (): Slide[] => [{ id: 1, blocks: [] }]

function run(slides: Slide[], name: string, input: object, ctx: ToolContext = basic) {
  const out = executeTool(slides, name, input, ctx)
  expect(out.isError, out.result).toBe(false)
  return { ...out, data: JSON.parse(out.result) }
}
const refuse = (slides: Slide[], name: string, input: object, ctx: ToolContext = basic) => {
  const out = executeTool(slides, name, input, ctx)
  expect(out.isError).toBe(true)
  expect(out.slides).toBe(slides)
  return out.result
}
const cards = { composition: 'cards', content: { title: 'Trois idées', items: [{ title: 'Un' }, { title: 'Deux' }, { title: 'Trois' }] } }

function deck(ctx: ToolContext) {
  let slides = run(blank(), 'apply_theme', { theme: 'minuit' }, ctx).slides
  for (const input of [
    { composition: 'hero', content: { title: 'Bienvenue', subtitle: 'Un sous-titre' } },
    cards,
    { composition: 'comparison', content: { title: 'Choisir', left: { title: 'A', points: ['Rapide'] }, right: { title: 'B', points: ['Sûr'] } } },
    { composition: 'closing', content: { title: 'Merci', button: 'À vous' } },
  ]) slides = run(slides, 'build_slide', input, ctx).slides
  return slides
}

describe('build_slide', () => {
  it('remplit la diapositive vide puis ajoute les suivantes', () => {
    const slides = deck(ultra)
    expect(slides.map(s => s.composition)).toEqual(['hero', 'cards', 'comparison', 'closing'])
    expect(slides[0].id).toBe(1)
    expect(slides.every(s => s.theme?.id === 'minuit')).toBe(true)
    expect(reviewDeck(slides, { ultra: true, level: 'spectaculaire' })).toEqual([])
  })

  it('exige un thème, ou l’accepte pour une seule diapositive', () => {
    expect(refuse(blank(), 'build_slide', cards)).toMatch(/apply_theme/)
    const own: Slide[] = [{ id: 1, blocks: [{ id: 5, type: 'text', x: 0, y: 0, width: 100, height: 40, content: 'À moi' } as BlockData] }]
    const out = run(own, 'build_slide', { ...cards, theme: 'papier' })
    expect(out.slides[0]).toBe(own[0])
    expect(out.slides[1].theme).toEqual({ id: 'papier' })
  })

  it('insère, remplace et garde la durée', () => {
    const slides = deck(basic).map((s, i) => (i === 1 ? { ...s, duration: 12 } : s))
    const quote = { composition: 'quote', content: { text: 'Une phrase.', author: 'Quelqu’un' } }
    expect(run(slides, 'build_slide', { ...quote, position: 2 }).slides.map(s => s.composition)).toEqual(['hero', 'quote', 'cards', 'comparison', 'closing'])
    const replaced = run(slides, 'build_slide', { ...quote, replace: 2 }).slides
    expect(replaced).toHaveLength(4)
    expect(replaced[1]).toMatchObject({ id: slides[1].id, composition: 'quote', duration: 12 })
  })

  it.each([
    [{ composition: 'inconnue', content: {} }, /Composition inconnue/],
    [{ composition: 'hero', content: {} }, /title/],
    [{ composition: 'hero', content: { title: 'X', items: [] } }, /sans effet/],
    [{ composition: 'hero', content: { title: 42, image: 1 } }, /pièce jointe/],
    [{ composition: 'hero', content: { title: 'X' }, variant: 'nulle' }, /Variante inconnue/],
    [{ composition: 'cards', content: { title: 'X', items: [{ title: 'Seule' }] } }, /2 à 6/],
    [{ composition: 'stats', content: { title: 'X', items: [{ title: 'A' }, { title: 'B' }] } }, /value/],
    [{ composition: 'comparison', content: { title: 'X', left: { title: 'A', points: [] }, right: 3 } }, /points/],
    [{ composition: 'chart', content: { title: 'X', data: [{ label: 'a', value: 1 }] } }, /bêta/],
    [{ composition: 'hero', content: { title: 'Très long '.repeat(60) } }, /trop long/],
  ])('refuse une entrée invalide sans rien modifier (%#)', (input, message) => {
    const slides = run(blank(), 'apply_theme', { theme: 'ocean' }).slides
    expect(refuse(slides, 'build_slide', input)).toMatch(message)
  })

  it('ne révèle jamais la clé d’une image jointe', () => {
    const ctx: ToolContext = { ...ultra, attachments: [{ id: 1, key: 'media/secret.png', name: 'photo.png', kind: 'image' }] }
    const slides = run(blank(), 'apply_theme', { theme: 'ocean' }, ctx).slides
    const hero = run(slides, 'build_slide', { composition: 'hero', content: { title: 'Bonjour', image: 1 } }, ctx)
    expect(hero.slides[0].background).toMatchObject({ type: 'image', image: 'media/secret.png' })
    expect(hero.result + executeTool(hero.slides, 'get_slide', { slide: 1 }, ctx).result).not.toContain('secret')
  })
})

describe('apply_theme', () => {
  it('passe d’un thème à n’importe quel autre sans créer de défaut', () => {
    for (const ctx of [basic, ultra]) {
      for (const theme of THEMES) {
        const out = run(deck(ctx), 'apply_theme', { theme: theme.id }, ctx)
        const errors = reviewDeck(out.slides, { ultra: ctx.ultra, level: ctx.level! }).filter(i => i.severity === 'erreur')
        expect(errors, theme.id).toEqual([])
        const title = out.slides[1].blocks.find(b => b.type === 'title') as { color: string; fontFamily: string }
        expect(title).toMatchObject({ color: theme.colors.text, fontFamily: theme.fonts.title })
      }
    }
  })

  it('ne touche qu’aux diapositives demandées et garde une transition choisie', () => {
    const slides = deck(basic).map((s, i) => (i === 1 ? { ...s, transition: { preset: 'slide-up' } } : s))
    const out = run(slides, 'apply_theme', { theme: 'clarte', slides: [2] })
    expect(out.slides[0]).toBe(slides[0])
    expect(out.slides[1].theme?.id).toBe('clarte')
    expect(out.slides[1].transition).toEqual({ preset: 'slide-up' })
  })

  it('rend lisible une diapositive faite à la main', () => {
    const slides: Slide[] = [{
      id: 1, background: { type: 'color', color: '#ffffff' },
      blocks: [
        { id: 2, type: 'shape', shape: 'rectangle', x: 40, y: 40, width: 500, height: 200, backgroundColor: '#eeeeee' },
        { id: 3, type: 'text', x: 60, y: 60, width: 400, height: 60, content: 'Texte', fontSize: 20, color: '#111111' },
      ] as BlockData[],
    }]
    const out = run(slides, 'apply_theme', { theme: 'minuit' })
    expect(out.data.review.errors).toBe(0)
    expect(out.slides[0].blocks[1]).toMatchObject({ content: 'Texte', x: 60, y: 60 })
  })

  it('valide thème et couleurs de marque', () => {
    expect(refuse(blank(), 'apply_theme', { theme: 'rose' })).toMatch(/Thème inconnu/)
    expect(refuse(blank(), 'apply_theme', { theme: 'minuit', accent: 'rouge' })).toMatch(/accent/)
    expect(refuse(blank(), 'apply_theme', { theme: 'minuit', slides: [4] })).toMatch(/inexistante/)
  })
})

describe('retrait du thème', () => {
  it('revient à l’aspect par défaut, lisible sur fond sombre comme sur fond clair', () => {
    for (const ctx of [basic, ultra]) {
      for (const slideBg of ['#1f1b17', '#faf6ec']) {
        for (const theme of THEMES) {
          const themed = run(deck(ctx), 'apply_theme', { theme: theme.id }, ctx).slides
          const opts = { ultra: ctx.ultra, level: ctx.level! }
          const out = removeTheme(themed, new Set(themed.keys()), { ...opts, slideBg })
          for (const s of out) {
            expect(s).not.toHaveProperty('theme')
            expect(s).not.toHaveProperty('background')
            expect(s.transition).toBeUndefined()
            expect(s.blocks.every(b => !('fontFamily' in b))).toBe(true)
          }
          const seen = out.map(s => ({ ...s, background: { type: 'color' as const, color: slideBg } }))
          expect(reviewDeck(seen, opts).filter(i => i.severity === 'erreur'), theme.id).toEqual([])
        }
      }
    }
  })

  it('laisse intactes les diapositives sans thème et garde fond et transition choisis à la main', () => {
    const opts = { ultra: false, level: 'dynamique' as const, slideBg: '#1f1b17' }
    const background = { type: 'color' as const, color: '#123456' }
    const themed = deck(basic).map((s, i) => (i === 1 ? { ...s, background, transition: { preset: 'flip-3d' } } : s))
    const own: Slide = { id: 99, blocks: [], background: { type: 'color', color: '#ffffff' } }
    const out = removeTheme([...themed, own], new Set([1, themed.length]), opts)
    expect(out[0]).toBe(themed[0])
    expect(out[1]).toMatchObject({ background, transition: { preset: 'flip-3d' } })
    expect(out[1].theme).toBeUndefined()
    expect(out[themed.length]).toBe(own)
  })
})

describe('prolongement du thème et création en un appel', () => {
  it('add_slide reprend le fond du thème', () => {
    expect(run(deck(basic), 'add_slide', {}).slides[4]).toMatchObject({ theme: { id: 'minuit' }, background: { type: 'color', color: '#0d1026' } })
    expect(run(blank(), 'add_slide', {}).slides[1]).not.toHaveProperty('background')
  })

  it('add_block accepte mouvement et effets, ou refuse le tout', () => {
    const block = { slide: 1, type: 'text', props: { content: 'x' }, motion: { preset: 'fade', delay: 0.4 } }
    expect(run(blank(), 'add_block', block).slides[0].blocks[0].motion).toEqual({ in: { preset: 'fade', delay: 0.4 } })
    const styled = run(blank(), 'add_block', { ...block, effects: { glow: { blur: 10, color: '#ffffff' } } }, ultra)
    expect(styled.slides[0].blocks[0].effects?.glow?.blur).toBe(10)
    refuse(blank(), 'add_block', { ...block, effects: { glow: {} } })
    refuse(blank(), 'add_block', { ...block, motion: { preset: 'pop-punch' } })
  })

  it('review_presentation ne modifie rien et compte les erreurs', () => {
    const slides = deck(basic)
    const out = run(slides, 'review_presentation', {})
    expect(out.slides).toBe(slides)
    expect(out.data).toMatchObject({ errors: 0, notices: 0 })
  })
})
