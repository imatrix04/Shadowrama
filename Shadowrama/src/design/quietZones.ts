import type { BlockData } from '../types'
import type { QuietZone } from '../ultra/particles'
import { isTextual, textRect } from './review'

/** Emplacements où l'on lit : les particules peuvent s'y effacer (voir `ParticleSettings.quiet`). */
export function quietZones(blocks: BlockData[]): QuietZone[] {
  return blocks.flatMap((b): QuietZone[] => {
    if (isTextual(b)) return b.content.trim() ? [textRect(b)] : []
    if (b.type !== 'table' && b.type !== 'chart') return []
    return [{ x: b.x, y: b.y, width: b.width, height: b.height }]
  })
}
