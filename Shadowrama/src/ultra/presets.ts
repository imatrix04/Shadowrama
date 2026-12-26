import type { Keyframe, MotionPreset, MotionSettings, MotionSide } from '../types'

/** Rien de masqué, avec une marge pour les ombres et halos qui débordent du bloc. */
const OPEN: [number, number, number, number] = [-20, -20, -20, -20]

/**
 * Bibliothèque de mouvements.
 *
 * Un preset n'est pas une transition unique mais une suite d'étapes : c'est ce
 * qui permet des mouvements composés — dépasser puis revenir, tomber puis
 * rebondir, apparaître par caractères. L'ancien modèle (`AnimationConfig`) ne
 * savait interpoler qu'un seul état vers un autre.
 *
 * Les décalages `x`/`y` sont en pixels, les rotations en degrés, `blur` en
 * pixels. `from` décrit l'état avant démarrage ; chaque étape mène au suivant.
 *
 * `tier: 'basic'` marque les presets issus de l'ancien panneau Animations :
 * ils restent actifs même le mode Ultra Design coupé (voir `viewBlock` dans
 * `ultra/effectStyle.ts`). Tout le reste est `'ultra'`.
 */
export const MOTION_PRESETS: MotionPreset[] = [
  // ── Fondus ────────────────────────────────────────────────────────────────
  {
    id: 'fade',
    label: 'Fondu',
    tier: 'basic',
    phase: 'in',
    family: 'fondu',
    from: { opacity: 0 },
    steps: [{ to: { opacity: 1 }, duration: 0.5, ease: 'power2.out' }],
  },
  {
    id: 'fade-up',
    side: 'bottom',
    label: 'Fondu montant',
    tier: 'ultra',
    phase: 'in',
    family: 'fondu',
    from: { opacity: 0, y: 40 },
    steps: [{ to: { opacity: 1, y: 0 }, duration: 0.6, ease: 'power3.out' }],
  },
  {
    id: 'fade-scale',
    label: 'Fondu ample',
    tier: 'ultra',
    phase: 'in',
    family: 'fondu',
    from: { opacity: 0, scale: 1.12 },
    steps: [{ to: { opacity: 1, scale: 1 }, duration: 0.7, ease: 'power2.out' }],
  },

  // ── Glissements ───────────────────────────────────────────────────────────
  {
    id: 'slide-left',
    side: 'left',
    label: 'Glisse depuis la gauche',
    tier: 'basic',
    phase: 'in',
    family: 'glissement',
    from: { opacity: 0, x: -120 },
    steps: [{ to: { opacity: 1, x: 0 }, duration: 0.6, ease: 'power3.out' }],
  },
  {
    id: 'slide-right',
    side: 'right',
    label: 'Glisse depuis la droite',
    tier: 'basic',
    phase: 'in',
    family: 'glissement',
    from: { opacity: 0, x: 120 },
    steps: [{ to: { opacity: 1, x: 0 }, duration: 0.6, ease: 'power3.out' }],
  },
  {
    id: 'slide-up',
    side: 'bottom',
    label: 'Depuis le bas',
    tier: 'basic',
    phase: 'in',
    family: 'glissement',
    from: { opacity: 0, y: 40 },
    steps: [{ to: { opacity: 1, y: 0 }, duration: 0.6, ease: 'power2.out' }],
  },
  {
    id: 'slide-overshoot',
    side: 'left',
    label: 'Glisse et dépasse',
    tier: 'ultra',
    phase: 'in',
    family: 'glissement',
    from: { opacity: 0, x: -160 },
    steps: [
      { to: { opacity: 1, x: 24 }, duration: 0.45, ease: 'power3.out' },
      { to: { x: 0 }, duration: 0.35, ease: 'power2.inOut' },
    ],
  },
  {
    id: 'drop-bounce',
    side: 'top',
    label: 'Tombe et rebondit',
    tier: 'ultra',
    phase: 'in',
    family: 'glissement',
    from: { opacity: 0, y: -180 },
    steps: [
      { to: { opacity: 1, y: 0 }, duration: 0.5, ease: 'power3.in' },
      { to: { y: -28, scale: 1.04 }, duration: 0.22, ease: 'power2.out' },
      { to: { y: 0, scale: 1 }, duration: 0.3, ease: 'bounce.out' },
    ],
  },

  // ── Échelle ───────────────────────────────────────────────────────────────
  {
    id: 'zoom-in',
    label: 'Zoom',
    tier: 'basic',
    phase: 'in',
    family: 'echelle',
    from: { opacity: 0, scale: 0.8 },
    steps: [{ to: { opacity: 1, scale: 1 }, duration: 0.5, ease: 'power2.out' }],
  },
  {
    id: 'pop',
    label: 'Apparition élastique',
    tier: 'ultra',
    phase: 'in',
    family: 'echelle',
    from: { opacity: 0, scale: 0.4 },
    steps: [{ to: { opacity: 1, scale: 1 }, duration: 0.8, ease: 'elastic.out(1, 0.45)' }],
  },
  {
    id: 'pop-punch',
    label: 'Coup de poing',
    tier: 'ultra',
    phase: 'in',
    family: 'echelle',
    from: { opacity: 0, scale: 0.6 },
    steps: [
      { to: { opacity: 1, scale: 1.18 }, duration: 0.22, ease: 'power4.out' },
      { to: { scale: 0.96 }, duration: 0.14, ease: 'power2.inOut' },
      { to: { scale: 1 }, duration: 0.2, ease: 'power2.out' },
    ],
  },
  {
    id: 'grow-wide',
    label: 'Étirement horizontal',
    tier: 'ultra',
    phase: 'in',
    family: 'echelle',
    from: { opacity: 0, scale: 0.2, skewX: -12 },
    steps: [
      { to: { opacity: 1, scale: 1.05, skewX: 4 }, duration: 0.4, ease: 'power3.out' },
      { to: { scale: 1, skewX: 0 }, duration: 0.25, ease: 'power2.out' },
    ],
  },

  // ── Rotations ─────────────────────────────────────────────────────────────
  {
    id: 'spin-in',
    label: 'Rotation entrante',
    tier: 'ultra',
    phase: 'in',
    family: 'rotation',
    from: { opacity: 0, rotate: -25, scale: 0.7 },
    steps: [
      { to: { opacity: 1, rotate: 4, scale: 1.03 }, duration: 0.5, ease: 'power3.out' },
      { to: { rotate: 0, scale: 1 }, duration: 0.3, ease: 'power2.inOut' },
    ],
  },
  {
    id: 'flip-x',
    label: 'Bascule',
    tier: 'ultra',
    phase: 'in',
    family: 'rotation',
    from: { opacity: 0, skewY: 18, scale: 0.85 },
    steps: [
      { to: { opacity: 1, skewY: -6, scale: 1 }, duration: 0.42, ease: 'power3.out' },
      { to: { skewY: 0 }, duration: 0.28, ease: 'power2.out' },
    ],
  },

  // ── Flous ─────────────────────────────────────────────────────────────────
  {
    id: 'blur-in',
    label: 'Sortie de flou',
    tier: 'ultra',
    phase: 'in',
    family: 'flou',
    from: { opacity: 0, blur: 18, scale: 1.08 },
    steps: [{ to: { opacity: 1, blur: 0, scale: 1 }, duration: 0.7, ease: 'power2.out' }],
  },
  {
    id: 'blur-rush',
    side: 'left',
    label: 'Ruée floue',
    tier: 'ultra',
    phase: 'in',
    family: 'flou',
    from: { opacity: 0, blur: 24, x: -90 },
    steps: [
      { to: { opacity: 1, blur: 0, x: 12 }, duration: 0.42, ease: 'power4.out' },
      { to: { x: 0 }, duration: 0.3, ease: 'power2.out' },
    ],
  },

  // ── Texte découpé ─────────────────────────────────────────────────────────
  {
    id: 'type-chars',
    label: 'Machine à écrire',
    tier: 'ultra',
    phase: 'in',
    family: 'texte',
    from: { opacity: 0 },
    steps: [{ to: { opacity: 1 }, duration: 0.01, ease: 'none' }],
    split: 'chars',
  },
  {
    id: 'wave-chars',
    label: 'Vague par lettres',
    tier: 'ultra',
    phase: 'in',
    family: 'texte',
    from: { opacity: 0, y: 28, rotate: -8 },
    steps: [{ to: { opacity: 1, y: 0, rotate: 0 }, duration: 0.5, ease: 'back.out(2)' }],
    split: 'chars',
  },
  {
    id: 'words-up',
    side: 'bottom',
    label: 'Mots montants',
    tier: 'ultra',
    phase: 'in',
    family: 'texte',
    from: { opacity: 0, y: 34, blur: 6 },
    steps: [{ to: { opacity: 1, y: 0, blur: 0 }, duration: 0.55, ease: 'power3.out' }],
    split: 'words',
  },

  // ── Masques, 3D, effets ───────────────────────────────────────────────────
  {
    id: 'wipe', label: 'Dévoilement', tier: 'ultra', phase: 'in', family: 'masque', side: 'left',
    from: { inset: [-20, 100, -20, -20] },
    steps: [{ to: { inset: OPEN }, duration: 0.8, ease: 'power2.inOut' }],
  },
  {
    id: 'rise-mask', label: 'Surgit d’une ligne', tier: 'ultra', phase: 'in', family: 'masque', side: 'bottom',
    from: { yPercent: 100, inset: [0, -20, 100, -20] },
    steps: [{ to: { yPercent: 0, inset: [0, -20, 0, -20] }, duration: 0.7, ease: 'power3.out' }],
  },
  {
    id: 'open-center', label: 'Ouverture au centre', tier: 'ultra', phase: 'in', family: 'masque',
    from: { inset: [50, 50, 50, 50], scale: 1.1 },
    steps: [{ to: { inset: OPEN, scale: 1 }, duration: 0.8, ease: 'power3.inOut' }],
  },
  {
    id: 'unfold', label: 'Dépliage', tier: 'ultra', phase: 'in', family: 'masque',
    from: { inset: [50, -20, 50, -20] },
    steps: [{ to: { inset: OPEN }, duration: 0.7, ease: 'power3.inOut' }],
  },
  {
    id: 'flip-3d-in', label: 'Retournement 3D', tier: 'ultra', phase: 'in', family: '3d', side: 'left',
    from: { opacity: 0, rotateY: -100 },
    steps: [
      { to: { opacity: 1, rotateY: 12 }, duration: 0.55, ease: 'power3.out' },
      { to: { rotateY: 0 }, duration: 0.35, ease: 'power2.inOut' },
    ],
  },
  {
    id: 'door', label: 'Porte', tier: 'ultra', phase: 'in', family: '3d', side: 'left', origin: [0, 50],
    from: { opacity: 0, rotateY: 95 },
    steps: [{ to: { opacity: 1, rotateY: 0 }, duration: 0.9, ease: 'power3.out' }],
  },
  {
    id: 'stand-up', label: 'Se redresse', tier: 'ultra', phase: 'in', family: '3d', origin: [50, 100],
    from: { opacity: 0, rotateX: -80, y: 30 },
    steps: [{ to: { opacity: 1, rotateX: 0, y: 0 }, duration: 0.8, ease: 'back.out(1.4)' }],
  },
  {
    id: 'swing-down', label: 'Panneau suspendu', tier: 'ultra', phase: 'in', family: '3d', origin: [50, 0],
    from: { opacity: 0, rotateX: -95 },
    steps: [
      { to: { opacity: 1, rotateX: 28 }, duration: 0.4, ease: 'power2.out' },
      { to: { rotateX: -14 }, duration: 0.3, ease: 'sine.inOut' },
      { to: { rotateX: 0 }, duration: 0.3, ease: 'sine.inOut' },
    ],
  },
  {
    id: 'glitch-in', label: 'Glitch', tier: 'ultra', phase: 'in', family: 'effet',
    from: { opacity: 0, chroma: 14, x: -18 },
    steps: [
      { to: { opacity: 1, chroma: 10, x: 12, skewX: 8 }, duration: 0.07, ease: 'none' },
      { to: { opacity: 0.4, chroma: 16, x: -10, skewX: -6 }, duration: 0.07, ease: 'none' },
      { to: { opacity: 1, chroma: 6, x: 6, skewX: 0 }, duration: 0.08, ease: 'none' },
      { to: { opacity: 0.7, chroma: 9, x: -4 }, duration: 0.07, ease: 'none' },
      { to: { opacity: 1, chroma: 0, x: 0, skewX: 0 }, duration: 0.18, ease: 'power2.out' },
    ],
  },
  {
    id: 'words-mask', label: 'Mots dévoilés', tier: 'ultra', phase: 'in', family: 'texte', split: 'words',
    from: { yPercent: 105, inset: [0, -10, 105, -10] },
    steps: [{ to: { yPercent: 0, inset: [-10, -10, -20, -10] }, duration: 0.65, ease: 'power3.out' }],
  },
  {
    id: 'flip-chars', label: 'Lettres basculantes', tier: 'ultra', phase: 'in', family: 'texte', split: 'chars',
    from: { opacity: 0, rotateX: -100, y: 10 },
    steps: [{ to: { opacity: 1, rotateX: 0, y: 0 }, duration: 0.55, ease: 'back.out(1.7)' }],
  },

  {
    id: 'count-up', label: 'Compteur', tier: 'ultra', phase: 'in', family: 'texte', kind: 'count', only: ['text', 'title'],
    from: { opacity: 0 },
    steps: [{ to: { opacity: 1 }, duration: 1.6, ease: 'power3.out' }],
  },
  {
    id: 'draw', label: 'Tracé', tier: 'ultra', phase: 'in', family: 'effet', kind: 'draw', only: ['icon'],
    from: { opacity: 0 },
    steps: [{ to: { opacity: 1 }, duration: 1.1, ease: 'power2.inOut' }],
  },

  // ── Sorties ───────────────────────────────────────────────────────────────

  {
    id: 'fade-out',
    label: 'Fondu de sortie',
    tier: 'basic',
    phase: 'out',
    family: 'fondu',
    from: {},
    steps: [{ to: { opacity: 0 }, duration: 0.4, ease: 'power2.in' }],
  },
  {
    id: 'slide-left-out',
    side: 'left',
    label: 'Sort vers la gauche',
    tier: 'basic',
    phase: 'out',
    family: 'glissement',
    from: {},
    steps: [{ to: { opacity: 0, x: -120 }, duration: 0.5, ease: 'power2.in' }],
  },
  {
    id: 'slide-right-out',
    side: 'right',
    label: 'Sort vers la droite',
    tier: 'basic',
    phase: 'out',
    family: 'glissement',
    from: {},
    steps: [{ to: { opacity: 0, x: 120 }, duration: 0.5, ease: 'power2.in' }],
  },
  {
    id: 'fade-down-out',
    side: 'bottom',
    label: 'Descend et disparaît',
    tier: 'basic',
    phase: 'out',
    family: 'glissement',
    from: {},
    steps: [{ to: { opacity: 0, y: 40 }, duration: 0.45, ease: 'power2.in' }],
  },
  {
    id: 'zoom-out',
    label: 'Zoom arrière',
    tier: 'basic',
    phase: 'out',
    family: 'echelle',
    from: {},
    steps: [{ to: { opacity: 0, scale: 0.8 }, duration: 0.5, ease: 'power2.in' }],
  },
  {
    id: 'shrink-out',
    label: 'Rétrécit',
    tier: 'ultra',
    phase: 'out',
    family: 'echelle',
    from: {},
    steps: [
      { to: { scale: 1.06 }, duration: 0.14, ease: 'power2.out' },
      { to: { opacity: 0, scale: 0.6 }, duration: 0.36, ease: 'power3.in' },
    ],
  },
  {
    id: 'blur-out',
    label: 'Part en flou',
    tier: 'ultra',
    phase: 'out',
    family: 'flou',
    from: {},
    steps: [{ to: { opacity: 0, blur: 20, scale: 1.1 }, duration: 0.5, ease: 'power2.in' }],
  },
  {
    id: 'spin-out',
    label: 'Rotation sortante',
    tier: 'ultra',
    phase: 'out',
    family: 'rotation',
    from: {},
    steps: [{ to: { opacity: 0, rotate: 20, scale: 0.7 }, duration: 0.5, ease: 'power3.in' }],
  },
  {
    id: 'wipe-out', label: 'Effacement', tier: 'ultra', phase: 'out', family: 'masque', side: 'left',
    from: { inset: OPEN },
    steps: [{ to: { inset: [-20, 100, -20, -20] }, duration: 0.6, ease: 'power2.inOut' }],
  },
  {
    id: 'sink-mask-out', label: 'Rentre dans une ligne', tier: 'ultra', phase: 'out', family: 'masque', side: 'bottom',
    from: { inset: [0, -20, 0, -20] },
    steps: [{ to: { yPercent: 100, inset: [0, -20, 100, -20] }, duration: 0.5, ease: 'power3.in' }],
  },
  {
    id: 'flip-3d-out', label: 'Se retourne', tier: 'ultra', phase: 'out', family: '3d', side: 'right',
    from: {},
    steps: [{ to: { opacity: 0, rotateY: 95 }, duration: 0.5, ease: 'power2.in' }],
  },
  {
    id: 'fall-back-out', label: 'Tombe en arrière', tier: 'ultra', phase: 'out', family: '3d', origin: [50, 100],
    from: {},
    steps: [{ to: { opacity: 0, rotateX: 85 }, duration: 0.6, ease: 'power2.in' }],
  },

  // ── Mise en valeur ────────────────────────────────────────────────────────
  // Chaque passage part du repos et y revient : la boucle ne saute pas.
  {
    id: 'pulse', label: 'Pulsation', tier: 'ultra', phase: 'emphasis', family: 'boucle', pause: 0.6,
    from: {},
    steps: [
      { to: { scale: 1.06 }, duration: 0.7, ease: 'sine.inOut' },
      { to: { scale: 1 }, duration: 0.7, ease: 'sine.inOut' },
    ],
  },
  {
    id: 'heartbeat', label: 'Battement', tier: 'ultra', phase: 'emphasis', family: 'boucle', pause: 1.2,
    from: {},
    steps: [
      { to: { scale: 1.12 }, duration: 0.14, ease: 'power2.out' },
      { to: { scale: 1 }, duration: 0.16, ease: 'power2.in' },
      { to: { scale: 1.08 }, duration: 0.14, ease: 'power2.out' },
      { to: { scale: 1 }, duration: 0.3, ease: 'power2.out' },
    ],
  },
  {
    id: 'sway', label: 'Balancement', tier: 'ultra', phase: 'emphasis', family: 'boucle', pause: 0,
    from: {},
    steps: [
      { to: { rotate: 3 }, duration: 0.8, ease: 'sine.out' },
      { to: { rotate: -3 }, duration: 1.6, ease: 'sine.inOut' },
      { to: { rotate: 0 }, duration: 0.8, ease: 'sine.in' },
    ],
  },
  {
    id: 'turn-3d', label: 'Oscillation 3D', tier: 'ultra', phase: 'emphasis', family: 'boucle', pause: 0,
    from: {},
    steps: [
      { to: { rotateY: 16 }, duration: 1.2, ease: 'sine.out' },
      { to: { rotateY: -16 }, duration: 2.4, ease: 'sine.inOut' },
      { to: { rotateY: 0 }, duration: 1.2, ease: 'sine.in' },
    ],
  },
  {
    id: 'shake', label: 'Secousse', tier: 'ultra', phase: 'emphasis', family: 'boucle', pause: 2.8,
    from: {},
    steps: [
      { to: { x: -8, rotate: -1 }, duration: 0.07, ease: 'none' },
      { to: { x: 8, rotate: 1 }, duration: 0.07, ease: 'none' },
      { to: { x: -6, rotate: -1 }, duration: 0.07, ease: 'none' },
      { to: { x: 5, rotate: 1 }, duration: 0.07, ease: 'none' },
      { to: { x: 0, rotate: 0 }, duration: 0.07, ease: 'none' },
    ],
  },
  {
    id: 'glitch', label: 'Parasites', tier: 'ultra', phase: 'emphasis', family: 'boucle', pause: 2.6,
    from: {},
    steps: [
      { to: { x: -5, chroma: 7, skewX: 5 }, duration: 0.06, ease: 'none' },
      { to: { x: 6, chroma: 11, skewX: -4 }, duration: 0.06, ease: 'none' },
      { to: { x: -2, chroma: 4, skewX: 0 }, duration: 0.05, ease: 'none' },
      { to: { x: 3, chroma: 8 }, duration: 0.06, ease: 'none' },
      { to: { x: 0, chroma: 0, skewX: 0 }, duration: 0.1, ease: 'none' },
    ],
  },
  {
    id: 'shine', label: 'Reflet', tier: 'ultra', phase: 'emphasis', family: 'boucle', kind: 'shine', pause: 2.6,
    from: {},
    steps: [{ to: {}, duration: 1.3 }],
  },
  {
    id: 'ken-burns', label: 'Zoom lent', tier: 'ultra', phase: 'emphasis', family: 'boucle', kind: 'kenburns', only: ['image', 'video'],
    from: {},
    steps: [{ to: {}, duration: 12 }],
  },
]

const BY_ID = new Map(MOTION_PRESETS.map(p => [p.id, p]))

export function getPreset(id: string | undefined): MotionPreset | undefined {
  return id ? BY_ID.get(id) : undefined
}


export function presetsForPhase(phase: MotionPreset['phase'], ultra: boolean): MotionPreset[] {
  return MOTION_PRESETS.filter(p => p.phase === phase && (ultra || p.tier === 'basic'))
}

const SIDES: MotionSide[] = ['left', 'top', 'right', 'bottom']
export const isMotionSide = (value: unknown): value is MotionSide => SIDES.includes(value as MotionSide)

/** Fait tourner un état d'un quart de tour dans le sens horaire : gauche → haut → droite → bas. */
function quarterTurn(f: Keyframe): Keyframe {
  const out: Keyframe = { ...f }
  const turn = (a: 'x' | 'xPercent' | 'rotateX', b: 'y' | 'yPercent' | 'rotateY') => {
    if (f[a] === undefined && f[b] === undefined) return
    // `|| 0` évite un « -0 ».
    out[a] = -(f[b] ?? 0) || 0
    out[b] = f[a] ?? 0
  }
  turn('x', 'y')
  turn('xPercent', 'yPercent')
  turn('rotateX', 'rotateY')
  if (f.inset) out.inset = [f.inset[3], f.inset[0], f.inset[1], f.inset[2]]
  return out
}

/** Champs dont l'ampleur suit `intensity`. L'opacité et les masques vont toujours au bout. */
const AMPLE = ['x', 'y', 'rotate', 'skewX', 'skewY', 'rotateX', 'rotateY', 'blur', 'chroma'] as const

function amplify(f: Keyframe, k: number): Keyframe {
  const out: Keyframe = { ...f }
  for (const key of AMPLE) {
    const value = f[key]
    if (value === undefined) continue
    // Au-delà d'un demi-tour, une bascule montrerait le bloc de dos.
    out[key] = key === 'rotateX' || key === 'rotateY' ? Math.max(-120, Math.min(120, value * k)) : value * k
  }
  if (f.scale !== undefined) out.scale = Math.max(0.05, 1 + (f.scale - 1) * k)
  return out
}

/** Le réglage d'ampleur change-t-il quelque chose à ce mouvement ? */
export const hasIntensity = (preset: MotionPreset): boolean =>
  preset.kind === 'kenburns' || [preset.from, ...preset.steps.map(s => s.to)].some(f => f.scale !== undefined || AMPLE.some(key => f[key]))

/** Preset tel qu'il sera joué : côté et ampleur choisis appliqués à chaque étape. */
export function resolvePreset(preset: MotionPreset, settings: Pick<MotionSettings, 'side' | 'intensity'>): MotionPreset {
  const turns = preset.side && isMotionSide(settings.side)
    ? (SIDES.indexOf(settings.side) - SIDES.indexOf(preset.side) + 4) % 4 : 0
  const k = typeof settings.intensity === 'number' && Number.isFinite(settings.intensity)
    ? Math.max(0.25, Math.min(2, settings.intensity)) : 1
  if (turns === 0 && k === 1) return preset
  const apply = (f: Keyframe) => {
    let out = f
    for (let i = 0; i < turns; i++) out = quarterTurn(out)
    return k === 1 ? out : amplify(out, k)
  }
  let origin = preset.origin
  for (let i = 0; origin && i < turns; i++) origin = [100 - origin[1], origin[0]]
  return { ...preset, origin, from: apply(preset.from), steps: preset.steps.map(s => ({ ...s, to: apply(s.to) })) }
}

/** Durée totale d'un preset, utile pour enchaîner ou afficher un aperçu. */
export function presetDuration(preset: Pick<MotionPreset, 'steps'>, speed = 1): number {
  const total = preset.steps.reduce((sum, step) => sum + step.duration, 0)
  return total / (speed || 1)
}