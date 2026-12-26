import { expect, it } from 'vitest'
import { composeSlide } from '../design/compositions'
import { reviewSlide } from '../design/review'
import { THEMES } from '../design/themes'
import { planExport } from '../utils/pptx/export/plan'
import { parseManifestSlides } from '../utils/fileManager'
import { DOODLES, ICONS, iconArt, isIconId } from './iconArt'
import type { Slide } from '../types'

it('chaque icône a un identifiant unique et un dessin', () => {
  expect(new Set(ICONS.map(i => i.id)).size).toBe(ICONS.length)
  for (const { id } of ICONS) {
    expect(isIconId(id)).toBe(true)
    const { paths } = iconArt(id, 200, 20)
    expect(paths.length, id).toBeGreaterThan(0)
    for (const d of paths) expect(d, id).toMatch(/^[Mm][^N]*$/)
  }
})

it('un trait épouse le bloc, même minuscule', () => {
  for (const { id } of DOODLES) {
    expect(iconArt(id, 300, 24).viewBox).toEqual([300, 24])
    expect(iconArt(id, 1, 1).paths.join(), id).not.toMatch(/NaN|Infinity/)
  }
})

const slide = (icon: string): Slide => ({ id: 1, blocks: [{ id: 1, type: 'icon', icon, x: 10, y: 10, width: 50, height: 50 }] })

it('s’ouvre depuis un fichier et s’exporte en image', () => {
  const [opened] = parseManifestSlides(JSON.stringify({ version: 2, slides: [slide('inconnue-plus-tard')] }))
  expect(opened.blocks).toHaveLength(1)
  expect(iconArt('inconnue-plus-tard', 50, 50)).toEqual(iconArt('etoile', 50, 50))
  expect(planExport([slide('coeur')], true).slides[0].blocks[0].plan.kind).toBe('raster')
})

it('les modèles posent icônes, compteurs et filets sans erreur de contrôle', () => {
  const items = ['idee', 'cible', 'coeur'].map(icon => ({ title: 'Un titre', text: 'Une phrase', icon }))
  for (const theme of THEMES) {
    const build = (id: 'cards' | 'list' | 'steps' | 'big_number', level: 'dynamique' | 'spectaculaire', ultra: boolean) =>
      composeSlide(id, id === 'cards' ? 'trait' : id === 'list' ? 'pastilles' : id === 'steps' ? 'chemin' : 'centre',
        id === 'big_number' ? { value: '1 250', label: 'clients' } : { title: 'Titre', items }, { theme, level, ultra, index: 1 }, { id: theme.id }).slide
    for (const id of ['cards', 'list', 'steps'] as const) {
      const s = build(id, 'spectaculaire', true)
      expect(s.blocks.filter(b => b.type === 'icon' && b.motion?.in?.preset === 'draw')).toHaveLength(3)
      expect(reviewSlide(s, 0, { ultra: true, level: 'spectaculaire' }).filter(i => i.severity === 'erreur'), `${theme.id} ${id}`).toEqual([])
    }
    expect(build('big_number', 'spectaculaire', true).blocks.some(b => b.motion?.in?.preset === 'count-up')).toBe(true)
    expect(build('big_number', 'dynamique', false).blocks.some(b => b.motion?.in?.preset === 'count-up' || b.type === 'icon')).toBe(false)
  }
})
