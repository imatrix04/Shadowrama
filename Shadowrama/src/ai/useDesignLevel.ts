import { useCallback, useState } from 'react'
import { DEFAULT_LEVEL, parseDesignLevel } from './designLevel'
import type { DesignLevel } from './designLevel'

const KEY = 'shadowrama-ai-level'

/** Niveau de mise en scène choisi dans le panneau IA, mémorisé d'une session à l'autre. */
export function useDesignLevel() {
  const [level, setState] = useState<DesignLevel>(() => {
    try {
      return parseDesignLevel(localStorage.getItem(KEY))
    } catch {
      return DEFAULT_LEVEL
    }
  })

  const setLevel = useCallback((next: DesignLevel) => {
    setState(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Sans persistance, le choix ne survit juste pas au redémarrage.
    }
  }, [])

  return { level, setLevel }
}
