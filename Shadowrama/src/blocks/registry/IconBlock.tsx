import type { BlockComponentProps, IconBlockData } from '../../types'
import { iconArt } from '../iconArt'

/** Icône ou trait dessiné. Chaque tracé porte `data-draw`, que le mouvement « Tracé » dévoile. */
export default function IconBlock({ block }: BlockComponentProps<IconBlockData>) {
  const { paths, viewBox: [w, h], stroke } = iconArt(block.icon, block.width, block.height, block.strokeWidth)
  const gradient = block.effects?.gradient
  const gradientId = `icon-grad-${block.id}`
  const turn = ((gradient?.angle ?? 0) - 90) * Math.PI / 180
  const [dx, dy] = [Math.cos(turn) * w / 2, Math.sin(turn) * h / 2]

  return (
    <svg
      width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} aria-hidden="true"
      style={{ position: 'absolute', inset: 0, display: 'block', overflow: 'visible' }}
      fill="none" stroke={gradient ? `url(#${gradientId})` : block.color ?? 'var(--slide-ink)'}
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"
    >
      {gradient && (
        <defs>
          {/* Repère du dessin et non du tracé : un trait horizontal n'a pas de hauteur à remplir. */}
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={w / 2 - dx} y1={h / 2 - dy} x2={w / 2 + dx} y2={h / 2 + dy}>
            <stop offset="0%" stopColor={gradient.from} />
            <stop offset="100%" stopColor={gradient.to} />
          </linearGradient>
        </defs>
      )}
      {paths.map(d => <path key={d} d={d} pathLength={1} data-draw="" />)}
    </svg>
  )
}
