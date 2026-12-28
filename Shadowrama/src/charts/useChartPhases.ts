import { useEffect, useRef, useState } from 'react'
import { NOT_STARTED, advance, autoStep, isAt, phasesAt } from './story'
import type { Beat, Phases } from './story'

interface Options {
  /** Faux : image fixe au dernier temps de `beats`. */
  active: boolean
  /** Un seul temps à rejoindre, ou plusieurs à enchaîner tout seul. */
  beats: Beat[]
  /** Les données sont déjà en place à l'arrivée (morphing, retour en arrière). */
  settled: boolean
  seconds: number
  delay: number
  /** Changer cette clé rejoue l'apparition. */
  replayKey: string
}

/** Rapproche les avancements de leur cible à chaque image. Une étape demandée en cours de route prend la suite. */
export function useChartPhases({ active, beats, settled, seconds, delay, replayKey }: Options): Phases {
  const last = beats[beats.length - 1]
  const [state, setState] = useState(() => ({ key: replayKey, phases: settled ? phasesAt(last) : NOT_STARTED }))
  // Les temps sont recalculés à chaque rendu : seul leur contenu doit relancer l'animation.
  const plan = JSON.stringify(beats)
  const live = useRef({ ...state, waited: 0, ready: 0 })

  useEffect(() => {
    if (!active) return
    const goals = JSON.parse(plan) as Beat[]
    if (live.current.key !== replayKey) live.current = { key: replayKey, phases: NOT_STARTED, waited: 0, ready: 0 }
    let before: number | null = null
    let frame = 0
    const tick = (now: number) => {
      const run = live.current
      // Un onglet resté en arrière-plan ne saute pas toute l'animation à son retour.
      const dt = before === null ? 0 : Math.min(0.1, (now - before) / 1000)
      before = now
      run.waited += dt
      const target = goals[autoStep(goals, run.ready)]
      if (run.waited >= delay || run.phases.grow > 0) {
        run.phases = advance(run.phases, target, dt, seconds)
        if (run.phases.grow === 1) run.ready += dt
        setState({ key: replayKey, phases: run.phases })
      }
      if (target !== goals[goals.length - 1] || !isAt(run.phases, target)) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, plan, seconds, delay, replayKey])

  if (!active) return phasesAt(last)
  return state.key === replayKey ? state.phases : NOT_STARTED
}
