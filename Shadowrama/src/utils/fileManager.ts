import type { BlockData, Slide, SlideBackground, SlideNumbering, SlideTransitionSettings } from '../types'
import { isKnownBlockType } from '../blocks'
import { registerMedia, getAllMediaForSave, clearMediaStore } from './mediaStore'
import { clipboardMediaKeys } from './clipboard'
import { nextId } from './ids'
import { isLookId } from '../charts/look'
import { normalizeChartData } from './chart'
import { normalizeCells } from './table'
import { normalizeFontFamily } from './fonts'
import { DEFAULT_NUMBERING, normalizeNumbering } from './numbering'
import { normalizeTheme } from '../design/themes'
import { normalizeLiving } from '../ultra/livingBackground'
import { PptxFormatError, importPptx } from './pptx/import'
import type { ImportReport } from './pptx/import'
import { sanitizeWebUrl } from './webUrl'
import { normalizeVideoBlock } from './video'
import { blockMediaKeys } from './blockMedia'
import { DRAFT_STORE, withStore } from './idb'
import { DEFAULT_PARTICLES, mergeParticles } from '../ultra/particles'
import { normalizeForm } from '../ultra/particleForm'
import type { ParticleSettings } from '../types'

/** Ancien emplacement du brouillon (localStorage), conservé pour la reprise. */
const DRAFT_KEY = 'shadowrama-draft'
const RECENTS_KEY = 'shadowrama-recents'
const MAX_RECENTS = 8

export interface ProjectDraft {
  projectName: string | null
  filePath: string | null
  slides: Slide[]
  numbering: SlideNumbering
  /**
   * Vrai quand le brouillon contient des modifications absentes du `.shma`.
   * Sans ce drapeau, l'éditeur relancé considérait tout brouillon rattaché à un
   * fichier comme enregistré, et n'avertissait plus avant de l'écraser.
   */
  dirty: boolean
  savedAt: number
}

export interface RecentProject {
  filePath: string
  name: string
  openedAt: number
}

/** Erreur de lecture d'un projet, avec un message présentable à l'utilisateur. */
export class ProjectFormatError extends Error {}

/**
 * Le brouillon vit dans IndexedDB, plus dans localStorage.
 *
 * localStorage plafonne à quelques mégaoctets — qu'un projet illustré atteint
 * vite — et son écriture est synchrone : sérialiser toutes les diapositives
 * toutes les 500 ms bloquait le thread principal pendant la frappe. IndexedDB
 * n'impose ni ce plafond, ni ce blocage, et stocke les objets tels quels : plus
 * de `JSON.stringify` sur l'ensemble du projet à chaque autosauvegarde.
 */
const DRAFT_ID = 'current'

interface StoredDraft extends ProjectDraft {
  id: string
}

export async function saveDraft(
  projectName: string | null,
  filePath: string | null,
  slides: Slide[],
  numbering: SlideNumbering,
  dirty = false,
): Promise<boolean> {
  const draft: StoredDraft = { id: DRAFT_ID, projectName, filePath, slides, numbering, dirty, savedAt: Date.now() }
  try {
    await withStore(DRAFT_STORE, 'readwrite', s => s.put(draft))
    return true
  } catch {
    // Stockage indisponible ou refusé : l'échec de l'autosauvegarde ne doit pas
    // faire tomber l'éditeur. Le projet reste intact en mémoire et
    // enregistrable dans un .shma.
    return false
  }
}

export async function loadDraft(): Promise<ProjectDraft | null> {
  try {
    const stored = await withStore<StoredDraft | undefined>(
      DRAFT_STORE, 'readonly', s => s.get(DRAFT_ID) as IDBRequest<StoredDraft | undefined>,
    )
    if (stored) return parseDraft(stored)
  } catch {
    // On tente quand même la reprise depuis l'ancien emplacement.
  }
  return loadLegacyDraft()
}

/**
 * Brouillon laissé par une version antérieure dans localStorage.
 *
 * Sans cette reprise, la mise à jour ferait perdre le travail en cours à
 * quiconque avait l'éditeur ouvert sans avoir enregistré de `.shma`.
 */
function loadLegacyDraft(): ProjectDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    return parseDraft(JSON.parse(raw))
  } catch {
    return null
  }
}

function parseDraft(parsed: unknown): ProjectDraft | null {
  try {
    const draft = parsed as Partial<ProjectDraft>
    return {
      projectName: typeof draft.projectName === 'string' ? draft.projectName : null,
      filePath: typeof draft.filePath === 'string' ? draft.filePath : null,
      slides: normalizeSlides(draft.slides),
      numbering: normalizeNumbering(draft.numbering),
      // Brouillon d'une version antérieure, sans le drapeau : dans le doute, on
      // le tient pour modifié. Un avertissement de trop vaut mieux qu'une perte.
      dirty: typeof draft.dirty === 'boolean' ? draft.dirty : true,
      savedAt: typeof draft.savedAt === 'number' ? draft.savedAt : Date.now(),
    }
  } catch {
    return null
  }
}

export async function clearDraft(): Promise<void> {
  try {
    await withStore(DRAFT_STORE, 'readwrite', s => s.delete(DRAFT_ID))
  } catch {
    /* rien à nettoyer si le stockage est indisponible */
  }
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* idem */
  }
}

// ── Projets récents ─────────────────────────────────────────────────────────

export function loadRecents(): RecentProject[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENTS_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (r): r is RecentProject => typeof r?.filePath === 'string' && typeof r?.name === 'string'
    )
  } catch {
    return []
  }
}

export function rememberRecent(filePath: string, name: string) {
  try {
    const others = loadRecents().filter(r => r.filePath !== filePath)
    const next = [{ filePath, name, openedAt: Date.now() }, ...others].slice(0, MAX_RECENTS)
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next))
  } catch {
    // Sans historique des récents, l'application reste pleinement utilisable.
  }
}

export function forgetRecent(filePath: string) {
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(loadRecents().filter(r => r.filePath !== filePath)))
  } catch {
    /* idem */
  }
}

export function projectNameFromPath(filePath: string): string {
  return filePath.split(/[\\/]/).pop()!.replace(/\.shma$/i, '')
}

// ── Validation ──────────────────────────────────────────────────────────────

/**
 * Remet des données lues sur disque dans une forme sûre.
 *
 * Un `.shma` peut venir d'une version antérieure, avoir été édité à la main ou
 * être corrompu : plutôt que de faire confiance à `JSON.parse`, on ne garde que
 * ce qui est exploitable et on ignore les blocs d'un type inconnu (au lieu de
 * planter le rendu sur toute la présentation).
 */
function normalizeSlides(raw: unknown): Slide[] {
  if (!Array.isArray(raw)) throw new ProjectFormatError('Le projet ne contient aucune diapositive.')

  const slides: Slide[] = raw.map(slide => {
    const blocks = Array.isArray(slide?.blocks) ? slide.blocks : []
    const normalized: Slide = {
      id: typeof slide?.id === 'number' ? slide.id : nextId(),
      blocks: blocks.filter(isUsableBlock).map(normalizeBlock),
    }
    const transition = normalizeTransition((slide as { transition?: unknown })?.transition)
    if (transition) normalized.transition = transition
    const background = normalizeBackground((slide as { background?: unknown })?.background)
    if (background) normalized.background = background
    const duration = (slide as { duration?: unknown })?.duration
    if (typeof duration === 'number' && Number.isFinite(duration)) normalized.duration = duration
    const theme = normalizeTheme((slide as { theme?: unknown })?.theme)
    if (theme) normalized.theme = theme
    const composition = (slide as { composition?: unknown })?.composition
    if (typeof composition === 'string') normalized.composition = composition.slice(0, 40)
    return normalized
  })

  return slides.length > 0 ? slides : [{ id: nextId(), blocks: [] }]
}

function normalizeTransition(raw: unknown): SlideTransitionSettings | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const t = raw as Record<string, unknown>
  if (typeof t.preset !== 'string') return undefined
  return {
    preset: t.preset,
    speed: typeof t.speed === 'number' ? t.speed : undefined,
  }
}

/** Même logique de tri que `normalizeBlock` : on ne garde que des champs bien
 *  formés, un `.shma` corrompu ou édité à la main ne doit pas faire planter
 *  le rendu du fond. */
function normalizeBackground(raw: unknown): SlideBackground | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const b = raw as Record<string, unknown>
  if (b.type !== 'color' && b.type !== 'gradient' && b.type !== 'image') return undefined

  const background: SlideBackground = { type: b.type }

  if (typeof b.color === 'string') background.color = b.color

  if (b.gradient && typeof b.gradient === 'object') {
    const g = b.gradient as Record<string, unknown>
    if (typeof g.from === 'string' && typeof g.to === 'string' && typeof g.angle === 'number') {
      background.gradient = { from: g.from, to: g.to, angle: g.angle }
    }
  }

  if (typeof b.animated === 'boolean') background.animated = b.animated
  if (typeof b.image === 'string') background.image = b.image
  if (b.imageFit === 'cover' || b.imageFit === 'contain') background.imageFit = b.imageFit

  if (b.overlay && typeof b.overlay === 'object') {
    const o = b.overlay as Record<string, unknown>
    if (typeof o.color === 'string' && typeof o.opacity === 'number') {
      background.overlay = { color: o.color, opacity: o.opacity }
    }
  }

  const particles = normalizeParticles(b.particles)
  if (particles) background.particles = particles

  const living = normalizeLiving(b.living)
  if (living) background.living = living

  return background
}

/**
 * Les particules sont arrivées en 0.19 : un projet plus ancien n'a tout
 * simplement pas le champ, et un projet plus récent peut en avoir un incomplet
 * si les réglages évoluent encore. On ne valide donc que les types, et
 * `mergeParticles` comble le reste avec les valeurs par défaut.
 */
function normalizeParticles(raw: unknown): ParticleSettings | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const p = raw as Record<string, unknown>

  const partial: Partial<ParticleSettings> = {}
  if (typeof p.enabled === 'boolean') partial.enabled = p.enabled
  if (typeof p.count === 'number') partial.count = Math.max(0, Math.min(600, p.count))
  if (typeof p.shape === 'string') partial.shape = p.shape as ParticleSettings['shape']
  if (typeof p.motion === 'string') partial.motion = p.motion as ParticleSettings['motion']
  if (typeof p.speed === 'number') partial.speed = p.speed
  if (typeof p.size === 'number') partial.size = p.size
  if (typeof p.sizeVariation === 'number') partial.sizeVariation = p.sizeVariation
  if (typeof p.opacity === 'number') partial.opacity = p.opacity
  if (typeof p.glow === 'number') partial.glow = p.glow
  if (typeof p.additive === 'boolean') partial.additive = p.additive
  if (typeof p.twinkle === 'boolean') partial.twinkle = p.twinkle
  if (typeof p.rotate === 'boolean') partial.rotate = p.rotate
  if (typeof p.direction === 'number') partial.direction = p.direction
  if (typeof p.image === 'string') partial.image = p.image
  if (typeof p.imageTint === 'boolean') partial.imageTint = p.imageTint

  if (Array.isArray(p.colors)) {
    const colors = p.colors.filter((c): c is string => typeof c === 'string').slice(0, 4)
    if (colors.length) partial.colors = colors
  }

  if (p.links && typeof p.links === 'object') {
    const l = p.links as Record<string, unknown>
    partial.links = {
      enabled: typeof l.enabled === 'boolean' ? l.enabled : DEFAULT_PARTICLES.links.enabled,
      distance: typeof l.distance === 'number' ? l.distance : DEFAULT_PARTICLES.links.distance,
      width: typeof l.width === 'number' ? l.width : DEFAULT_PARTICLES.links.width,
      color: typeof l.color === 'string' ? l.color : undefined,
    }
  }

  if (p.mouse && typeof p.mouse === 'object') {
    const m = p.mouse as Record<string, unknown>
    partial.mouse = {
      mode: typeof m.mode === 'string' ? (m.mode as ParticleSettings['mouse']['mode']) : DEFAULT_PARTICLES.mouse.mode,
      radius: typeof m.radius === 'number' ? m.radius : DEFAULT_PARTICLES.mouse.radius,
      strength: typeof m.strength === 'number' ? m.strength : DEFAULT_PARTICLES.mouse.strength,
    }
  }

  // Arrivés après la 1.3 : absents d'un fichier plus ancien, qui garde donc son rendu.
  const share = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.min(1, v) : undefined)
  const depth = share(p.depth)
  const quiet = share(p.quiet)
  const trail = share(p.trail)
  const form = normalizeForm(p.form)
  if (depth) partial.depth = depth
  if (quiet) partial.quiet = quiet
  if (trail) partial.trail = trail
  if (p.burst === true) partial.burst = true
  if (form) partial.form = form

  return mergeParticles(partial)
}

function isUsableBlock(block: unknown): boolean {
  if (!block || typeof block !== 'object') return false
  const b = block as Record<string, unknown>
  return isKnownBlockType(b.type)
    && typeof b.x === 'number' && typeof b.y === 'number'
    && typeof b.width === 'number' && typeof b.height === 'number'
}

function normalizeBlock(block: BlockData): BlockData {
  // `properties` était autrefois recopié dans chaque bloc puis sérialisé. On le
  // retire à la lecture : les champs éditables viennent désormais de la config
  // du type (voir getBlockProperties), donc un projet ancien profite des champs
  // ajoutés depuis.
  const clean = { ...block } as BlockData & { properties?: unknown }
  delete clean.properties
  if (typeof clean.id !== 'number') clean.id = nextId()

  // Une police inconnue (projet d'une autre version) retombe sur la police par défaut.
  const family = normalizeFontFamily((clean as { fontFamily?: unknown }).fontFamily)
  if (family) clean.fontFamily = family
  else delete clean.fontFamily

  // Un carrousel sans tableau `items` ferait planter le rendu : même principe
  // que normalizeBackground, on ne garde que ce qui est exploitable.
  if (clean.type === 'carousel') {
    const raw = (clean as { items?: unknown }).items
    const items = Array.isArray(raw) ? raw : []
    ;(clean as { items: unknown }).items = items
      .filter((it): it is Record<string, unknown> => !!it && typeof it === 'object' && typeof it.src === 'string')
      .map(it => ({ ...it, id: typeof it.id === 'number' ? it.id : nextId() }))
  }

  // Un graphique sans liste de données exploitable ferait planter le rendu.
  if (clean.type === 'chart') {
    clean.data = normalizeChartData((clean as { data?: unknown }).data, nextId)
    if (clean.data.length === 0) clean.data = [{ id: nextId(), label: '', value: 0 }]
    // Un graphique d'avant les styles garde son aspect.
    if (!isLookId(clean.look)) clean.look = 'classic'
    if (!['click', 'auto', 'none'].includes(clean.story ?? '')) delete clean.story
    // Textes facultatifs, absents des anciens projets : autre chose que du texte est écarté.
    for (const key of ['title', 'annotation', 'totalLabel'] as const) {
      if (typeof clean[key] !== 'string') delete clean[key]
    }
  }

  // Un tableau sans grille exploitable ferait planter le rendu.
  if (clean.type === 'table') {
    clean.cells = normalizeCells((clean as { cells?: unknown }).cells)
  }

  if (clean.type === 'webview') {
    clean.url = sanitizeWebUrl((clean as { url?: unknown }).url)
  }

  if (clean.type === 'video') return normalizeVideoBlock(clean)

  return clean as BlockData
}

// ── Lecture / écriture ──────────────────────────────────────────────────────

function serializeManifest(slides: Slide[], numbering: SlideNumbering): string {
  return JSON.stringify({ version: 2, slides, numbering })
}

// Médias réellement référencés par un bloc image : tout le reste est du déchet
// laissé par un bloc supprimé ou une image remplacée. Le presse-papiers compte
// comme une référence, sinon couper une image puis enregistrer avant de coller
// la ferait disparaître.
export function collectUsedMediaKeys(slides: Slide[]): Set<string> {
  const keys = new Set<string>(clipboardMediaKeys())
  for (const slide of slides) {
    for (const block of slide.blocks) {
      for (const key of blockMediaKeys(block)) keys.add(key)
    }
    if (slide.background?.type === 'image' && slide.background.image?.startsWith('media/')) {
      keys.add(slide.background.image)
    }
    // Sans cette ligne, l'image des particules serait purgée à l'enregistrement.
    const particleImage = slide.background?.particles?.image
    if (particleImage?.startsWith('media/')) keys.add(particleImage)
  }
  return keys
}

function mediaToWrite(slides: Slide[]) {
  return getAllMediaForSave(collectUsedMediaKeys(slides))
}

export async function saveProjectAs(
  slides: Slide[],
  defaultName: string,
  numbering: SlideNumbering,
): Promise<string | null> {
  return window.fileAPI.saveProjectAs(serializeManifest(slides, numbering), await mediaToWrite(slides), defaultName)
}

export async function saveProjectToPath(
  slides: Slide[],
  filePath: string,
  numbering: SlideNumbering,
): Promise<string> {
  return window.fileAPI.saveProject(filePath, serializeManifest(slides, numbering), await mediaToWrite(slides))
}

export interface OpenedProject {
  slides: Slide[]
  numbering: SlideNumbering
  filePath: string
}

export async function openProject(): Promise<OpenedProject | null> {
  const result = await window.fileAPI.openProject()
  if (!result) return null
  return { ...readManifest(result.manifestJson, result.media), filePath: result.filePath }
}

/** Ouvre un chemin connu (projets récents), sans boîte de dialogue. */
export async function openProjectAt(filePath: string): Promise<OpenedProject> {
  const result = await window.fileAPI.openProjectAt(filePath)
  return { ...readManifest(result.manifestJson, result.media), filePath: result.filePath }
}

export interface ImportedPresentation {
  slides: Slide[]
  numbering: SlideNumbering
  /** Nom du fichier sans extension, repris comme nom de projet. */
  name: string
  report: ImportReport
}

/**
 * Importe un diaporama PowerPoint (.pptx).
 *
 * Le projet obtenu n'a pas de fichier .shma : il reste « non enregistré » jusqu'à
 * la première sauvegarde. Les diapositives repassent par `parseManifestSlides`,
 * comme tout ce qui vient de l'extérieur du programme.
 */
export async function importPowerPoint(): Promise<ImportedPresentation | null> {
  const picked = await window.fileAPI.openPptx()
  if (!picked) return null

  let result: Awaited<ReturnType<typeof importPptx>>
  try {
    result = await importPptx(picked.data)
  } catch (err) {
    if (err instanceof PptxFormatError) throw new ProjectFormatError(err.message)
    throw err
  }

  const slides = parseManifestSlides(JSON.stringify({ version: 2, slides: result.slides }))

  // Le projet importé remplace l'actuel : ses médias aussi.
  clearMediaStore()
  for (const m of result.media) registerMedia(m.key, m.data, m.mimeType)

  return {
    slides,
    numbering: DEFAULT_NUMBERING,
    name: picked.filePath.split(/[\\/]/).pop()!.replace(/\.pptx$/i, ''),
    report: result.report,
  }
}

/**
 * Partie purement décisionnelle de la lecture d'un projet : du texte vers des
 * diapositives valides, sans toucher au store média. Exportée pour être testable
 * seule — c'est le point d'entrée de toute donnée venue du disque.
 */
export function parseManifestSlides(manifestJson: string): Slide[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(manifestJson)
  } catch {
    throw new ProjectFormatError("Le fichier est illisible : son contenu n'est pas un projet valide.")
  }

  // v1 : le manifeste était directement le tableau de diapositives.
  const rawSlides = Array.isArray(parsed)
    ? parsed
    : (parsed as { slides?: unknown })?.slides

  return normalizeSlides(rawSlides)
}

/**
 * Numérotation d'un manifeste. Jamais bloquante : `parseManifestSlides` a déjà
 * validé le fichier, et un champ absent ou abîmé retombe sur les défauts
 * (numérotation coupée) plutôt que de refuser le projet.
 */
export function parseManifestNumbering(manifestJson: string): SlideNumbering {
  try {
    const parsed = JSON.parse(manifestJson) as { numbering?: unknown } | unknown[] | null
    if (!parsed || Array.isArray(parsed)) return normalizeNumbering(undefined)
    return normalizeNumbering(parsed.numbering)
  } catch {
    return normalizeNumbering(undefined)
  }
}

function readManifest(
  manifestJson: string,
  media: { key: string; data: Uint8Array }[],
): { slides: Slide[]; numbering: SlideNumbering } {
  const slides = parseManifestSlides(manifestJson)
  const numbering = parseManifestNumbering(manifestJson)

  clearMediaStore()
  for (const m of media) {
    registerMedia(m.key, m.data, guessMimeType(m.key))
  }

  return { slides, numbering }
}

function guessMimeType(filename: string): string {
  if (filename.endsWith('.png')) return 'image/png'
  if (filename.endsWith('.jpg') || filename.endsWith('.jpeg')) return 'image/jpeg'
  if (filename.endsWith('.webp')) return 'image/webp'
  if (filename.endsWith('.gif')) return 'image/gif'
  if (filename.endsWith('.mp4') || filename.endsWith('.m4v')) return 'video/mp4'
  if (filename.endsWith('.webm')) return 'video/webm'
  if (filename.endsWith('.ogv') || filename.endsWith('.ogg')) return 'video/ogg'
  if (filename.endsWith('.mov')) return 'video/quicktime'
  if (filename.endsWith('.mkv')) return 'video/x-matroska'
  return 'application/octet-stream'
}