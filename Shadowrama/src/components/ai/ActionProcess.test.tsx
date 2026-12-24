import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { groupChat } from '../../ai/chatGroups'
import type { ChatEntry } from '../../ai/chatGroups'
import ActionProcess from './ActionProcess'

afterEach(cleanup)

const process = groupChat([
  { id: 1, kind: 'action', text: 'Nouvelle diapositive 2' },
  { id: 2, kind: 'action', text: 'Action refusée', isError: true },
])[0] as Extract<ChatEntry, { kind: 'process' }>

describe('ActionProcess', () => {
  it('est replié au départ, puis montre et cache les étapes', () => {
    render(<ActionProcess process={process} active={false} renderText={t => t} />)
    const header = screen.getByRole('button')
    expect(header.textContent).toBe('2 actionsdont 1 refusée')
    expect(screen.queryByText('Nouvelle diapositive 2')).toBeNull()
    fireEvent.click(header)
    expect(screen.getByText('Nouvelle diapositive 2')).toBeTruthy()
    fireEvent.click(header)
    expect(screen.queryByText('Nouvelle diapositive 2')).toBeNull()
  })

  it('affiche la dernière action pendant la demande', () => {
    render(<ActionProcess process={process} active renderText={t => t} />)
    expect(screen.getByRole('button').textContent).toContain('Action refusée')
  })
})
