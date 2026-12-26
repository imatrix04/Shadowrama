import { useState } from 'react'
import { MAX_FORM_TEXT } from '../../ultra/particleForm'
import menu from './ContextMenu.module.css'

/** Mot à former : validé en quittant le champ ou avec Entrée, pour ne pas tout recomposer à chaque lettre. */
export default function FormTextField({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const [text, setText] = useState(value)
  const commit = () => {
    const next = text.trim()
    if (!next) setText(value)
    else if (next !== value) onCommit(next)
  }
  return (
    <input
      type="text" className={menu.input} value={text} maxLength={MAX_FORM_TEXT} aria-label="Mot formé par les particules"
      onChange={e => setText(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
    />
  )
}
