import type { ChartLook } from './look'

export interface Rect { x: number; y: number; w: number; h: number }

/**
 * Colonne ou barre. Le contour est décrit une seule fois, dans un repère
 * (longueur, épaisseur) posé sur la base : il sert donc dans les deux sens.
 */
export function barShape(cap: ChartLook['cap'], { x, y, w, h }: Rect, horizontal = false): string {
  const [length, thick] = horizontal ? [w, h] : [h, w]
  if (!(length > 0.01) || !(thick > 0.01)) return ''
  const n = (v: number) => Math.round(v * 100) / 100
  const p = (along: number, across: number) =>
    horizontal ? `${n(x + along)} ${n(y + across)}` : `${n(x + across)} ${n(y + h - along)}`
  const [L, T] = [length, thick]

  switch (cap) {
    case 'square':
      return `M ${p(0, 0)} L ${p(L, 0)} L ${p(L, T)} L ${p(0, T)} Z`
    case 'cut': {
      const c = Math.min(L, T * 0.32)
      return `M ${p(0, 0)} L ${p(L - c, 0)} L ${p(L, T)} L ${p(0, T)} Z`
    }
    case 'wave': {
      const a = Math.min(L * 0.3, T * 0.09)
      return `M ${p(0, 0)} L ${p(L - a, 0)} Q ${p(L + a, T * 0.25)} ${p(L - a, T * 0.5)} Q ${p(L - a * 3, T * 0.75)} ${p(L - a, T)} L ${p(0, T)} Z`
    }
    case 'leaf': {
      const r = Math.min(L * 0.9, T * 0.75)
      const s = Math.min(L * 0.1, T * 0.2)
      return `M ${p(0, s)} Q ${p(0, 0)} ${p(s, 0)} L ${p(L - r, 0)} Q ${p(L, 0)} ${p(L, Math.min(r, T))} L ${p(L, T)} L ${p(0, T)} Z`
    }
    case 'pill': {
      const r = Math.min(T / 2, L / 2)
      const k = r * 0.45
      const q = T - r
      // Quarts de cercle approchés par des courbes : le même tracé vaut dans les deux sens.
      return `M ${p(0, r)} C ${p(0, k)} ${p(k, 0)} ${p(r, 0)} L ${p(L - r, 0)} C ${p(L - k, 0)} ${p(L, k)} ${p(L, r)} L ${p(L, q)}`
        + ` C ${p(L, T - k)} ${p(L - k, T)} ${p(L - r, T)} L ${p(r, T)} C ${p(k, T)} ${p(0, T - k)} ${p(0, q)} Z`
    }
    default: {
      const r = Math.min(T * 0.2, L)
      return `M ${p(0, 0)} L ${p(L - r, 0)} Q ${p(L, 0)} ${p(L, r)} L ${p(L, T - r)} Q ${p(L, T)} ${p(L - r, T)} L ${p(0, T)} Z`
    }
  }
}
