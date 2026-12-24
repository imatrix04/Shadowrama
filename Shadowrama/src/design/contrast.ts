import { hexToRgb, normalizeHex, rgbToHex } from '../utils/color'
import type { RGB } from '../utils/color'
import { luminance } from '../utils/textContrast'

export interface Rgba extends RGB { a: number }

/** Lit « #rgb », « #rrggbb(aa) », « rgb() », « rgba() » et « transparent ». Null pour le reste. */
export function parseColor(input: string | undefined): Rgba | null {
  if (!input) return null
  const value = input.trim()
  if (value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  const long = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(value)
  const rgb = hexToRgb(long ? long[1] : value)
  if (rgb) return { ...rgb, a: long ? parseInt(long[2], 16) / 255 : 1 }
  const fn = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/i.exec(value)
  if (!fn) return null
  const alpha = fn[4] === undefined ? 1 : Number(fn[4]) / (fn[5] ? 100 : 1)
  return { r: Number(fn[1]), g: Number(fn[2]), b: Number(fn[3]), a: Math.min(1, alpha) }
}

/** `top`, avec sa transparence, posé sur un fond opaque. */
export function blend(top: Rgba, bottom: string, opacity = 1): string {
  const under = hexToRgb(bottom) ?? { r: 255, g: 255, b: 255 }
  const a = top.a * opacity
  const mix = (x: number, y: number) => x * a + y * (1 - a)
  return rgbToHex({ r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b) })
}

export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex) ?? { r: 0, g: 0, b: 0 }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function mixHex(a: string, b: string, ratio = 0.5): string {
  return blend({ ...(hexToRgb(b) ?? { r: 0, g: 0, b: 0 }), a: ratio }, a)
}

/** Rapport de contraste WCAG (1 à 21) entre deux couleurs opaques « #rrggbb ». */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a) ?? 0, luminance(b) ?? 0]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** Encre blanche ou presque noire, la plus lisible sur cette couleur. */
export function inkOn(color: string): string {
  return contrastRatio('#ffffff', color) >= contrastRatio('#111111', color) ? '#ffffff' : '#111111'
}

/** Rapproche `color` du blanc ou du noir jusqu'au contraste voulu sur tous les fonds donnés. */
export function ensureContrast(color: string, backgrounds: string[], min: number): string {
  const start = normalizeHex(color) ?? '#808080'
  const ok = (c: string) => backgrounds.every(bg => contrastRatio(c, bg) >= min)
  const target = inkOn(backgrounds[0])
  for (let ratio = 0; ratio < 1; ratio += 0.08) {
    const candidate = mixHex(start, target, ratio)
    if (ok(candidate)) return candidate
  }
  return target
}
