import { useContext, useId } from 'react'
import { neutralTheme } from '../design/themes'
import type { BlockComponentProps, ChartBlockData } from '../types'
import { chartSummary, highlightIndex, safeValue } from '../utils/chart'
import { fontStack } from '../utils/fonts'
import { Paint } from './ChartPaint'
import { fade, halo, mix } from './color'
import { resolveLook } from './look'
import type { ChartLook } from './look'
import { chartScene } from './scene'
import type { Scene } from './scene'
import { SlideThemeContext } from './slideTheme'
import { LAST_STAGE } from './story'
import type { Stage } from './story'
import { useChartPhases } from './useChartPhases'

const FALLBACK_THEME = neutralTheme('#1f1b17')

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

interface HeadlineProps {
  at: NonNullable<Scene['headline']>
  style: ChartLook['number']
  ink: string
  accent: string
  tint: string
  font: string | undefined
  bold: boolean
  id: string
}

function Headline({ at, style, ink, accent, tint, font, bold, id }: HeadlineProps) {
  const url = `url(#${id})`
  const look: React.SVGProps<SVGTextElement> = {
    plain: { fill: ink },
    accent: { fill: accent },
    italic: { fill: accent, fontStyle: 'italic', fontWeight: 400 },
    gradient: { fill: url },
    metal: { fill: url },
    glow: { fill: mix(accent, '#ffffff', 0.8), style: { filter: `drop-shadow(0 0 ${at.size * 0.03}px ${accent}) drop-shadow(0 0 ${at.size * 0.12}px ${accent})` } },
    outline: { fill: 'none', stroke: ink, strokeWidth: at.size * 0.018 },
  }[style]
  return (
    <g opacity={at.opacity} fontFamily={font}>
      {(style === 'gradient' || style === 'metal') && (
        <defs>
          <linearGradient id={id} x1={0} y1={0} x2={style === 'metal' ? 0 : 1} y2={style === 'metal' ? 1 : 0.4}>
            <stop offset={0.15} stopColor={style === 'metal' ? tint : ink} />
            <stop offset={style === 'metal' ? 0.55 : 0.95} stopColor={accent} />
            {style === 'metal' && <stop offset={0.9} stopColor={tint} />}
          </linearGradient>
        </defs>
      )}
      <text x={at.x} y={at.y} fontSize={at.size} fontWeight={bold ? 700 : 400} {...look}>{at.text}</text>
    </g>
  )
}

/** Graphique mis en scène : la recette et les couleurs du thème, animées par le récit (voir `story`). */
export default function StoryChart({ block, mode, step, settled = false, autoRun = false }: BlockComponentProps<ChartBlockData>) {
  const theme = useContext(SlideThemeContext) ?? FALLBACK_THEME
  const look = resolveLook(block.look, theme.chart)
  const uid = `chart${useId().replace(/[^\w-]/g, '')}`

  const data = Array.isArray(block.data) ? block.data : []
  const chart: ChartBlockData = { ...block, data }
  const story = block.story ?? 'click'
  const hasFocus = highlightIndex(data) >= 0
  // Sans étape imposée (éditeur, vignettes), on montre toutes les données et celle qui compte.
  const presenting = mode === 'present'
  const chained = presenting && (story === 'auto' || (autoRun && story === 'click'))
  const wanted = chained ? LAST_STAGE : step ?? (presenting && story === 'click' ? 0 : 1)
  const stage = (hasFocus ? Math.min(story === 'none' ? 1 : LAST_STAGE, story === 'none' ? 1 : wanted) : 0) as Stage

  const phases = useChartPhases({
    active: (presenting || mode === 'edit') && block.animated !== false && !reducedMotion(),
    stage, auto: chained, settled: settled || (presenting && !chained && (step ?? 0) > 0),
    seconds: block.animSeconds ?? 1.2, delay: block.animDelay ?? 0.3,
    replayKey: [block.chartKind, block.look, block.animSeconds, block.animDelay, block.animEase, block.cascade].join('|'),
  })

  const { colors } = theme
  const ink = block.textColor || colors.text
  const accent = block.colorMode === 'single' && block.accentColor ? block.accentColor : colors.accent
  const tint = colors.accent2
  const quiet = mix(colors.muted, colors.bg, 0.45)
  // Une police choisie pour ce bloc l'emporte partout ; celle du thème garde ses titres.
  const own = block.fontFamily && block.fontFamily !== theme.fonts.body ? block.fontFamily : undefined
  const fonts = { title: own ?? theme.fonts.title, body: own ?? theme.fonts.body, boldTitles: own ? true : theme.boldTitles }
  const stacks = { title: fontStack(fonts.title), body: fontStack(fonts.body) }

  const [width, height] = [Math.max(1, block.width), Math.max(1, block.height)]
  const empty = !data.some(d => safeValue(d.value) > 0)
  const scene = chartScene(empty ? { ...chart, data: [], chartKind: 'bar' } : chart, look, fonts, phases)
  const { focus, heat, curve } = scene
  const radial = block.chartKind === 'pie' || block.chartKind === 'donut'
  const unit = Math.min(width, height) * 0.045

  const rest = look.rest === 'text' ? ink : look.rest === 'accent2' ? tint : colors.muted
  const color = (i: number) => {
    const chosen = data[i].color
    // Les parts d'un tout vont d'un accent à l'autre : la légende doit permettre de les reconnaître.
    const part = radial ? mix(accent, tint, i / Math.max(1, data.length - 1)) : null
    if (focus < 0) return chosen ?? part ?? accent
    const before = chosen ?? part ?? rest
    return i === focus ? mix(before, chosen ?? accent, heat) : mix(before, quiet, heat)
  }
  const curveColor = focus < 0 ? accent : mix(rest, quiet, heat * 0.5)
  /** Une donnée unique ou sans rivale est toujours « en avant ». */
  const hot = (i: number) => (focus < 0 ? 0.35 : i === focus ? heat : 0)
  // Un halo sur fond clair ne se lit pas comme de la lumière.
  const glow = theme.dark ? look.glow : 0

  return (
    <div style={{
      position: 'absolute', inset: 0, overflow: 'hidden',
      backgroundColor: block.backgroundColor || undefined,
      borderRadius: block.borderRadius ? `${block.borderRadius}px` : undefined,
    }}>
      <svg
        width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}
        role="img" aria-label={chartSummary(chart)} data-fill={look.fill} data-growing={phases.grow < 1 || undefined}
      >
        {scene.rules.map((r, i) => (
          <line key={i} x1={r.x1} x2={r.x2} y1={r.y1} y2={r.y2} stroke={ink} strokeOpacity={r.opacity} strokeWidth={1.5} />
        ))}

        {curve && (
          <>
            <defs>
              <linearGradient id={`${uid}-area`} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={curve.box.y} y2={curve.box.y + curve.box.h}>
                <stop offset={0} stopColor={curveColor} stopOpacity={look.fill === 'flat' ? 0.9 : 0.55} />
                <stop offset={1} stopColor={curveColor} stopOpacity={look.fill === 'flat' ? 0.9 : 0.02} />
              </linearGradient>
              {curve.reveal && (
                <clipPath id={`${uid}-reveal`}>
                  <rect x={curve.reveal.x} y={curve.reveal.y} width={curve.reveal.w} height={curve.reveal.h} />
                </clipPath>
              )}
            </defs>
            <g opacity={curve.opacity} clipPath={curve.reveal ? `url(#${uid}-reveal)` : undefined}>
              {curve.area && (PATTERNS.has(look.fill)
                ? <Paint d={curve.area} box={curve.box} color={curveColor} tint={tint} fill={look.fill} id={`${uid}-area-fill`} hot={0} glow={0} opacity={0.7} unit={unit} />
                : <path d={curve.area} fill={`url(#${uid}-area)`} />)}
              <path
                d={curve.line} fill="none" stroke={look.fill === 'tube' ? mix(curveColor, '#ffffff', 0.5) : curveColor}
                strokeWidth={curve.strokeWidth} strokeLinejoin="round" strokeLinecap={look.cap === 'square' ? 'butt' : 'round'}
                style={halo(curveColor, unit * 0.6, glow * 0.9)}
              />
            </g>
            {curve.drop && (
              <line
                x1={curve.drop.x} x2={curve.drop.x} y1={curve.drop.y1} y2={curve.drop.y2}
                stroke={color(focus)} strokeOpacity={curve.drop.opacity} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round"
              />
            )}
          </>
        )}

        {scene.marks.map(m => (
          <g key={data[m.index].id} data-datum={m.index}>
          <Paint
            d={m.d} box={m.box} color={color(m.index)} tint={tint}
            // Un point de courbe est trop petit pour porter un motif.
            fill={curve ? 'flat' : look.fill}
            id={`${uid}-${m.index}`} hot={hot(m.index)} glow={glow} opacity={m.opacity} horizontal={block.chartKind === 'bar' || (block.chartKind === 'column' ? false : undefined)} unit={unit}
          />
          </g>
        ))}

        {scene.keys.map(k => <circle key={k.index} cx={k.x} cy={k.y} r={k.r} fill={color(k.index)} fillOpacity={k.opacity} />)}

        {scene.texts.map(t => t.text && (
          <text
            key={t.key} x={t.x} y={t.y} fontSize={t.size} textAnchor={t.anchor} fontFamily={stacks[t.font]}
            fontWeight={t.bold ? 700 : 400} fill={t.soft ? fade(ink, 0.72) : ink} fillOpacity={t.opacity}
          >
            {t.text}
          </text>
        ))}

        {scene.headline && (
          <Headline at={scene.headline} style={look.number} ink={ink} accent={accent} tint={tint} font={stacks.title} bold={fonts.boldTitles} id={`${uid}-number`} />
        )}

        {empty && (
          <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={block.fontSize ?? 16} fontFamily={stacks.body} fill={ink} fillOpacity={0.6}>
            Double-cliquez pour saisir vos données
          </text>
        )}
      </svg>
    </div>
  )
}

/** Matières faites de traits : une aire en dégradé les trahirait. */
const PATTERNS = new Set<ChartLook['fill']>(['chalk', 'engraving', 'stripes'])
