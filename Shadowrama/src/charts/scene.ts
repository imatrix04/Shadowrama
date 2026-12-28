import { textWidth } from '../design/textMetrics'
import type { ChartBlockData } from '../types'
import {
  clamp01, easeProgress, formatValue, focusOrder, itemProgress, linePath, niceScale, safeValue, segmentPath,
} from '../utils/chart'
import type { ChartLook } from './look'
import { barShape } from './shapes'
import type { Rect } from './shapes'
import { chartHeadline } from './story'
import type { Phases } from './story'

/**
 * Mise en scène : où se trouve chaque élément pour des avancements donnés.
 *
 * Fonction pure, sans couleur ni matière (voir ChartPaint). La « caméra » du
 * dernier temps n'est pas un zoom : chaque forme rejoint sa place finale, donc
 * les arrondis et les traits ne se déforment jamais.
 */
export interface SceneMark {
  index: number
  d: string
  box: Rect
  opacity: number
}

export interface SceneText {
  key: string
  text: string
  x: number
  y: number
  size: number
  anchor: 'start' | 'middle' | 'end'
  opacity: number
  /** Texte secondaire : encre atténuée. */
  soft?: boolean
  bold?: boolean
  font: 'title' | 'body'
  /** Donnée concernée, pour ce qui suit sa couleur. */
  index?: number
}

export interface SceneCurve {
  line: string
  area: string | null
  box: Rect
  opacity: number
  strokeWidth: number
  /** Partie dévoilée, de gauche à droite ; null une fois le tracé complet. */
  reveal: Rect | null
  /** Fils entre les points mis en avant et la base. */
  drops: { index: number; x: number; y1: number; y2: number; opacity: number }[]
}

export interface Scene {
  marks: SceneMark[]
  curve: SceneCurve | null
  texts: SceneText[]
  /** Pastilles de légende. */
  keys: { index: number; x: number; y: number; r: number; opacity: number }[]
  rules: { x1: number; y1: number; x2: number; y2: number; opacity: number }[]
  headline: { text: string; x: number; y: number; size: number; opacity: number } | null
  /** Le graphique a-t-il des données mises en avant ? */
  told: boolean
  /** Avancement adouci de la mise en avant de chaque donnée, et retrait des autres. */
  heat: number[]
  dim: number
}

export interface SceneFonts { title: string; body: string; boldTitles: boolean }

const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpRect = (a: Rect, b: Rect, t: number): Rect =>
  ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) })

/** Opacité d'une donnée en retrait. */
const DIM = 0.5

export function chartScene(block: ChartBlockData, look: ChartLook, fonts: SceneFonts, phases: Phases): Scene {
  const [W, H] = [Math.max(1, block.width), Math.max(1, block.height)]
  const fs = Math.min(60, Math.max(8, block.fontSize ?? 16))
  const unit = block.unit ?? ''
  const kind = block.chartKind
  const values = block.data.map(d => safeValue(d.value))
  const count = values.length
  const max = Math.max(0, ...values)
  const total = values.reduce((a, b) => a + b, 0)

  const told = focusOrder(block.data).length > 0
  const heat = block.data.map((d, i) => (values[i] > 0 ? smooth(phases.heat[d.id] ?? 0) : 0))
  // Quand une donnée passe le relais à une autre, le retrait du reste ne bouge pas.
  const dim = clamp01(heat.reduce((a, b) => a + b, 0))
  const on = phases.on === null ? -1 : block.data.findIndex(d => d.id === phases.on)
  const hero = on < 0 ? 0 : smooth(phases.hero)
  const away = 1 - clamp01(hero * 1.8)
  /** Donnée sur laquelle on zoome. */
  const star = (i: number) => i === on

  const titleFont = { fontFamily: fonts.title, bold: fonts.boldTitles }
  const bodyFont = { fontFamily: fonts.body }
  const strongFont = { fontFamily: fonts.title, bold: true }
  const cut = (text: string, size: number, width: number, style: { fontFamily: string; bold?: boolean }) => {
    if (textWidth(text, size, style) <= width) return text
    let end = text.length
    while (end > 1 && textWidth(`${text.slice(0, end)}…`, size, style) > width) end--
    return end > 1 ? `${text.slice(0, end).trimEnd()}…` : ''
  }
  const wrap = (text: string, size: number, width: number, style: { fontFamily: string; bold?: boolean }) => {
    const lines: string[] = []
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const last = lines[lines.length - 1]
      if (last !== undefined && (lines.length === 2 || textWidth(`${last} ${word}`, size, style) <= width)) lines[lines.length - 1] = `${last} ${word}`
      else lines.push(word)
    }
    return lines.map(l => cut(l, size, width, style))
  }

  const scene: Scene = { marks: [], curve: null, texts: [], keys: [], rules: [], headline: null, told, heat, dim }
  const { marks, texts, keys, rules } = scene

  const pad = Math.min(W, H) * 0.06
  const titleSize = fs * 1.5
  const title = wrap(block.title ?? '', titleSize, W - pad * 2, titleFont)
  title.forEach((text, i) => texts.push({
    key: `title-${i}`, text, x: pad, y: pad + titleSize * (0.85 + i * 1.15) - H * 0.05 * hero, size: titleSize,
    anchor: 'start', opacity: away, bold: fonts.boldTitles, font: 'title',
  }))
  const header = title.length ? title.length * titleSize * 1.15 + pad * 0.6 : 0

  const showLabels = block.showLabels !== false
  const showValues = block.showValues !== false
  const showGrid = block.showGrid === true && kind !== 'pie' && kind !== 'donut'
  const scale = showGrid ? niceScale(max) : { max, step: max }
  const share = (v: number) => (scale.max > 0 ? v / scale.max : 0)
  const progress = (i: number) => easeProgress(block.animEase, itemProgress(phases.grow, i, count, !!block.cascade))
  const valueSize = fs * 1.3
  const grown = (i: number) => lerp(valueSize, valueSize * 1.45, heat[i])
  const valueText = (i: number, p: number) => formatValue(values[i] * clamp01(p), unit)
  const lively = (i: number) => lerp(lerp(1, DIM, dim), 1, heat[i])
  const presence = (i: number) => (star(i) ? lerp(lively(i), 1, hero) : lively(i) * away)
  const ticks: number[] = []
  if (showGrid) for (let v = 0; v <= scale.max + scale.step / 2; v += scale.step) ticks.push(v)

  /** Place du chiffre géant et hauteur de son centre. */
  let stage = { width: W * 0.62, middle: H * 0.48, height: H * 0.42 }
  const bottom = H - pad * 0.7 - (showLabels ? fs * 1.7 : 0)

  if (kind === 'column' || kind === 'line' || kind === 'area') {
    const axis = showGrid ? textWidth(formatValue(scale.max, unit), fs * 0.8, bodyFont) + fs * 0.6 : 0
    const top = pad + header + (showValues ? valueSize * 1.7 : fs * 0.5)
    const full: Rect = { x: pad + axis, y: top, w: Math.max(1, W - pad * 2 - axis), h: Math.max(1, bottom - top) }
    const curved = kind !== 'column'
    const plot = curved ? lerpRect(full, { x: W * 0.56, y: H * 0.26, w: W * 0.4, h: bottom - H * 0.26 }, hero) : full
    const slot = plot.w / count
    const center = (i: number) => plot.x + slot * (i + 0.5)
    const fitsAll = values.every(v => textWidth(formatValue(v, unit), valueSize, strongFont) < slot * 1.1)

    for (const v of ticks) {
      const y = plot.y + plot.h * (1 - share(v))
      rules.push({ x1: plot.x, x2: plot.x + plot.w, y1: y, y2: y, opacity: 0.16 * away })
      texts.push({ key: `tick-${v}`, text: formatValue(v, unit), x: plot.x - fs * 0.5, y: y + fs * 0.28, size: fs * 0.8, anchor: 'end', opacity: away, soft: true, font: 'body' })
    }
    if (look.base && !showGrid) rules.push({ x1: plot.x, x2: plot.x + plot.w, y1: bottom, y2: bottom, opacity: 0.9 * away })

    // Faute de place, seules les données allumées ont leur valeur ; deux voisines ne se superposent pas.
    const spans: { i: number; left: number; right: number; y: number }[] = []
    const room = (i: number, left: number, right: number, y: number) => {
      if (fitsAll) return 1
      const clash = spans.filter(s => s.left < right && s.right > left && Math.abs(s.y - y) < valueSize * 1.3)
        .reduce((sum, s) => sum + clamp01(heat[s.i] + heat[i] - 1), 0)
      if (heat[i] > 0) spans.push({ i, left, right, y })
      return heat[i] * clamp01(1 - clash)
    }

    /** Valeur et nom d'une donnée, une fois sa place connue. */
    const captions = (i: number, x: number, top: number, p: number, slide: number) => {
      if (showValues) {
        // Une valeur large au bord ne doit pas être coupée par le cadre.
        const half = textWidth(formatValue(values[i], unit), grown(i), strongFont) / 2
        const at = Math.max(half, Math.min(W - half, x))
        const opacity = room(i, at - half, at + half, top)
        if (opacity > 0) texts.push({
          key: `value-${i}`, text: curved ? formatValue(values[i], unit) : valueText(i, p), x: at, y: top, size: grown(i), anchor: 'middle',
          opacity: clamp01(p * 1.6) * presence(i) * opacity, bold: true, font: 'title', index: i,
        })
      }
      if (!showLabels) return
      const width = star(i) ? Math.max(slot * 0.96, slide) : slot * 0.96
      texts.push({
        key: `label-${i}`, text: cut(block.data[i].label, fs, width, bodyFont), x, y: bottom + fs * 1.35, size: fs,
        anchor: 'middle', opacity: presence(i), soft: heat[i] < 0.5, font: 'body',
      })
    }

    if (!curved) {
      const barW = Math.min(slot * look.width, W * 0.17)
      const target: Rect = { x: W * 0.74, y: H * 0.2, w: W * 0.2, h: bottom - H * 0.2 }
      values.forEach((v, i) => {
        const p = progress(i)
        const h = Math.max(0, share(v) * plot.h * p)
        const rest: Rect = { x: center(i) - barW / 2, y: bottom - h, w: barW, h }
        const box = star(i) ? lerpRect(rest, target, hero) : { ...rest, x: rest.x - W * 0.1 * hero }
        marks.push({ index: i, d: barShape(look.cap, box), box, opacity: presence(i) })
        captions(i, box.x + box.w / 2, box.y - valueSize * 0.4, p, target.w * hero)
      })
    } else {
      const drawn = clamp01(easeProgress(block.animEase, phases.grow))
      const reached = (i: number) => clamp01((drawn - (block.cascade && count > 1 ? i / (count - 1) : 1) * 0.9) / 0.1)
      const points = values.map((v, i): [number, number] => [center(i), plot.y + plot.h * (1 - share(v))])
      const line = linePath(points, block.smooth !== false)
      const [first, last] = [points[0], points[count - 1]]
      scene.curve = {
        line, area: kind === 'area' && count > 1 ? `${line} L ${last[0]} ${bottom} L ${first[0]} ${bottom} Z` : null,
        box: { x: first[0], y: plot.y, w: Math.max(1, last[0] - first[0]), h: bottom - plot.y },
        opacity: lerp(1, DIM, dim), strokeWidth: Math.max(3, fs * 0.28),
        reveal: drawn < 1 ? { x: first[0], y: 0, w: (last[0] - first[0]) * drawn, h: H } : null,
        drops: points.map(([x, y], index) => ({ index, x, y1: y, y2: bottom, opacity: heat[index] * 0.7 * (star(index) ? 1 : away) })).filter(d => d.opacity > 0),
      }
      points.forEach(([x, y], i) => {
        const r = fs * 0.36 * reached(i) * (1 + heat[i] * 0.8 + (star(i) ? hero * 0.5 : 0))
        const box: Rect = { x: x - r, y: y - r, w: r * 2, h: r * 2 }
        const d = r > 0.1 ? `M ${x - r} ${y} A ${r} ${r} 0 1 1 ${x + r} ${y} A ${r} ${r} 0 1 1 ${x - r} ${y} Z` : ''
        marks.push({ index: i, d, box, opacity: presence(i) })
        captions(i, x, y - r - valueSize * 0.55, reached(i), slot)
      })
      stage = { ...stage, width: W * 0.5 }
    }
  } else if (kind === 'bar') {
    const labels = block.data.map(d => cut(d.label, fs * 1.05, W * 0.3, bodyFont))
    const labelW = showLabels ? Math.max(0, ...labels.map(l => textWidth(l, fs * 1.05, bodyFont))) + fs * 0.8 : 0
    const valueW = showValues ? Math.max(0, ...values.map(v => textWidth(formatValue(v, unit), valueSize * 1.45, strongFont))) + fs * 0.8 : 0
    const top = pad + header
    const full: Rect = { x: pad + labelW, y: top, w: Math.max(1, W - pad * 2 - labelW - valueW), h: Math.max(1, H - pad - top - (showGrid ? fs * 1.4 : 0)) }
    const slot = full.h / count
    const thick = Math.min(slot * look.width, H * 0.2)
    const target: Rect = { x: pad, y: H - pad - H * 0.14, w: W - pad * 2, h: H * 0.14 }
    for (const v of ticks) {
      const x = full.x + full.w * share(v)
      rules.push({ x1: x, x2: x, y1: full.y, y2: full.y + full.h, opacity: 0.16 * away })
      texts.push({ key: `tick-${v}`, text: formatValue(v, unit), x, y: full.y + full.h + fs * 1.1, size: fs * 0.8, anchor: 'middle', opacity: away, soft: true, font: 'body' })
    }
    values.forEach((v, i) => {
      const p = progress(i)
      const cy = full.y + slot * (i + 0.5)
      const rest: Rect = { x: full.x, y: cy - thick / 2, w: Math.max(0, share(v) * full.w * p), h: thick }
      const box = star(i) ? lerpRect(rest, target, hero) : { ...rest, x: rest.x - W * 0.08 * hero }
      const size = grown(i)
      marks.push({ index: i, d: barShape(look.cap, box, true), box, opacity: presence(i) })
      if (showLabels) {
        texts.push({ key: `label-${i}`, text: labels[i], x: full.x - fs * 0.8, y: cy + fs * 0.36, size: fs * 1.05, anchor: 'end', opacity: presence(i) * away, soft: heat[i] < 0.5, font: 'body' })
      }
      if (showValues) {
        texts.push({ key: `value-${i}`, text: valueText(i, p), x: rest.x + rest.w + fs * 0.6, y: cy + size * 0.35, size, anchor: 'start', opacity: clamp01(p * 1.6) * presence(i) * away, bold: true, font: 'title', index: i })
      }
    })
    stage = { width: W - pad * 2, middle: H * 0.4, height: H * 0.4 }
  } else if (total > 0) {
    const donut = kind === 'donut'
    const legend = block.showLegend !== false
    const rowSize = fs * 1.1
    const shares = values.map(v => `${Math.round((v / total) * 100)}\u00a0%`)
    const labelW = Math.max(0, ...block.data.map(d => textWidth(d.label, rowSize, bodyFont)))
    const legendW = legend ? Math.min(W * 0.46, labelW + fs * 6) : 0
    const room: Rect = { x: pad, y: pad + header, w: Math.max(1, W - pad * 2 - legendW), h: Math.max(1, H - pad * 2 - header) }
    const start = Math.min(room.w, room.h) * 0.47
    const radius = lerp(start, Math.min(W * 0.2, H * 0.42), hero)
    const cx = lerp(room.x + room.w / 2, W * 0.77, hero)
    const cy = lerp(room.y + room.h / 2, H * 0.5, hero)
    const inner = donut ? radius * (1 - Math.min(0.9, Math.max(0.2, block.ringWidth ?? 0.45))) : 0
    const square = look.cap === 'square' || look.cap === 'cut'
    const gap = Math.min(donut ? 6 : 4, radius * 0.05)
    const corner = square ? 0.01 : Math.min(donut ? 10 : 6, radius * 0.09)
    const sweep = Math.min(1, easeProgress(block.animEase, phases.grow)) * Math.PI * 2
    let from = 0
    values.forEach((v, i) => {
      const [a0, a1] = [(from / total) * sweep, ((from + v) / total) * sweep]
      from += v
      const alone = v === total
      const out = alone ? 0 : radius * 0.07 * heat[i]
      const middle = (a0 + a1) / 2
      const [x, y] = [cx + Math.sin(middle) * out, cy - Math.cos(middle) * out]
      marks.push({
        index: i, d: segmentPath(x, y, radius, inner, a0, a1, alone ? 0 : gap, alone ? 0 : corner),
        box: { x: x - radius, y: y - radius, w: radius * 2, h: radius * 2 },
        // Le reste de l'anneau reste visible : sans lui, une part ne dirait plus rien.
        opacity: lively(i),
      })
    })
    if (donut && inner > fs) {
      const text = formatValue(total, unit)
      const size = Math.min(fs * 2.4, inner * 0.62, (inner * 1.6) / Math.max(0.5, textWidth(text, 1, strongFont)))
      const label = cut(block.totalLabel?.trim() ?? '', Math.min(fs, size * 0.6), inner * 1.6, bodyFont)
      texts.push({ key: 'total', text: formatValue(total * clamp01(phases.grow), unit), x: cx, y: cy + size * (label ? 0.12 : 0.35), size, anchor: 'middle', opacity: away, bold: true, font: 'title' })
      if (label) texts.push({ key: 'total-label', text: label, x: cx, y: cy + size * 0.12 + Math.min(fs, size * 0.6) * 1.4, size: Math.min(fs, size * 0.6), anchor: 'middle', opacity: away, soft: true, font: 'body' })
    }
    if (legend) {
      const x = W - pad - legendW + fs
      const row = Math.min(rowSize * 2.1, room.h / count)
      const visible = Math.min(count, Math.floor(room.h / Math.max(row, rowSize * 1.3)))
      const top = room.y + room.h / 2 - (visible * row) / 2
      block.data.slice(0, visible).forEach((d, i) => {
        const y = top + row * (i + 0.5)
        const opacity = lerp(lerp(1, 0.65, dim), 1, heat[i]) * away * clamp01(phases.grow * 2)
        keys.push({ index: i, x: x + rowSize * 0.35, y, r: rowSize * 0.35, opacity })
        texts.push({ key: `label-${i}`, text: cut(d.label, rowSize, legendW - fs * 5.6, bodyFont), x: x + rowSize * 1.2, y: y + rowSize * 0.35, size: rowSize, anchor: 'start', opacity, font: 'body' })
        if (showValues) texts.push({ key: `value-${i}`, text: shares[i], x: W - pad, y: y + rowSize * 0.35, size: rowSize, anchor: 'end', opacity, bold: true, font: 'title', index: i })
      })
    }
    stage = { ...stage, width: W * 0.5 }
  }

  const big = hero > 0 ? chartHeadline(block, on) : null
  if (big) {
    const opacity = clamp01((phases.hero - 0.42) / 0.35)
    const rise = (1 - easeProgress('smooth', clamp01((phases.hero - 0.35) / 0.65))) * H * 0.12
    const room = stage.width - pad
    const size = Math.min(stage.height, room / Math.max(0.3, textWidth(big.text, 1, strongFont)))
    const small = Math.max(fs, Math.min(size * 0.19, fs * 1.8))
    const lines = wrap(big.caption, small, room, bodyFont)
    const y = stage.middle + size * 0.36 - (lines.length * small * 1.3) / 2 + rise
    scene.headline = { text: big.at(easeProgress('smooth', clamp01((phases.hero - 0.35) / 0.65))), x: pad, y, size, opacity }
    lines.forEach((text, i) => texts.push({
      key: `caption-${i}`, text, x: pad, y: y + size * 0.14 + small * (1.3 + i * 1.3), size: small, anchor: 'start', opacity, soft: true, font: 'body',
    }))
  }
  return scene
}
