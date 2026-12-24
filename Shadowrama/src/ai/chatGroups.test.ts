import { describe, expect, it } from 'vitest'
import { groupChat } from './chatGroups'
import type { ChatItem } from './types'

let id = 0
const item = (kind: ChatItem['kind'], text: string, isError?: boolean): ChatItem => ({ id: ++id, kind, text, isError })
/** Résumé lisible : le texte d'un message, ou la liste des étapes d'un bloc. */
const shape = (items: ChatItem[]) =>
  groupChat(items).map(e => (e.kind === 'message' ? e.item.text : e.steps.map(s => s.text)))

describe('groupChat', () => {
  it('réunit les actions et commentaires, en gardant le plan et la réponse finale', () => {
    expect(shape([
      item('user', 'demande'), item('assistant', 'plan'), item('action', 'a1'), item('action', 'a2'),
      item('assistant', 'je continue'), item('action', 'a3'), item('assistant', 'fini'),
    ])).toEqual(['demande', 'plan', ['a1', 'a2', 'je continue', 'a3'], 'fini'])
  })

  it('fait un bloc par demande et laisse les échanges sans action tels quels', () => {
    expect(shape([
      item('user', 'd1'), item('action', 'a1'), item('user', 'question'), item('assistant', 'réponse'),
      item('user', 'd2'), item('action', 'a2'), item('error', 'Interrompu'),
    ])).toEqual(['d1', ['a1'], 'question', 'réponse', 'd2', ['a2'], 'Interrompu'])
  })

  it('compte les actions refusées et garde un identifiant stable', () => {
    const first = item('action', 'a1')
    const items = [first, item('assistant', 'x'), item('action', 'a2', true)]
    expect(groupChat(items)[0]).toMatchObject({ kind: 'process', id: first.id, actions: 2, refused: 1 })
    expect(groupChat([first])[0]).toMatchObject({ id: first.id })
  })
})
