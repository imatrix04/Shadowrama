import { useState } from 'react'
import type { ChartBlockData } from '../../types'
import { chartHeadline, splitAnnotation } from '../../charts/story'
import Icon from '../ui/Icon'
import styles from './ChartStudio.module.css'
import { useDragOrder } from './useDragOrder'

interface CardProps {
  /** Graphique dont les messages sont rangés dans leurs données. */
  block: ChartBlockData
  index: number
  /** Le style classique relie le message à la donnée, sans chiffre géant. */
  classic: boolean
  onFocus: () => void
  onNote: (note: string) => void
}

/** Chiffre et phrase d'une donnée, réunis dans sa note. */
function Message({ block, index, classic, onFocus, onNote }: CardProps) {
  const datum = block.data[index]
  // On garde ce qui est tapé : relire la note à chaque frappe ferait sauter le texte d'un champ à l'autre.
  const [message, setMessage] = useState(() => splitAnnotation(datum.note ?? ''))
  const bare = block.data.map((d, i) => { const rest = { ...d }; if (i === index) delete rest.note; return rest })
  const auto = chartHeadline({ ...block, data: bare, annotation: '' }, index)
  const bad = message.figure.trim() !== '' && !splitAnnotation(message.figure).figure

  const write = (next: typeof message) => {
    setMessage(next)
    const figure = splitAnnotation(next.figure).figure ? next.figure.trim() : ''
    onNote([figure, next.phrase.trim()].filter(Boolean).join(' '))
  }

  return (
    <>
      <div className={styles.pair} onFocus={onFocus}>
        <label>
          Chiffre
          <input
            type="text" className={styles.cell} value={message.figure} maxLength={20} placeholder={classic ? '' : auto?.text}
            aria-invalid={bad || undefined} onChange={e => write({ ...message, figure: e.target.value })}
          />
        </label>
        <label>
          Phrase
          <input
            type="text" className={styles.cell} value={message.phrase} maxLength={120} placeholder={classic ? '' : auto?.caption}
            onChange={e => write({ ...message, phrase: e.target.value })}
          />
        </label>
      </div>
      {bad && <p className={styles.hint}>Écrivez un nombre, par exemple +90 %, x3 ou 1 200 k€.</p>}
    </>
  )
}

interface Props {
  block: ChartBlockData
  /** Positions des données à retenir, dans l'ordre de présentation. */
  order: number[]
  classic: boolean
  onZoom: (id: number) => void
  onNote: (id: number, note: string) => void
  /** Nouvel ordre, par identifiants ; une donnée absente n'est plus mise en avant. */
  onOrder: (ids: number[]) => void
}

/** Les données à retenir, dans l'ordre où elles seront présentées. */
export default function ChartFocusList({ block, order, classic, onZoom, onNote, onOrder }: Props) {
  const ids = order.map(i => block.data[i].id)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return
    const next = [...ids]
    next.splice(to, 0, ...next.splice(from, 1))
    onOrder(next)
  }
  const { list, start, styleOf, dragged, target } = useDragOrder(move)
  const several = order.length > 1
  /** Numéro affiché : il suit déjà la place visée pendant le glissement. */
  const number = (place: number) => {
    if (dragged === null || target === null) return place + 1
    if (place === dragged) return target + 1
    return place + 1 - Number(place > dragged && place <= target) + Number(place < dragged && place >= target)
  }
  return (
    <ol ref={list} className={styles.focusList}>
      {order.map((index, place) => {
        const { id, label } = block.data[index]
        const name = label || 'Donnée sans nom'
        return (
          <li key={id} className={styles.focusCard} style={styleOf(place)} data-dragged={dragged === place || undefined}>
            <div
              className={styles.focusHead}
              data-movable={several || undefined}
              onPointerDown={several ? e => { if (!(e.target as Element).closest('[data-fixed]')) start(e, place) } : undefined}
            >
              {several && (
                <button
                  type="button" className={styles.handle} title="Glisser pour changer l'ordre (ou flèches du clavier)"
                  aria-label={`Changer la place de « ${name} » : flèches haut et bas`}
                  onKeyDown={e => {
                    const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
                    if (!step) return
                    e.preventDefault()
                    move(place, place + step)
                  }}
                >
                  <span className={styles.grip} />
                </button>
              )}
              <b>{number(place)}</b>
              <span>{name}</span>
              <button type="button" data-fixed title="Ne plus mettre en avant" aria-label={`Ne plus mettre en avant « ${name} »`} onClick={() => onOrder(ids.filter(x => x !== id))}>
                <Icon name="close" size={13} />
              </button>
            </div>
            <Message block={block} index={index} classic={classic} onFocus={() => onZoom(id)} onNote={note => onNote(id, note)} />
          </li>
        )
      })}
    </ol>
  )
}
