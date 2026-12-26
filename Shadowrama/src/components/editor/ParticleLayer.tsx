import { useEffect, useRef } from 'react'
import type { ParticleSettings } from '../../types'
import { createParticleField } from '../../ultra/particles'
import type { ParticleField, ParticleSnapshot, QuietZone } from '../../ultra/particles'
import styles from './ParticleLayer.module.css'

interface Props {
  /** Absent ou désactivé : rien n'est monté, donc aucun coût. */
  settings?: ParticleSettings
  /** Les particules réagissent au curseur. */
  interactive?: boolean
  /** Textes à dégager, quand les réglages le demandent. */
  zones?: QuietZone[]
  /** Secondes avant les effets d'arrivée (éclosion, formation d'un mot). */
  delay?: number
  /** Montre les particules déjà en place, sans effet d'arrivée. */
  settled?: boolean
}

const HANDOFF_TTL_MS = 1000
const handoff = new Map<string, { at: number; snapshot: ParticleSnapshot }>()

function takeHandoff(key: string): ParticleSnapshot | undefined {
  const entry = handoff.get(key)
  if (!entry || performance.now() - entry.at > HANDOFF_TTL_MS) return undefined
  return entry.snapshot
}

export default function ParticleLayer({ settings, interactive = true, zones, delay, settled }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fieldRef = useRef<ParticleField | null>(null)

  // Les réglages arrivent sous forme d'objet recréé à chaque rendu de l'éditeur.
  // Comparer la valeur et non l'identité évite de relancer le moteur pour rien.
  const key = settings ? JSON.stringify(settings) : ''
  // Clé à jour pour le démontage (son effet ne se ré-exécute pas).
  const keyRef = useRef(key)
  const zoneKey = settings?.quiet && zones ? JSON.stringify(zones) : '[]'

  useEffect(() => {
    keyRef.current = key
    const canvas = canvasRef.current
    if (!canvas || !settings) {
      fieldRef.current?.destroy()
      fieldRef.current = null
      return
    }
    if (fieldRef.current) fieldRef.current.update(settings)
    else fieldRef.current = createParticleField(canvas, settings, {
      interactive, resume: takeHandoff(key), delay, settled, zones: JSON.parse(zoneKey) as QuietZone[],
    })
    // `settings` est couvert par `key` ; `interactive` et `zones` ont leur propre effet,
    // `delay` et `settled` ne servent qu'à la création.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    fieldRef.current?.setQuietZones(JSON.parse(zoneKey) as QuietZone[])
  }, [zoneKey])

  useEffect(() => {
    fieldRef.current?.setInteractive(interactive)
  }, [interactive])

  useEffect(() => () => {
    if (fieldRef.current) {
      handoff.set(keyRef.current, { at: performance.now(), snapshot: fieldRef.current.snapshot() })
      fieldRef.current.destroy()
    }
    fieldRef.current = null
  }, [])

  if (!settings) return null
  return <canvas ref={canvasRef} className={styles.layer} aria-hidden="true" />
}