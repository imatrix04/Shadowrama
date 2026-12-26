import type { LivingBackground, LivingKind } from '../types'
import { parseColor, withAlpha } from '../design/contrast'
import { rgbToHex } from '../utils/color'

/**
 * Fonds vivants (mode Ultra Design) : un décor qui bouge lentement entre le fond
 * de la diapositive et ses particules.
 *
 * Chaque décor est une fonction du temps seul : la diapositive qui part et celle
 * qui arrive montrent la même image au même instant, sans se passer d'état.
 */
interface LivingDef {
  id: LivingKind
  label: string
  hint: string
  /** Part de couleur la plus forte derrière un texte, à opacité 1 (voir design/review). */
  peak: number
  /** Largeur de dessin. Les décors flous se contentent de peu de pixels, l'agrandissement les adoucit. */
  resolution: number
  draw: (ctx: CanvasRenderingContext2D, t: number, colors: string[], opacity: number) => void
}

export const LIVING_WIDTH = 960
export const LIVING_HEIGHT = 540
const [W, H] = [LIVING_WIDTH, LIVING_HEIGHT]

export const LIVING_BACKGROUNDS: LivingDef[] = [
  {
    id: 'aurora', label: 'Aurore', hint: 'Nappes de couleur qui se mêlent lentement.', peak: 0.75, resolution: 240,
    draw(ctx, t, colors, opacity) {
      for (let i = 0; i < 5; i++) {
        const x = W / 2 + W * 0.45 * Math.sin(t * 0.13 * (1 + i * 0.13) + i * 2.1)
        const y = H / 2 + H * 0.45 * Math.cos(t * 0.1 * (1 + i * 0.17) + i * 1.7)
        const r = 270 + 60 * Math.sin(t * 0.17 + i)
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
        const color = colors[i % colors.length]
        glow.addColorStop(0, withAlpha(color, 0.55 * opacity))
        glow.addColorStop(0.5, withAlpha(color, 0.24 * opacity))
        glow.addColorStop(1, withAlpha(color, 0))
        ctx.fillStyle = glow
        ctx.fillRect(x - r, y - r, r * 2, r * 2)
      }
    },
  },
  {
    id: 'waves', label: 'Vagues', hint: 'Vagues superposées, en bas de la diapositive.', peak: 0.7, resolution: 960,
    draw(ctx, t, colors, opacity) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(0, H)
        for (let x = 0; x <= W; x += 12) {
          ctx.lineTo(x, 330 + i * 48
            + 24 * Math.sin(x * 0.006 + t * (0.35 + i * 0.08) + i * 1.9)
            + 12 * Math.sin(x * 0.013 - t * 0.27 + i))
        }
        ctx.lineTo(W, H)
        ctx.closePath()
        ctx.fillStyle = withAlpha(colors[i % colors.length], (0.18 + i * 0.05) * opacity)
        ctx.fill()
      }
    },
  },
  {
    id: 'rays', label: 'Rayons', hint: 'Faisceaux de lumière venus du haut.', peak: 0.45, resolution: 320,
    draw(ctx, t, colors, opacity) {
      const [x, y] = [W / 2, -70]
      for (let i = 0; i < 9; i++) {
        const angle = Math.PI / 2 + (i - 4) * 0.27 + 0.13 * Math.sin(t * 0.22 + i * 1.3)
        const width = 0.06 + 0.035 * Math.sin(t * 0.31 + i * 2.4)
        const color = colors[i % colors.length]
        // Trois largeurs l'une sur l'autre : le bord du faisceau s'estompe.
        for (const spread of [1, 0.65, 0.3]) {
          const glow = ctx.createRadialGradient(x, y, 40, x, y, 760)
          glow.addColorStop(0, withAlpha(color, 0.2 * opacity))
          glow.addColorStop(1, withAlpha(color, 0))
          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.moveTo(x, y)
          for (const side of [-1, 1]) ctx.lineTo(x + 900 * Math.cos(angle + side * width * spread), y + 900 * Math.sin(angle + side * width * spread))
          ctx.fill()
        }
      }
    },
  },
  {
    id: 'grid', label: 'Grille en perspective', hint: 'Sol quadrillé qui avance vers le public, style rétro-futuriste.', peak: 0.4, resolution: 1920,
    draw(ctx, t, colors, opacity) {
      const horizon = 320
      const depth = H - horizon
      const [line, glowColor] = [colors[0], colors[1 % colors.length]]
      const glow = ctx.createLinearGradient(0, horizon - 90, 0, horizon + 60)
      glow.addColorStop(0, withAlpha(glowColor, 0))
      glow.addColorStop(0.6, withAlpha(glowColor, 0.35 * opacity))
      glow.addColorStop(1, withAlpha(glowColor, 0))
      ctx.fillStyle = glow
      ctx.fillRect(0, horizon - 90, W, 150)

      ctx.lineWidth = 1.5
      const fade = ctx.createLinearGradient(0, horizon, 0, H)
      fade.addColorStop(0, withAlpha(line, 0.1 * opacity))
      fade.addColorStop(1, withAlpha(line, 0.75 * opacity))
      ctx.strokeStyle = fade
      ctx.beginPath()
      for (let i = -24; i <= 24; i++) {
        ctx.moveTo(W / 2 + i * 9, horizon)
        ctx.lineTo(W / 2 + i * 110, H)
      }
      const shift = (t * 0.45) % 1
      for (let i = 0; i < 16; i++) {
        const y = horizon + depth / (1 + (i - shift) * 0.42)
        if (y > H || y < horizon) continue
        ctx.moveTo(0, y)
        ctx.lineTo(W, y)
      }
      ctx.stroke()
    },
  },
]

const BY_ID = new Map(LIVING_BACKGROUNDS.map(b => [b.id, b]))

export const DEFAULT_LIVING: LivingBackground = {
  kind: 'aurora', colors: ['#7c5cff', '#00d4ff', '#ff5ca8'], speed: 1, opacity: 0.6, grain: 0,
}

export const MAX_LIVING_COLORS = 4

export const getLiving = (kind: LivingKind) => BY_ID.get(kind)!

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

/** Réglages complets et sûrs à partir de ce qui vient d'un fichier ; undefined si le décor n'existe pas. */
export function normalizeLiving(raw: unknown): LivingBackground | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const l = raw as Record<string, unknown>
  if (!BY_ID.has(l.kind as LivingKind)) return undefined
  const colors = Array.isArray(l.colors)
    ? l.colors.map(c => (typeof c === 'string' ? parseColor(c) : null)).filter(c => !!c).map(rgbToHex).slice(0, MAX_LIVING_COLORS)
    : []
  return {
    kind: l.kind as LivingKind,
    colors: colors.length > 0 ? colors : DEFAULT_LIVING.colors,
    speed: clamp(l.speed, 0.1, 4, DEFAULT_LIVING.speed),
    opacity: clamp(l.opacity, 0.05, 1, DEFAULT_LIVING.opacity),
    grain: clamp(l.grain, 0, 1, 0),
  }
}

/** Couleurs de départ d'un nouveau décor : celles du thème s'il y en a un. */
export const livingColors = (accents: { accent: string; accent2: string } | undefined) =>
  accents ? [accents.accent, accents.accent2] : DEFAULT_LIVING.colors

/** Dessine le décor à l'instant `seconds`, sur toute la surface du canvas. */
export function drawLiving(canvas: HTMLCanvasElement, living: LivingBackground, seconds: number): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { draw } = getLiving(living.kind)
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
  ctx.clearRect(0, 0, W, H)
  draw(ctx, seconds * living.speed, living.colors, living.opacity)
}
