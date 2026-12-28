import type { ChartLookId } from '../types'

/**
 * Recette d'un graphique : la matière, la forme et le traitement du chiffre.
 * Les couleurs et les polices n'y sont pas, elles viennent toujours du thème.
 *
 * Chaque thème a la sienne (`Theme.chart`, obligatoire) : un nouveau thème se
 * compose en choisissant dans ces listes, sans toucher au rendu.
 */
export interface ChartLook {
  /** Matière des colonnes, des parts et des aires (voir ChartPaint). */
  fill: 'gradient' | 'flat' | 'glass' | 'tube' | 'ember' | 'liquid' | 'metal' | 'chalk' | 'engraving' | 'stripes' | 'outline'
  /** Bout des colonnes et des barres. */
  cap: 'square' | 'round' | 'pill' | 'leaf' | 'wave' | 'cut'
  /** Largeur d'une colonne, en part de son emplacement. */
  width: number
  /** Halo de la donnée mise en avant, de 0 à 1. */
  glow: number
  /** Traitement du chiffre géant. */
  number: 'plain' | 'accent' | 'gradient' | 'metal' | 'glow' | 'italic' | 'outline'
  /** Couleur des données avant la mise en avant. */
  rest: 'muted' | 'accent2' | 'text'
  /** Trait sous les colonnes. */
  base?: boolean
}

const KEYNOTE: ChartLook = { fill: 'gradient', cap: 'round', width: 0.72, glow: 0.5, number: 'gradient', rest: 'muted' }
const NEON: ChartLook = { fill: 'tube', cap: 'round', width: 0.7, glow: 1, number: 'glow', rest: 'accent2' }
const GLASS: ChartLook = { fill: 'glass', cap: 'round', width: 0.74, glow: 0.6, number: 'plain', rest: 'text' }
const EDITORIAL: ChartLook = { fill: 'flat', cap: 'square', width: 0.72, glow: 0, number: 'italic', rest: 'text', base: true }

/** Styles qu'on peut choisir quel que soit le thème ; ils en gardent les couleurs. */
export const NAMED_LOOKS = { keynote: KEYNOTE, neon: NEON, glass: GLASS, editorial: EDITORIAL }

export const LOOK_OPTIONS: { label: string; value: ChartLookId }[] = [
  { label: 'Selon le thème', value: 'theme' },
  { label: 'Keynote', value: 'keynote' },
  { label: 'Néon', value: 'neon' },
  { label: 'Verre', value: 'glass' },
  { label: 'Éditorial', value: 'editorial' },
  { label: 'Classique', value: 'classic' },
]

export const isLookId = (value: unknown): value is ChartLookId => LOOK_OPTIONS.some(o => o.value === value)

/** Recette à employer : celle du thème, sauf si le bloc en demande une autre. */
export function resolveLook(id: ChartLookId | undefined, themeLook: ChartLook): ChartLook {
  return id && id !== 'theme' && id !== 'classic' ? NAMED_LOOKS[id] : themeLook
}
