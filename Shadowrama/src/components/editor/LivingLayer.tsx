import { useEffect, useRef } from 'react'
import type { LivingBackground } from '../../types'
import { LIVING_HEIGHT, LIVING_WIDTH, drawLiving, getLiving, normalizeLiving } from '../../ultra/livingBackground'
import styles from './LivingLayer.module.css'

interface Props {
  /** Absent : rien n'est monté. */
  living?: LivingBackground
  /** Une seule image, sans animation (vignettes, export). */
  still?: boolean
}

/** Ces décors sont lents : 30 images par seconde suffisent et laissent du temps au reste. */
const FRAME_MS = 1000 / 31
/** Instant montré par une image fixe. */
const STILL_SECONDS = 6

export default function LivingLayer({ living, still = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // L'objet est recréé à chaque rendu de l'éditeur : on compare sa valeur.
  const key = living ? JSON.stringify(living) : ''

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !key) return
    const settings = normalizeLiving(JSON.parse(key))
    if (!settings) return
    if (still) {
      drawLiving(canvas, settings, STILL_SECONDS)
      return
    }
    let frame = 0
    let last = -Infinity
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < FRAME_MS) return
      last = now
      drawLiving(canvas, settings, now / 1000)
    }
    // Première image tout de suite : une transition ne doit pas montrer un fond vide.
    tick(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [key, still])

  if (!living) return null
  const width = getLiving(living.kind).resolution
  return (
    <>
      <canvas
        ref={canvasRef}
        data-living=""
        className={styles.layer}
        width={width}
        height={Math.round(width * LIVING_HEIGHT / LIVING_WIDTH)}
        aria-hidden="true"
      />
      {living.grain > 0 && <span className={styles.grain} style={{ opacity: living.grain * 0.6 }} aria-hidden="true" />}
    </>
  )
}
