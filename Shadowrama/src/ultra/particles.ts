import type {
  ParticleMotion,
  ParticleMouseMode,
  ParticleSettings,
  ParticleShape,
} from '../types'

import { resolveMedia } from '../utils/mediaStore'
import { formPoints } from './particleForm'

/** Vitesse de référence, en pixels par seconde, pour `speed = 1`. */
const BASE_SPEED = 34
/** Au-delà, le calcul des liens (O(n²)) coûte plus qu'il n'apporte. */
const LINK_LIMIT = 220
const MAX_DPR = 2
const TWO_PI = Math.PI * 2

/** Durée de l'éclosion depuis le centre, en secondes. */
const BURST_SECONDS = 1.5
/** Temps que met une particule à rejoindre sa place dans un mot. */
const FORM_SECONDS = 1.6
/** Largeur du fondu autour d'une zone calme, en pixels. */
const QUIET_MARGIN = 34
/** Une traînée complète couvre environ une seconde. */
const TRAIL_POINTS = 20
const TRAIL_STEP = 0.05

export interface QuietZone { x: number; y: number; width: number; height: number }

/** 1 dans une zone à préserver, 0 à distance, en fondu entre les deux. */
export function quietness(x: number, y: number, zones: QuietZone[]): number {
  let max = 0
  for (const z of zones) {
    const dx = Math.max(z.x - x, 0, x - z.x - z.width)
    const dy = Math.max(z.y - y, 0, y - z.y - z.height)
    max = Math.max(max, 1 - Math.hypot(dx, dy) / QUIET_MARGIN)
  }
  return max
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (u: number) => 1 - (1 - u) ** 3
const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2)
/** Multiplicateur de taille et de vitesse selon la profondeur : les plans lointains sont les plus peuplés. */
export const depthScale = (z: number, depth: number) => 1 + depth * (0.45 + 1.5 * z ** 1.8 - 1)

export const PARTICLE_SHAPES: { value: ParticleShape; label: string }[] = [
  { value: 'circle', label: 'Point' },
  { value: 'glow', label: 'Halo' },
  { value: 'square', label: 'Carré' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'star', label: 'Étoile' },
  { value: 'ring', label: 'Anneau' },
  { value: 'line', label: 'Trait' },
  { value: 'cross', label: 'Croix' },
]

export const PARTICLE_MOTIONS: { value: ParticleMotion; label: string }[] = [
  { value: 'drift', label: 'Dérive' },
  { value: 'stream', label: 'Flux' },
  { value: 'rise', label: 'Montée' },
  { value: 'fall', label: 'Chute' },
  { value: 'swirl', label: 'Tourbillon' },
  { value: 'wave', label: 'Ondulation' },
  { value: 'pulse', label: 'Pulsation' },
]

export const PARTICLE_MOUSE_MODES: { value: ParticleMouseMode; label: string }[] = [
  { value: 'none', label: 'Aucune' },
  { value: 'repel', label: 'Repousser' },
  { value: 'attract', label: 'Attirer' },
  { value: 'grow', label: 'Grossir' },
  { value: 'connect', label: 'Relier' },
]

export const DEFAULT_PARTICLES: ParticleSettings = {
  enabled: true,
  count: 80,
  shape: 'circle',
  motion: 'drift',
  speed: 1,
  size: 3,
  sizeVariation: 0.5,
  opacity: 0.75,
  colors: ['#7c5cff', '#00d4ff'],
  glow: 8,
  additive: true,
  twinkle: false,
  rotate: false,
  direction: 45,
  links: { enabled: false, distance: 120, width: 1 },
  mouse: { mode: 'repel', radius: 140, strength: 1 },
}

/**
 * Complète un réglage partiel — un `.shma` ancien, ou une valeur bricolée à la
 * main — pour que le moteur n'ait jamais à composer avec un champ manquant.
 */
export function mergeParticles(partial?: Partial<ParticleSettings> | null): ParticleSettings {
  return {
    ...DEFAULT_PARTICLES,
    ...(partial ?? {}),
    colors: partial?.colors?.length ? [...partial.colors] : [...DEFAULT_PARTICLES.colors],
    links: { ...DEFAULT_PARTICLES.links, ...(partial?.links ?? {}) },
    mouse: { ...DEFAULT_PARTICLES.mouse, ...(partial?.mouse ?? {}) },
  }
}

export const PARTICLE_PRESETS: { id: string; label: string; settings: ParticleSettings }[] = [
  {
    id: 'poussiere',
    label: 'Poussière',
    settings: mergeParticles({
      count: 90, shape: 'circle', motion: 'drift', speed: 0.5, size: 2,
      sizeVariation: 0.7, opacity: 0.55, colors: ['#ffffff', '#cbd5ff'],
      glow: 6, twinkle: true, mouse: { mode: 'repel', radius: 130, strength: 1 },
    }),
  },
  {
    id: 'constellation',
    label: 'Constellation',
    settings: mergeParticles({
      count: 70, shape: 'circle', motion: 'drift', speed: 0.45, size: 2.4,
      sizeVariation: 0.3, opacity: 0.8, colors: ['#7c5cff', '#00d4ff'],
      glow: 4, additive: false,
      links: { enabled: true, distance: 130, width: 1 },
      mouse: { mode: 'connect', radius: 170, strength: 1 },
    }),
  },
  {
    id: 'neige',
    label: 'Neige',
    settings: mergeParticles({
      count: 140, shape: 'circle', motion: 'fall', speed: 0.8, size: 3,
      sizeVariation: 0.8, opacity: 0.85, colors: ['#ffffff'],
      glow: 5, twinkle: false, mouse: { mode: 'repel', radius: 120, strength: 0.8 },
    }),
  },
  {
    id: 'bulles',
    label: 'Bulles',
    settings: mergeParticles({
      count: 55, shape: 'ring', motion: 'rise', speed: 0.7, size: 9,
      sizeVariation: 0.9, opacity: 0.5, colors: ['#8ee7ff', '#ffffff'],
      glow: 10, mouse: { mode: 'attract', radius: 160, strength: 0.9 },
    }),
  },
  {
    id: 'braises',
    label: 'Braises',
    settings: mergeParticles({
      count: 120, shape: 'glow', motion: 'rise', speed: 1.2, size: 4,
      sizeVariation: 0.9, opacity: 0.85, colors: ['#ff9b3d', '#ff4d4d', '#ffd166'],
      glow: 16, twinkle: true, mouse: { mode: 'repel', radius: 150, strength: 1.4 },
    }),
  },
  {
    id: 'confettis',
    label: 'Confettis',
    settings: mergeParticles({
      count: 110, shape: 'square', motion: 'stream', direction: 105, speed: 1.4,
      size: 5, sizeVariation: 0.6, opacity: 1, additive: false, rotate: true,
      colors: ['#7c5cff', '#ff5cd6', '#00d4ff', '#ffd166'],
      glow: 0, mouse: { mode: 'repel', radius: 140, strength: 1.2 },
    }),
  },
  {
    id: 'nebuleuse',
    label: 'Nébuleuse',
    settings: mergeParticles({
      count: 130, shape: 'glow', motion: 'swirl', speed: 0.6, size: 6,
      sizeVariation: 1, opacity: 0.5, colors: ['#7c5cff', '#ff5cd6'],
      glow: 22, twinkle: true, mouse: { mode: 'grow', radius: 180, strength: 1.2 },
    }),
  },
  {
    id: 'etoiles',
    label: 'Étoiles',
    settings: mergeParticles({
      count: 60, shape: 'star', motion: 'pulse', speed: 0.8, size: 5,
      sizeVariation: 0.8, opacity: 0.9, colors: ['#ffffff', '#ffe9a8'],
      glow: 12, twinkle: true, rotate: true,
      mouse: { mode: 'grow', radius: 150, strength: 1.5 },
    }),
  },
  {
    id: 'cometes',
    label: 'Comètes',
    settings: mergeParticles({
      count: 40, shape: 'glow', motion: 'stream', direction: 155, speed: 3,
      size: 2.5, sizeVariation: 0.7, opacity: 0.9, colors: ['#ffffff', '#9ecbff'],
      glow: 8, trail: 1, depth: 0.8, mouse: { mode: 'none', radius: 140, strength: 1 },
    }),
  },
  {
    id: 'profondeur',
    label: 'Profondeur',
    settings: mergeParticles({
      count: 130, shape: 'circle', motion: 'drift', speed: 0.6, size: 4,
      sizeVariation: 0.4, opacity: 0.8, colors: ['#7c5cff', '#00d4ff', '#ffffff'],
      glow: 10, depth: 1, mouse: { mode: 'none', radius: 140, strength: 1 },
    }),
  },
]

// ── Moteur ──────────────────────────────────────────────────────────────────

export interface Particle {
  x: number; y: number
  /** Ancre : point de repos pour `pulse`, ligne de base pour `wave`. */
  bx: number; by: number
  /** Direction unitaire (dérive et flux). */
  dx: number; dy: number
  /** Facteur de vitesse propre, pour éviter un banc de poissons uniforme. */
  sf: number
  /** Décalage dû au curseur, ramené à zéro en douceur. */
  ox: number; oy: number
  /** Graines stables : la taille et la couleur d'une particule ne sautent pas
   *  quand l'utilisateur bouge un curseur de réglage. */
  seedR: number; seedC: number
  /** Plan, de 0 (lointain) à 1 (proche). */
  seedZ: number
  r: number
  color: string
  phase: number
  angle: number; spin: number
  orbitR: number; orbitA: number; orbitS: number
  /** Position et rendu calculés pour la frame courante (liens compris). */
  cx: number; cy: number; cr: number; ca: number
  /** Effacement en cours derrière un texte, 0–1. */
  q: number
  /** Positions récentes, x puis y, de la plus ancienne à la plus récente. */
  trail: number[]
}

export interface ParticleSnapshot {
  list: Particle[]
  t: number
}

export interface ParticleField {
  update(next: ParticleSettings): void
  setInteractive(value: boolean): void
  setQuietZones(zones: QuietZone[]): void
  snapshot(): ParticleSnapshot
  destroy(): void
}

function hexToRgba(hex: string, alpha: number): string {
  let clean = hex.replace('#', '').trim()
  if (clean.length === 3) clean = clean.split('').map(c => c + c).join('')
  const r = parseInt(clean.substring(0, 2), 16)
  const g = parseInt(clean.substring(2, 4), 16)
  const b = parseInt(clean.substring(4, 6), 16)
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return `rgba(255,255,255,${alpha})`
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const NOOP_FIELD: ParticleField = {
  update: () => {},
  setInteractive: () => {},
  setQuietZones: () => {},
  snapshot: () => ({ list: [], t: 0 }),
  destroy: () => {},
}

/**
 * Anime un champ de particules dans un `<canvas>` qui recouvre la diapositive.
 *
 * Le canvas se redimensionne seul (ResizeObserver) : l'appelant n'a qu'à le
 * poser en `position: absolute; inset: 0`. La boucle se met en pause quand
 * l'onglet passe en arrière-plan.
 */
export function createParticleField(
  canvas: HTMLCanvasElement,
  initial: ParticleSettings,
  options: {
    interactive?: boolean
    resume?: ParticleSnapshot
    zones?: QuietZone[]
    /** Secondes avant l'éclosion ou la formation, le temps d'une transition. */
    delay?: number
    /** Mise en place déjà terminée (éditeur, capture d'image). */
    settled?: boolean
  } = {},
): ParticleField {
  const ctx = canvas.getContext('2d')
  if (!ctx) return NOOP_FIELD

  let settings = mergeParticles(initial)
  let interactive = options.interactive ?? true

  let W = 0
  let H = 0
  let list: Particle[] = []
  let raf = 0
  let last = 0
  let t = options.settled ? 10 : -(options.delay ?? 0)
  let zones = options.zones ?? []
  let lastSample = 0
  /** Position du curseur par rapport au centre (−1 à 1), lissée pour la parallaxe. */
  const sway = { x: 0, y: 0 }

  // ── Image des particules ──
  // L'image est réduite une fois pour toutes dans un petit canvas : une photo de
  // 4000 px dessinée des centaines de fois par image coûterait cher pour un
  // motif de quelques pixels. Les versions teintées sont mises en cache.
  const SPRITE_MAX = 160
  let sprite: HTMLCanvasElement | null = null
  let spriteKey = ''
  const tinted = new Map<string, HTMLCanvasElement>()

  function loadSprite() {
    const key = settings.shape === 'image' ? settings.image ?? '' : ''
    if (key === spriteKey) return
    spriteKey = key
    sprite = null
    tinted.clear()
    if (!key) return
    const src = key.startsWith('media/') ? resolveMedia(key) : key
    if (!src) return
    const img = new Image()
    img.onload = () => {
      // Réglage changé ou champ détruit pendant le chargement : on abandonne.
      if (spriteKey !== key || !img.naturalWidth || !img.naturalHeight) return
      const scale = Math.min(1, SPRITE_MAX / Math.max(img.naturalWidth, img.naturalHeight))
      const small = document.createElement('canvas')
      small.width = Math.max(1, Math.round(img.naturalWidth * scale))
      small.height = Math.max(1, Math.round(img.naturalHeight * scale))
      small.getContext('2d')?.drawImage(img, 0, 0, small.width, small.height)
      sprite = small
      stamps.clear()
    }
    img.src = src
  }

  /** Silhouette de l'image remplie d'une couleur (l'alpha d'origine est gardé). */
  function tintedSprite(color: string): HTMLCanvasElement | null {
    if (!sprite) return null
    const cached = tinted.get(color)
    if (cached) return cached
    const out = document.createElement('canvas')
    out.width = sprite.width
    out.height = sprite.height
    const oc = out.getContext('2d')
    if (!oc) return sprite
    oc.drawImage(sprite, 0, 0)
    oc.globalCompositeOperation = 'source-in'
    oc.fillStyle = color
    oc.fillRect(0, 0, out.width, out.height)
    tinted.set(color, out)
    return out
  }

  // ── Tampons ──
  // Un halo flou recalculé pour chaque particule à chaque image coûte presque tout
  // le temps de dessin : on le trace une fois par couleur et par taille, puis on le
  // recopie. Les tailles sont regroupées par paliers de 15 % et ajustées à la copie.
  const stamps = new Map<string, { canvas: HTMLCanvasElement; r: number; half: number }>()
  let stampKey = ''
  const EXTENT: Record<ParticleShape, number> = {
    circle: 1, glow: 2.6, square: 1.45, triangle: 1.4, star: 1.4, ring: 1.2, line: 1.9, cross: 1.4, image: 1.7,
  }
  let dpr = 1

  function stampFor(color: string, r: number) {
    const key = `${settings.shape}|${settings.glow}|${settings.additive}|${settings.imageTint}|${settings.image}|${dpr}`
    if (key !== stampKey || stamps.size > 300) {
      stamps.clear()
      stampKey = key
    }
    const level = Math.round(Math.log(r) / 0.15)
    const id = `${color}|${level}`
    const cached = stamps.get(id)
    if (cached) return cached
    const size = Math.exp(level * 0.15)
    // L'ombre d'un canvas se mesure en pixels réels, sans tenir compte de l'échelle.
    const half = Math.ceil((size * (EXTENT[settings.shape] ?? 1.5) + (settings.glow * 1.5) / dpr + 1) * dpr)
    const out = document.createElement('canvas')
    out.width = half * 2
    out.height = half * 2
    const oc = out.getContext('2d')
    if (oc) {
      oc.setTransform(dpr, 0, 0, dpr, half, half)
      if (settings.additive) oc.globalCompositeOperation = 'lighter'
      oc.fillStyle = color
      if (settings.glow > 0) {
        oc.shadowBlur = settings.glow
        oc.shadowColor = color
      }
      drawShape(oc, color, size)
    }
    const stamp = { canvas: out, r: size, half: half / dpr }
    stamps.set(id, stamp)
    return stamp
  }

  // ── Formation d'un mot ou d'une icône ──
  let places: [number, number][] = []
  let formKey = ''
  function loadForm() {
    const key = settings.form && W > 0 && H > 0 ? `${JSON.stringify(settings.form)}|${list.length}|${(W / H).toFixed(2)}` : ''
    if (key === formKey) return
    formKey = key
    places = key ? formPoints(settings.form!, list.length, W / H) : []
    // La police du mot peut arriver après la première mesure.
    if (key && settings.form!.kind === 'text' && !document.fonts?.check('600 40px Inter')) {
      document.fonts?.load('600 40px Inter').then(() => {
        if (formKey === key) places = formPoints(settings.form!, list.length, W / H)
      }).catch(() => {})
    }
  }

  const pointer = { x: 0, y: 0, active: false }

  // ── Fabrication ──

  function directionFor(): { x: number; y: number } {
    if (settings.motion === 'stream') {
      const a = (settings.direction * Math.PI) / 180
      // ±12° de dispersion : un flux parfaitement parallèle fait mécanique.
      const jitter = (Math.random() - 0.5) * 0.42
      return { x: Math.cos(a + jitter), y: Math.sin(a + jitter) }
    }
    const a = Math.random() * TWO_PI
    return { x: Math.cos(a), y: Math.sin(a) }
  }

  function refresh(p: Particle) {
    const v = settings.sizeVariation
    p.r = Math.max(0.4, settings.size * (1 - v / 2 + p.seedR * v))
    const colors = settings.colors.length ? settings.colors : DEFAULT_PARTICLES.colors
    p.color = colors[Math.min(colors.length - 1, Math.floor(p.seedC * colors.length))]
  }

  function initOrbit(p: Particle) {
    const span = Math.max(W, H) || 960
    p.orbitR = span * (0.08 + Math.random() * 0.46)
    p.orbitA = Math.random() * TWO_PI
    p.orbitS = (0.12 + Math.random() * 0.38) * (Math.random() < 0.5 ? -1 : 1)
  }

  function makeParticle(): Particle {
    const dir = directionFor()
    const p: Particle = {
      x: Math.random() * (W || 960),
      y: Math.random() * (H || 540),
      bx: 0, by: 0,
      dx: dir.x, dy: dir.y,
      sf: 0.6 + Math.random() * 0.8,
      ox: 0, oy: 0,
      seedR: Math.random(), seedC: Math.random(), seedZ: Math.random(),
      r: 1, color: '#ffffff',
      phase: Math.random() * TWO_PI,
      angle: Math.random() * TWO_PI,
      spin: (Math.random() - 0.5) * 1.6,
      orbitR: 0, orbitA: 0, orbitS: 0,
      cx: 0, cy: 0, cr: 1, ca: 1, q: -1, trail: [],
    }
    p.bx = p.x
    p.by = p.y
    initOrbit(p)
    refresh(p)
    return p
  }

  /** Ajuste l'effectif sans tout recréer : bouger le curseur « Quantité » ne
   *  doit pas rebattre les cartes de toutes les particules déjà en place. */
  function syncCount() {
    const target = Math.max(0, Math.round(settings.count))
    while (list.length > target) list.pop()
    while (list.length < target) list.push(makeParticle())
  }

  function reseedDirections() {
    for (const p of list) {
      const dir = directionFor()
      p.dx = dir.x
      p.dy = dir.y
      p.bx = p.x
      p.by = p.y
      initOrbit(p)
    }
  }

  // ── Dimensions ──

  function resize() {
    const nextW = canvas.clientWidth
    const nextH = canvas.clientHeight
    if (nextW === W && nextH === H) return

    const ratioX = W > 0 ? nextW / W : 1
    const ratioY = H > 0 ? nextH / H : 1
    W = nextW
    H = nextH

    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    canvas.width = Math.max(1, Math.round(W * dpr))
    canvas.height = Math.max(1, Math.round(H * dpr))
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)

    for (const p of list) {
      p.x *= ratioX; p.y *= ratioY
      p.bx *= ratioX; p.by *= ratioY
      p.trail.length = 0
    }
    loadForm()
  }

  // ── Curseur ──

  function onMouseMove(e: MouseEvent) {
    if (!interactive) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    // Le canvas est mis à l'échelle par le zoom de l'éditeur ou par la scène de
    // présentation : on repasse en coordonnées logiques via le ratio du rect.
    pointer.x = (e.clientX - rect.left) * (W / rect.width)
    pointer.y = (e.clientY - rect.top) * (H / rect.height)
    pointer.active = true
  }

  function onMouseLeave() {
    pointer.active = false
  }

  // ── Rendu ──

  /** Trace une particule droite, centrée sur l'origine : c'est la copie du tampon qui la place et la tourne. */
  function drawShape(c: CanvasRenderingContext2D, color: string, r: number) {
    switch (settings.shape) {
      case 'circle':
        c.beginPath()
        c.arc(0, 0, r, 0, TWO_PI)
        c.fill()
        break

      case 'glow': {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(0.5, r * 2.6))
        g.addColorStop(0, hexToRgba(color, 1))
        g.addColorStop(0.4, hexToRgba(color, 0.45))
        g.addColorStop(1, hexToRgba(color, 0))
        c.fillStyle = g
        c.beginPath()
        c.arc(0, 0, r * 2.6, 0, TWO_PI)
        c.fill()
        break
      }

      case 'square':
        c.fillRect(-r, -r, r * 2, r * 2)
        break

      case 'triangle':
        c.beginPath()
        c.moveTo(0, -r * 1.15)
        c.lineTo(r, r * 0.85)
        c.lineTo(-r, r * 0.85)
        c.closePath()
        c.fill()
        break

      case 'star': {
        c.beginPath()
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? r * 1.35 : r * 0.55
          const a = (i * Math.PI) / 5 - Math.PI / 2
          const px = Math.cos(a) * rad
          const py = Math.sin(a) * rad
          if (i === 0) c.moveTo(px, py)
          else c.lineTo(px, py)
        }
        c.closePath()
        c.fill()
        break
      }

      case 'ring':
        c.lineWidth = Math.max(0.6, r * 0.28)
        c.strokeStyle = color
        c.beginPath()
        c.arc(0, 0, r, 0, TWO_PI)
        c.stroke()
        break

      case 'line':
        c.lineWidth = Math.max(0.6, r * 0.45)
        c.strokeStyle = color
        c.beginPath()
        c.moveTo(-r * 1.6, 0)
        c.lineTo(r * 1.6, 0)
        c.stroke()
        break

      case 'image': {
        const source = settings.imageTint ? tintedSprite(color) : sprite
        if (!source) {
          // Image absente ou pas encore chargée : des points, pour ne rien laisser de vide.
          c.beginPath()
          c.arc(0, 0, r, 0, TWO_PI)
          c.fill()
          break
        }
        // r est un rayon : le plus grand côté de l'image fait environ 3,2 r.
        const side = r * 3.2
        const aspect = source.width / source.height
        const w = aspect >= 1 ? side : side * aspect
        const h = aspect >= 1 ? side / aspect : side
        c.drawImage(source, -w / 2, -h / 2, w, h)
        break
      }

      case 'cross':
        c.lineWidth = Math.max(0.6, r * 0.35)
        c.strokeStyle = color
        c.beginPath()
        c.moveTo(-r * 1.2, 0); c.lineTo(r * 1.2, 0)
        c.moveTo(0, -r * 1.2); c.lineTo(0, r * 1.2)
        c.stroke()
        break
    }
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)

    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    t += dt

    const c = ctx!
    c.clearRect(0, 0, W, H)
    if (W === 0 || H === 0 || list.length === 0) return

    const base = BASE_SPEED * settings.speed
    const useMouse = interactive && pointer.active && settings.mouse.mode !== 'none'
    const decay = Math.min(1, 2.4 * dt)
    const depth = settings.depth ?? 0
    const quiet = settings.quiet ?? 0
    const trail = settings.trail ?? 0
    const settle = Math.min(1, 3 * dt)
    const follow = depth > 0 && interactive && pointer.active
    sway.x += ((follow ? pointer.x / W * 2 - 1 : 0) - sway.x) * settle
    sway.y += ((follow ? pointer.y / H * 2 - 1 : 0) - sway.y) * settle
    const unit = W / 960
    const sample = trail > 0 && Math.abs(t - lastSample) >= TRAIL_STEP
    if (sample) lastSample = t

    // ── 1. Mise à jour ──
    for (let i = 0; i < list.length; i++) {
      const p = list[i]
      const plane = depthScale(p.seedZ, depth)
      const v = base * plane
      switch (settings.motion) {
        case 'drift':
        case 'stream':
          p.x += p.dx * v * p.sf * dt
          p.y += p.dy * v * p.sf * dt
          if (p.x < -p.r * 3) p.x = W + p.r * 3
          else if (p.x > W + p.r * 3) p.x = -p.r * 3
          if (p.y < -p.r * 3) p.y = H + p.r * 3
          else if (p.y > H + p.r * 3) p.y = -p.r * 3
          break

        case 'rise':
          p.y -= v * p.sf * dt
          p.x += Math.sin(t * 0.9 + p.phase) * v * 0.3 * dt
          if (p.y < -p.r * 3) { p.y = H + p.r * 3; p.x = Math.random() * W }
          break

        case 'fall':
          p.y += v * p.sf * dt
          p.x += Math.sin(t * 0.7 + p.phase) * v * 0.4 * dt
          if (p.y > H + p.r * 3) { p.y = -p.r * 3; p.x = Math.random() * W }
          break

        case 'swirl':
          p.orbitA += p.orbitS * settings.speed * dt
          p.x = W / 2 + Math.cos(p.orbitA) * p.orbitR
          // Ellipse plutôt que cercle : la diapositive est en 16/9.
          p.y = H / 2 + Math.sin(p.orbitA) * p.orbitR * 0.6
          break

        case 'wave':
          p.bx += v * p.sf * dt
          if (p.bx > W + p.r * 3) p.bx = -p.r * 3
          p.x = p.bx
          p.y = p.by + Math.sin(t * 1.2 * settings.speed + p.phase) * (16 + p.r * 3)
          break

        case 'pulse':
          p.x = p.bx
          p.y = p.by
          break
      }

      if (settings.rotate) p.angle += p.spin * settings.speed * dt

      let scale = 1
      let alpha = settings.opacity
      if (settings.twinkle) {
        alpha *= 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.2 + p.phase * 3))
      }
      if (settings.motion === 'pulse') {
        scale *= 0.65 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 * settings.speed + p.phase))
      }

      let x = p.x
      let y = p.y
      if (settings.burst && t < BURST_SECONDS) {
        const u = clamp01((t - p.seedR * 0.25) / (BURST_SECONDS - 0.25))
        x = W / 2 + (x - W / 2) * easeOut(u)
        y = H / 2 + (y - H / 2) * easeOut(u)
        alpha *= Math.min(1, u * 5)
      }
      // Part de la particule tenue par sa place dans le mot : 0 = libre, 1 = arrivée.
      let held = 0
      const place = places[i]
      if (place) {
        held = easeInOut(clamp01((t - 0.2 - p.seedC * 0.6) / FORM_SECONDS))
        x += (place[0] * W + Math.sin(t * 1.1 + p.phase) * 1.4 - x) * held
        y += (place[1] * H + Math.cos(t * 0.9 + p.phase) * 1.4 - y) * held
      }
      const free = 1 - held
      const shift = depth * (p.seedZ - 0.25) * 34 * unit * free
      // Le curseur agit sur la place affichée (mot, éclosion, profondeur), pas sur la trajectoire libre.
      const shownX = x - sway.x * shift
      const shownY = y - sway.y * shift
      if (useMouse) {
        const dxm = shownX + p.ox - pointer.x
        const dym = shownY + p.oy - pointer.y
        const d = Math.hypot(dxm, dym)
        const R = settings.mouse.radius
        if (d < R && d > 0.001) {
          const f = (1 - d / R) * settings.mouse.strength
          if (settings.mouse.mode === 'repel') {
            p.ox += (dxm / d) * f * 280 * dt
            p.oy += (dym / d) * f * 280 * dt
          } else if (settings.mouse.mode === 'attract') {
            p.ox -= (dxm / d) * f * 220 * dt
            p.oy -= (dym / d) * f * 220 * dt
          } else if (settings.mouse.mode === 'grow') {
            scale *= 1 + f * 1.8
          }
        }
      }
      // Rappel élastique : le décalage n'est jamais définitif, la particule
      // rejoint sa trajectoire dès que le curseur s'éloigne.
      p.ox -= p.ox * decay
      p.oy -= p.oy * decay
      p.cx = shownX + p.ox
      p.cy = shownY + p.oy
      // Un mot ne se lit que si ses points ont à peu près la même taille.
      p.cr = Math.max(0.3, p.r * scale * (1 + (plane - 1) * free))
      alpha *= 1 - depth * free * 0.55 * (1 - p.seedZ)

      if (quiet > 0) {
        const wanted = zones.length ? quietness(p.cx / unit, p.cy / unit, zones) : 0
        p.q = p.q < 0 ? wanted : p.q + (wanted - p.q) * Math.min(1, 5 * dt)
        alpha *= 1 - quiet * 0.95 * p.q
      }
      p.ca = clamp01(alpha)

      if (sample) {
        const n = p.trail.length
        // Passage d'un bord à l'autre : sans coupure, la traînée barrerait la diapositive.
        if (n && Math.hypot(p.cx - p.trail[n - 2], p.cy - p.trail[n - 1]) > 150 * unit) p.trail.length = 0
        p.trail.push(p.cx, p.cy)
        const keep = 2 * Math.max(2, Math.round(trail * TRAIL_POINTS))
        if (p.trail.length > keep) p.trail.splice(0, p.trail.length - keep)
      }
    }

    // Encore groupées au centre, les particules seraient toutes reliées entre elles.
    const linked = settings.burst ? clamp01((t - 0.6) / 0.9) : 1

    c.globalCompositeOperation = settings.additive ? 'lighter' : 'source-over'

    // ── 2. Liens (sous les particules) ──
    if (settings.links.enabled && list.length <= LINK_LIMIT && linked > 0) {
      const D = settings.links.distance
      c.lineWidth = Math.max(0.4, settings.links.width)
      for (let i = 0; i < list.length; i++) {
        const a = list[i]
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j]
          const dx = a.cx - b.cx
          const dy = a.cy - b.cy
          const d2 = dx * dx + dy * dy
          if (d2 > D * D) continue
          const d = Math.sqrt(d2)
          c.globalAlpha = (1 - d / D) * settings.opacity * 0.6 * linked * (1 - quiet * 0.95 * Math.max(0, a.q, b.q))
          c.strokeStyle = settings.links.color || a.color
          c.beginPath()
          c.moveTo(a.cx, a.cy)
          c.lineTo(b.cx, b.cy)
          c.stroke()
        }
      }
    }

    // ── 3. Liens vers le curseur ──
    if (useMouse && settings.mouse.mode === 'connect') {
      const R = settings.mouse.radius
      c.lineWidth = Math.max(0.4, settings.links.width)
      for (const p of list) {
        const d = Math.hypot(p.cx - pointer.x, p.cy - pointer.y)
        if (d > R) continue
        c.globalAlpha = (1 - d / R) * settings.opacity * 0.85
        c.strokeStyle = settings.links.color || p.color
        c.beginPath()
        c.moveTo(p.cx, p.cy)
        c.lineTo(pointer.x, pointer.y)
        c.stroke()
      }
    }

    // ── 4. Traînées ──
    if (trail > 0) {
      c.lineCap = 'round'
      const bands = 4
      for (const p of list) {
        const points = p.trail.length / 2
        if (points < 2) continue
        c.strokeStyle = p.color
        for (let band = 0; band < bands; band++) {
          const from = Math.floor(band * (points - 1) / bands)
          const to = Math.floor((band + 1) * (points - 1) / bands)
          if (to <= from) continue
          c.globalAlpha = p.ca * 0.14 * (band + 1)
          c.lineWidth = Math.max(0.4, p.cr * 0.4 * (band + 1))
          c.beginPath()
          c.moveTo(p.trail[from * 2], p.trail[from * 2 + 1])
          for (let k = from + 1; k <= to; k++) c.lineTo(p.trail[k * 2], p.trail[k * 2 + 1])
          if (band === bands - 1) c.lineTo(p.cx, p.cy)
          c.stroke()
        }
      }
    }

    // ── 5. Particules ──
    // Une image qui tourne au hasard fait brouillon : elle reste droite par défaut.
    const turned = settings.shape === 'image' ? settings.rotate : !['circle', 'glow', 'ring'].includes(settings.shape)
    for (const p of list) {
      if (p.ca <= 0.004) continue
      const stamp = stampFor(p.color, p.cr)
      const k = (p.cr / stamp.r) * dpr
      const cos = turned ? Math.cos(p.angle) * k : k
      const sin = turned ? Math.sin(p.angle) * k : 0
      c.globalAlpha = p.ca
      c.setTransform(cos, sin, -sin, cos, p.cx * dpr, p.cy * dpr)
      c.drawImage(stamp.canvas, -stamp.half, -stamp.half, stamp.half * 2, stamp.half * 2)
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0)

    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }

  function start() {
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function stop() {
    if (!raf) return
    cancelAnimationFrame(raf)
    raf = 0
  }

  function onVisibility() {
    if (document.hidden) stop()
    else start()
  }

  if (options.resume) {
    list = options.resume.list.map(p => ({ ...p, trail: [...p.trail] }))
    t = options.resume.t
  }

  // ── Amorçage ──

  const observer = new ResizeObserver(() => resize())
  observer.observe(canvas)
  resize()
  syncCount()
  loadSprite()
  loadForm()

  window.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseleave', onMouseLeave)
  document.addEventListener('visibilitychange', onVisibility)
  start()

  return {
    update(next: ParticleSettings) {
      const prev = settings
      settings = mergeParticles(next)
      if (settings.motion !== prev.motion || settings.direction !== prev.direction) {
        reseedDirections()
      }
      if (settings.count !== prev.count) syncCount()
      loadSprite()
      // Un effet d'arrivée qu'on vient d'activer se rejoue, pour être vu.
      if ((settings.burst && !prev.burst) || (settings.form && !prev.form)) t = 0
      loadForm()
      if (!settings.trail) for (const p of list) p.trail.length = 0
      if (!settings.quiet) for (const p of list) p.q = -1
      if (
        settings.size !== prev.size ||
        settings.sizeVariation !== prev.sizeVariation ||
        settings.colors.join() !== prev.colors.join()
      ) {
        for (const p of list) refresh(p)
      }
    },
    setInteractive(value: boolean) {
      interactive = value
      if (!value) pointer.active = false
    },
    setQuietZones(next: QuietZone[]) {
      zones = next
    },
    snapshot(): ParticleSnapshot {
      return { list: list.map(p => ({ ...p, trail: [...p.trail] })), t }
    },
    destroy() {
      stop()
      // Invalide un chargement d'image encore en cours.
      spriteKey = '\0'
      sprite = null
      tinted.clear()
      stamps.clear()
      observer.disconnect()
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseleave', onMouseLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      list = []
    },
  }
}