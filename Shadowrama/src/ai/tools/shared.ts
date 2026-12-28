import { getBlockProperties } from '../../blocks'
import { ICONS, isIconId } from '../../blocks/iconArt'
import type { Features } from '../../hooks/useFeatures'
import type { BlockData, BlockProperty, ChartDatum, Slide, SlideNumbering } from '../../types'
import { MAX_CHART_DATA, MAX_NOTE } from '../../utils/chart'
import { nextId } from '../../utils/ids'
import { POLYGON_PRESETS } from '../../utils/shapePolygon'
import type { ShapePolygon } from '../../utils/shapePolygon'
import { MAX_TABLE_COLS, MAX_TABLE_ROWS, normalizeCells, parseDelimited } from '../../utils/table'
import { normalizeWebUrl } from '../../utils/webUrl'
import type { DesignLevel } from '../designLevel'
import type { Attachment, ToolDef } from '../types'

export const SLIDE_WIDTH = 960
export const SLIDE_HEIGHT = 540
export const MAX_SLIDES = 60
export const MAX_BLOCKS_PER_SLIDE = 60
export const MAX_TEXT_LENGTH = 5000
export const MAX_CAROUSEL_ITEMS = 30
export const MIN_POLYGON_POINTS = 3
export const MAX_POLYGON_POINTS = 60
/** Au-delà, le moteur ne dessine plus les liens entre particules (voir ultra/particles). */
export const MAX_LINKED_PARTICLES = 220

export const BLEND_MODES = ['normal', 'multiply', 'screen', 'overlay', 'difference', 'exclusion', 'luminosity'] as const
export const EFFECT_KEYS = [
  'shadow', 'glow', 'gradient', 'blur', 'brightness', 'saturate', 'contrast',
  'blendMode', 'corners', 'textStroke', 'float', 'glass',
] as const

/** Blocs qui portent un fichier de l'utilisateur : remplis seulement par set_block_media. */
export const MEDIA_BLOCKS = new Set<string>(['image', 'video', 'carousel'])

/** Champs de géométrie, communs à tous les blocs. */
export const GEOMETRY_KEYS = ['x', 'y', 'width', 'height', 'zIndex'] as const

/** Plages admises par champ : un modèle distrait ne doit pas produire un texte de 5000 px. */
export const NUMBER_RANGES: Record<string, [number, number]> = {
  x: [-SLIDE_WIDTH, SLIDE_WIDTH * 2],
  y: [-SLIDE_HEIGHT, SLIDE_HEIGHT * 2],
  width: [10, SLIDE_WIDTH * 2],
  height: [10, SLIDE_HEIGHT * 2],
  zIndex: [0, 1000],
  fontSize: [6, 400],
  borderRadius: [0, 500],
  borderWidth: [0, 50],
  rotation: [-360, 360],
  opacity: [0, 1],
  lineHeight: [0.5, 4],
  strokeWidth: [0.5, 6],
  letterSpacing: [-20, 100],
  animSeconds: [0.1, 10],
  animDelay: [0, 10],
  ringWidth: [0.2, 0.9],
}

export const COLOR_PATTERN = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|transparent)$/i

export interface ToolContext {
  /** Mode Ultra Design actif : débloque les blocs, mouvements et transitions avancés. */
  ultra: boolean
  /** Niveau de mise en scène applicable (voir effectiveLevel) ; « dynamique » par défaut. */
  level?: DesignLevel
  /** Fonctionnalités bêta déverrouillées : un bloc qui en dépend est refusé sinon. */
  features?: Partial<Features>
  /** Fichiers joints par l'utilisateur dans la conversation (numérotés). */
  attachments?: Attachment[]
  /** Numérotation actuelle du projet (réglage de projet, hors diapositives). */
  numbering?: SlideNumbering
}

export interface ToolOutcome {
  slides: Slide[]
  /** Nouvelle numérotation du projet, si l'outil l'a modifiée. */
  numbering?: SlideNumbering
  /** Texte renvoyé au modèle. */
  result: string
  isError: boolean
  /** Résumé court pour l'utilisateur (« Ajout d'un titre »). Absent pour une lecture. */
  label?: string
  /** Index (0-based) de la diapositive à afficher après l'action. */
  focusSlide?: number
}

export type Input = Record<string, unknown>

export class ToolError extends Error {}

export const fail = (message: string): never => { throw new ToolError(message) }

/** Une famille d'outils : ce que lit le modèle, et la fonction pure derrière chaque nom. */
export interface ToolFamily {
  defs: ToolDef[]
  handlers: Record<string, (slides: Slide[], input: Input, ctx: ToolContext) => ToolOutcome>
}

export const slideRef = {
  type: 'integer',
  description: 'Numéro de la diapositive, en commençant à 1.',
}

// ── Validation ───────────────────────────────────────────────────────────────

export function asObject(value: unknown, what: string): Input {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${what} doit être un objet.`)
  return value as Input
}

export function asInt(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${what} doit être un entier.`)
  return value as number
}

export function asNumber(value: unknown, what: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${what} doit être un nombre.`)
  return Math.min(max, Math.max(min, value as number))
}

export function asColor(value: unknown, what: string): string {
  if (typeof value !== 'string' || !COLOR_PATTERN.test(value.trim())) {
    fail(`${what} doit être une couleur valide (#rrggbb, rgb(), rgba(), hsl() ou transparent).`)
  }
  return (value as string).trim()
}

export function slideIndex(slides: Slide[], value: unknown): number {
  const n = asInt(value, '`slide`')
  if (n < 1 || n > slides.length) fail(`Diapositive ${n} inexistante : le diaporama en compte ${slides.length}.`)
  return n - 1
}

export function findBlock(slide: Slide, id: unknown): BlockData {
  const blockId = asInt(id, '`id`')
  return slide.blocks.find(b => b.id === blockId)
    ?? fail(`Bloc ${blockId} introuvable sur cette diapositive. Utilisez get_slide pour lire les id.`)
}

/**
 * Types de champ qu'un modèle ne renseigne pas par `props` : fichiers et vues de
 * carrousel (set_block_media). Le polygone, lui, a sa propre validation (asPolygon).
 */
export const FORBIDDEN_PROPERTY_TYPES = new Set<BlockProperty['type']>(['file', 'carouselItems'])

/** Comparaison de noms sans accents ni casse (« Cœur » = « coeur » = « COEUR »). */
export const plain = (text: string) => text
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/œ/gi, 'oe').replace(/æ/gi, 'ae')
  .trim().toLowerCase()

/**
 * Contour d'une forme personnalisée : liste de points normalisés (0–1), ou nom
 * d'un preset de l'éditeur. Les valeurs hors bornes sont ramenées dans [0, 1].
 */
export function asPolygon(value: unknown): ShapePolygon {
  if (typeof value === 'string') {
    const preset = POLYGON_PRESETS.find(p => plain(p.label) === plain(value))
    if (!preset) fail(`Preset de forme « ${value} » inconnu. Disponibles : ${POLYGON_PRESETS.map(p => p.label).join(', ')}.`)
    return preset!.points.map(([x, y]) => [x, y])
  }
  if (!Array.isArray(value) || value.length < MIN_POLYGON_POINTS || value.length > MAX_POLYGON_POINTS) {
    fail(`\`customShape\` doit contenir de ${MIN_POLYGON_POINTS} à ${MAX_POLYGON_POINTS} points [x, y] (ou un nom de preset).`)
  }
  return (value as unknown[]).map((point, index) => {
    if (!Array.isArray(point) || point.length !== 2 || point.some(n => typeof n !== 'number' || !Number.isFinite(n))) {
      fail(`Point ${index + 1} de \`customShape\` invalide : attendu [x, y] avec deux nombres entre 0 et 1.`)
    }
    const [x, y] = point as [number, number]
    return [Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000, Math.round(Math.min(1, Math.max(0, y)) * 1000) / 1000]
  })
}

function asNote(value: unknown, what: string): string {
  if (typeof value !== 'string') fail(`${what} doit être du texte.`)
  return (value as string).slice(0, MAX_NOTE)
}

/** Données d'un graphique : une liste de { label, value, color?, highlight?, rank?, note? }, au moins une, valeurs positives. */
export function asChartData(value: unknown): ChartDatum[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_CHART_DATA) {
    fail(`\`data\` doit être une liste de 1 à ${MAX_CHART_DATA} éléments { "label": texte, "value": nombre }.`)
  }
  const data = (value as unknown[]).map((item, index): ChartDatum => {
    const d = asObject(item, `\`data[${index}]\``)
    if (typeof d.label !== 'string') fail(`\`data[${index}].label\` doit être du texte.`)
    if (d.highlight !== undefined && typeof d.highlight !== 'boolean') fail(`\`data[${index}].highlight\` doit être vrai ou faux.`)
    return {
      id: nextId(),
      label: (d.label as string).slice(0, 60),
      value: asNumber(d.value, `\`data[${index}].value\``, 0, 1e12),
      ...(d.color !== undefined && { color: asColor(d.color, `\`data[${index}].color\``) }),
      ...(d.highlight === true && { highlight: true }),
      ...(d.rank !== undefined && { rank: asNumber(d.rank, `\`data[${index}].rank\``, 1, MAX_CHART_DATA) }),
      ...(d.note !== undefined && { note: asNote(d.note, `\`data[${index}].note\``) }),
    }
  })
  return data
}

/**
 * Cellules d'un tableau : liste de lignes (listes de cellules, texte ou nombres),
 * ou directement du texte CSV / tabulé. Les lignes courtes sont complétées.
 */
export function asTableCells(value: unknown): string[][] {
  if (typeof value === 'string') {
    const parsed = parseDelimited(value)
    if (parsed.length === 0) fail('`cells` est vide.')
    return parsed
  }
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_TABLE_ROWS
    || value.some(row => !Array.isArray(row))) {
    fail(`\`cells\` doit être une liste de 1 à ${MAX_TABLE_ROWS} lignes, chacune une liste de cellules (ex. [["Nom","Prix"],["Thé","3"]]), ou du texte CSV.`)
  }
  if ((value as unknown[][]).some(row => row.length > MAX_TABLE_COLS)) {
    fail(`Un tableau est limité à ${MAX_TABLE_COLS} colonnes.`)
  }
  return normalizeCells(value)
}

/**
 * Valide les propriétés fournies pour un type de bloc et renvoie celles à poser.
 * Tout ce qui n'est pas listé dans la config du bloc est refusé.
 */
export function validateProps(type: string, rawProps: unknown): Partial<BlockData> {
  const props = asObject(rawProps ?? {}, '`props`')
  const known = new Map(getBlockProperties(type).map(p => [p.key, p]))
  const out: Record<string, unknown> = {}
  let polygon: ShapePolygon | undefined

  for (const [key, value] of Object.entries(props)) {
    if ((GEOMETRY_KEYS as readonly string[]).includes(key)) {
      out[key] = Math.round(asNumber(value, `\`${key}\``, ...NUMBER_RANGES[key]))
      continue
    }
    const def = known.get(key)
    if (def?.type === 'shapePolygon') {
      polygon = asPolygon(value)
      continue
    }
    if (!def || FORBIDDEN_PROPERTY_TYPES.has(def.type)) {
      fail(`Propriété « ${key} » non modifiable pour un bloc ${type}. Voir get_reference.`)
    }
    const property = def as BlockProperty

    switch (property.type) {
      case 'text':
      case 'textarea':
        if (typeof value !== 'string') fail(`\`${key}\` doit être du texte.`)
        out[key] = (value as string).slice(0, MAX_TEXT_LENGTH)
        break
      case 'number':
      case 'float': {
        const range = NUMBER_RANGES[key] ?? [-100000, 100000]
        out[key] = asNumber(value, `\`${key}\``, range[0], range[1])
        break
      }
      case 'color':
        out[key] = asColor(value, `\`${key}\``)
        break
      case 'select': {
        const allowed = (property.options ?? []).map(o => o.value)
        if (typeof value !== 'string' || !allowed.includes(value)) {
          fail(`\`${key}\` doit valoir l'une de ces valeurs : ${allowed.join(', ')}.`)
        }
        out[key] = value
        break
      }
      case 'icon':
        if (!isIconId(value)) fail(`\`${key}\` doit valoir l'une de ces valeurs : ${ICONS.map(i => i.id).join(', ')}.`)
        out[key] = value
        break
      case 'boolean':
        if (typeof value !== 'boolean') fail(`\`${key}\` doit être vrai ou faux.`)
        out[key] = value
        break
      case 'chartData':
        out[key] = asChartData(value)
        break
      case 'tableData':
        out[key] = asTableCells(value)
        break
      case 'url': {
        const url = normalizeWebUrl(value)
        if (!url) fail(`\`${key}\` doit être une adresse web http(s) valide.`)
        out[key] = url
        break
      }
      default:
        fail(`Propriété « ${key} » non modifiable.`)
    }
  }
  if (polygon) {
    // Poser un contour active la forme personnalisée : une forme passe à « grid »,
    // une image ou une vidéo découpe son média dans ce contour.
    out.customShape = polygon
    if (type === 'shape') out.shape = 'grid'
    else out.shapeMode = 'grid'
  }
  return out as Partial<BlockData>
}

// ── Résultats ────────────────────────────────────────────────────────────────

/** Image jointe désignée par son numéro. */
export function asImageAttachment(value: unknown, what: string, ctx: ToolContext): Attachment {
  const available = ctx.attachments ?? []
  if (available.length === 0) fail("Aucune pièce jointe : demande à l'utilisateur d'en joindre une dans la conversation.")
  const n = asInt(value, what)
  const found = available.find(a => a.id === n)
    ?? fail(`Pièce jointe ${n} inexistante. Disponibles : ${available.map(a => a.id).join(', ')}.`)
  if (found.kind !== 'image') fail(`La pièce jointe ${n} (${found.name}) est une vidéo : une image est attendue.`)
  return found
}

export const replaceSlide = (slides: Slide[], index: number, next: Slide): Slide[] =>
  slides.map((s, i) => (i === index ? next : s))

export const ok = (slides: Slide[], payload: unknown, label?: string, focusSlide?: number): ToolOutcome => ({
  slides, result: JSON.stringify(payload), isError: false, label, focusSlide,
})
