import { useEffect, useRef, useState } from 'react'
import { NOT_STARTED, advance, autoStage, isAt, phasesAt } from './story'
import type { Phases, Stage } from './story'

interface Options {
  /** Faux : image fixe à l'étape voulue. */
  active: boolean
  stage: Stage
  /** Enchaîne les étapes tout seul, jusqu'à `stage`. */
  auto: boolean
  /** Les données sont déjà en place à l'arrivée (morphing, retour en arrière). */
  settled: boolean
  seconds: number
  delay: number
  /** Changer cette clé rejoue l'apparition. */
  replayKey: string
}

/** Rapproche les avancements de leur cible à chaque image. Une étape demandée en cours de route prend la suite. */
export function useChartPhases({ active, stage, auto, settled, seconds, delay, replayKey }: Options): Phases {
  const [state, setState] = useState(() => ({ key: replayKey, phases: settled ? phasesAt(stage) : NOT_STARTED }))
  const live = useRef({ ...state, waited: 0, ready: 0 })

  useEffect(() => {
    if (!active) return
    if (live.current.key !== replayKey) live.current = { key: replayKey, phases: NOT_STARTED, waited: 0, ready: 0 }
    let last: number | null = null
    let frame = 0
    const tick = (now: number) => {
      const run = live.current
      // Un onglet resté en arrière-plan ne saute pas toute l'animation à son retour.
      const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000)
      last = now
      run.waited += dt
      const target = auto ? (Math.min(stage, autoStage(run.ready)) as Stage) : stage
      if (run.waited >= delay || run.phases.grow > 0) {
        run.phases = advance(run.phases, target, dt, seconds)
        if (run.phases.grow === 1) run.ready += dt
        setState({ key: replayKey, phases: run.phases })
      }
      if (target !== stage || !isAt(run.phases, stage)) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, stage, auto, seconds, delay, replayKey])

  if (!active) return phasesAt(stage)
  return state.key === replayKey ? state.phases : NOT_STARTED
}
