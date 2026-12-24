import type { Slide } from '../../types'
import type { ToolDef } from '../types'
import { slideTools } from './slides'
import { readTools } from './read'
import { backgroundTools } from './backgrounds'
import { blockTools } from './blocks'
import { designTools } from './design'
import { motionTools } from './motion'
import { ToolError, asObject, fail } from './shared'
import type { ToolContext, ToolFamily, ToolOutcome } from './shared'

/**
 * Les « commandes » que l'IA peut exécuter sur le diaporama.
 *
 * Principe : l'IA ne touche jamais au projet directement. Chaque outil est une
 * fonction PURE `(diapositives, entrée) → (diapositives, résultat)`, qui valide
 * tout ce que le modèle envoie. Une entrée invalide ne modifie rien et renvoie
 * une erreur lisible, que le modèle utilise pour se corriger.
 *
 * Médias : l'IA peut créer des blocs image, vidéo ou carrousel VIDES, et y placer
 * les pièces jointes de l'utilisateur par leur numéro (set_block_media). Elle ne
 * voit jamais le contenu des fichiers, n'écrit jamais une clé média elle-même et
 * ne peut pas pointer vers une adresse distante. Elle ne touche pas non plus aux
 * fichiers, au nom du projet ou aux paramètres.
 */

// L'ordre est stable : les définitions font partie du début de requête mis en cache.
const FAMILIES: ToolFamily[] = [readTools, designTools, slideTools, blockTools, backgroundTools, motionTools]

export const TOOL_DEFS: ToolDef[] = FAMILIES.flatMap(f => f.defs)

const HANDLERS = new Map(FAMILIES.flatMap(f => Object.entries(f.handlers)))

/**
 * Exécute un outil. Ne lève jamais : toute erreur (entrée invalide, outil
 * inconnu, bug) devient un résultat d'erreur renvoyé au modèle, et les
 * diapositives restent inchangées.
 */
export function executeTool(slides: Slide[], name: string, rawInput: unknown, ctx: ToolContext): ToolOutcome {
  try {
    const input = asObject(rawInput ?? {}, "L'entrée de l'outil")
    const handler = HANDLERS.get(name) ?? fail(`Outil inconnu : « ${name} ».`)
    return handler(slides, input, ctx)
  } catch (err) {
    const message = err instanceof ToolError ? err.message : 'Erreur interne pendant cette action.'
    if (!(err instanceof ToolError)) console.error('[ai:tool]', name, err)
    return { slides, result: `Erreur : ${message}`, isError: true }
  }
}

export { SLIDE_HEIGHT, SLIDE_WIDTH } from './shared'
export type { ToolContext, ToolOutcome } from './shared'
