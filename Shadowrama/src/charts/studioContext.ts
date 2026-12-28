import { createContext } from 'react'

/** Ouvre l'atelier d'un graphique (voir ChartStudio) ; fourni par l'éditeur. */
export const ChartStudioContext = createContext<(blockId: number) => void>(() => {})
