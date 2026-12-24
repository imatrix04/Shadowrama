import type { DesignLevel } from '../ai/designLevel'
import type { BlockData, Slide, SlideTheme } from '../types'
import { COMPOSITION_IDS, getComposition } from './compositions'
import { restyleSlide } from './restyle'
import { sceneBackground, sceneTransition } from './scene'
import type { Stage } from './scene'
import { neutralTheme, resolveTheme } from './themes'

const isStrong = (slide: Slide, index: number) => {
  const composition = COMPOSITION_IDS.find(id => id === slide.composition)
  return composition ? !!getComposition(composition).strong : index === 0
}

/** Remplace le fond en gardant l'image de l'utilisateur, simplement voilée à la couleur du thème. */
function themedBackground(slide: Slide, stage: Stage): Slide['background'] {
  const old = slide.background
  if (old?.type === 'image' && old.image) {
    const color = stage.theme.colors.bg
    return { ...old, color, overlay: { color, opacity: Math.max(0.6, old.overlay?.opacity ?? 0) } }
  }
  return sceneBackground(stage)
}

/**
 * Applique un thème aux diapositives désignées (index à partir de 0). Commun à
 * la galerie de l'éditeur et à l'outil apply_theme de l'assistant.
 */
export function applyTheme(
  slides: Slide[], ref: SlideTheme, targets: ReadonlySet<number>, { ultra, level }: { ultra: boolean; level: DesignLevel },
): Slide[] {
  const theme = resolveTheme(ref)
  if (!theme) return slides
  return slides.map((slide, index) => {
    if (!targets.has(index)) return slide
    const stage: Stage = { theme, level, ultra, index, strong: isStrong(slide, index) }
    const from = resolveTheme(slide.theme)
    const based: Slide = { ...slide, theme: ref, background: themedBackground(slide, stage) }
    // Une transition choisie à la main reste ; celle de l'ancien thème, ou l'absence de transition, est remplacée.
    const fromTheme = from && slide.transition && Object.values(from.transitions).includes(slide.transition.preset)
    if (slide.blocks.length > 0 && (!slide.transition || fromTheme)) based.transition = sceneTransition(stage)
    return restyleSlide(based, from, theme, ultra)
  })
}

/** Sans police choisie, un bloc suit celle de l'application. */
function defaultFont(block: BlockData): BlockData {
  if (!('fontFamily' in block)) return block
  const next = { ...block }
  delete next.fontFamily
  return next
}

/**
 * Retire le thème des diapositives désignées et les ramène à l'aspect d'origine
 * de l'application. Une diapositive sans thème n'est pas touchée : elle a été
 * faite à la main. Contenus, positions et animations des blocs restent.
 *
 * `slideBg` : couleur du fond par défaut (`--slide-bg`), sur laquelle les textes
 * doivent rester lisibles.
 */
export function removeTheme(
  slides: Slide[], targets: ReadonlySet<number>, { ultra, level, slideBg }: { ultra: boolean; level: DesignLevel; slideBg: string },
): Slide[] {
  const neutral = neutralTheme(slideBg)
  return slides.map((slide, index) => {
    if (!targets.has(index) || !slide.theme) return slide
    const from = resolveTheme(slide.theme)
    const old = slide.background
    const keepsImage = old?.type === 'image' && !!old.image
    // Un fond changé à la main depuis n'appartient plus au thème.
    const ownBackground = !!old && !keepsImage && !!from && old.color !== from.colors.bg
    const background = keepsImage
      ? { ...old, color: slideBg, ...(old.overlay && { overlay: { ...old.overlay, color: slideBg } }) }
      : ownBackground ? old : { type: 'color' as const, color: slideBg }
    const restyled = restyleSlide({ ...slide, background }, from, neutral, ultra)
    const { transition } = slide
    const themed = from && transition && (
      Object.values(from.transitions).includes(transition.preset)
      || transition.preset === sceneTransition({ theme: from, level, ultra, index, strong: isStrong(slide, index) })?.preset
    )
    const next: Slide = { ...restyled, blocks: restyled.blocks.map(defaultFont) }
    delete next.theme
    if (!keepsImage && !ownBackground) delete next.background
    if (themed) delete next.transition
    return next
  })
}
