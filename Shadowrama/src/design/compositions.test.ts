import { describe, expect, it } from 'vitest'
import type { DesignLevel } from '../ai/designLevel'
import { getPreset } from '../ultra/presets'
import { getSlideTransition } from '../ultra/slideTransitions'
import { COMPOSITION_IDS, composeSlide, getComposition, pickVariant } from './compositions'
import type { CompositionId, Content } from './compositions'
import { reviewSlide } from './review'
import { THEMES } from './themes'

const items = (n: number) => Array.from({ length: n }, (_, i) => ({
  title: ['Écouter', 'Prototyper', 'Mesurer', 'Déployer', 'Former', 'Améliorer', 'Partager', 'Conclure'][i],
  text: 'Un point clé à retenir',
  value: ['2019', '87 %', '3 M€', '2024', '12', '2026', '7', '8'][i],
}))
const side = (n: number) => ({ title: 'Solution locale', points: Array.from({ length: n }, () => 'Un argument court et concret') })

const CONTENT: Record<CompositionId, Content> = {
  hero: { title: 'Réinventer la mobilité urbaine', subtitle: 'Bilan et perspectives pour les trois prochaines années', kicker: 'Conférence annuelle' },
  agenda: { title: 'Au programme' },
  section: { title: 'Nos premiers résultats', value: '02', subtitle: 'Ce que nous avons appris sur le terrain' },
  big_number: { value: '87 %', label: 'des utilisateurs recommandent le service à un proche', title: 'Satisfaction 2025' },
  statement: { text: 'La simplicité est la meilleure des innovations', kicker: 'Notre conviction' },
  quote: { text: 'Le voyage de mille lieues commence toujours par un premier pas.', author: 'Lao Tseu' },
  cards: { title: 'Trois convictions pour avancer' },
  list: { title: 'Nos priorités pour cette année' },
  timeline: { title: 'Six ans de progression continue' },
  steps: { title: 'Une méthode en étapes simples' },
  comparison: { title: 'Deux options sur la table', left: side(4), right: side(5) },
  before_after: { title: 'Ce qui change au quotidien', left: side(3), right: side(5) },
  stats: { title: 'Les chiffres de l’année' },
  image_text: { title: 'Un atelier au cœur de la ville', text: 'Nous avons ouvert un lieu où habitants, artisans et élèves se croisent et apprennent ensemble.', image: 'media/a.png' },
  chart: { title: 'Les ventes doublent en deux ans', text: 'Une croissance portée par les abonnements', unit: '%', data: [{ id: 1, label: '2023', value: 10 }, { id: 2, label: '2024', value: 20 }] },
  table: { title: 'Nos trois formules', text: 'Sans engagement', cells: [['Offre', 'Prix'], ['Basique', '9 €'], ['Pro', '19 €']] },
  closing: { title: 'Merci de votre attention', subtitle: 'Place à vos questions', button: 'Rejoignez-nous' },
}

const MODES: { level: DesignLevel; ultra: boolean }[] = [
  { level: 'sobre', ultra: false }, { level: 'sobre', ultra: true },
  { level: 'dynamique', ultra: false }, { level: 'dynamique', ultra: true },
  { level: 'spectaculaire', ultra: true },
]

/** Contenus à essayer : tous les nombres d'éléments acceptés. */
function contents(id: CompositionId): Content[] {
  const range = getComposition(id).items
  if (!range) return [CONTENT[id]]
  return Array.from({ length: range[1] - range[0] + 1 }, (_, i) => ({ ...CONTENT[id], items: items(range[0] + i) }))
}

describe('compositions', () => {
  it.each(COMPOSITION_IDS)('%s : lisible et sans défaut pour chaque variante, thème et niveau', id => {
    const failures = new Set<string>()
    for (const variant of getComposition(id).variants) {
      for (const content of contents(id)) {
        for (const theme of THEMES) {
          for (const mode of MODES) {
            for (const index of [0, 1, 2]) {
              const { slide, problems } = composeSlide(id, variant, content, { theme, index, ...mode }, { id: theme.id })
              const where = `${variant}/${content.items?.length ?? '-'}/${theme.id}/${mode.level}/${mode.ultra}`
              for (const p of problems) failures.add(`${where} : ${p}`)
              for (const issue of reviewSlide(slide, index, mode)) failures.add(`${where} : ${issue.message}`)
              // Le mode Ultra peut être coupé ensuite : la diapositive doit rester lisible.
              for (const issue of reviewSlide(slide, index, { ultra: false, level: 'sobre' })) failures.add(`${where} (ultra coupé) : ${issue.message}`)
              for (const block of slide.blocks) {
                const motion = block.motion!.in!
                const preset = getPreset(motion.preset)
                if (!preset || (!mode.ultra && preset.tier === 'ultra')) failures.add(`${where} : mouvement ${motion.preset}`)
                if (preset?.split && block.type !== 'title' && block.type !== 'text') failures.add(`${where} : ${motion.preset} sur ${block.type}`)
                if ((motion.delay ?? 0) > 2) failures.add(`${where} : entrée trop tardive`)
                if (block.effects && !(mode.ultra && mode.level !== 'sobre')) failures.add(`${where} : effet inattendu`)
              }
              const transition = slide.transition && getSlideTransition(slide.transition.preset)
              if (index === 0 ? transition : !transition || (!mode.ultra && transition.tier === 'ultra')) failures.add(`${where} : transition`)
            }
          }
        }
      }
    }
    expect([...failures].slice(0, 12)).toEqual([])
  }, 30_000)

  it('refuse un texte trop long en disant de combien le raccourcir', () => {
    const { problems } = composeSlide('hero', 'gauche', { title: 'Un titre interminable '.repeat(20) },
      { theme: THEMES[0], index: 0, level: 'sobre', ultra: false }, { id: 'minuit' })
    expect(problems[0]).toMatch(/`title` est trop long \(\d+ caractères\) : environ \d+ au plus/)
  })

  it('alterne les variantes à chaque réutilisation', () => {
    const used = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, blocks: [], composition: 'cards' }))
    expect([0, 1, 2, 3].map(n => pickVariant('cards', used(n)))).toEqual(['trait', 'numeros', 'bandeau', 'trait'])
  })
})
