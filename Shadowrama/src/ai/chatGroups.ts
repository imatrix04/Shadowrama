import type { ChatItem } from './types'

/** Ce qu'affiche la conversation : un message, ou les étapes d'une demande réunies. */
export type ChatEntry =
  | { kind: 'message'; item: ChatItem }
  | { kind: 'process'; id: number; steps: ChatItem[]; actions: number; refused: number }

/**
 * Réunit les actions d'une même demande en un seul bloc repliable.
 *
 * Le bloc va de la première à la dernière action : les commentaires écrits entre
 * deux actions en font partie. Restent visibles la demande, ce que l'IA annonce
 * avant d'agir, sa réponse finale et les erreurs. Calculé à l'affichage : la
 * conversation enregistrée reste une simple liste.
 */
export function groupChat(items: ChatItem[]): ChatEntry[] {
  const entries: ChatEntry[] = []
  let turn: ChatItem[] = []

  const message = (item: ChatItem): ChatEntry => ({ kind: 'message', item })
  const flush = () => {
    const first = turn.findIndex(i => i.kind === 'action')
    if (first === -1) {
      entries.push(...turn.map(message))
    } else {
      const last = turn.findLastIndex(i => i.kind === 'action')
      const inside = turn.slice(first, last + 1)
      const steps = inside.filter(i => i.kind !== 'error')
      const actions = steps.filter(i => i.kind === 'action')
      entries.push(
        ...turn.slice(0, first).map(message),
        { kind: 'process', id: turn[first].id, steps, actions: actions.length, refused: actions.filter(i => i.isError).length },
        ...inside.filter(i => i.kind === 'error').map(message),
        ...turn.slice(last + 1).map(message),
      )
    }
    turn = []
  }

  for (const item of items) {
    if (item.kind === 'user') {
      flush()
      entries.push(message(item))
    } else {
      turn.push(item)
    }
  }
  flush()
  return entries
}
