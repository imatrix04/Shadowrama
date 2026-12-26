import type {
  BlockData, BlockEffects, ChartBlockData, ChartDatum, Slide, SlideTheme,
} from '../types'
import { getBlockConfig } from '../blocks'
import { findNumber } from '../utils/countUp'
import { nextId } from '../utils/ids'
import { getPreset } from '../ultra/presets'
import { inkOn, mixHex, withAlpha } from './contrast'
import { rich, sceneBackground, sceneMotion, sceneTransition } from './scene'
import type { AnimatedText, Role, Stage } from './scene'
import { fitFontSize, maxLength, measureText } from './textMetrics'
import type { FitBox } from './textMetrics'

/**
 * Modèles de diapositives. L'IA choisit un modèle et rédige ; le code place les
 * blocs, ajuste les tailles de texte, garantit les contrastes et règle l'ordre
 * d'apparition.
 *
 * Chaque modèle a une ou plusieurs variantes. Sans variante demandée, on prend
 * la suivante à chaque réutilisation (voir `pickVariant`), pour que deux
 * diapositives du même modèle ne soient pas identiques.
 */
export interface Item { title: string; text?: string; value?: string; /** Pictogramme (voir blocks/iconArt). */ icon?: string }
export interface Side { title: string; points: string[] }

/** Contenu déjà validé (voir ai/tools/design.ts). */
export interface Content {
  title?: string
  subtitle?: string
  kicker?: string
  text?: string
  value?: string
  label?: string
  author?: string
  button?: string
  items?: Item[]
  left?: Side
  right?: Side
  data?: ChartDatum[]
  chartKind?: ChartBlockData['chartKind']
  unit?: string
  cells?: string[][]
  /** Clé média d'une image jointe. */
  image?: string
}
export type ContentKey = keyof Content

interface Box { x: number; y: number; width: number; height: number }

interface TextOptions {
  max: number
  min: number
  color?: string
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'middle' | 'bottom'
  bold?: boolean
  italic?: boolean
  /** Police des titres plutôt que celle du texte courant. */
  heading?: boolean
  lineHeight?: number
  motion?: 'left' | 'right'
  effects?: BlockEffects
  /** Le texte est un chiffre : il se compte à l'écran. */
  count?: boolean
}

interface Part {
  block: Partial<BlockData> & { type: BlockData['type'] }
  role: Role
  /** Rang d'apparition ; les blocs de même rang entrent ensemble. */
  step: number
  motion?: 'left' | 'right'
  text?: AnimatedText
  /** Chiffre à faire défiler jusqu'à sa valeur. */
  count?: boolean
}

const LEFT = 60
const WIDTH = 840
/** Zone de contenu, sous le titre. */
const TOP = 150
const HEIGHT = 340

/** Feuille sur laquelle un modèle dessine : place les blocs et relève les textes trop longs. */
class Sketch {
  readonly parts: Part[] = []
  readonly problems: string[] = []
  readonly c
  readonly stage: Stage

  constructor(stage: Stage) {
    this.stage = stage
    this.c = stage.theme.colors
  }

  private style(o: TextOptions) {
    const { fonts, boldTitles } = this.stage.theme
    return {
      fontFamily: o.heading ? fonts.title : fonts.body,
      bold: o.heading ? boldTitles : !!o.bold,
      lineHeight: o.lineHeight ?? (o.heading ? 1.15 : 1.4),
    }
  }

  private fit(name: string, content: string, box: FitBox, o: TextOptions): number {
    const style = this.style(o)
    const size = fitFontSize(content, box, style)
    if (size !== null) return size
    this.problems.push(`${name} est trop long (${content.length} caractères) : environ ${Math.max(1, maxLength(content, box, style))} au plus ici`)
    return box.min
  }

  height(content: string, width: number, size: number, o: TextOptions): number {
    return measureText(content, size, width, this.style(o)).height
  }

  /** Taille commune à des textes de même rang : celle du plus long. */
  uniform(texts: [name: string, content: string | undefined][], box: Pick<Box, 'width' | 'height'>, o: TextOptions): number {
    return Math.min(o.max, ...texts
      .filter((t): t is [string, string] => !!t[1])
      .map(([name, content]) => this.fit(name, content, { ...box, max: o.max, min: o.min }, o)))
  }

  text(role: Role, step: number, name: string, content: string | undefined, box: Box, o: TextOptions): void {
    if (!content) return
    const fontSize = this.fit(name, content, { ...box, max: o.max, min: o.min }, o)
    const style = this.style(o)
    this.parts.push({
      role, step, motion: o.motion, count: o.count,
      text: { content, fontSize, width: box.width, fontFamily: style.fontFamily, bold: style.bold },
      block: {
        type: o.heading ? 'title' : 'text', ...box, content, fontSize,
        fontFamily: style.fontFamily, fontWeight: style.bold ? 'bold' : 'normal',
        ...(o.italic && { fontStyle: 'italic' }),
        lineHeight: style.lineHeight,
        color: o.color ?? this.c.text,
        textAlign: o.align ?? 'left', verticalAlign: o.valign ?? 'top',
        ...(o.effects && { effects: o.effects }),
      } as Part['block'],
    })
  }

  shape(role: Role, step: number, box: Box, fill: string, extra: Partial<Extract<BlockData, { type: 'shape' }>> = {}, motion?: 'left' | 'right'): void {
    this.parts.push({
      role, step, motion,
      block: { type: 'shape', shape: 'rectangle', ...box, backgroundColor: fill, borderRadius: 0, ...extra } as Part['block'],
    })
  }

  icon(step: number, icon: string, box: Box, color: string): void {
    // Un pictogramme reste carré, centré dans l'emplacement prévu.
    const size = Math.min(box.width, box.height)
    this.parts.push({
      role: 'item', step,
      block: { type: 'icon', icon, x: box.x + (box.width - size) / 2, y: box.y + (box.height - size) / 2, width: size, height: size, color } as Part['block'],
    })
  }

  /** Filet sous un grand titre : tracé à la main en mode spectaculaire, simple barre sinon. */
  rule(step: number, box: Box, color: string): void {
    if (!rich(this.stage) || this.stage.level !== 'spectaculaire') {
      this.shape('decor', step, box, color, { borderRadius: 3 })
      return
    }
    const icon = this.stage.theme.doodle ?? 'trait-souligne'
    const height = icon === 'trait-souligne' ? 18 : 22
    this.parts.push({
      role: 'decor', step,
      block: { type: 'icon', icon, x: box.x - 20, y: box.y - 6, width: box.width + 40, height, color } as Part['block'],
    })
  }

  add(role: Role, step: number, block: Part['block']): void {
    this.parts.push({ role, step, block })
  }

  /** Carte : verre dépoli, ombre ou simple aplat selon le niveau. */
  card(step: number, box: Box, opts: { motion?: 'left' | 'right'; outline?: string } = {}): void {
    const { theme, level } = this.stage
    const glass = rich(this.stage) && level === 'spectaculaire' && theme.dark
    const effects: BlockEffects | undefined = glass
      ? { glass: { blur: 14, tint: this.c.surface, opacity: 0.1, radius: theme.radius, reactive: false, border: 0.22 } }
      : rich(this.stage)
        ? { shadow: { x: 0, y: 8, blur: 20, color: theme.dark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(30, 30, 60, 0.16)' } }
        : undefined
    this.shape('item', step, box, glass ? withAlpha(this.c.surface, 0.72) : this.c.surface, {
      borderRadius: theme.radius,
      ...(opts.outline
        ? { borderWidth: 2, borderColor: opts.outline }
        // Sans ombre, une carte claire se perdrait sur un fond clair.
        : !effects && !theme.dark && { borderWidth: 1, borderColor: withAlpha(this.c.text, 0.18) }),
      ...(effects && { effects }),
    }, opts.motion)
  }

  /** Titre courant, toujours à la même place, avec son trait d'accent. */
  header(content: Content): void {
    this.shape('decor', 0, { x: LEFT + 6, y: 40, width: 56, height: 5 }, this.c.accent, { borderRadius: 3 })
    this.text('title', 1, '`title`', content.title, { x: LEFT, y: 52, width: WIDTH, height: 82 }, {
      heading: true, max: 42, min: 26, valign: 'middle',
    })
  }

  /** Grand titre : dégradé en mode spectaculaire. */
  heroEffects(): BlockEffects | undefined {
    const { theme, level, ultra } = this.stage
    if (!ultra || level !== 'spectaculaire') return undefined
    return { gradient: { from: theme.colors.text, to: theme.colors.accent, angle: 100 } }
  }

  /** Élément à retenir : halo, sur fond sombre seulement. */
  glow(): BlockEffects | undefined {
    const { theme, level, ultra } = this.stage
    if (!ultra || level !== 'spectaculaire' || !theme.dark) return undefined
    return { glow: { blur: 18, color: withAlpha(theme.colors.accent, 0.55) } }
  }

  float(): BlockEffects | undefined {
    const { level, ultra } = this.stage
    return ultra && level === 'spectaculaire' ? { float: { amplitude: 10, duration: 6 } } : undefined
  }
}

interface Composition {
  /** Quand l'utiliser et ce qu'elle attend : lu par l'IA. */
  use: string
  required: ContentKey[]
  optional?: ContentKey[]
  /** Nombre d'éléments accepté dans `items`. */
  items?: [min: number, max: number]
  /** Moment fort : fond, transition et mouvements plus marqués. */
  strong?: boolean
  variants: string[]
  draw: (s: Sketch, content: Content, variant: string) => void
}

const spread = (count: number, gap: number, total = WIDTH) => (total - gap * (count - 1)) / count
const named = (items: Item[], key: 'title' | 'text' | 'value') =>
  items.map((it, i): [string, string | undefined] => [`\`items[${i}].${key}\``, it[key]])

/** Liste à puces d'un côté de comparaison, un bloc par point. */
function drawSide(s: Sketch, name: 'left' | 'right', side: Side, box: Box, step: number, accent: string, outline?: string) {
  const motion = name
  s.card(step, box, { motion, outline })
  s.shape('item', step, { x: box.x + 24, y: box.y + 22, width: 44, height: 5 }, accent, { borderRadius: 3 }, motion)
  s.text('item', step, `\`${name}.title\``, side.title, { x: box.x + 18, y: box.y + 32, width: box.width - 36, height: 46 },
    { heading: true, max: 28, min: 18, valign: 'middle', color: accent, motion })
  const top = box.y + 86
  const row = Math.min(64, (box.height - 100) / side.points.length)
  const options: TextOptions = { max: 20, min: 14, valign: 'middle', lineHeight: 1.25 }
  const size = s.uniform(side.points.map((p, i) => [`\`${name}.points[${i}]\``, p]), { width: box.width - 66, height: row - 4 }, options)
  side.points.forEach((point, i) => {
    const y = top + i * row
    s.shape('item', step + 1, { x: box.x + 26, y: y + row / 2 - 6, width: 8, height: 8 }, accent, { shape: 'circle' }, motion)
    s.text('item', step + 1, `\`${name}.points[${i}]\``, point, { x: box.x + 42, y, width: box.width - 60, height: row - 4 }, { ...options, max: size, min: Math.min(size, 14), motion })
  })
}

export const COMPOSITIONS = {
  hero: {
    use: 'Ouverture du diaporama : titre, sous-titre, surtitre. Image jointe possible en fond (mode Ultra).',
    required: ['title'], optional: ['subtitle', 'kicker', 'image'], strong: true,
    variants: ['gauche', 'centre', 'cadre'],
    draw(s, c, variant) {
      const { accent, accent2, muted } = s.c
      if (variant === 'gauche') {
        s.shape('decor', 0, { x: 690, y: 90, width: 210, height: 210 }, accent, { shape: 'circle', opacity: 0.16, effects: s.float() })
        s.shape('decor', 0, { x: 800, y: 300, width: 100, height: 100 }, accent2, { shape: 'circle', opacity: 0.2, effects: s.float() })
        s.text('item', 1, '`kicker`', c.kicker, { x: LEFT, y: 92, width: 620, height: 36 }, { max: 20, min: 14, bold: true, color: accent, valign: 'middle' })
        s.text('hero', 2, '`title`', c.title, { x: LEFT, y: 134, width: 720, height: 210 }, { heading: true, max: 84, min: 38, valign: 'middle', lineHeight: 1.08, effects: s.heroEffects() })
        s.rule(3, { x: LEFT + 26, y: 358, width: 110, height: 6 }, accent)
        s.text('item', 3, '`subtitle`', c.subtitle, { x: LEFT, y: 380, width: 680, height: 84 }, { max: 26, min: 18, color: muted })
        return
      }
      if (variant === 'cadre') {
        s.shape('decor', 0, { x: 40, y: 40, width: 880, height: 460 }, 'transparent', { borderWidth: 2, borderColor: accent, borderRadius: s.stage.theme.radius })
      }
      s.text('item', 1, '`kicker`', c.kicker, { x: 130, y: 86, width: 700, height: 36 }, { max: 20, min: 14, bold: true, color: accent, align: 'center', valign: 'middle' })
      s.text('hero', 2, '`title`', c.title, { x: 80, y: 130, width: 800, height: 206 }, { heading: true, max: 80, min: 38, align: 'center', valign: 'middle', lineHeight: 1.08, effects: s.heroEffects() })
      s.rule(3, { x: 420, y: 348, width: 120, height: 5 }, accent)
      s.text('item', 3, '`subtitle`', c.subtitle, { x: 130, y: 372, width: 700, height: 84 }, { max: 25, min: 18, color: muted, align: 'center' })
    },
  },

  agenda: {
    use: 'Sommaire : 3 à 8 parties (`items[].title`, texte court facultatif).',
    required: ['title', 'items'], items: [3, 8], variants: ['numeros'],
    draw(s, c) {
      s.header(c)
      const items = c.items!
      const columns = items.length > 4 ? 2 : 1
      const rows = Math.ceil(items.length / columns)
      const w = spread(columns, 40)
      const row = HEIGHT / rows
      const inner = w - 84
      const hasText = items.some(i => i.text)
      const title = { max: 26, min: 16, bold: true, valign: hasText ? 'bottom' as const : 'middle' as const, lineHeight: 1.2 }
      const titleH = hasText ? row * 0.5 : row - 8
      const size = s.uniform(named(items, 'title'), { width: inner, height: titleH }, title)
      const text = { max: 17, min: 14, lineHeight: 1.2, color: s.c.muted }
      const textSize = s.uniform(named(items, 'text'), { width: inner, height: row * 0.42 }, text)
      items.forEach((item, i) => {
        const x = LEFT + Math.floor(i / rows) * (w + 40)
        const y = TOP + (i % rows) * row
        s.text('item', 2 + i, 'numéro', String(i + 1).padStart(2, '0'), { x, y, width: 76, height: row - 8 }, { heading: true, max: 40, min: 20, color: s.c.accent, valign: 'middle' })
        s.text('item', 2 + i, `\`items[${i}].title\``, item.title, { x: x + 80, y, width: inner, height: titleH }, { ...title, max: size })
        s.text('item', 2 + i, `\`items[${i}].text\``, item.text, { x: x + 80, y: y + titleH, width: inner, height: row * 0.42 }, { ...text, max: textSize })
      })
    },
  },

  section: {
    use: 'Intertitre qui ouvre une partie ; `value` = son numéro (« 02 »).',
    required: ['title'], optional: ['value', 'subtitle', 'image'], strong: true, variants: ['numero', 'bande'],
    draw(s, c, variant) {
      const number = variant === 'numero' && c.value
      if (number) {
        s.text('hero', 1, '`value`', c.value, { x: LEFT, y: 140, width: 270, height: 240 }, { heading: true, max: 170, min: 60, align: 'center', valign: 'middle', color: s.c.accent, effects: s.glow() })
        s.shape('decor', 0, { x: 348, y: 160, width: 4, height: 200 }, s.c.accent2, { borderRadius: 2 })
      } else {
        s.shape('decor', 0, { x: LEFT, y: 150, width: 12, height: 230 }, s.c.accent, { borderRadius: 6 })
        s.text('item', 1, '`value`', c.value, { x: 100, y: 110, width: 300, height: 44 }, { heading: true, max: 28, min: 18, color: s.c.accent, valign: 'middle' })
      }
      const x = number ? 376 : 100
      const width = 900 - x
      s.text('title', 2, '`title`', c.title, { x, y: 156, width, height: 140 }, { heading: true, max: 64, min: 32, valign: 'bottom', lineHeight: 1.1 })
      s.text('item', 3, '`subtitle`', c.subtitle, { x, y: 304, width, height: 84 }, { max: 24, min: 16, color: s.c.muted })
    },
  },

  big_number: {
    use: "Un seul chiffre à retenir : `value` (« 87 % »), `label` qui l'explique, `title` facultatif.",
    required: ['value', 'label'], optional: ['title'], strong: true, variants: ['centre', 'gauche'],
    draw(s, c, variant) {
      const { accent, accent2, muted } = s.c
      if (variant === 'gauche') {
        s.text('title', 1, '`title`', c.title, { x: LEFT, y: 48, width: WIDTH, height: 56 }, { max: 24, min: 16, bold: true, color: muted, valign: 'middle' })
        s.text('hero', 2, '`value`', c.value, { x: 50, y: 140, width: 500, height: 260 }, { heading: true, max: 190, min: 64, align: 'center', valign: 'middle', color: accent, lineHeight: 1, count: true, effects: s.glow() })
        s.shape('decor', 0, { x: 572, y: 170, width: 5, height: 200 }, accent2, { borderRadius: 3 })
        s.text('item', 3, '`label`', c.label, { x: 600, y: 140, width: 300, height: 260 }, { max: 30, min: 18, valign: 'middle' })
        return
      }
      s.text('title', 1, '`title`', c.title, { x: 100, y: 54, width: 760, height: 56 }, { max: 24, min: 16, bold: true, color: muted, align: 'center', valign: 'middle' })
      s.text('hero', 2, '`value`', c.value, { x: 80, y: 118, width: 800, height: 220 }, { heading: true, max: 190, min: 64, align: 'center', valign: 'middle', color: accent, lineHeight: 1, count: true, effects: s.glow() })
      s.rule(3, { x: 420, y: 346, width: 120, height: 5 }, accent2)
      s.text('item', 3, '`label`', c.label, { x: 130, y: 370, width: 700, height: 100 }, { max: 28, min: 18, align: 'center' })
    },
  },

  statement: {
    use: 'Une phrase forte, seule (`text`, 15 mots au plus) ; surtitre facultatif (`kicker`).',
    required: ['text'], optional: ['kicker'], strong: true, variants: ['gauche', 'centre'],
    draw(s, c, variant) {
      const center = variant === 'centre'
      const align = center ? 'center' : 'left'
      const box = center ? { x: 90, width: 780 } : { x: 100, width: 780 }
      if (center) s.shape('decor', 0, { x: 450, y: 96, width: 60, height: 6 }, s.c.accent, { borderRadius: 3 })
      else s.shape('decor', 0, { x: LEFT, y: 130, width: 10, height: 290 }, s.c.accent, { borderRadius: 5 })
      s.text('item', 1, '`kicker`', c.kicker, { ...box, y: center ? 110 : 88, height: 36 }, { max: 20, min: 14, bold: true, color: s.c.accent, align, valign: 'middle' })
      s.text('hero', 2, '`text`', c.text, { ...box, y: 150, height: 250 }, { heading: true, max: 60, min: 28, align, valign: 'middle', lineHeight: 1.15 })
    },
  },

  quote: {
    use: "Citation réelle (`text`) et son auteur (`author`). N'invente jamais une citation.",
    required: ['text', 'author'], variants: ['centre', 'gauche'],
    draw(s, c, variant) {
      const center = variant === 'centre'
      const align = center ? 'center' : 'left'
      const x = center ? 110 : 190
      const width = center ? 740 : 700
      s.text('decor', 0, 'guillemet', '“', { x: center ? 400 : 50, y: 50, width: center ? 160 : 130, height: 130 }, { heading: true, max: 118, min: 60, align: 'center', color: s.c.accent, lineHeight: 1 })
      s.text('title', 1, '`text`', c.text, { x, y: center ? 170 : 110, width, height: center ? 220 : 270 }, { heading: true, max: 42, min: 22, align, valign: 'middle', lineHeight: 1.25 })
      s.shape('decor', 2, { x: center ? 450 : x + 6, y: 402, width: 60, height: 4 }, s.c.accent2, { borderRadius: 2 })
      s.text('item', 2, '`author`', c.author, { x, y: 414, width, height: 60 }, { max: 22, min: 16, align, color: s.c.muted })
    },
  },

  cards: {
    use: '2 à 6 idées de même rang : `items` avec `title` et `text` court (12 mots) ; `value` = mot ou chiffre mis en avant, ou `icon`.',
    required: ['title', 'items'], items: [2, 6], variants: ['trait', 'numeros', 'bandeau'],
    draw(s, c, variant) {
      s.header(c)
      const items = c.items!
      const columns = items.length === 4 ? 2 : Math.min(3, items.length)
      const rows = Math.ceil(items.length / columns)
      const gap = 24
      const w = spread(columns, gap)
      let h = spread(rows, gap, HEIGHT)
      const compact = rows > 1
      const tops = items.map((it, i) => it.value ?? (variant === 'numeros' ? String(i + 1) : undefined))
      const hasTop = tops.some(Boolean) || items.some(it => it.icon)
      const band = variant === 'bandeau' ? 10 : 0
      const y0 = band + (compact ? 10 : 22)
      const inner = w - 36
      // Une carte basse porte son repère à gauche du texte, une carte haute au-dessus.
      const side = compact && hasTop ? 84 : 0
      const topH = hasTop && !compact ? 74 : 0
      const titleH = compact ? 44 : 62
      let textH = h - y0 - topH - titleH - 12
      const topO: TextOptions = { heading: true, max: compact ? 34 : 50, min: 14, color: s.c.accent, valign: 'middle' }
      const titleO: TextOptions = { max: compact ? 20 : 27, min: 15, bold: true, valign: 'middle', lineHeight: 1.15 }
      const textO: TextOptions = { max: compact ? 19 : 22, min: 14, color: s.c.muted, lineHeight: 1.3 }
      const topBox = { width: side || inner, height: compact ? h - y0 - 12 : topH }
      const topSize = s.uniform(tops.map((t, i) => [`\`items[${i}].value\``, t]), topBox, topO)
      const titleSize = s.uniform(named(items, 'title'), { width: inner - side, height: titleH }, titleO)
      const textSize = s.uniform(named(items, 'text'), { width: inner - side, height: textH }, textO)
      if (!compact) {
        // Une rangée unique s'ajuste au texte le plus long : pas de cartes à moitié vides.
        const tallest = Math.max(0, ...items.map(it => (it.text ? s.height(it.text, inner, textSize, textO) : 0)))
        h = Math.min(h, Math.max(190, y0 + topH + titleH + tallest + 24))
        textH = h - y0 - topH - titleH - 12
      }
      const top = TOP + (HEIGHT - rows * h - (rows - 1) * gap) / 2.5
      items.forEach((item, i) => {
        const x = LEFT + (i % columns) * (w + gap)
        const y = top + Math.floor(i / columns) * (h + gap)
        const step = 2 + i
        s.card(step, { x, y, width: w, height: h })
        if (variant === 'bandeau') s.shape('item', step, { x, y, width: w, height: band }, i % 2 ? s.c.accent2 : s.c.accent, { borderRadius: Math.min(5, s.stage.theme.radius) })
        if (variant === 'trait') s.shape('item', step, { x: x + 24, y: y + (compact ? 8 : 16), width: 36, height: 4 }, s.c.accent, { borderRadius: 2 })
        if (item.icon) {
          const size = Math.min(compact ? 46 : 54, topBox.height)
          s.icon(step, item.icon, { x: x + 22, y: y + y0 + (topBox.height - size) / 2, width: size, height: size }, i % 2 ? s.c.accent2 : s.c.accent)
        } else s.text('item', step, `\`items[${i}].value\``, tops[i], { x: x + 18, y: y + y0, ...topBox }, { ...topO, max: topSize })
        const tx = x + 18 + side
        s.text('item', step, `\`items[${i}].title\``, item.title, { x: tx, y: y + y0 + topH, width: inner - side, height: titleH }, { ...titleO, max: titleSize })
        s.text('item', step, `\`items[${i}].text\``, item.text, { x: tx, y: y + y0 + topH + titleH, width: inner - side, height: textH }, { ...textO, max: textSize })
      })
    },
  },

  list: {
    use: '2 à 6 points à dérouler dans l’ordre : `items` avec `title`, `text` et `icon` facultatifs.',
    required: ['title', 'items'], items: [2, 6], variants: ['pastilles', 'bandes'],
    draw(s, c, variant) {
      s.header(c)
      const items = c.items!
      const row = Math.min(92, HEIGHT / items.length)
      const h = row - 10
      const top = TOP + (HEIGHT - row * items.length) / 2
      const hasText = items.some(i => i.text)
      const x = LEFT + 74
      const width = WIDTH - 90
      // Lignes basses : le texte passe à droite du titre, faute de place dessous.
      const beside = hasText && h < 60
      const stacked = hasText && !beside
      const titleW = beside ? 270 : width
      const textX = beside ? x + titleW + 16 : x
      const textW = beside ? width - titleW - 16 : width
      const titleH = stacked ? h * 0.52 : h
      const textH = stacked ? h - titleH : h
      const titleO: TextOptions = { max: 25, min: 15, bold: true, valign: stacked ? 'bottom' : 'middle', lineHeight: 1.15 }
      const textO: TextOptions = { max: 18, min: 14, color: s.c.muted, valign: beside ? 'middle' : 'top', lineHeight: 1.15 }
      const titleSize = s.uniform(named(items, 'title'), { width: titleW, height: titleH }, titleO)
      const textSize = s.uniform(named(items, 'text'), { width: textW, height: textH }, textO)
      const dot = Math.min(40, h - 6)
      items.forEach((item, i) => {
        const y = top + i * row
        const step = 2 + i
        if (variant === 'bandes') {
          s.card(step, { x: LEFT, y, width: WIDTH, height: h })
          s.shape('item', step, { x: LEFT, y, width: 8, height: h }, i % 2 ? s.c.accent2 : s.c.accent, { borderRadius: Math.min(4, s.stage.theme.radius) })
        }
        const box = { x: LEFT + 20, y: y + (h - dot) / 2, width: dot, height: dot }
        if (variant === 'pastilles') s.shape('item', step, box, s.c.accent, { shape: 'circle' })
        const mark = variant === 'pastilles' ? inkOn(s.c.accent) : s.c.accent
        const pad = dot * 0.2
        if (item.icon) s.icon(step, item.icon, { x: box.x + pad, y: box.y + pad, width: dot - 2 * pad, height: dot - 2 * pad }, mark)
        else s.text('item', step, 'numéro', String(i + 1), box, { max: 20, min: 10, bold: true, align: 'center', valign: 'middle', lineHeight: 1, color: mark })
        s.text('item', step, `\`items[${i}].title\``, item.title, { x, y, width: titleW, height: titleH }, { ...titleO, max: titleSize })
        s.text('item', step, `\`items[${i}].text\``, item.text, { x: textX, y: stacked ? y + titleH : y, width: textW, height: textH }, { ...textO, max: textSize })
      })
    },
  },

  timeline: {
    use: 'Frise de 3 à 6 dates ou jalons : `items` avec `value` (la date), `title`, `text` court facultatif.',
    required: ['title', 'items'], items: [3, 6], variants: ['ligne', 'alternee'],
    draw(s, c, variant) {
      s.header(c)
      const items = c.items!
      const zigzag = variant === 'alternee'
      const w = spread(items.length, 14)
      const axis = zigzag ? 320 : 262
      const dateH = 40
      const titleH = zigzag ? 48 : 60
      const textH = zigzag ? 48 : 130
      const center = { align: 'center' as const }
      const dateO: TextOptions = { heading: true, max: 32, min: 14, color: s.c.accent, valign: 'middle', ...center }
      const titleO: TextOptions = { max: 23, min: 14, bold: true, lineHeight: 1.15, valign: 'middle', ...center }
      const textO: TextOptions = { max: 18, min: 14, color: s.c.muted, lineHeight: 1.2, ...center }
      const dateSize = s.uniform(named(items, 'value'), { width: w, height: dateH }, dateO)
      const titleSize = s.uniform(named(items, 'title'), { width: w, height: titleH }, titleO)
      const textSize = s.uniform(named(items, 'text'), { width: w, height: textH }, textO)
      s.shape('decor', 0, { x: LEFT, y: axis - 2, width: WIDTH, height: 4 }, withAlpha(s.c.accent, 0.45), { borderRadius: 2 })
      items.forEach((item, i) => {
        const x = LEFT + i * (w + 14)
        const step = 2 + i
        const above = zigzag && i % 2 === 0
        const base = !zigzag ? axis + 22 : above ? axis - 18 - dateH - titleH - textH : axis + 18
        s.shape('item', step, { x: x + w / 2 - 10, y: axis - 10, width: 20, height: 20 }, i % 2 ? s.c.accent2 : s.c.accent, { shape: 'circle' })
        s.text('item', step, `\`items[${i}].value\``, item.value, { x, y: zigzag ? base : axis - 58, width: w, height: dateH }, { ...dateO, max: dateSize })
        const y = zigzag ? base + dateH : base
        s.text('item', step, `\`items[${i}].title\``, item.title, { x, y, width: w, height: titleH }, { ...titleO, max: titleSize })
        s.text('item', step, `\`items[${i}].text\``, item.text, { x, y: y + titleH, width: w, height: textH }, { ...textO, max: textSize })
      })
    },
  },

  steps: {
    use: 'Méthode ou processus en 3 à 5 étapes : `items` avec `title`, `text` court et `icon` facultatifs.',
    required: ['title', 'items'], items: [3, 5], variants: ['chemin', 'escalier'],
    draw(s, c, variant) {
      s.header(c)
      const items = c.items!
      const stairs = variant === 'escalier'
      const w = spread(items.length, 20)
      const rise = stairs ? 110 / (items.length - 1) : 0
      const h = stairs ? HEIGHT - 110 : 270
      const top = TOP + 40
      const titleH = 62
      const textH = h - 44 - titleH - 10
      const titleO: TextOptions = { max: 22, min: 14, bold: true, align: 'center', valign: 'middle', lineHeight: 1.15 }
      const textO: TextOptions = { max: 18, min: 14, color: s.c.muted, align: 'center', lineHeight: 1.25 }
      const inner = w - 20
      const titleSize = s.uniform(named(items, 'title'), { width: inner, height: titleH }, titleO)
      const textSize = s.uniform(named(items, 'text'), { width: inner, height: textH }, textO)
      if (!stairs) s.shape('decor', 0, { x: LEFT + w / 2, y: top - 2, width: WIDTH - w, height: 4 }, withAlpha(s.c.accent, 0.45))
      items.forEach((item, i) => {
        const x = LEFT + i * (w + 20)
        const y = stairs ? TOP + 24 + (items.length - 1 - i) * rise * 0.8 : top
        const step = 2 + i
        s.card(step, { x, y, width: w, height: h })
        const dot = { x: x + w / 2 - 24, y: y - 24, width: 48, height: 48 }
        s.shape('item', step, dot, s.c.accent, { shape: 'circle' })
        if (item.icon) s.icon(step, item.icon, { x: dot.x + 11, y: dot.y + 11, width: 26, height: 26 }, inkOn(s.c.accent))
        else s.text('item', step, 'numéro', String(i + 1), dot, { heading: true, max: 24, min: 14, align: 'center', valign: 'middle', lineHeight: 1, color: inkOn(s.c.accent) })
        s.text('item', step, `\`items[${i}].title\``, item.title, { x: x + 10, y: y + 34, width: inner, height: titleH }, { ...titleO, max: titleSize })
        s.text('item', step, `\`items[${i}].text\``, item.text, { x: x + 10, y: y + 34 + titleH, width: inner, height: textH }, { ...textO, max: textSize })
      })
    },
  },

  comparison: {
    use: 'Deux options face à face : `left` et `right`, chacun { title, points } (1 à 5 points courts).',
    required: ['title', 'left', 'right'], variants: ['cartes', 'versus'],
    draw(s, c, variant) {
      s.header(c)
      const gap = variant === 'versus' ? 70 : 30
      const w = spread(2, gap)
      drawSide(s, 'left', c.left!, { x: LEFT, y: TOP, width: w, height: HEIGHT }, 2, s.c.accent)
      drawSide(s, 'right', c.right!, { x: LEFT + w + gap, y: TOP, width: w, height: HEIGHT }, 2, s.c.accent2)
      if (variant === 'versus') {
        s.text('hero', 4, 'versus', 'VS', { x: 446, y: 292, width: 68, height: 56 }, { heading: true, max: 28, min: 14, align: 'center', valign: 'middle', lineHeight: 1 })
      }
    },
  },

  before_after: {
    use: 'Transformation : `left` = avant, `right` = après (mis en valeur), chacun { title, points } (1 à 5 points).',
    required: ['title', 'left', 'right'], variants: ['fleche'],
    draw(s, c) {
      s.header(c)
      const w = spread(2, 84)
      drawSide(s, 'left', c.left!, { x: LEFT, y: TOP + 16, width: w, height: HEIGHT - 32 }, 2, s.c.muted)
      s.shape('hero', 4, { x: 450, y: 300, width: 60, height: 40 }, s.c.accent, { shape: 'arrow-right' })
      drawSide(s, 'right', c.right!, { x: LEFT + w + 84, y: TOP, width: w, height: HEIGHT }, 5, s.c.accent, s.c.accent)
    },
  },

  stats: {
    use: '2 à 4 chiffres côte à côte : `items` avec `value` (le chiffre) et `title` (ce qu’il mesure).',
    required: ['title', 'items'], items: [2, 4], variants: ['cartes', 'colonnes'],
    draw(s, c, variant) {
      s.header(c)
      const items = c.items!
      const gap = 24
      const w = spread(items.length, gap)
      const y = TOP + 30
      const h = 270
      const valueO: TextOptions = { heading: true, max: 84, min: 26, align: 'center', valign: 'middle', lineHeight: 1, count: true }
      const titleO: TextOptions = { max: 22, min: 14, align: 'center', lineHeight: 1.25 }
      const valueSize = s.uniform(named(items, 'value'), { width: w - 16, height: 110 }, valueO)
      const titleSize = s.uniform(named(items, 'title'), { width: w - 28, height: 100 }, titleO)
      items.forEach((item, i) => {
        const x = LEFT + i * (w + gap)
        const step = 2 + i
        if (variant === 'cartes') s.card(step, { x, y, width: w, height: h })
        else if (i > 0) s.shape('decor', step, { x: x - gap / 2 - 1, y: y + 30, width: 3, height: h - 60 }, withAlpha(s.c.accent, 0.4))
        s.text('item', step, `\`items[${i}].value\``, item.value, { x: x + 8, y: y + 26, width: w - 16, height: 110 }, { ...valueO, max: valueSize, color: i % 2 ? s.c.accent2 : s.c.accent })
        s.text('item', step, `\`items[${i}].title\``, item.title, { x: x + 14, y: y + 150, width: w - 28, height: 100 }, { ...titleO, max: titleSize })
      })
    },
  },

  image_text: {
    use: "Image et texte côte à côte : `text`, `image` (numéro d'une pièce jointe ; sans elle, l'emplacement reste vide).",
    required: ['title', 'text'], optional: ['image'], variants: ['droite', 'gauche'],
    draw(s, c, variant) {
      s.header(c)
      const imageLeft = variant === 'gauche'
      s.add('item', 2, {
        type: 'image', x: imageLeft ? LEFT : 500, y: TOP, width: 400, height: HEIGHT,
        src: c.image ?? '', objectFit: 'cover', borderRadius: s.stage.theme.radius,
      } as Part['block'])
      s.text('item', 3, '`text`', c.text, { x: imageLeft ? 490 : LEFT, y: TOP, width: 410, height: HEIGHT }, { max: 26, min: 16, valign: 'middle' })
    },
  },

  chart: {
    use: 'Graphique vedette : `data` ([{ label, value }]), `chartKind`, `unit`, et la conclusion à retenir dans `text`. Chiffres réels uniquement. Bloc Graphique (bêta) requis.',
    required: ['title', 'data'], optional: ['chartKind', 'unit', 'text'], variants: ['panneau', 'large'],
    draw(s, c, variant) {
      s.header(c)
      const panel = variant === 'panneau' && !!c.text
      const parts = c.chartKind === 'pie' || c.chartKind === 'donut'
      s.add('item', 2, {
        type: 'chart', x: LEFT, y: TOP, width: panel ? 550 : WIDTH, height: c.text && !panel ? 270 : HEIGHT,
        // Les parts d'un camembert vont d'un accent à l'autre ; le reste tient en une couleur.
        data: parts ? c.data!.map((d, i, all) => ({ ...d, color: d.color ?? mixHex(s.c.accent, s.c.accent2, i / Math.max(1, all.length - 1)) })) : c.data!,
        chartKind: c.chartKind ?? 'column', unit: c.unit ?? '',
        colorMode: 'single', accentColor: s.c.accent, textColor: s.c.text, fontFamily: s.stage.theme.fonts.body,
      } as Part['block'])
      if (panel) {
        s.card(3, { x: 640, y: TOP, width: 260, height: HEIGHT })
        s.text('item', 3, '`text`', c.text, { x: 656, y: TOP + 16, width: 228, height: HEIGHT - 32 }, { max: 26, min: 15, bold: true, valign: 'middle', lineHeight: 1.3 })
      } else {
        s.text('item', 3, '`text`', c.text, { x: LEFT, y: 430, width: WIDTH, height: 64 }, { max: 22, min: 15, align: 'center', valign: 'middle', color: s.c.muted })
      }
    },
  },

  table: {
    use: 'Tableau de données : `cells` (première ligne = en-tête, 8 lignes et 6 colonnes au plus), conclusion facultative dans `text`.',
    required: ['title', 'cells'], optional: ['text'], variants: ['simple'],
    draw(s, c) {
      s.header(c)
      const cells = c.cells!
      const height = Math.min(c.text ? 270 : HEIGHT, cells.length * 52)
      s.add('item', 2, {
        type: 'table', x: LEFT, y: TOP, width: WIDTH, height, cells, headerRow: true,
        fontSize: cells.length > 6 || cells[0].length > 4 ? 16 : 20, fontFamily: s.stage.theme.fonts.body,
        textColor: s.c.text, headerColor: s.c.accent, headerTextColor: inkOn(s.c.accent),
        backgroundColor: s.c.surface, striped: true, stripeColor: withAlpha(s.c.accent, 0.1),
        borderColor: withAlpha(s.c.text, 0.2), borderWidth: 1, borderRadius: Math.min(12, s.stage.theme.radius),
      } as Part['block'])
      s.text('item', 3, '`text`', c.text, { x: LEFT, y: 430, width: WIDTH, height: 64 }, { max: 22, min: 15, valign: 'middle', color: s.c.muted })
    },
  },

  closing: {
    use: "Conclusion : une idée ou un merci (`title`), `subtitle`, et un appel à l'action court (`button`).",
    required: ['title'], optional: ['subtitle', 'button', 'image'], strong: true, variants: ['centre', 'gauche'],
    draw(s, c, variant) {
      const center = variant === 'centre'
      const align = center ? 'center' : 'left'
      const box = center ? { x: 80, width: 800 } : { x: LEFT, width: 760 }
      if (center) s.shape('decor', 0, { x: 420, y: 84, width: 120, height: 5 }, s.c.accent, { borderRadius: 3 })
      else s.shape('decor', 0, { x: 740, y: 330, width: 160, height: 160 }, s.c.accent, { shape: 'circle', opacity: 0.16, effects: s.float() })
      s.text('hero', 1, '`title`', c.title, { ...box, y: 104, height: 180 }, { heading: true, max: 76, min: 36, align, valign: 'middle', lineHeight: 1.1, effects: s.heroEffects() })
      s.text('item', 2, '`subtitle`', c.subtitle, { ...box, y: 292, height: 80 }, { max: 25, min: 17, color: s.c.muted, align })
      if (c.button) {
        const b = { x: center ? 320 : LEFT + 6, y: 390, width: 320, height: 58 }
        s.shape('hero', 3, b, s.c.accent, { borderRadius: Math.min(29, s.stage.theme.radius + 8), effects: s.glow() })
        s.text('hero', 3, '`button`', c.button, b, { max: 22, min: 14, bold: true, align: 'center', valign: 'middle', lineHeight: 1.15, color: inkOn(s.c.accent) })
      }
    },
  },
} satisfies Record<string, Composition>

export type CompositionId = keyof typeof COMPOSITIONS
export const COMPOSITION_IDS = Object.keys(COMPOSITIONS) as CompositionId[]
export const getComposition = (id: CompositionId): Composition => COMPOSITIONS[id]

/** Variante suivante de ce modèle : compte les diapositives qui l'emploient déjà avant celle-ci. */
export function pickVariant(id: CompositionId, before: Slide[]): string {
  const { variants } = getComposition(id)
  return variants[before.filter(s => s.composition === id).length % variants.length]
}

/** Toutes les entrées tiennent dans ce délai, quel que soit le nombre de blocs. */
const MAX_LAST_DELAY = 1.8

function animate(parts: Part[], stage: Stage): BlockData[] {
  const last = Math.max(1, ...parts.map(p => p.step))
  const gap = Math.min(0.2, MAX_LAST_DELAY / last)
  return parts.map(({ block, role, step, motion, text, count }) => {
    const delay = step * gap
    const settings = sceneMotion(role, stage, delay, text)
    // Un côté de comparaison entre par son côté, sauf en sobre où tout est en fondu.
    if (motion && stage.level !== 'sobre') settings.preset = motion === 'left' ? 'slide-left' : 'slide-right'
    // Un chiffre défile, un tracé se dessine : c'est leur façon d'entrer.
    if (rich(stage) && count && text && findNumber(text.content)) settings.preset = 'count-up'
    if (rich(stage) && block.type === 'icon') settings.preset = 'draw'
    // Le graphique dessine déjà ses données : le bloc, lui, apparaît simplement.
    if (block.type === 'chart') settings.preset = 'fade'

    const effects = block.effects && { ...block.effects }
    // Le dégradé de texte disparaît pendant une entrée lettre par lettre ou mot par mot.
    const split = !!getPreset(settings.preset)?.split
    if (effects?.gradient && split) delete effects.gradient
    // Une fois en place, une photo reste vivante et l'élément à retenir accroche la lumière.
    const emphasis = !rich(stage) ? undefined
      : block.type === 'image' ? { preset: 'ken-burns' }
        : role === 'hero' && stage.level === 'spectaculaire' ? { preset: 'shine', delay: 1 } : undefined
    const round = (n: number | undefined) => Math.round(n ?? 0)
    return {
      ...getBlockConfig(block.type)?.defaultProps,
      ...block,
      x: round(block.x), y: round(block.y), width: round(block.width), height: round(block.height),
      ...(block.type === 'chart' && { animDelay: Math.round((delay + 0.2) * 100) / 100 }),
      effects: effects && Object.keys(effects).length > 0 ? effects : undefined,
      motion: { in: settings, ...(emphasis && { emphasis }) },
      id: nextId(),
    } as BlockData
  })
}

export interface BuiltSlide {
  slide: Slide
  /** Textes trop longs pour leur emplacement : la diapositive n'est alors pas utilisable. */
  problems: string[]
}

export function composeSlide(
  id: CompositionId, variant: string, content: Content, stage: Omit<Stage, 'strong'>, theme: SlideTheme,
): BuiltSlide {
  const composition = getComposition(id)
  const full: Stage = { ...stage, strong: !!composition.strong }
  const sketch = new Sketch(full)
  composition.draw(sketch, content, variant)
  // Une image placée dans un bloc ne sert pas aussi de fond.
  const backdrop = id === 'image_text' ? undefined : content.image
  const transition = sceneTransition(full)
  return {
    slide: {
      id: nextId(), theme, composition: id,
      background: sceneBackground(full, backdrop),
      ...(transition && { transition }),
      blocks: animate(sketch.parts, full),
    },
    problems: sketch.problems,
  }
}
