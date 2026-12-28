import { useLayoutEffect, useRef, useState } from 'react'
import type { ChartBlockData } from '../../types'
import ChartBlock from '../../blocks/registry/ChartBlock'
import { draggedValue, pixelsPerUnit } from '../../charts/dragValue'
import { SlideThemeContext } from '../../charts/slideTheme'
import type { Theme } from '../../design/themes'
import { safeValue } from '../../utils/chart'
import styles from './ChartStudio.module.css'

interface Props {
  block: ChartBlockData
  theme: Theme
  /** Étape du récit ; null = vue d'ensemble. */
  step: number | null
  /** L'étape montre une donnée en grand : rien à saisir sur le dessin. */
  zoomed: boolean
  /** Récit joué en entier ; change à chaque lecture demandée. */
  playing: number | null
  onPick: (index: number) => void
  onValue: (index: number, value: number) => void
}

/** Déplacement à partir duquel un clic devient un glissement, en pixels. */
const DRAG_THRESHOLD = 4
const ignore = () => {}

/** Aperçu vivant : un clic met une donnée en avant, un glissement change sa valeur. */
export default function ChartStage({ block, theme, step, zoomed, playing, onPick, onValue }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const { width, height, chartKind } = block
  const radial = chartKind === 'pie' || chartKind === 'donut'
  const sideways = chartKind === 'bar'
  const live = playing === null && !zoomed

  useLayoutEffect(() => {
    const el = frame.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() =>
      setScale(Math.max(0.05, Math.min((el.clientWidth - 32) / width, (el.clientHeight - 32) / height))))
    observer.observe(el)
    return () => observer.disconnect()
  }, [width, height])

  /** Données telles qu'elles sont à l'écran en ce moment. */
  const measure = () => [...(surface.current?.querySelectorAll<SVGGraphicsElement>('[data-datum]') ?? [])].map(el => {
    const box = el.getBoundingClientRect()
    const index = Number(el.dataset.datum)
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const tip = sideways ? box.right : chartKind === 'column' ? -box.top : -middle.y
    return { index, along: sideways ? middle.y : middle.x, tip, shown: box.width > 0 || box.height > 0 }
  }).filter(m => m.shown)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!live || e.button !== 0) return
    // Encore en train de pousser, les positions ne disent pas les valeurs : on peut choisir, pas tirer.
    const fixed = radial || !!surface.current?.querySelector('[data-growing]')
    e.preventDefault()
    const marks = measure()
    let index: number
    if (radial) {
      const part = (e.target as Element).closest<SVGElement>('[data-datum]')
      if (!part) return
      index = Number(part.dataset.datum)
    } else {
      if (!marks.length) return
      const at = sideways ? e.clientY : e.clientX
      index = marks.reduce((a, b) => (Math.abs(b.along - at) < Math.abs(a.along - at) ? b : a)).index
    }

    const values = block.data.map(d => safeValue(d.value))
    const box = surface.current!.getBoundingClientRect()
    const slope = pixelsPerUnit(marks.map(m => ({ value: values[m.index], at: m.tip })), sideways ? box.width : box.height)
    const whole = values.every(Number.isInteger)
    const max = Math.max(...values)
    const from = { x: e.clientX, y: e.clientY }
    let moved = false

    const onMove = (m: PointerEvent) => {
      const pixels = sideways ? m.clientX - from.x : from.y - m.clientY
      if (fixed || (!moved && Math.abs(pixels) < DRAG_THRESHOLD)) return
      moved = true
      onValue(index, draggedValue(values[index], pixels, slope, max, whole))
    }
    const onEnd = (m: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      if (!moved && m.type === 'pointerup') onPick(index)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  const shown: ChartBlockData = playing !== null
    ? { ...block, story: 'auto' }
    // Hors lecture, un changement de type se rejoue vite : on est là pour travailler.
    : { ...block, story: step === null ? 'none' : 'click', animSeconds: 0.5, animDelay: 0 }
  return (
    <div ref={frame} className={styles.stage} style={{ background: theme.colors.bg }}>
      <div
        ref={surface}
        data-testid="chart-stage"
        className={styles.surface}
        style={{
          width, height, transform: `translate(-50%, -50%) scale(${scale})`,
          cursor: !live ? undefined : radial ? 'pointer' : sideways ? 'ew-resize' : 'ns-resize',
        }}
        onPointerDown={onPointerDown}
      >
        <SlideThemeContext value={theme}>
          <ChartBlock
            key={playing ?? 'still'} block={shown} mode="present" step={step ?? undefined} ultra={false}
            isEditing={false} onUpdate={ignore} onStartEdit={ignore} onStopEdit={ignore}
          />
        </SlideThemeContext>
      </div>
    </div>
  )
}
