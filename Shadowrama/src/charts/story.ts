import type { BlockData, ChartBlockData } from '../types'
import { clamp01, formatValue, highlightIndex, safeValue } from '../utils/chart'

/**
 * Récit d'un graphique en trois temps : les données apparaissent, l'une d'elles
 * est mise en avant, puis son chiffre géant prend la scène.
 *
 * Tout est pur ici. Le rendu ne dépend que des trois avancements de `Phases` ;
 * passer d'un temps à l'autre, dans un sens ou dans l'autre, revient à les
 * rapprocher de leur cible.
 */
export interface Phases {
  /** Apparition des données. */
  grow: number
  /** Mise en avant d'une donnée. */
  focus: number
  /** Chiffre géant. */
  hero: number
}

/** 0 : données ; 1 : mise en avant ; 2 : chiffre géant. */
export type Stage = 0 | 1 | 2
export const LAST_STAGE: Stage = 2

const FOCUS_SECONDS = 0.8
const HERO_SECONDS = 1.3
/** Enchaînement automatique : temps laissé pour lire, une fois les données en place. */
const AUTO_FOCUS_AT = 0.8
const AUTO_HERO_AT = 3

export const NOT_STARTED: Phases = { grow: 0, focus: 0, hero: 0 }
export const phasesAt = (stage: Stage): Phases => ({ grow: 1, focus: stage >= 1 ? 1 : 0, hero: stage >= 2 ? 1 : 0 })
export const isAt = (p: Phases, stage: Stage) => {
  const goal = phasesAt(stage)
  return p.grow === goal.grow && p.focus === goal.focus && p.hero === goal.hero
}

const toward = (value: number, goal: number, step: number) =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step)

/** Avance d'une image vers l'étape voulue. La mise en avant attend que les données soient presque en place. */
export function advance(p: Phases, stage: Stage, dt: number, growSeconds: number): Phases {
  const goal = phasesAt(stage)
  const grow = toward(p.grow, 1, dt / Math.max(0.05, growSeconds))
  return {
    grow,
    focus: grow < 0.8 ? p.focus : toward(p.focus, goal.focus, dt / FOCUS_SECONDS),
    hero: grow < 1 ? p.hero : toward(p.hero, goal.hero, dt / HERO_SECONDS),
  }
}

/** Étape de l'enchaînement automatique, `seconds` après l'arrivée des données. */
export const autoStage = (seconds: number): Stage => (seconds < AUTO_FOCUS_AT ? 0 : seconds < AUTO_HERO_AT ? 1 : 2)

/** Le graphique a-t-il une histoire à dérouler au clic ? */
export function clickSteps(block: BlockData): number {
  if (block.type !== 'chart' || !block.look || block.look === 'classic') return 0
  if ((block.story ?? 'click') !== 'click' || !Array.isArray(block.data)) return 0
  const focus = highlightIndex(block.data)
  return focus >= 0 && safeValue(block.data[focus].value) > 0 ? LAST_STAGE : 0
}

/** Graphiques d'une diapositive dans l'ordre où ils se racontent : de haut en bas, puis de gauche à droite. */
const inOrder = (blocks: BlockData[]) => blocks.filter(b => clickSteps(b) > 0).sort((a, b) => a.y - b.y || a.x - b.x)

/** Nombre de clics à passer sur une diapositive avant de la quitter. */
export const slideSteps = (blocks: BlockData[]) => blocks.reduce((sum, b) => sum + clickSteps(b), 0)

/** Étape de chaque graphique après `step` clics : ils se racontent l'un après l'autre. */
export function stagesAt(blocks: BlockData[], step: number): Map<number, Stage> {
  let left = Math.max(0, step)
  return new Map(inOrder(blocks).map(block => {
    const stage = Math.min(clickSteps(block), left) as Stage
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
 * Chiffre géant du dernier temps. Celui de l'annotation s'il y en a un ; sinon
 * il est calculé : part du total (camembert, anneau) ou évolution depuis la
 * donnée précédente. À défaut, la valeur elle-même.
 */
export function chartHeadline(block: ChartBlockData): Headline | null {
  const i = highlightIndex(block.data)
  if (i < 0) return null
  const annotation = block.annotation?.trim() ?? ''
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
