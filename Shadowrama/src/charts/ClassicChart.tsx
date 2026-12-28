import { useEffect, useId, useState } from 'react'
import { fontStack } from '../utils/fonts'
import type { BlockComponentProps, ChartBlockData } from '../types'
import {
  DEFAULT_CHART_INK, barPath, chartSummary, chartTone, clamp01, datumColor, easeProgress, formatValue,
  highlighted, itemProgress, linePath, niceScale, noteOf, safeValue, segmentPath,
} from '../utils/chart'

/**
 * Rendu « Classique », celui des projets d'avant les styles : colonnes, barres, courbe, aire, camembert ou anneau, dessinés
 * en SVG (aucune bibliothèque). Le rendu est une pure fonction de l'avancement
 * `t` de l'animation, de 0 à 1 :
 * - `present` et `edit` : `t` monte de 0 à 1 à l'arrivée du bloc ;
 * - absent (vignettes, export PowerPoint, couche sortante) : `t` vaut 1, le
 *   graphique est toujours montré terminé.
 *
 * Titre et annotation font partie du dessin, donc aussi de l'image exportée.
 */

const GRID_OPACITY = 0.18
/** Largeur moyenne d'un caractère, en multiple de la taille de police. */
const CHAR_WIDTH = 0.58
/** Le titre est une phrase : ses lettres étroites et ses espaces tirent la moyenne vers le bas. */
const TITLE_CHAR_WIDTH = 0.54
/** Opacité des textes d'une donnée en retrait. */
const DIMMED_TEXT = 0.6

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * Avancement linéaire de l'animation. Ne touche à l'état que depuis le rappel
 * d'image : relancer (clé qui change) repasse donc par 0 au premier rappel.
 */
function useChartProgress(active: boolean, seconds: number, delay: number, replayKey: string): number {
  // L'avancement est rangé avec la clé de la lecture qui l'a produit : après un
  // changement de réglage, l'ancienne valeur (1) ne s'affiche pas le temps d'une image.
  const [state, setState] = useState({ key: replayKey, t: 0 })

  useEffect(() => {
    if (!active) return
    const begin = performance.now() + delay * 1000
    const length = Math.max(0.05, seconds) * 1000
    let frame = 0
    const tick = (now: number) => {
      const progress = clamp01((now - begin) / length)
      setState({ key: replayKey, t: progress })
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, seconds, delay, replayKey])

  if (!active) return 1
  return state.key === replayKey ? state.t : 0
}

function truncate(text: string, maxChars: number): string {
  if (maxChars < 2) return ''
  return text.length <= maxChars ? text : `${text.slice(0, Math.max(1, maxChars - 1))}…`
}

/** Découpe un texte en `maxLines` lignes au plus ; la dernière est tronquée s'il en reste. */
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (!line) line = word
    else if (line.length + 1 + word.length <= maxChars || lines.length === maxLines - 1) line += ` ${word}`
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines.map(l => truncate(l, maxChars))
}

/** Aspect de chaque donnée une fois la mise en avant et le fond pris en compte. */
interface Look {
  /** Position de la première donnée mise en avant, ou -1. */
  focus: number
  lit: (i: number) => boolean
  color: (i: number) => string
  /** Couleur de la courbe ou de l'aire, qui n'appartient à aucune donnée. */
  line: string
  /** Vrai si la donnée est en retrait. */
  dimmed: (i: number) => boolean
  /** Lueur discrète, sur fond sombre seulement. */
  glow: (color: string) => React.CSSProperties | undefined
}

function lookOf(block: ChartBlockData, fs: number): Look {
  const { muted, glow } = chartTone(block)
  const lit = highlighted(block.data)
  const focus = lit[0] ?? -1
  const dimmed = (i: number) => focus >= 0 && !lit.includes(i)
  return {
    focus,
    lit: i => lit.includes(i),
    dimmed,
    color: i => (dimmed(i) ? muted : datumColor(block, block.data[i], i)),
    line: focus >= 0 ? muted : datumColor(block, block.data[0], 0),
    glow: color => (glow === null ? undefined : {
      filter: `drop-shadow(0 0 ${Math.round(fs * 0.45)}px color-mix(in srgb, ${color} ${glow}, transparent))`,
    }),
  }
}

interface DrawProps {
  block: ChartBlockData
  width: number
  height: number
  fs: number
  ink: string
  /** Avancement linéaire global. */
  t: number
  look: Look
  /** Préfixe unique des dégradés et découpes : un même bloc est affiché à plusieurs endroits. */
  uid: string
}

function geometry(block: ChartBlockData) {
  const values = block.data.map(d => safeValue(d.value))
  return { values, max: Math.max(0, ...values), count: values.length }
}

/** L'annotation arrive en dernier, une fois les données en place. */
const annotationOpacity = (t: number) => clamp01((t - 0.75) / 0.25)

/** Dégradé d'une colonne (vers le bas) ou d'une barre (vers la gauche) : pleine couleur du côté de la valeur. */
function BarGradient({ id, color, horizontal }: { id: string; color: string; horizontal?: boolean }) {
  return (
    <linearGradient id={id} {...(horizontal ? { x1: 1, y1: 0, x2: 0, y2: 0 } : { x1: 0, y1: 0, x2: 0, y2: 1 })}>
      <stop offset="0%" stopColor={color} />
      <stop offset="100%" stopColor={color} stopOpacity={0.5} />
    </linearGradient>
  )
}

/** Bulle de l'annotation, reliée par un trait à la donnée mise en avant. */
function Callout({ text, x, top, targetY, left, right, fs, ink, color, opacity }: {
  text: string; x: number; top: number; targetY: number; left: number; right: number
  fs: number; ink: string; color: string; opacity: number
}) {
  const label = truncate(text, Math.floor((right - left - fs * 1.4) / (fs * CHAR_WIDTH)))
  const w = Math.min(right - left, label.length * fs * CHAR_WIDTH + fs * 1.4)
  const h = fs * 1.7
  const cx = Math.min(right - w / 2, Math.max(left + w / 2, x))
  return (
    <g opacity={opacity}>
      {targetY - (top + h) > 4 && (
        <line x1={x} x2={x} y1={top + h} y2={targetY} stroke={color} strokeWidth={1.5} strokeDasharray="3 3" />
      )}
      <rect x={cx - w / 2} y={top} width={w} height={h} rx={h / 2} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.5} />
      <text x={cx} y={top + h / 2 + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={700} fill={ink}>{label}</text>
    </g>
  )
}

/** Colonnes, courbe et aire partagent le même repère : axe vertical gradué. */
function VerticalChart({ block, width, height, fs, ink, t, look, uid }: DrawProps) {
  const { values, max, count } = geometry(block)
  const kind = block.chartKind
  const scale = niceScale(max)
  const unit = block.unit ?? ''
  const showGrid = block.showGrid !== false
  const showLabels = block.showLabels !== false
  const showValues = block.showValues !== false
  const cascade = !!block.cascade
  const annotation = look.focus >= 0 ? noteOf(block, look.focus) : ''

  const axisWidth = showGrid ? formatValue(scale.max, unit).length * fs * CHAR_WIDTH + 10 : 0
  const padL = 12 + axisWidth
  const padR = 14
  // La bulle a sa propre bande au-dessus du tracé : elle ne couvre aucune donnée.
  const padT = (showValues ? fs * 1.8 : 12) + (annotation ? fs * 2 : 0)
  const padB = showLabels ? fs * 2.2 : 12
  const plotW = Math.max(1, width - padL - padR)
  const plotH = Math.max(1, height - padT - padB)
  const base = padT + plotH
  const slot = plotW / count
  const maxChars = Math.floor(slot / (fs * CHAR_WIDTH))

  const ticks: number[] = []
  for (let v = 0; v <= scale.max + scale.step / 2; v += scale.step) ticks.push(v)

  const progress = (i: number) => easeProgress(block.animEase, itemProgress(t, i, count, cascade))
  const centerX = (i: number) => padL + slot * (i + 0.5)
  const fullY = (i: number) => base - (values[i] / scale.max) * plotH

  // Courbe et aire : tracé dévoilé de gauche à droite. Avec la cascade, chaque
  // point apparaît au passage du tracé ; sans elle, tous à la fin.
  const drawn = clamp01(easeProgress(block.animEase, t))
  const reached = (i: number) => {
    const at = cascade && count > 1 ? i / (count - 1) : 1
    return clamp01((drawn - at * 0.9) / 0.1)
  }
  const points = values.map((_, i): [number, number] => [centerX(i), fullY(i)])
  const line = linePath(points, block.smooth !== false)
  const strokeWidth = Math.max(2.5, fs * 0.2)
  const revealW = count > 1 ? (points[count - 1][0] - points[0][0]) * drawn : 0

  return (
    <>
      {showGrid && ticks.map(v => {
        const y = base - (v / scale.max) * plotH
        return (
          <g key={v}>
            <line x1={padL} x2={padL + plotW} y1={y} y2={y} stroke={ink} strokeOpacity={GRID_OPACITY} strokeWidth={1} />
            <text x={padL - 8} y={y + fs * 0.35} textAnchor="end" fontSize={fs * 0.85} fill={ink} fillOpacity={0.7}>
              {formatValue(v, unit)}
            </text>
          </g>
        )
      })}

      {kind === 'column' && values.map((v, i) => {
        const barW = Math.min(slot * 0.62, 90)
        const h = Math.max(0, (v / scale.max) * plotH * progress(i))
        const color = look.color(i)
        const gradient = `${uid}-bar-${i}`
        return (
          <g key={block.data[i].id}>
            <defs><BarGradient id={gradient} color={color} /></defs>
            <path data-datum={i}
              d={barPath(centerX(i) - barW / 2, base - h, barW, h, Math.min(12, barW * 0.22), 'top')}
              fill={`url(#${gradient})`} style={look.dimmed(i) ? undefined : look.glow(color)}
            />
            {showValues && (
              <text
                x={centerX(i)} y={base - h - fs * 0.4} textAnchor="middle" fontSize={fs}
                fontWeight={look.lit(i) ? 800 : 600} fill={ink}
                fillOpacity={clamp01(progress(i) * 1.5) * (look.dimmed(i) ? DIMMED_TEXT : 1)}
              >
                {formatValue(v * clamp01(progress(i)), unit)}
              </text>
            )}
          </g>
        )
      })}

      {(kind === 'line' || kind === 'area') && count > 0 && (
        <>
          <defs>
            <linearGradient id={`${uid}-area`} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={base - (max / scale.max) * plotH} y2={base}>
              <stop offset="0%" stopColor={look.line} stopOpacity={0.5} />
              <stop offset="100%" stopColor={look.line} stopOpacity={0.03} />
            </linearGradient>
            <clipPath id={`${uid}-reveal`}>
              <rect x={points[0][0]} y={0} width={revealW} height={height} />
            </clipPath>
          </defs>
          {/* Terminé, le tracé n'est plus découpé : ses bouts ronds et sa lueur débordent librement. */}
          <g clipPath={drawn < 1 ? `url(#${uid}-reveal)` : undefined}>
            {kind === 'area' && (
              <path d={`${line} L ${points[count - 1][0]} ${base} L ${points[0][0]} ${base} Z`} fill={`url(#${uid}-area)`} />
            )}
            <path
              d={line} fill="none" stroke={look.line} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
              style={look.focus >= 0 ? undefined : look.glow(look.line)}
            />
          </g>
          {points.map(([x, y], i) => {
            const color = look.color(i)
            const r = Math.max(3, fs * 0.3) * reached(i)
            const focused = look.lit(i)
            return (
              <g key={block.data[i].id}>
                {focused && <circle cx={x} cy={y} r={r * 2.4} fill={color} fillOpacity={0.25} />}
                <circle data-datum={i}
                  cx={x} cy={y} r={focused ? r * 1.4 : r} fill={color}
                  stroke={focused ? color : look.line} strokeWidth={2 * reached(i)}
                  style={focused ? look.glow(color) : undefined}
                />
                {showValues && (
                  <text
                    x={x} y={y - fs * (focused ? 1 : 0.8)} textAnchor="middle" fontSize={fs} fontWeight={focused ? 800 : 600}
                    fill={ink} fillOpacity={reached(i) * (look.dimmed(i) ? DIMMED_TEXT : 1)}
                  >
                    {formatValue(values[i], unit)}
                  </text>
                )}
              </g>
            )
          })}
        </>
      )}

      {annotation && (
        <Callout
          text={annotation} x={centerX(look.focus)} top={2} left={2} right={width - 2}
          targetY={fullY(look.focus) - (showValues ? fs * (kind === 'column' ? 1.4 : 2) : fs * (kind === 'column' ? 0.2 : 0.9))}
          fs={fs} ink={ink} color={look.color(look.focus)} opacity={annotationOpacity(t)}
        />
      )}

      {showLabels && values.map((_, i) => (
        <text
          key={block.data[i].id} x={centerX(i)} y={base + fs * 1.4} textAnchor="middle" fontSize={fs * 0.9}
          fontWeight={look.lit(i) ? 700 : undefined} fill={ink} fillOpacity={look.dimmed(i) ? DIMMED_TEXT : 1}
        >
          {truncate(block.data[i].label, maxChars)}
        </text>
      ))}
    </>
  )
}

/** Barres horizontales : étiquettes à gauche, valeurs au bout des barres. */
function HorizontalChart({ block, width, height, fs, ink, t, look, uid }: DrawProps) {
  const { values, max, count } = geometry(block)
  const scale = niceScale(max)
  const unit = block.unit ?? ''
  const showGrid = block.showGrid !== false
  const showLabels = block.showLabels !== false
  const showValues = block.showValues !== false

  const longest = Math.max(0, ...block.data.map(d => d.label.length))
  const padL = showLabels ? Math.min(width * 0.34, longest * fs * CHAR_WIDTH + 18) : 12
  const padR = showValues ? formatValue(scale.max, unit).length * fs * CHAR_WIDTH + 14 : 14
  const padT = 10
  const padB = showGrid ? fs * 2 : 10
  const plotW = Math.max(1, width - padL - padR)
  const plotH = Math.max(1, height - padT - padB)
  const slot = plotH / count
  const barH = Math.min(slot * 0.62, 56)
  const maxChars = Math.floor((padL - 14) / (fs * CHAR_WIDTH))

  const ticks: number[] = []
  for (let v = 0; v <= scale.max + scale.step / 2; v += scale.step) ticks.push(v)

  return (
    <>
      {showGrid && ticks.map(v => {
        const x = padL + (v / scale.max) * plotW
        return (
          <g key={v}>
            <line x1={x} x2={x} y1={padT} y2={padT + plotH} stroke={ink} strokeOpacity={GRID_OPACITY} strokeWidth={1} />
            <text x={x} y={padT + plotH + fs * 1.3} textAnchor="middle" fontSize={fs * 0.85} fill={ink} fillOpacity={0.7}>
              {formatValue(v, unit)}
            </text>
          </g>
        )
      })}
      {values.map((v, i) => {
        const p = easeProgress(block.animEase, itemProgress(t, i, count, !!block.cascade))
        const w = Math.max(0, (v / scale.max) * plotW * p)
        const cy = padT + slot * (i + 0.5)
        const color = look.color(i)
        const gradient = `${uid}-bar-${i}`
        const textOpacity = look.dimmed(i) ? DIMMED_TEXT : 1
        return (
          <g key={block.data[i].id}>
            <defs><BarGradient id={gradient} color={color} horizontal /></defs>
            <path data-datum={i}
              d={barPath(padL, cy - barH / 2, w, barH, Math.min(12, barH * 0.25), 'right')}
              fill={`url(#${gradient})`} style={look.dimmed(i) ? undefined : look.glow(color)}
            />
            {showLabels && (
              <text
                x={padL - 10} y={cy + fs * 0.35} textAnchor="end" fontSize={fs * 0.95}
                fontWeight={look.lit(i) ? 700 : undefined} fill={ink} fillOpacity={textOpacity}
              >
                {truncate(block.data[i].label, maxChars)}
              </text>
            )}
            {showValues && (
              <text
                x={padL + w + 8} y={cy + fs * 0.35} fontSize={fs} fontWeight={look.lit(i) ? 800 : 600}
                fill={ink} fillOpacity={clamp01(p * 1.5) * textOpacity}
              >
                {formatValue(v * clamp01(p), unit)}
              </text>
            )}
          </g>
        )
      })}
    </>
  )
}

/** Camembert et anneau : un balayage horaire depuis midi, légende à droite. */
function RadialChart({ block, width, height, fs, ink, t, look }: DrawProps) {
  const { values } = geometry(block)
  const total = values.reduce((a, b) => a + b, 0)
  const unit = block.unit ?? ''
  const donut = block.chartKind === 'donut'
  const legend = block.showLegend !== false
  const showValues = block.showValues !== false

  const pad = 14
  const legendWidth = legend ? Math.min(width * 0.42, Math.max(...block.data.map(d => d.label.length), 6) * fs * CHAR_WIDTH + fs * 5) : 0
  const diameter = Math.max(20, Math.min(height - pad * 2, width - legendWidth - pad * (legend ? 3 : 2)))
  const outer = diameter / 2
  const cx = pad + (width - legendWidth - pad * (legend ? 2 : 1)) / 2 + (legend ? 0 : pad / 2)
  const cy = height / 2
  const ringWidth = Math.min(0.9, Math.max(0.2, block.ringWidth ?? 0.45))
  const inner = donut ? outer * (1 - ringWidth) : 0
  const gap = Math.min(donut ? 6 : 3, outer * 0.05)
  const radius = Math.min(8, outer * 0.07)

  const sweep = Math.min(1, easeProgress(block.animEase, t)) * Math.PI * 2
  const before = values.map((_, i) => values.slice(0, i).reduce((a, b) => a + b, 0))
  const slices = values.map((v, i) => {
    const from = (before[i] / total) * sweep
    const to = ((before[i] + v) / total) * sweep
    // Une part unique fait tout le tour : elle ne se sépare de rien, même pendant le balayage.
    return { i, d: segmentPath(cx, cy, outer, inner, from, to, v === total ? 0 : gap, v === total ? 0 : radius), color: look.color(i) }
  })

  const totalText = formatValue(total * clamp01(t), unit)
  // Taille calée sur le texte final, pour que le total ne change pas de corps en défilant.
  const totalSize = Math.min(fs * 2, inner * 0.5, (inner * 1.7) / (Math.max(1, formatValue(total, unit).length) * CHAR_WIDTH))
  const labelSize = Math.min(fs * 0.85, totalSize * 0.6)
  const totalLabel = truncate(block.totalLabel?.trim() ?? '', Math.floor((inner * 1.6) / (labelSize * CHAR_WIDTH)))

  const rowHeight = fs * 1.7
  const rows = Math.max(1, Math.floor((height - pad * 2) / rowHeight))
  const legendX = width - legendWidth - pad + 4
  const legendTop = cy - (Math.min(rows, values.length) * rowHeight) / 2
  const legendChars = Math.floor((legendWidth - fs * 1.6) / (fs * CHAR_WIDTH))

  return (
    <>
      {slices.map(s => s.d && (
        <path key={block.data[s.i].id} data-datum={s.i} d={s.d} fill={s.color} style={look.dimmed(s.i) ? undefined : look.glow(s.color)} />
      ))}
      {donut && inner > fs * 2 && (
        <>
          <text x={cx} y={cy + totalSize * (totalLabel ? 0.1 : 0.35)} textAnchor="middle" fontSize={totalSize} fontWeight={700} fill={ink}>
            {totalText}
          </text>
          {totalLabel && (
            <text x={cx} y={cy + totalSize * 0.1 + labelSize * 1.45} textAnchor="middle" fontSize={labelSize} fill={ink} fillOpacity={0.7}>
              {totalLabel}
            </text>
          )}
        </>
      )}
      {legend && block.data.slice(0, rows).map((d, i) => {
        const y = legendTop + rowHeight * i + rowHeight / 2
        const share = Math.round((values[i] / total) * 100)
        return (
          <g key={d.id}>
            <circle cx={legendX + fs * 0.4} cy={y} r={fs * 0.4} fill={look.color(i)} />
            <text
              x={legendX + fs * 1.2} y={y + fs * 0.35} fontSize={fs * 0.95} fill={ink}
              fontWeight={look.lit(i) ? 700 : undefined} fillOpacity={look.dimmed(i) ? DIMMED_TEXT : 1}
            >
              {truncate(d.label, legendChars - (showValues ? 5 : 0))}
              {showValues && <tspan fillOpacity={look.dimmed(i) ? DIMMED_TEXT : 0.65}>{` ${share} %`}</tspan>}
            </text>
          </g>
        )
      })}
    </>
  )
}

export default function ClassicChart({ block, mode, settled }: BlockComponentProps<ChartBlockData>) {
  const animated = (mode === 'present' || mode === 'edit') && block.animated !== false && !settled && !prefersReducedMotion()
  const t = useChartProgress(
    animated,
    block.animSeconds ?? 1.2,
    block.animDelay ?? 0.3,
    `${block.chartKind}|${block.animSeconds}|${block.animDelay}|${block.animEase}|${block.cascade}`,
  )
  // Les deux-points et guillemets d'un identifiant React n'ont pas leur place dans `url(#…)`.
  const uid = `chart${useId().replace(/[^\w-]/g, '')}`

  const data = Array.isArray(block.data) ? block.data : []
  const width = Math.max(1, block.width)
  const height = Math.max(1, block.height)
  const fs = Math.min(60, Math.max(8, block.fontSize ?? 14))
  const ink = block.textColor ?? DEFAULT_CHART_INK
  const hasValues = data.some(d => safeValue(d.value) > 0)
  const chart: ChartBlockData = { ...block, data }
  const look = lookOf(chart, fs)

  const radial = block.chartKind === 'pie' || block.chartKind === 'donut'
  const Chart = block.chartKind === 'bar' ? HorizontalChart : radial ? RadialChart : VerticalChart

  // En-tête : le titre, puis l'annotation quand aucune bulle ne la relie à une donnée.
  const titleSize = fs * 1.35
  const title = wrap(block.title ?? '', Math.floor((width - 28) / (titleSize * TITLE_CHAR_WIDTH)), 2)
  const anchored = hasValues && look.focus >= 0 && !radial && block.chartKind !== 'bar'
  const note = anchored ? '' : truncate(look.focus >= 0 ? noteOf(chart, look.focus) : block.annotation?.trim() ?? '', Math.floor((width - 28 - fs) / (fs * CHAR_WIDTH)))
  const titleHeight = title.length * titleSize * 1.25
  const headerHeight = title.length || note ? 8 + titleHeight + (note ? fs * 1.6 : 0) + 4 : 0
  const noteY = 8 + titleHeight + fs * 1.1
  const noteColor = look.focus >= 0 ? look.color(look.focus) : block.accentColor ?? ink

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      boxSizing: 'border-box',
      overflow: 'hidden',
      backgroundColor: block.backgroundColor || undefined,
      borderRadius: block.borderRadius ? `${block.borderRadius}px` : undefined,
    }}>
      <svg
        width="100%" height="100%"
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', fontFamily: fontStack(block.fontFamily) ?? 'inherit' }}
        role="img"
        aria-label={chartSummary(chart)}
      >
        {title.map((text, i) => (
          <text key={i} x={14} y={8 + titleSize * (1 + i * 1.25)} fontSize={titleSize} fontWeight={700} fill={ink}>{text}</text>
        ))}
        {note && (
          <g opacity={annotationOpacity(t)}>
            <circle cx={14 + fs * 0.3} cy={noteY - fs * 0.35} r={fs * 0.3} fill={noteColor} />
            <text x={14 + fs} y={noteY} fontSize={fs} fontWeight={600} fill={ink}>{note}</text>
          </g>
        )}
        <g transform={headerHeight ? `translate(0 ${headerHeight})` : undefined}>
          {hasValues ? (
            <Chart block={chart} width={width} height={Math.max(1, height - headerHeight)} fs={fs} ink={ink} t={t} look={look} uid={uid} />
          ) : (
            <text x={width / 2} y={(height - headerHeight) / 2} textAnchor="middle" fontSize={fs} fill={ink} fillOpacity={0.6}>
              Double-cliquez pour saisir vos données
            </text>
          )}
        </g>
      </svg>
    </div>
  )
}
