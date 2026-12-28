import type { ChartBlockData, ChartDatum, ChartEase } from '../types'
import { luminance } from './textContrast'

/** Palette par défaut : lisible sur fond clair comme sur fond sombre. */
export const CHART_PALETTE = [
  '#6c8cff', '#ff7a9c', '#4ed1a1', '#ffc857',
  '#b07cff', '#4fc3f7', '#ff9f5a', '#9ae66e',
]

export const MAX_CHART_DATA = 24
/** Longueur du message d'une donnée mise en avant. */
export const MAX_NOTE = 160
export const DEFAULT_CHART_INK = 'var(--slide-ink)'

export function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n))
}

/** Valeur exploitable : fini et positif, sinon 0. */
export function safeValue(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

/** Couleur d'une donnée : la sienne, sinon la couleur unique, sinon la palette. */
export function datumColor(block: Pick<ChartBlockData, 'colorMode' | 'accentColor'>, datum: ChartDatum, index: number): string {
  if (datum.color) return datum.color
  if (block.colorMode === 'single') return block.accentColor ?? CHART_PALETTE[0]
  return CHART_PALETTE[index % CHART_PALETTE.length]
}

/** Positions des données mises en avant, dans l'ordre où elles se présentent. */
export function highlighted(data: ChartDatum[]): number[] {
  return data
    .map((d, i) => ({ i, rank: d.highlight === true ? d.rank ?? Infinity : null }))
    .filter((d): d is { i: number; rank: number } => d.rank !== null)
    .sort((a, b) => (a.rank === b.rank ? a.i - b.i : a.rank - b.rank))
    .map(d => d.i)
}

/** Les mêmes, sans celles qui n'ont rien à montrer. */
export const focusOrder = (data: ChartDatum[]) => highlighted(data).filter(i => safeValue(data[i].value) > 0)

/** Met en avant les données `ids`, dans cet ordre, et elles seules. Les messages sont conservés. */
export function setHighlights(data: ChartDatum[], ids: number[]): ChartDatum[] {
  return data.map(d => {
    const rest = { ...d }
    delete rest.highlight
    delete rest.rank
    const rank = ids.indexOf(d.id)
    return rank < 0 ? rest : { ...rest, highlight: true, rank: rank + 1 }
  })
}

/** Ajoute la donnée `id` à la suite des mises en avant, ou l'en retire. */
export function toggleHighlight(data: ChartDatum[], id: number): ChartDatum[] {
  const ids = highlighted(data).map(i => data[i].id)
  return setHighlights(data, ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])
}

/** Message d'une donnée : le sien, sinon celui du graphique pour la première mise en avant. */
export function noteOf(block: Pick<ChartBlockData, 'data' | 'annotation'>, index: number): string {
  const own = block.data[index]?.note
  return (own ?? (highlighted(block.data)[0] === index ? block.annotation : undefined) ?? '').trim()
}

export interface ChartTone {
  /** Gris des données en retrait. */
  muted: string
  /** Part de couleur dans la lueur (pourcentage CSS), ou null sur fond clair. */
  glow: string | null
}

const LIGHT_TONE: ChartTone = { muted: '#b9b5ac', glow: null }
const DARK_TONE: ChartTone = { muted: '#6b6862', glow: '45%' }

/**
 * Gris et lueur adaptés au fond. Le bloc ne connaît pas celui de la diapositive :
 * on le déduit de son propre fond, sinon de l'encre (claire = fond sombre), sinon
 * du thème de l'application, par des variables CSS.
 */
export function chartTone(block: Pick<ChartBlockData, 'backgroundColor' | 'textColor'>): ChartTone {
  const background = luminance(block.backgroundColor)
  if (background !== null) return background > 0.179 ? LIGHT_TONE : DARK_TONE
  const ink = luminance(block.textColor)
  if (ink !== null) return ink > 0.179 ? DARK_TONE : LIGHT_TONE
  return { muted: 'var(--chart-muted)', glow: 'var(--chart-glow)' }
}

/** Le graphique en une phrase : lecteur d'écran et texte alternatif PowerPoint. */
export function chartSummary(block: Pick<ChartBlockData, 'data' | 'unit' | 'title' | 'annotation'>): string {
  const values = block.data.map(d => `${d.label} : ${formatValue(safeValue(d.value), block.unit)}`).join(', ')
  const lit = highlighted(block.data)
  const notes = lit.length ? lit.map(i => noteOf(block, i)) : [block.annotation?.trim()]
  return ['Graphique', block.title?.trim(), ...notes, values].filter(Boolean).join('. ')
}

/**
 * Plus petit « beau » maximum au-dessus de la valeur (1, 2, 2.5, 5 × 10ⁿ), pour
 * que l'axe se gradue en nombres ronds. Renvoie aussi le pas de graduation.
 */
export function niceScale(max: number, ticks = 4): { max: number; step: number } {
  if (!(max > 0)) return { max: 1, step: 1 / ticks }
  const rough = max / ticks
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const normalized = rough / magnitude
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  const step = factor * magnitude
  return { max: step * Math.ceil(max / step - 1e-9), step }
}

/** Courbes d'accélération de l'animation, de 0 à 1. */
export function easeProgress(kind: ChartEase | undefined, t: number): number {
  const x = clamp01(t)
  if (kind === 'linear') return x
  if (kind === 'bounce') {
    const c1 = 1.70158
    const c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
  }
  return 1 - (1 - x) ** 3
}

/**
 * Avancement de la donnée `index` sur `count`, d'après l'avancement global `t`.
 * Sans cascade, toutes avancent ensemble ; avec, chacune démarre un peu après la précédente.
 */
export function itemProgress(t: number, index: number, count: number, cascade: boolean): number {
  if (!cascade || count < 2) return t
  const stagger = 0.6 / count
  return clamp01((t * (1 + stagger * (count - 1)) - stagger * index))
}

/** Nombre à la française, suivi de l'unité (« 42 % », « 1 200 k€ »). */
export function formatValue(value: number, unit = ''): string {
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10
  const text = rounded.toLocaleString('fr-FR')
  if (!unit) return text
  return unit === '%' || unit === '°' ? `${text}${unit}` : `${text} ${unit}`
}

/** Tracé d'une courbe passant par les points : segments droits ou lissage (Catmull-Rom → Bézier). */
export function linePath(points: [number, number][], smooth: boolean): string {
  if (points.length === 0) return ''
  if (points.length === 1 || !smooth) return `M ${points.map(p => `${p[0]} ${p[1]}`).join(' L ')}`
  const parts = [`M ${points[0][0]} ${points[0][1]}`]
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    parts.push(`C ${c1x} ${c1y} ${c2x} ${c2y} ${p2[0]} ${p2[1]}`)
  }
  return parts.join(' ')
}

/** Secteur d'anneau (ou de disque si `inner` vaut 0) entre deux angles, en radians depuis midi, sens horaire. */
export function arcPath(cx: number, cy: number, outer: number, inner: number, a0: number, a1: number): string {
  const sweep = a1 - a0
  if (sweep <= 0.0001) return ''
  // Un tour complet ne se dessine pas en un seul arc (points de départ et d'arrivée confondus).
  const end = sweep >= Math.PI * 2 - 0.0001 ? a0 + Math.PI * 2 - 0.0001 : a1
  const large = end - a0 > Math.PI ? 1 : 0
  const pt = (r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)]
  const [x0, y0] = pt(outer, a0)
  const [x1, y1] = pt(outer, end)
  if (inner <= 0) {
    return `M ${cx} ${cy} L ${x0} ${y0} A ${outer} ${outer} 0 ${large} 1 ${x1} ${y1} Z`
  }
  const [x2, y2] = pt(inner, end)
  const [x3, y3] = pt(inner, a0)
  return `M ${x0} ${y0} A ${outer} ${outer} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${inner} ${inner} 0 ${large} 0 ${x3} ${y3} Z`
}

/** Rectangle arrondi du seul côté de la valeur : en haut (colonne) ou à droite (barre). */
export function barPath(x: number, y: number, w: number, h: number, radius: number, end: 'top' | 'right'): string {
  if (!(w > 0) || !(h > 0)) return ''
  const r = end === 'top' ? Math.min(radius, w / 2, h) : Math.min(radius, h / 2, w)
  return end === 'top'
    ? `M ${x} ${y + h} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h} Z`
    : `M ${x} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x} Z`
}

/**
 * Part de camembert ou d'anneau séparée de ses voisines par `gap` pixels, bords
 * parallèles ; les coins d'un segment d'anneau sont arrondis. Une part trop fine
 * réduit d'elle-même son écart et son arrondi, sans jamais disparaître.
 */
export function segmentPath(
  cx: number, cy: number, outer: number, inner: number, a0: number, a1: number, gap: number, radius: number,
): string {
  const sweep = a1 - a0
  // Seule sur le tour : rien à séparer.
  if (sweep <= 0.0001 || sweep >= Math.PI * 2 - 0.0001) return arcPath(cx, cy, outer, inner, a0, a1)
  const half = sweep / 2
  const s = half >= Math.PI / 2 ? 1 : Math.sin(half)
  const pt = (r: number, a: number): [number, number] => [cx + r * Math.sin(a), cy - r * Math.cos(a)]

  if (inner <= 0) {
    const g = Math.min(gap, outer * s * 0.6) / 2
    const d = Math.asin(g / outer)
    // Pointe avancée sur la bissectrice, à la rencontre des deux bords décalés.
    const tip = pt(Math.min(g / Math.sin(half), half > Math.PI / 2 ? gap : outer), a0 + half)
    const from = pt(outer, a0 + d)
    const to = pt(outer, a1 - d)
    return `M ${tip.join(' ')} L ${from.join(' ')} A ${outer} ${outer} 0 ${sweep - 2 * d > Math.PI ? 1 : 0} 1 ${to.join(' ')} Z`
  }

  const g = Math.min(gap, s * inner) / 2
  // Les centres des coins intérieurs ne doivent pas se croiser : borne de l'arrondi.
  const r = Math.min(radius, (outer - inner) / 2, s < 1 ? (s * inner - g) / (1 - s) : Infinity)
  const [ro, ri] = [outer - r, inner + r]
  const dOut = Math.asin(Math.min(1, (g + r) / ro))
  const dIn = Math.asin(Math.min(1, (g + r) / ri))
  /** Point du bord droit au contact du coin centré à (rayon, angle) ; `side` : -1 début, 1 fin. */
  const edge = (rad: number, a: number, side: 1 | -1) => {
    const [x, y] = pt(rad, a)
    const at = side === 1 ? a1 : a0
    return `${x + side * r * Math.cos(at)} ${y + side * r * Math.sin(at)}`
  }
  const corner = `A ${r} ${r} 0 0 1`
  return [
    `M ${pt(outer, a0 + dOut).join(' ')}`,
    `A ${outer} ${outer} 0 ${sweep - 2 * dOut > Math.PI ? 1 : 0} 1 ${pt(outer, a1 - dOut).join(' ')}`,
    `${corner} ${edge(ro, a1 - dOut, 1)}`,
    `L ${edge(ri, a1 - dIn, 1)}`,
    `${corner} ${pt(inner, a1 - dIn).join(' ')}`,
    `A ${inner} ${inner} 0 ${sweep - 2 * dIn > Math.PI ? 1 : 0} 0 ${pt(inner, a0 + dIn).join(' ')}`,
    `${corner} ${edge(ri, a0 + dIn, -1)}`,
    `L ${edge(ro, a0 + dOut, -1)}`,
    `${corner} ${pt(outer, a0 + dOut).join(' ')} Z`,
  ].join(' ')
}

/** Nettoie une liste de données lue dans un projet ou fournie par l'assistant. */
export function normalizeChartData(raw: unknown, makeId: () => number): ChartDatum[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object')
    .slice(0, MAX_CHART_DATA)
    .map(d => ({
      id: typeof d.id === 'number' ? d.id : makeId(),
      label: typeof d.label === 'string' ? d.label.slice(0, 60) : '',
      value: safeValue(d.value),
      ...(typeof d.color === 'string' && d.color ? { color: d.color } : {}),
      ...(d.highlight === true ? { highlight: true } : {}),
      ...(d.highlight === true && typeof d.rank === 'number' && Number.isFinite(d.rank) ? { rank: d.rank } : {}),
      ...(typeof d.note === 'string' ? { note: d.note.slice(0, MAX_NOTE) } : {}),
    }))
}
