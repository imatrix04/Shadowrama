import type { SlideTransition } from '../types'

/**
 * Transitions entre diapositives.
 *
 * Deux niveaux : `basic` regroupe ce que tout le monde attend d'un diaporama,
 * `ultra` les transitions marquantes, réservées au mode Ultra Design.
 *
 * Chaque transition décrit deux trajectoires jouées en même temps : la
 * diapositive sortante part de l'état neutre vers `from`, l'entrante part de
 * `to` pour rejoindre l'état neutre.
 */
export const SLIDE_TRANSITIONS: SlideTransition[] = [
  // ── Basiques ──────────────────────────────────────────────────────────────
  {
    id: 'none',
    label: 'Aucune',
    tier: 'basic',
    duration: 0,
    from: {},
    to: {},
  },
  {
    id: 'fade',
    label: 'Fondu',
    tier: 'basic',
    duration: 0.45,
    ease: 'power2.inOut',
    from: { opacity: 0 },
    to: { opacity: 0 },
  },
  {
    id: 'slide',
    label: 'Glissement',
    tier: 'basic',
    duration: 0.55,
    ease: 'power3.inOut',
    from: { xPercent: -100 },
    to: { xPercent: 100 },
  },
  {
    id: 'slide-up',
    label: 'Glissement vertical',
    tier: 'basic',
    duration: 0.55,
    ease: 'power3.inOut',
    from: { yPercent: -100 },
    to: { yPercent: 100 },
  },
  {
    id: 'zoom',
    label: 'Zoom',
    tier: 'basic',
    duration: 0.5,
    ease: 'power2.inOut',
    from: { opacity: 0, scale: 1.15 },
    to: { opacity: 0, scale: 0.9 },
  },

  // ── Ultra ─────────────────────────────────────────────────────────────────
  {
    id: 'blur-cross',
    label: 'Fondu au flou',
    tier: 'ultra',
    duration: 0.7,
    ease: 'power2.inOut',
    from: { opacity: 0, blur: 22, scale: 1.06 },
    to: { opacity: 0, blur: 22, scale: 0.96 },
  },
  {
    id: 'flip-3d',
    label: 'Bascule 3D',
    tier: 'ultra',
    duration: 0.8,
    ease: 'power3.inOut',
    from: { opacity: 0, rotateY: -75, scale: 0.85 },
    to: { opacity: 0, rotateY: 75, scale: 0.85 },
    perspective: true,
  },
  {
    id: 'zoom-through',
    label: 'Traversée',
    tier: 'ultra',
    duration: 0.75,
    ease: 'power3.inOut',
    from: { opacity: 0, scale: 2.4, blur: 14 },
    to: { opacity: 0, scale: 0.35, blur: 10 },
  },
  {
    id: 'swipe-tilt',
    label: 'Balayage incliné',
    tier: 'ultra',
    duration: 0.7,
    ease: 'power3.inOut',
    from: { opacity: 0, xPercent: -60, rotateZ: -8, scale: 0.9 },
    to: { opacity: 0, xPercent: 70, rotateZ: 8, scale: 0.9 },
  },
  {
    id: 'morph',
    label: 'Morphing',
    tier: 'ultra',
    kind: 'morph',
    duration: 1,
    ease: 'power3.inOut',
    from: {},
    to: {},
    hint: "Les éléments communs aux deux diapositives (même texte, même image, titres, formes proches) glissent et se transforment. Le plus simple : dupliquer une diapositive, puis déplacer, agrandir ou recolorer ses blocs.",
  },
  { id: 'iris', label: 'Iris', tier: 'ultra', kind: 'iris', duration: 0.9, ease: 'power2.inOut', from: {}, to: {} },
  { id: 'curtain', label: 'Rideau', tier: 'ultra', kind: 'curtain', duration: 1, ease: 'power3.inOut', from: {}, to: {} },
  { id: 'mosaic', label: 'Mosaïque', tier: 'ultra', kind: 'mosaic', duration: 1, ease: 'none', from: {}, to: {} },
  { id: 'cube', label: 'Cube', tier: 'ultra', kind: 'cube', duration: 1, ease: 'power2.inOut', from: {}, to: {}, perspective: true },
  {
    id: 'panel',
    label: 'Volet de couleur',
    tier: 'ultra',
    kind: 'panel',
    duration: 1.1,
    ease: 'power3.inOut',
    from: {},
    to: {},
    hint: "Aux couleurs d'accent du thème.",
  },
]

/**
 * Part de la transition écoulée quand les blocs commencent à entrer, pour celles
 * qui dévoilent la diapositive peu à peu : attendre la fin montrerait un fond vide.
 */
export const EARLY_ENTRANCE = 0.55

const BY_ID = new Map(SLIDE_TRANSITIONS.map(t => [t.id, t]))

export function getSlideTransition(id: string | undefined): SlideTransition | undefined {
  return id ? BY_ID.get(id) : undefined
}

/**
 * Transitions proposées. Hors mode Ultra Design, on masque le niveau `ultra` —
 * et une diapositive déjà réglée sur une transition Ultra retombe sur le fondu.
 */
export function availableTransitions(ultra: boolean): SlideTransition[] {
  return ultra ? SLIDE_TRANSITIONS : SLIDE_TRANSITIONS.filter(t => t.tier === 'basic')
}

export function transitionDuration(transition: SlideTransition, speed = 1): number {
  return transition.duration / (speed || 1)
}
