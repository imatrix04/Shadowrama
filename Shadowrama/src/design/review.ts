import type { DesignLevel } from '../ai/designLevel'
import type { BlockData, Slide, TextBlockData, TitleBlockData } from '../types'
import { blend, contrastRatio, parseColor } from './contrast'
import { getLiving } from '../ultra/livingBackground'
import { fitFontSize, measureText } from './textMetrics'
import type { TextStyle } from './textMetrics'

/**
 * Contrôle qualité d'un diaporama, sans navigateur : débordements, textes qui
 * ne tiennent pas, chevauchements, contrastes, mouvements manquants et
 * répétitions. Les tailles de texte sont estimées (voir textMetrics.ts) ; un
 * point « erreur » est à corriger, un point « avis » est à apprécier.
 */
export interface Issue {
  /** Numéro de la diapositive, à partir de 1. */
  slide: number
  /** Id des blocs concernés. */
  blocks?: number[]
  severity: 'erreur' | 'avis'
  message: string
}

export interface ReviewContext { ultra: boolean; level: DesignLevel }

export type TextualBlock = TextBlockData | TitleBlockData
interface Rect { x: number; y: number; width: number; height: number }

const SLIDE: Rect = { x: 0, y: 0, width: 960, height: 540 }
const CONTENT_BLOCKS = new Set<string>(['image', 'video', 'carousel', 'webview', 'chart', 'table'])
const OPAQUE_MEDIA = new Set<string>(['image', 'video', 'carousel', 'webview'])
/** Une taille de texte plus petite ne se lit pas une fois projetée. */
const MIN_FONT = 14
const MAX_WORDS = 90
const MAX_HEAVY = 8

export const isTextual = (b: BlockData): b is TextualBlock => b.type === 'text' || b.type === 'title'
const fontSizeOf = (b: TextualBlock) => b.fontSize ?? (b.type === 'title' ? 40 : 18)

export const textStyle = (b: TextualBlock): TextStyle => ({
  fontFamily: b.fontFamily,
  bold: b.fontWeight === 'bold',
  lineHeight: b.lineHeight, letterSpacing: b.letterSpacing,
})

/** Place réellement prise par le texte dans son bloc. */
export function textRect(b: TextualBlock): Rect {
  const m = measureText(b.content, fontSizeOf(b), b.width, textStyle(b))
  const width = Math.min(b.width, m.width + 12)
  const free = b.width - width
  // Sans alignement choisi, le bloc centre son texte (voir createTextualBlock).
  const x = b.x + (b.textAlign === 'left' ? 0 : b.textAlign === 'right' ? free : free / 2)
  const spare = b.height - m.height
  const y = b.y + (b.verticalAlign === 'middle' ? spare / 2 : b.verticalAlign === 'bottom' ? spare : 0)
  return { x, y, width, height: m.height }
}

function overlap(a: Rect, b: Rect): { width: number; height: number; area: number } {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return { width, height, area: width > 0 && height > 0 ? width * height : 0 }
}

/** Ordre de dessin : zIndex, puis ordre de création (comme PresentationMode). */
const paintOrder = (blocks: BlockData[]) =>
  blocks.map((b, i) => ({ b, i })).sort((p, q) => (p.b.zIndex ?? 0) - (q.b.zIndex ?? 0) || p.i - q.i).map(p => p.b)

/** Couleurs possibles du fond ; null si c'est une image sans voile suffisant. */
function slideColors(slide: Slide, ultra: boolean): string[] | null {
  const colors = plainColors(slide, ultra)
  const living = ultra ? slide.background?.living : undefined
  if (!colors || !living) return colors
  // Le décor bouge : un texte peut avoir derrière lui le fond nu comme sa couleur la plus dense.
  const share = getLiving(living.kind).peak * living.opacity
  const tints = living.colors.map(parseColor).filter(c => !!c)
  return colors.flatMap(under => [under, ...tints.map(c => blend(c, under, share))])
}

function plainColors(slide: Slide, ultra: boolean): string[] | null {
  const bg = slide.background
  // Fond par défaut du canvas : son thème n'est pas connu ici, on ne juge pas.
  if (!bg) return null
  let colors: string[]
  if (bg.type === 'color' || !ultra) {
    if (!bg.color) return null
    return opaque([bg.color])
  }
  if (bg.type === 'gradient' && bg.gradient) {
    const ends = opaque([bg.gradient.from, bg.gradient.to])
    if (!ends) return null
    colors = ends
  } else {
    if (!bg.overlay || bg.overlay.opacity < 0.55) return null
    colors = ['#808080']
  }
  const overlay = bg.overlay && parseColor(bg.overlay.color)
  return overlay ? colors.map(c => blend(overlay, c, bg.overlay!.opacity)) : colors
}

function opaque(colors: string[]): string[] | null {
  const parsed = colors.map(parseColor)
  return parsed.some(c => !c) ? null : parsed.map(c => blend(c!, '#ffffff'))
}

/**
 * Couleurs qui peuvent se trouver derrière un texte : le fond de la diapositive,
 * recouvert par les formes dessinées avant lui. Null quand on ne peut pas savoir.
 */
export function backdropColors(slide: Slide, block: TextualBlock, ultra: boolean): string[] | null {
  const target = textRect(block)
  const area = Math.max(1, target.width * target.height)
  let colors = slideColors(slide, ultra)
  for (const b of paintOrder(slide.blocks)) {
    if (b.id === block.id) break
    const share = overlap(target, b).area / area
    if (share < 0.25) continue
    if (OPAQUE_MEDIA.has(b.type)) {
      if ('src' in b && !b.src) continue
      colors = null
      continue
    }
    if (b.type !== 'shape') continue
    const gradient = ultra ? b.effects?.gradient : undefined
    const fills = (gradient ? [gradient.from, gradient.to] : [b.backgroundColor]).map(parseColor)
    if (fills.some(f => !f)) { colors = null; continue }
    const opacity = b.opacity ?? 1
    const solid = fills.every(f => f!.a * opacity >= 0.98)
    if (!colors && !(solid && share > 0.9)) continue
    const under = solid && share > 0.9 ? ['#ffffff'] : colors!
    const over = under.flatMap(c => fills.map(f => blend(f!, c, opacity)))
    colors = share > 0.9 ? over : [...colors!, ...over]
  }
  return colors
}

/** Contraste exigé : un grand texte reste lisible avec moins. */
export const requiredContrast = (b: TextualBlock) =>
  fontSizeOf(b) >= 24 || (fontSizeOf(b) >= 19 && textStyle(b).bold) ? 3 : 4.5

const quote = (text: string) => `« ${text.replace(/\s+/g, ' ').slice(0, 30)}${text.length > 30 ? '…' : ''} »`

export function reviewSlide(slide: Slide, index: number, ctx: ReviewContext): Issue[] {
  const issues: Issue[] = []
  const add = (severity: Issue['severity'], message: string, ...blocks: BlockData[]) =>
    issues.push({ slide: index + 1, ...(blocks.length > 0 && { blocks: blocks.map(b => b.id) }), severity, message })

  const ordered = paintOrder(slide.blocks)
  if (ordered.length === 0) {
    add('avis', 'Diapositive vide.')
    return issues
  }
  const texts = ordered.filter(isTextual).filter(b => b.content.trim())

  for (const b of ordered) {
    // Une forme de décor peut sortir du cadre volontairement ; un contenu, non.
    if (b.type === 'shape' || b.rotation) continue
    const out = Math.max(-b.x, -b.y, b.x + b.width - SLIDE.width, b.y + b.height - SLIDE.height)
    if (out > 1) add('erreur', `Le bloc ${b.type} dépasse de la diapositive de ${Math.round(out)} px.`, b)
    if (OPAQUE_MEDIA.has(b.type) && (('src' in b && !b.src) || (b.type === 'carousel' && b.items.length === 0))) {
      add('avis', `Emplacement ${b.type} vide : place une pièce jointe ou signale-le à l'utilisateur.`, b)
    }
  }

  for (const b of texts) {
    const size = fontSizeOf(b)
    const m = measureText(b.content, size, b.width, textStyle(b))
    if (m.brokenWord || m.height > b.height + 4) {
      const fit = fitFontSize(b.content, { width: b.width, height: b.height, max: size, min: MIN_FONT }, textStyle(b))
      add('erreur', `Le texte ${quote(b.content)} ne tient pas dans son bloc (${b.width}×${b.height}) à ${size} px : `
        + (fit ? `passe à ${fit} px ou agrandis le bloc.` : 'raccourcis-le ou agrandis le bloc.'), b)
    }
    if (size < MIN_FONT) add('avis', `Le texte ${quote(b.content)} est trop petit (${size} px) pour être lu projeté.`, b)

    const behind = backdropColors(slide, b, ctx.ultra)
    const gradient = ctx.ultra ? b.effects?.gradient : undefined
    const inks = (gradient ? [gradient.from, gradient.to] : [b.color]).map(parseColor)
    if (behind && inks.every(Boolean)) {
      const worst = Math.min(...behind.flatMap(bg => inks.map(ink => contrastRatio(blend(ink!, bg, b.opacity ?? 1), bg))))
      const wanted = requiredContrast(b)
      if (worst < wanted - 0.05) {
        add('erreur', `Le texte ${quote(b.content)} manque de contraste (${worst.toFixed(1)} pour ${wanted} au moins) : change sa couleur ou ce qui est derrière.`, b)
      }
    } else if (!behind && slide.background?.type === 'image' && ctx.ultra) {
      add('avis', `Le texte ${quote(b.content)} est posé sur une image : ajoute un voile (overlay) d'au moins 0.55.`, b)
    }
  }

  // Chevauchements : entre contenus seulement. Un texte entièrement posé sur une image est un choix.
  const contents = ordered
    .filter(b => !b.rotation && (CONTENT_BLOCKS.has(b.type) || texts.includes(b as TextualBlock)))
    .map(b => ({ b, rect: isTextual(b) ? textRect(b) : (b as Rect) }))
  contents.forEach((p, i) => {
    for (const q of contents.slice(i + 1)) {
      const o = overlap(p.rect, q.rect)
      const smallest = Math.min(p.rect.width * p.rect.height, q.rect.width * q.rect.height)
      if (o.area === 0 || o.width < 6 || o.height < 6 || o.area < smallest * 0.05) continue
      const caption = OPAQUE_MEDIA.has(p.b.type) && isTextual(q.b) && o.area > smallest * 0.98
      if (!caption) add('erreur', `Les blocs ${p.b.type} ${p.b.id} et ${q.b.type} ${q.b.id} se chevauchent.`, p.b, q.b)
    }
  })

  // Une forme pleine dessinée après un texte le cache.
  ordered.forEach((shape, i) => {
    if (shape.type !== 'shape' || (shape.opacity ?? 1) < 0.5 || (parseColor(shape.backgroundColor)?.a ?? 1) < 0.5) return
    for (const b of ordered.slice(0, i)) {
      if (!isTextual(b) || !b.content.trim()) continue
      const rect = textRect(b)
      if (overlap(rect, shape).area > rect.width * rect.height * 0.3) {
        add('erreur', `La forme ${shape.id} cache le texte ${quote(b.content)} : donne au texte un zIndex plus grand.`, shape, b)
      }
    }
  })

  if (ctx.level !== 'sobre') {
    const still = ordered.filter(b => !b.motion?.in && (!b.animation || b.animation.type === 'none'))
    if (still.length > 0) add('avis', `${still.length} bloc(s) sans entrée animée.`, ...still)
    if (index > 0 && !slide.transition) add('avis', 'Pas de transition.')
  }
  if (ctx.ultra) {
    const heavy = ordered.filter(b => b.effects?.glass || b.effects?.shadow || b.effects?.glow || b.effects?.blur)
    if (heavy.length > MAX_HEAVY) add('avis', `${heavy.length} blocs avec ombre, halo, verre ou flou : ${MAX_HEAVY} au plus pour rester fluide.`)
  }
  const words = texts.reduce((n, b) => n + b.content.split(/\s+/).filter(Boolean).length, 0)
  if (words > MAX_WORDS) add('avis', `${words} mots : allège le texte ou répartis-le sur deux diapositives.`)
  return issues
}

/** Mouvement d'entrée du titre, sinon du premier texte. */
const mainEntry = (slide: Slide) =>
  (slide.blocks.find(b => b.type === 'title') ?? slide.blocks.find(isTextual))?.motion?.in?.preset

export function reviewDeck(slides: Slide[], ctx: ReviewContext): Issue[] {
  return slides.flatMap((slide, i) => {
    const issues = reviewSlide(slide, i, ctx)
    const previous = slides[i - 1]
    if (previous) {
      if (slide.composition && slide.composition === previous.composition) {
        issues.push({ slide: i + 1, severity: 'avis', message: `Même composition (${slide.composition}) que la diapositive précédente.` })
      }
      // Les compositions alternent déjà leurs mouvements : on ne juge que le travail à la main.
      const entry = mainEntry(slide)
      if (ctx.level !== 'sobre' && entry && entry === mainEntry(previous) && !(slide.composition && previous.composition)) {
        issues.push({ slide: i + 1, severity: 'avis', message: `Même entrée du titre (${entry}) que la diapositive précédente.` })
      }
    }
    return issues
  })
}

