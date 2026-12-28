import { useId } from 'react'
import type { Theme } from '../design/themes'
import { Paint } from './ChartPaint'
import { mix } from './color'
import { barShape } from './shapes'

const HEIGHTS = [14, 24, 38]

/** Trois colonnes à la manière d'un thème, la dernière en avant : aperçu de la galerie. */
export default function ChartSwatch({ theme }: { theme: Theme }) {
  const uid = `swatch${useId().replace(/[^\w-]/g, '')}`
  const { chart: look, colors, dark } = theme
  const rest = look.rest === 'text' ? colors.text : look.rest === 'accent2' ? colors.accent2 : colors.muted
  return (
    <svg width={64} height={50} viewBox="0 0 64 50" aria-hidden="true" data-fill={look.fill}>
      {HEIGHTS.map((h, i) => {
        const hot = i === HEIGHTS.length - 1
        const w = 20 * look.width
        const box = { x: 2 + i * 20 + (20 - w) / 2, y: 46 - h, w, h }
        return (
          <Paint
            key={h} d={barShape(look.cap, box)} box={box} color={hot ? colors.accent : mix(rest, colors.bg, 0.25)} tint={colors.accent2}
            fill={look.fill} id={`${uid}-${i}`} hot={hot ? 1 : 0} glow={dark ? look.glow : 0} opacity={1} horizontal={false} unit={5}
          />
        )
      })}
    </svg>
  )
}
