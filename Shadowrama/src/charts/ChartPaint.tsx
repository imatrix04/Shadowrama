import { fade, halo, mix } from './color'
import type { ChartLook } from './look'
import type { Rect } from './shapes'

interface Props {
  d: string
  box: Rect
  color: string
  /** Seconde teinte : sommet incandescent, reflets du métal, rayures. */
  tint: string
  fill: ChartLook['fill']
  id: string
  /** 0 : donnée ordinaire ; 1 : pleinement mise en avant. */
  hot: number
  glow: number
  opacity: number
  /** Sens d'une barre (vrai) ou d'une colonne (faux) ; absent pour les autres formes. */
  horizontal?: boolean
  /** Échelle des motifs et des traits. */
  unit: number
}

type Stops = [offset: number, color: string, opacity?: number][]

/** Donne sa matière à une forme : c'est ici, et seulement ici, qu'un style se distingue d'un autre. */
export function Paint({ d, box, color, tint, fill, id, hot, glow, opacity, horizontal, unit }: Props) {
  if (!d || opacity <= 0.005) return null
  const url = `url(#${id})`
  const along = horizontal ? { x1: 1, y1: 0, x2: 0, y2: 0 } : { x1: 0, y1: 0, x2: 0, y2: 1 }
  const gradient = (stops: Stops, axis = along) => (
    <linearGradient id={id} {...axis}>
      {stops.map(([offset, c, o]) => <stop key={offset} offset={offset} stopColor={c} stopOpacity={o} />)}
    </linearGradient>
  )
  const lines = (step: number, width: number, angle: number, under = 0) => (
    <pattern id={id} width={step} height={step} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      {under > 0 && <rect width={step} height={step} fill={color} fillOpacity={under} />}
      <rect width={width} height={step} fill={color} />
    </pattern>
  )
  const frame = (width: number) => ({ stroke: color, strokeWidth: width, strokeLinejoin: 'round' as const })

  let defs: React.ReactNode = null
  let shape: React.SVGProps<SVGPathElement> = { fill: color }
  let extra: React.ReactNode = null

  switch (fill) {
    case 'gradient':
      defs = gradient([[0, mix(color, '#ffffff', 0.22 * hot)], [0.4, color], [1, mix(color, '#000000', 0.3), 0.85]])
      shape = { fill: url }
      break
    case 'glass':
      defs = gradient([[0, color, 0.62 + 0.38 * hot], [0.45, color, 0.2 + 0.5 * hot], [1, color, 0.34 + 0.5 * hot]], { x1: 0, y1: 0, x2: 1, y2: 1 })
      shape = { fill: url, stroke: fade(mix(color, '#ffffff', 0.6), 0.85), strokeWidth: unit * 0.1 }
      break
    case 'tube':
      defs = gradient([[0, color, 0.28 + 0.5 * hot], [1, color, 0.05 + 0.15 * hot]])
      shape = { fill: url, ...frame(unit * 0.24), stroke: mix(color, '#ffffff', 0.55) }
      break
    case 'ember':
      defs = gradient([[0, mix(color, tint, 0.85)], [0.35, color], [1, mix(color, '#000000', 0.55), 0.75]])
      shape = { fill: url }
      break
    case 'liquid':
      defs = gradient([[0, mix(color, '#ffffff', 0.3)], [0.12, color, 0.95], [1, color, 0.3]])
      shape = { fill: url }
      // Une seconde surface, plus claire, donne l'épaisseur de l'eau.
      // Elle part de la même base, étirée : un simple décalage dépasserait en bas.
      if (horizontal !== undefined) {
        const [length, base] = horizontal ? [box.w, box.x] : [box.h, box.y + box.h]
        const k = 1 + (unit * 0.4) / Math.max(1, length)
        extra = (
          <path
            d={d} fill={color} fillOpacity={0.25}
            transform={horizontal ? `translate(${base * (1 - k)} 0) scale(${k} 1)` : `translate(0 ${base * (1 - k)}) scale(1 ${k})`}
          />
        )
      }
      break
    case 'metal':
      defs = gradient(
        [[0, mix(color, '#000000', 0.45)], [0.22, color], [0.42, mix(color, '#ffffff', 0.6)], [0.6, color], [1, mix(color, '#000000', 0.5)]],
        horizontal ? { x1: 0, y1: 0, x2: 0, y2: 1 } : { x1: 0, y1: 0, x2: 1, y2: 0 },
      )
      shape = { fill: url }
      break
    case 'chalk':
      defs = lines(unit * 0.62, unit * (0.22 + 0.2 * hot), 38, 0.06 + 0.2 * hot)
      shape = { fill: url, ...frame(unit * 0.16) }
      // Le second passage de la craie, un peu à côté du premier.
      extra = <path d={d} fill="none" {...frame(unit * 0.07)} strokeOpacity={0.6} transform={`translate(${unit * 0.14} ${-unit * 0.1})`} />
      break
    case 'engraving':
      defs = lines(unit * 0.26, unit * (0.09 + 0.08 * hot), 52, 0.08 + 0.45 * hot)
      shape = { fill: url, ...frame(unit * 0.09) }
      break
    case 'stripes':
      defs = lines(unit * 1.5, unit * 0.75, 45, 0.62)
      shape = { fill: url }
      break
    case 'outline':
      shape = { fill: color, fillOpacity: 0.04 + 0.96 * hot, ...frame(unit * 0.12) }
      break
  }

  return (
    <g opacity={opacity} style={halo(color, unit * 0.9 * Math.max(0.35, hot), glow * Math.max(fill === 'tube' ? 0.75 : 0.15, hot))} data-hot={hot > 0.5 || undefined} data-width={Math.round(box.w)}>
      {defs && <defs>{defs}</defs>}
      {extra}
      <path d={d} {...shape} />
    </g>
  )
}
