import type { BlockData, ChartBlockData } from '../types'
import { clamp01, focusOrder, formatValue, highlighted, noteOf, safeValue } from '../utils/chart'

/**
 * Récit d'un graphique : les données apparaissent, puis chaque donnée mise en
 * avant s'allume, prend toute la scène avec son chiffre géant, et laisse la vue
 * reculer vers la suivante. S'il y en a plusieurs, elles finissent réunies.
 *
 * Tout est pur ici. Le rendu ne dépend que des avancements de `Phases` ; passer
 * d'un temps à l'autre, dans un sens ou dans l'autre, revient à les rapprocher
 * de leur cible.
 */
export interface Phases {
  /** Apparition des données. */
  grow: number
  /** Mise en avant de chaque donnée, par identifiant ; absente = 0. */
  heat: Record<number, number>
  /** Zoom sur la donnée `on`, avec son chiffre géant. */
  hero: number
  on: number | null
}

/** Un temps du récit : les données allumées, et celle sur laquelle on zoome. */
export interface Beat {
  lit: number[]
  hero: number | null
}

/** Dernière étape, quel que soit le graphique. */
export const LAST_STEP = Infinity

const FOCUS_SECONDS = 0.8
const HERO_SECONDS = 1.3
/** En reculant, la donnée suivante commence à s'allumer avant la fin du recul. */
const HANDOVER = 0.45
/** Enchaînement automatique : temps laissé pour lire chaque étape. */
const READ_DATA = 0.8
const READ_FOCUS = 2.2
const READ_HERO = 4

export const NOT_STARTED: Phases = { grow: 0, heat: {}, hero: 0, on: null }

/** Vue d'ensemble : toutes les données mises en avant sont allumées. */
export const overview = (block: Pick<ChartBlockData, 'data'>): Beat =>
  ({ lit: focusOrder(block.data).map(i => block.data[i].id), hero: null })

/** Tous les temps du récit, dans l'ordre. */
export function storyBeats(block: Pick<ChartBlockData, 'data'>): Beat[] {
  const all = overview(block)
  return [
    { lit: [], hero: null },
    ...all.lit.flatMap(id => [{ lit: [id], hero: null }, { lit: [id], hero: id }]),
    ...(all.lit.length > 1 ? [all] : []),
  ]
}

export const phasesAt = ({ lit, hero }: Beat): Phases =>
  ({ grow: 1, heat: Object.fromEntries(lit.map(id => [id, 1])), hero: hero === null ? 0 : 1, on: hero })

export function isAt(p: Phases, { lit, hero }: Beat): boolean {
  return p.grow === 1 && p.hero === (hero === null ? 0 : 1) && (hero === null || p.on === hero)
    && lit.every(id => p.heat[id] === 1) && Object.keys(p.heat).every(id => lit.includes(Number(id)))
}

const toward = (value: number, goal: number, step: number) =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step)

/** Avance d'une image vers le temps voulu. La mise en avant attend que les données soient presque en place. */
export function advance(p: Phases, beat: Beat, dt: number, growSeconds: number): Phases {
  const grow = toward(p.grow, 1, dt / Math.max(0.05, growSeconds))
  let { heat, hero, on } = p
  // Zoomé sur une autre donnée : on recule d'abord, sans jamais sauter de l'une à l'autre.
  const leaving = hero > 0 && on !== beat.hero
  if (leaving) hero = toward(hero, 0, dt / HERO_SECONDS)
  if (hero === 0) on = beat.hero

  if (grow >= 0.8 && !(leaving && hero > HANDOVER)) {
    const step = dt / FOCUS_SECONDS
    const ids = new Set([...Object.keys(heat).map(Number), ...beat.lit])
    heat = Object.fromEntries([...ids]
      .map(id => [id, toward(p.heat[id] ?? 0, beat.lit.includes(id) ? 1 : 0, step)] as const)
      .filter(([id, value]) => value > 0 || beat.lit.includes(id)))
  }
  if (!leaving && on !== null && grow === 1) hero = toward(hero, 1, dt / HERO_SECONDS)
  return { grow, heat, hero, on }
}

const readingTime = (beat: Beat) => (beat.hero !== null ? READ_HERO : beat.lit.length ? READ_FOCUS : READ_DATA)

/** Étape de l'enchaînement automatique, `seconds` après l'arrivée des données. */
export function autoStep(beats: Beat[], seconds: number): number {
  let end = 0
  for (let i = 0; i < beats.length - 1; i++) {
    end += readingTime(beats[i])
    if (seconds < end) return i
  }
  return beats.length - 1
}

const tellable = (block: BlockData): block is ChartBlockData =>
  block.type === 'chart' && !!block.look && block.look !== 'classic' && Array.isArray(block.data) && focusOrder(block.data).length > 0

/** Nombre de clics qu'il faut pour dérouler un bloc ; 0 s'il n'a rien à raconter. */
export const clickSteps = (block: BlockData): number =>
  (tellable(block) && (block.story ?? 'click') === 'click' ? storyBeats(block).length - 1 : 0)

/** Durée du plus long récit d'une diapositive en diaporama automatique. */
export function storySeconds(blocks: BlockData[]): number {
  return Math.max(0, ...blocks.filter(tellable).filter(b => b.story !== 'none').map(b =>
    (b.animated === false ? 0 : (b.animDelay ?? 0.3) + (b.animSeconds ?? 1.2)) + storyBeats(b).reduce((sum, beat) => sum + readingTime(beat), 0)))
}

/** Graphiques d'une diapositive dans l'ordre où ils se racontent : de haut en bas, puis de gauche à droite. */
const inOrder = (blocks: BlockData[]) => blocks.filter(b => clickSteps(b) > 0).sort((a, b) => a.y - b.y || a.x - b.x)

/** Nombre de clics à passer sur une diapositive avant de la quitter. */
export const slideSteps = (blocks: BlockData[]) => blocks.reduce((sum, b) => sum + clickSteps(b), 0)

/** Étape de chaque graphique après `step` clics : ils se racontent l'un après l'autre. */
export function stagesAt(blocks: BlockData[], step: number): Map<number, number> {
  let left = Math.max(0, step)
  return new Map(inOrder(blocks).map(block => {
    const stage = Math.min(clickSteps(block), left)
    left -= stage
    return [block.id, stage]
  }))
}

export interface Headline {
  /** Chiffre tel qu'il s'affiche une fois arrivé. */
  text: string
  caption: string
  /** Texte pendant le défilement, `p` de 0 à 1. */
  at: (p: number) => string
}

/** « +90 % au T4 » → signe, nombre, unité, puis la suite. L'unité est collée au nombre ou connue. */
const LEADING_NUMBER = /^([+\-−–×x]?\s?)(\d(?:[\d\s\u00a0\u202f.,]*\d)?)(\s?(?:%|‰|[kMG]?[€$£]|°|x|pts?|M|k)(?![\p{L}\d]))?\s*(.*)$/u

/** Annotation séparée en chiffre et phrase : « +90 % au T4 » → « +90 % », « au T4 ». */
export function splitAnnotation(annotation: string): { figure: string; phrase: string } {
  const text = annotation.trim()
  const parsed = LEADING_NUMBER.exec(text)
  if (!parsed) return { figure: '', phrase: text }
  const [, sign, digits, unit = '', phrase] = parsed
  return { figure: `${sign}${digits}${unit}`, phrase }
}

function headline(prefix: string, value: number, decimals: number, suffix: string, caption: string, exact?: string): Headline {
  const write = (n: number) => `${prefix}${n.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`
  const text = exact ?? write(value)
  return { text, caption, at: p => (p >= 1 ? text : write(value * clamp01(p))) }
}

/**
 * Chiffre géant d'une donnée, la première mise en avant par défaut. Celui de son message s'il y en a un ; sinon
 * il est calculé : part du total (camembert, anneau) ou évolution depuis la
 * donnée précédente. À défaut, la valeur elle-même.
 */
export function chartHeadline(block: ChartBlockData, i = highlighted(block.data)[0] ?? -1): Headline | null {
  if (!block.data[i]) return null
  const annotation = noteOf(block, i)
  const parsed = LEADING_NUMBER.exec(annotation)
  if (parsed) {
    const [, sign, digits, unit = '', caption] = parsed
    const plain = digits.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')
    const value = Number(plain)
    if (Number.isFinite(value)) {
      return headline(sign, value, plain.split('.')[1]?.length ?? 0, unit, caption, `${sign}${digits}${unit}`)
    }
  }

  const datum = block.data[i]
  const value = safeValue(datum.value)
  if (block.chartKind === 'pie' || block.chartKind === 'donut') {
    const total = block.data.reduce((sum, d) => sum + safeValue(d.value), 0)
    return headline('', total > 0 ? Math.round((value / total) * 100) : 0, 0, '\u00a0%', annotation || datum.label)
  }
  const before = block.data[i - 1]
  // Des barres classent des éléments : passer de l'un à l'autre n'est pas une évolution.
  if (before && safeValue(before.value) > 0 && block.chartKind !== 'bar') {
    const change = Math.round((value / before.value - 1) * 100)
    return headline(change < 0 ? '−' : '+', Math.abs(change), 0, '\u00a0%', annotation || `${datum.label}, par rapport à ${before.label}`)
  }
  const text = formatValue(value, block.unit)
  return { text, caption: annotation || datum.label, at: p => (p >= 1 ? text : formatValue(value * clamp01(p), block.unit)) }
}
