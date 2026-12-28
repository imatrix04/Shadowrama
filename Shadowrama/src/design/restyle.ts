import type { BlockData, BlockEffects, Slide } from '../types'
import { contrastRatio, ensureContrast, inkOn, parseColor, withAlpha } from './contrast'
import { backdropColors, isTextual, requiredContrast, textStyle } from './review'
import type { TextualBlock } from './review'
import { fitFontSize } from './textMetrics'
import type { Theme } from './themes'

type ColorKey = keyof Theme['colors']

/** Au-delà de cette surface (px²), une forme sans thème connu est traitée comme une carte, pas comme un accent. */
const CARD_AREA = 40_000

const TEXT_KEYS: ColorKey[] = ['text', 'muted', 'accent', 'accent2']
const FILL_KEYS: ColorKey[] = ['surface', 'accent', 'accent2', 'bg', 'text', 'muted']

const sameRgb = (a: string, b: string) => {
  const [x, y] = [parseColor(a), parseColor(b)]
  return !!x && !!y && x.r === y.r && x.g === y.g && x.b === y.b
}

/** Couleur équivalente dans la nouvelle palette, transparence comprise. Undefined si elle n'en venait pas. */
function translate(color: string | undefined, keys: ColorKey[], from: Theme | undefined, to: Theme): string | undefined {
  const parsed = parseColor(color)
  if (!color || !parsed || !from || parsed.a === 0) return undefined
  const key = keys.find(k => sameRgb(color, from.colors[k]))
  if (!key) return undefined
  return parsed.a < 1 ? withAlpha(to.colors[key], Math.round(parsed.a * 100) / 100) : to.colors[key]
}

function restyleEffects(effects: BlockEffects | undefined, from: Theme | undefined, to: Theme): BlockEffects | undefined {
  if (!effects) return effects
  const pick = (color: string, fallback: string) => translate(color, FILL_KEYS, from, to) ?? fallback
  const { accent, accent2, text, surface } = to.colors
  return {
    ...effects,
    ...(effects.gradient && { gradient: { ...effects.gradient, from: pick(effects.gradient.from, text), to: pick(effects.gradient.to, accent) } }),
    ...(effects.glow && { glow: { ...effects.glow, color: pick(effects.glow.color, withAlpha(accent, 0.55)) } }),
    ...(effects.glass && {
      glass: { ...effects.glass, tint: pick(effects.glass.tint, surface), ...(effects.glass.tint2 && { tint2: pick(effects.glass.tint2, accent2) }) },
    }),
  }
}

function restyleBlock(block: BlockData, from: Theme | undefined, to: Theme): BlockData {
  const c = to.colors
  const effects = restyleEffects(block.effects, from, to)
  const base = effects ? { effects } : {}
  switch (block.type) {
    case 'text':
    case 'title':
      return {
        ...block, ...base,
        color: translate(block.color, TEXT_KEYS, from, to) ?? c.text,
        fontFamily: block.type === 'title' ? to.fonts.title : to.fonts.body,
        ...(block.type === 'title' && { fontWeight: to.boldTitles ? 'bold' : 'normal' }),
      }
    case 'shape': {
      const card = block.width * block.height >= CARD_AREA
      const empty = parseColor(block.backgroundColor)?.a === 0
      const wasCard = from && sameRgb(block.backgroundColor, from.colors.surface)
      return {
        ...block, ...base,
        backgroundColor: empty ? block.backgroundColor : translate(block.backgroundColor, FILL_KEYS, from, to) ?? (card ? c.surface : c.accent),
        ...(block.borderWidth && { borderColor: translate(block.borderColor, FILL_KEYS, from, to) ?? c.accent }),
        ...(wasCard && block.borderRadius === from.radius && { borderRadius: to.radius }),
      }
    }
    case 'icon':
      return { ...block, ...base, color: translate(block.color, FILL_KEYS, from, to) ?? c.accent }
    case 'chart':
      return {
        ...block, ...base,
        // Choisir un thème, c'est aussi choisir le style de ses graphiques. « Aucun » laisse un graphique classique tel quel.
        ...((block.look ?? 'classic') === 'classic' && to.id !== 'aucun' && { look: 'theme' as const, showGrid: false }),
        textColor: c.text, accentColor: c.accent, fontFamily: to.fonts.body,
        data: block.data.map(d => ({ ...d, ...(d.color && { color: translate(d.color, ['accent', 'accent2'], from, to) ?? d.color }) })),
        // Un fond plein choisi pour l'ancienne palette ne conviendrait plus aux textes.
        ...(block.backgroundColor && parseColor(block.backgroundColor)?.a !== 0 && { backgroundColor: c.surface }),
      }
    case 'table':
      return {
        ...block, ...base, textColor: c.text, fontFamily: to.fonts.body,
        headerColor: c.accent, headerTextColor: inkOn(c.accent), backgroundColor: c.surface,
        stripeColor: withAlpha(c.accent, 0.1), borderColor: withAlpha(c.text, 0.2),
      }
    default:
      return { ...block, ...base }
  }
}

/**
 * Applique la palette et les polices d'un thème aux blocs d'une diapositive.
 * Si elle avait déjà un thème, chaque couleur est remplacée par son équivalent ;
 * sinon on répartit selon le rôle (texte, carte, accent). Positions, contenus et
 * mouvements ne changent pas ; une taille de texte ne bouge que si la nouvelle
 * police ne tient plus dans le bloc.
 *
 * `slide` doit déjà porter le nouveau fond : les contrastes sont vérifiés dessus.
 */
export function restyleSlide(slide: Slide, from: Theme | undefined, to: Theme, ultra: boolean): Slide {
  const blocks = slide.blocks.map(b => restyleBlock(b, from, to))

  // Des textes de même rang (même type, même taille) gardent une taille commune.
  const sizes = new Map<string, number>()
  const rank = (b: TextualBlock) => `${b.type}-${b.fontSize}`
  for (const b of blocks) {
    if (!isTextual(b) || !b.fontSize) continue
    const fit = fitFontSize(b.content, { width: b.width, height: b.height, max: b.fontSize, min: 14 }, textStyle(b))
    if (fit !== null) sizes.set(rank(b), Math.min(fit, sizes.get(rank(b)) ?? fit))
  }
  const next: Slide = {
    ...slide,
    blocks: blocks.map(b => (isTextual(b) && b.fontSize ? { ...b, fontSize: sizes.get(rank(b)) ?? b.fontSize } : b)),
  }

  // Dernier passage : aucun texte ne doit être devenu illisible sur ce qui le porte.
  return {
    ...next,
    blocks: next.blocks.map(b => {
      if (!isTextual(b)) return b
      const behind = backdropColors(next, b, ultra)
      if (!behind || !b.color) return b
      const wanted = requiredContrast(b)
      if (behind.every(bg => contrastRatio(b.color!, bg) >= wanted)) return b
      return { ...b, color: ensureContrast(b.color, behind, wanted) }
    }),
  }
}
