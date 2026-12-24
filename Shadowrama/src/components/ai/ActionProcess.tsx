import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import type { ChatEntry } from '../../ai/chatGroups'
import Icon from '../ui/Icon'
import styles from './ActionProcess.module.css'

interface Props {
  process: Extract<ChatEntry, { kind: 'process' }>
  /** La demande est en cours : l'en-tête suit la dernière action. */
  active: boolean
  renderText: (text: string) => ReactNode
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** Étapes d'une demande, repliées par défaut : une seule ligne dans la conversation. */
export default function ActionProcess({ process, active, renderText }: Props) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const { steps, actions, refused } = process
  const current = steps.findLast(s => s.kind === 'action')?.text

  return (
    // Sans annonce vocale : l'en-tête change à chaque action.
    <div className={styles.process} aria-live="off">
      <button
        type="button"
        className={styles.header}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(o => !o)}
      >
        {active ? <span className={styles.spinner} /> : <Icon name="sparkles" size={13} />}
        <span className={styles.label}>{active ? current : plural(actions, 'action')}</span>
        <span className={styles.count}>
          {active && plural(actions, 'action')}
          {!active && refused > 0 && `dont ${plural(refused, 'refusée')}`}
        </span>
        <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}><Icon name="chevronRight" size={12} /></span>
      </button>
      {open && (
        <ol id={listId} className={styles.steps}>
          {steps.map(step => (
            <li key={step.id} className={`${step.kind === 'action' ? '' : styles.comment} ${step.isError ? styles.refused : ''}`}>
              {step.kind === 'action' && <Icon name={step.isError ? 'close' : 'sparkles'} size={11} />}
              <span>{renderText(step.text)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
