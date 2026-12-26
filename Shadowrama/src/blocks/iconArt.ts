import { ICON_SHAPES } from './iconShapes'

/** Dessin à tracer : une suite de traits, sans remplissage. */
export interface IconArt {
  paths: string[]
  viewBox: [number, number]
  /** Épaisseur du trait, dans l'unité de `viewBox`. */
  stroke: number
}

export const DEFAULT_ICON = 'etoile'
export const DEFAULT_ICON_STROKE = 2

/**
 * Traits tracés à la main. Contrairement aux icônes, ils épousent les dimensions du
 * bloc : un soulignement s'allonge sans s'épaissir.
 */
interface Doodle {
  id: string
  label: string
  /** Épaisseur en pixels pour un réglage de 1. */
  weight: (h: number) => number
  draw: (w: number, h: number, m: number) => string[]
}

const n = (v: number) => Math.round(v * 10) / 10
const pen = () => 2.5

function wave(w: number, h: number, m: number): string[] {
  const bumps = Math.max(2, Math.round((w - 2 * m) / Math.max(24, h * 1.6)))
  const step = (w - 2 * m) / bumps
  const swing = Math.max(0, h / 2 - m)
  let d = `M${n(m)} ${n(h / 2)}`
  for (let i = 0; i < bumps; i++) {
    const x = m + i * step
    d += `Q${n(x + step / 2)} ${n(h / 2 + (i % 2 ? 2 : -2) * swing)} ${n(x + step)} ${n(h / 2)}`
  }
  return [d]
}

export const DOODLES: Doodle[] = [
  {
    id: 'trait-souligne', label: 'Soulignement', weight: pen,
    draw: (w, h, m) => [`M${n(m)} ${n(h * 0.62)}Q${n(w * 0.45)} ${n(h * 0.2)} ${n(w - m)} ${n(h * 0.5)}`],
  },
  {
    id: 'trait-double', label: 'Double trait', weight: pen,
    draw: (w, h, m) => [
      `M${n(m)} ${n(h * 0.4)}Q${n(w * 0.5)} ${n(m)} ${n(w - m)} ${n(h * 0.32)}`,
      `M${n(w * 0.16)} ${n(h - m)}Q${n(w * 0.5)} ${n(h * 0.55)} ${n(w * 0.86)} ${n(h * 0.8)}`,
    ],
  },
  { id: 'trait-vague', label: 'Vague', weight: pen, draw: wave },
  {
    id: 'trait-surligne', label: 'Surligneur', weight: h => h * 0.35,
    draw: (w, h, m) => [`M${n(m)} ${n(h * 0.54)}L${n(w - m)} ${n(h * 0.46)}`],
  },
  {
    id: 'trait-cercle', label: 'Entouré', weight: pen,
    draw: (w, h, m) => {
      const [r, l, t, b] = [w - m, m, m, h - m]
      return [`M${n(w * 0.62)} ${n(t + h * 0.04)}C${n(w * 0.2)} ${n(t - m * 0.4)} ${n(l)} ${n(h * 0.25)} ${n(l)} ${n(h * 0.54)}`
        + `C${n(l)} ${n(h * 0.86)} ${n(w * 0.3)} ${n(b)} ${n(w * 0.55)} ${n(b)}`
        + `C${n(w * 0.85)} ${n(b)} ${n(r)} ${n(h * 0.76)} ${n(r)} ${n(h * 0.47)}`
        + `C${n(r)} ${n(h * 0.2)} ${n(w * 0.75)} ${n(t)} ${n(w * 0.42)} ${n(t + h * 0.08)}`]
    },
  },
  {
    id: 'trait-cadre', label: 'Cadre', weight: pen,
    draw: (w, h, m) => [`M${n(m * 1.6)} ${n(m)}Q${n(w / 2)} ${n(m * 1.7)} ${n(w - m)} ${n(m * 1.1)}Q${n(w - m * 1.7)} ${n(h / 2)} ${n(w - m * 1.1)} ${n(h - m)}`
      + `Q${n(w / 2)} ${n(h - m * 1.7)} ${n(m)} ${n(h - m * 1.2)}Q${n(m * 1.7)} ${n(h / 2)} ${n(m * 1.1)} ${n(m * 0.8)}`],
  },
  {
    id: 'trait-fleche', label: 'Flèche courbe', weight: pen,
    draw: (w, h, m) => {
      const [x, y, s] = [w - m, h * 0.6, Math.min(w, h) * 0.3]
      return [
        `M${n(m)} ${n(h * 0.72)}Q${n(w * 0.42)} ${n(-h * 0.2)} ${n(x)} ${n(y)}`,
        `M${n(x - s * 1.15)} ${n(y - s * 0.1)}L${n(x)} ${n(y)}L${n(x - s * 0.1)} ${n(y - s * 1.15)}`,
      ]
    },
  },
]

const SHAPE_BY_ID = new Map(ICON_SHAPES.map(s => [s.id, s]))
const DOODLE_BY_ID = new Map(DOODLES.map(d => [d.id, d]))

/** Tout ce qu'un bloc icône peut montrer, traits en tête. */
export const ICONS: { id: string; label: string; category: string }[] = [
  ...DOODLES.map(({ id, label }) => ({ id, label, category: 'Traits dessinés' })),
  ...ICON_SHAPES.map(({ id, label, category }) => ({ id, label, category })),
]
/** Pictogrammes seuls : les traits n'ont pas leur place dans une pastille. */
export const PICTOGRAM_IDS = ICON_SHAPES.map(s => s.id)

export const isIconId = (value: unknown): value is string =>
  typeof value === 'string' && (SHAPE_BY_ID.has(value) || DOODLE_BY_ID.has(value))
export const isDoodle = (id: string) => DOODLE_BY_ID.has(id)

/** Dessin d'une icône aux dimensions du bloc. Un identifiant inconnu (fichier plus récent) donne l'icône par défaut. */
export function iconArt(id: string, width: number, height: number, strokeWidth = DEFAULT_ICON_STROKE): IconArt {
  const doodle = DOODLE_BY_ID.get(id)
  if (doodle) {
    const [w, h] = [Math.max(1, width), Math.max(1, height)]
    const stroke = Math.min(h, w, Math.max(1, strokeWidth * doodle.weight(h)))
    return { paths: doodle.draw(w, h, stroke / 2 + 1), viewBox: [w, h], stroke }
  }
  return { paths: (SHAPE_BY_ID.get(id) ?? SHAPE_BY_ID.get(DEFAULT_ICON)!).paths, viewBox: [24, 24], stroke: strokeWidth }
}
