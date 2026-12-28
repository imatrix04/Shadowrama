import type { LivingKind, ParticleSettings, SlideTheme } from '../types'
import { NAMED_LOOKS } from '../charts/look'
import type { ChartLook } from '../charts/look'
import { normalizeHex } from '../utils/color'
import { contrastRatio, ensureContrast } from './contrast'

/**
 * Chartes graphiques complètes. Un thème décide de tout ce qui doit rester
 * cohérent dans un diaporama : couleurs, polices, fond, particules, transitions
 * et mouvements. L'IA en choisit un ; le code l'applique (voir scene.ts et
 * compositions.ts).
 *
 * Les contrastes de chaque palette sont vérifiés par themes.test.ts.
 */
export interface Theme {
  id: string
  label: string
  /** Quand le choisir : lu par l'IA. */
  mood: string
  dark: boolean
  colors: {
    bg: string
    /** Seconde couleur du dégradé de fond (mode Ultra Design). */
    bgEnd: string
    /** Fond des cartes. */
    surface: string
    text: string
    muted: string
    accent: string
    accent2: string
  }
  fonts: { title: string; body: string }
  /** Faux pour les polices qui n'ont qu'une graisse : le faux gras les empâte. */
  boldTitles: boolean
  /** Arrondi des cartes, en px. */
  radius: number
  /** Ambiance (id de PARTICLE_PRESETS) et retouches ; les couleurs viennent de la palette. */
  /** Trait dessiné sous les grands titres ; soulignement simple par défaut. */
  doodle?: string
  particles: { preset: string; tweak?: Partial<ParticleSettings> }
  /** Fond vivant, aux couleurs d'accent ; grain de 0 à 1. */
  living?: { kind: LivingKind; grain?: number }
  /** Recette de ses graphiques : chaque thème a la sienne, aucun autre ne la partage. */
  chart: ChartLook
  /** Transition courante, puis celle des moments forts. */
  transitions: { main: string; strong: string }
  /** Mouvements d'entrée du mode Ultra ; on alterne dans chaque liste d'une diapositive à l'autre. */
  motions: { title: string[]; item: string[]; hero: string[] }
}

export const THEMES: Theme[] = [
  {
    id: 'minuit', label: 'Minuit', mood: 'technologie, logiciel, données, lancement de produit', dark: true,
    colors: { bg: '#0d1026', bgEnd: '#241a52', surface: '#1c2145', text: '#f4f5ff', muted: '#b4b9dc', accent: '#8f7bff', accent2: '#3fd0ff' },
    fonts: { title: 'Space Grotesk', body: 'Inter' }, boldTitles: true, radius: 18,
    particles: { preset: 'constellation' }, transitions: { main: 'blur-cross', strong: 'cube' },
    living: { kind: 'aurora' },
    chart: NAMED_LOOKS.keynote,
    motions: { title: ['words-mask', 'blur-in'], item: ['fade-up', 'stand-up'], hero: ['blur-rush', 'pop-punch'] },
  },
  {
    id: 'aurore', label: 'Aurore', mood: 'innovation, IA, futur, idées créatives', dark: true,
    colors: { bg: '#071e26', bgEnd: '#33205c', surface: '#12323d', text: '#effcfa', muted: '#a9cdd0', accent: '#4ff0c0', accent2: '#c79bff' },
    fonts: { title: 'Bricolage Grotesque', body: 'Inter' }, boldTitles: true, radius: 24,
    particles: { preset: 'nebuleuse' }, transitions: { main: 'blur-cross', strong: 'iris' },
    living: { kind: 'aurora' },
    chart: NAMED_LOOKS.glass,
    motions: { title: ['blur-in', 'flip-chars'], item: ['fade-scale', 'fade-up'], hero: ['blur-rush'] },
  },
  {
    id: 'braise', label: 'Braise', mood: 'énergie, sport, défi, discours mobilisateur', dark: true,
    colors: { bg: '#1c0a0a', bgEnd: '#4a140d', surface: '#38150f', text: '#fff4ec', muted: '#e0b8a6', accent: '#ff8a3d', accent2: '#ffd166' },
    fonts: { title: 'Oswald', body: 'Lato' }, boldTitles: true, radius: 6,
    doodle: 'trait-double',
    particles: { preset: 'braises' }, transitions: { main: 'swipe-tilt', strong: 'panel' },
    living: { kind: 'rays' },
    chart: { fill: 'ember', cap: 'cut', width: 0.82, glow: 0.7, number: 'gradient', rest: 'muted' },
    motions: { title: ['slide-overshoot', 'pop-punch'], item: ['wipe', 'drop-bounce'], hero: ['pop-punch'] },
  },
  {
    id: 'ocean', label: 'Océan', mood: 'calme, confiance, santé, finance, environnement marin', dark: true,
    colors: { bg: '#06202f', bgEnd: '#0c4660', surface: '#0e3448', text: '#effaff', muted: '#a6cadb', accent: '#45d3f0', accent2: '#8ff0c8' },
    fonts: { title: 'Montserrat', body: 'Lato' }, boldTitles: true, radius: 20,
    doodle: 'trait-vague',
    particles: { preset: 'bulles' }, transitions: { main: 'blur-cross', strong: 'iris' },
    living: { kind: 'waves' },
    chart: { fill: 'liquid', cap: 'wave', width: 0.76, glow: 0.35, number: 'gradient', rest: 'accent2' },
    motions: { title: ['wipe', 'words-up'], item: ['fade-up', 'fade-scale'], hero: ['fade-scale', 'blur-in'] },
  },
  {
    id: 'prestige', label: 'Prestige', mood: 'luxe, gala, immobilier, cérémonie, marque haut de gamme', dark: true,
    colors: { bg: '#0f0e0c', bgEnd: '#2a2316', surface: '#221e17', text: '#faf5ea', muted: '#c9bda3', accent: '#e0b75c', accent2: '#f3dfa8' },
    fonts: { title: 'Playfair Display', body: 'Lato' }, boldTitles: true, radius: 2,
    particles: { preset: 'poussiere' }, transitions: { main: 'fade', strong: 'curtain' },
    living: { kind: 'rays', grain: 0.25 },
    chart: { fill: 'metal', cap: 'square', width: 0.4, glow: 0.3, number: 'metal', rest: 'muted', base: true },
    motions: { title: ['words-mask', 'blur-in'], item: ['fade-up'], hero: ['open-center', 'fade-scale'] },
  },
  {
    id: 'neon', label: 'Néon', mood: 'jeu vidéo, musique, soirée, culture jeune', dark: true,
    colors: { bg: '#0b0714', bgEnd: '#2b0a3d', surface: '#20112f', text: '#fdf4ff', muted: '#cdb3dd', accent: '#ff5cc8', accent2: '#3df5ff' },
    fonts: { title: 'Bebas Neue', body: 'Space Grotesk' }, boldTitles: false, radius: 10,
    particles: { preset: 'etoiles' }, transitions: { main: 'swipe-tilt', strong: 'mosaic' },
    living: { kind: 'grid' },
    chart: NAMED_LOOKS.neon,
    motions: { title: ['glitch-in', 'wave-chars'], item: ['flip-3d-in', 'pop'], hero: ['glitch-in', 'pop-punch'] },
  },
  {
    id: 'foret', label: 'Forêt', mood: 'nature, écologie, agriculture, bien-être', dark: true,
    colors: { bg: '#0d1f16', bgEnd: '#1f4029', surface: '#193524', text: '#f3faf0', muted: '#b3cdb5', accent: '#9bdc6a', accent2: '#f2d479' },
    fonts: { title: 'Montserrat', body: 'Lato' }, boldTitles: true, radius: 22,
    particles: { preset: 'poussiere', tweak: { motion: 'rise' } }, transitions: { main: 'blur-cross', strong: 'zoom-through' },
    living: { kind: 'rays' },
    chart: { fill: 'gradient', cap: 'leaf', width: 0.7, glow: 0.25, number: 'accent', rest: 'accent2' },
    motions: { title: ['fade-up', 'words-up'], item: ['fade-up', 'pop'], hero: ['fade-scale'] },
  },
  {
    id: 'tableau', label: 'Tableau noir', mood: 'cours, école, atelier, formation décontractée', dark: true,
    colors: { bg: '#1d2925', bgEnd: '#2b3b35', surface: '#2a3a34', text: '#f7f6ee', muted: '#c5cfc7', accent: '#ffe07a', accent2: '#ff9f8f' },
    fonts: { title: 'Caveat', body: 'Inter' }, boldTitles: true, radius: 8,
    doodle: 'trait-double',
    particles: { preset: 'poussiere', tweak: { count: 50 } }, transitions: { main: 'slide', strong: 'flip-3d' },
    living: { kind: 'aurora', grain: 0.3 },
    chart: { fill: 'chalk', cap: 'square', width: 0.68, glow: 0, number: 'accent', rest: 'text', base: true },
    motions: { title: ['type-chars', 'words-up'], item: ['slide-overshoot', 'fade-up'], hero: ['pop'] },
  },
  {
    id: 'studio', label: 'Studio', mood: 'design, architecture, code, minimalisme sombre', dark: true,
    colors: { bg: '#141414', bgEnd: '#262626', surface: '#242424', text: '#f5f5f5', muted: '#b5b5b5', accent: '#f5f5f5', accent2: '#ff7a59' },
    fonts: { title: 'IBM Plex Mono', body: 'Inter' }, boldTitles: true, radius: 0,
    particles: { preset: 'constellation', tweak: { count: 45 } }, transitions: { main: 'slide-up', strong: 'cube' },
    living: { kind: 'grid' },
    chart: { fill: 'outline', cap: 'square', width: 0.88, glow: 0, number: 'outline', rest: 'muted', base: true },
    motions: { title: ['words-mask', 'type-chars'], item: ['wipe', 'fade-up'], hero: ['blur-in'] },
  },
  {
    id: 'clarte', label: 'Clarté', mood: 'entreprise, bilan, rapport, pitch professionnel clair', dark: false,
    colors: { bg: '#f7f9fd', bgEnd: '#dfe8fb', surface: '#ffffff', text: '#14203a', muted: '#4e5c7a', accent: '#2457e6', accent2: '#0a7a6c' },
    fonts: { title: 'Montserrat', body: 'Inter' }, boldTitles: true, radius: 16,
    particles: { preset: 'constellation', tweak: { count: 50, opacity: 0.45 } }, transitions: { main: 'slide', strong: 'panel' },
    living: { kind: 'waves' },
    chart: { fill: 'flat', cap: 'round', width: 0.66, glow: 0, number: 'accent', rest: 'muted' },
    motions: { title: ['words-mask', 'fade-up'], item: ['fade-up', 'pop'], hero: ['fade-scale', 'pop'] },
  },
  {
    id: 'papier', label: 'Papier ancien', mood: 'histoire, littérature, patrimoine, récit', dark: false,
    colors: { bg: '#f5ecd9', bgEnd: '#e6d5b3', surface: '#fdf7ea', text: '#33261a', muted: '#66513b', accent: '#96391f', accent2: '#4f6135' },
    fonts: { title: 'IM Fell English', body: 'Merriweather' }, boldTitles: false, radius: 2,
    doodle: 'trait-double',
    particles: { preset: 'poussiere', tweak: { count: 40, opacity: 0.35 } }, transitions: { main: 'fade', strong: 'flip-3d' },
    living: { kind: 'aurora', grain: 0.35 },
    chart: { fill: 'engraving', cap: 'square', width: 0.6, glow: 0, number: 'italic', rest: 'text', base: true },
    motions: { title: ['blur-in', 'words-up'], item: ['fade-up'], hero: ['unfold', 'blur-in'] },
  },
  {
    id: 'pastel', label: 'Pastel', mood: 'enfance, mariage, bien-être, ton doux et amical', dark: false,
    colors: { bg: '#fff3f5', bgEnd: '#e6e4ff', surface: '#ffffff', text: '#3a2a4a', muted: '#6b5a7d', accent: '#b8397a', accent2: '#5b52c9' },
    fonts: { title: 'Bricolage Grotesque', body: 'Lato' }, boldTitles: true, radius: 28,
    doodle: 'trait-vague',
    particles: { preset: 'bulles', tweak: { count: 35, opacity: 0.4 } }, transitions: { main: 'zoom', strong: 'iris' },
    living: { kind: 'aurora' },
    chart: { fill: 'gradient', cap: 'pill', width: 0.52, glow: 0, number: 'accent', rest: 'accent2' },
    motions: { title: ['pop', 'words-up'], item: ['pop', 'fade-up'], hero: ['pop'] },
  },
  {
    id: 'solaire', label: 'Solaire', mood: 'fête, vacances, association, bonne nouvelle', dark: false,
    colors: { bg: '#fff6df', bgEnd: '#ffdcb0', surface: '#fffdf6', text: '#3a2208', muted: '#6e4d26', accent: '#c23b10', accent2: '#0c7181' },
    fonts: { title: 'Bricolage Grotesque', body: 'Inter' }, boldTitles: true, radius: 20,
    doodle: 'trait-vague',
    particles: { preset: 'confettis', tweak: { count: 60 } }, transitions: { main: 'slide', strong: 'panel' },
    living: { kind: 'waves' },
    chart: { fill: 'stripes', cap: 'round', width: 0.8, glow: 0, number: 'accent', rest: 'accent2' },
    motions: { title: ['slide-overshoot', 'wave-chars'], item: ['pop', 'swing-down'], hero: ['pop-punch'] },
  },
  {
    id: 'editorial', label: 'Éditorial', mood: 'magazine, culture, mode, portfolio, opinion', dark: false,
    colors: { bg: '#fafaf7', bgEnd: '#ecebe4', surface: '#ffffff', text: '#161616', muted: '#565650', accent: '#c4161c', accent2: '#161616' },
    fonts: { title: 'Playfair Display', body: 'Inter' }, boldTitles: true, radius: 0,
    particles: { preset: 'poussiere', tweak: { count: 30, opacity: 0.3 } }, transitions: { main: 'slide-up', strong: 'curtain' },
    living: { kind: 'aurora', grain: 0.2 },
    chart: NAMED_LOOKS.editorial,
    motions: { title: ['words-mask', 'rise-mask'], item: ['wipe', 'fade-up'], hero: ['open-center', 'blur-in'] },
  },
]

/**
 * Aspect d'origine de l'application, vers lequel ramener une diapositive dont on
 * retire le thème. Volontairement hors de THEMES : ni l'IA ni la galerie ne le
 * proposent comme un thème, et il n'est jamais enregistré.
 */
export function neutralTheme(slideBg: string): Theme {
  const dark = contrastRatio('#ffffff', slideBg) >= contrastRatio('#111111', slideBg)
  return {
    id: 'aucun', label: 'Aucun', mood: '', dark,
    colors: {
      bg: slideBg, bgEnd: slideBg,
      ...(dark
        ? { surface: '#332d27', text: '#ffffff', muted: '#c9c2b8', accent: '#6c8cff', accent2: '#5fd0b5' }
        : { surface: '#ece4d3', text: '#111111', muted: '#575048', accent: '#3f5fd6', accent2: '#0a7a6c' }),
    },
    fonts: { title: 'Inter', body: 'Inter' }, boldTitles: true, radius: 4,
    particles: { preset: 'constellation' }, transitions: { main: 'fade', strong: 'fade' },
    chart: NAMED_LOOKS.keynote,
    motions: { title: ['fade'], item: ['fade'], hero: ['fade'] },
  }
}

const BY_ID = new Map(THEMES.map(t => [t.id, t]))

/**
 * Thème d'une diapositive, avec les couleurs de marque éventuelles. Celles-ci
 * sont ajustées si besoin : un accent illisible sur le fond serait inutilisable.
 */
export function resolveTheme(ref: SlideTheme | undefined): Theme | undefined {
  const base = ref && BY_ID.get(ref.id)
  if (!base || (!ref.accent && !ref.accent2)) return base
  const { bg, bgEnd, surface } = base.colors
  const adjust = (color: string | undefined, fallback: string) =>
    color ? ensureContrast(color, [bg, bgEnd, surface], 3) : fallback
  return {
    ...base,
    colors: { ...base.colors, accent: adjust(ref.accent, base.colors.accent), accent2: adjust(ref.accent2, base.colors.accent2) },
  }
}

/** Référence de thème lue dans un fichier ou reçue de l'IA ; undefined si le thème n'existe pas. */
export function normalizeTheme(raw: unknown): SlideTheme | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { id, accent, accent2 } = raw as Record<string, unknown>
  if (typeof id !== 'string' || !BY_ID.has(id)) return undefined
  const hex = (value: unknown) => (typeof value === 'string' ? normalizeHex(value) : null)
  const [a, b] = [hex(accent), hex(accent2)]
  return { id, ...(a && { accent: a }), ...(b && { accent2: b }) }
}
