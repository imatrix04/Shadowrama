import { useRef, useState } from 'react'
import type { ChartDatum } from '../../types'
import { parseAmount } from '../../charts/pasteData'
import { MAX_CHART_DATA, highlighted, toggleHighlight } from '../../utils/chart'
import { nextId } from '../../utils/ids'
import ColorPicker from '../ui/ColorPicker'
import Icon from '../ui/Icon'
import styles from './ChartStudio.module.css'

interface Props {
  data: ChartDatum[]
  unit: string
  /** Affiche une pastille de couleur par ligne. */
  colors: boolean
  /** Couleur montrée pour une donnée sans couleur propre. */
  colorOf: (datum: ChartDatum, index: number) => string
  onChange: (data: ChartDatum[]) => void
  onUnit: (unit: string) => void
  onRemove: (id: number) => void
}

const show = (value: number) => (value === 0 ? '' : String(value).replace('.', ','))

/** Case de valeur : on tape librement (« 1 200,5 »), le nombre est lu au fil de la frappe. */
function ValueCell({ value, label, cell, onChange, onUnit }: {
  value: number
  label: string
  cell: string
  onChange: (value: number) => void
  onUnit: (unit: string) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const amount = draft?.trim() ? parseAmount(draft) : { value: 0, unit: '' }
  const invalid = draft !== null && (!amount || amount.value < 0)
  return (
    <input
      type="text"
      inputMode="decimal"
      className={`${styles.cell} ${styles.number}`}
      data-cell={cell}
      value={draft ?? (value === 0 ? '' : value.toLocaleString('fr-FR', { maximumFractionDigits: 6 }))}
      placeholder="0"
      aria-label={label}
      aria-invalid={invalid || undefined}
      title={invalid ? 'Un nombre positif est attendu' : undefined}
      onFocus={e => { setDraft(show(value)); e.currentTarget.select() }}
      onChange={e => {
        const text = e.target.value
        setDraft(text)
        const read = text.trim() ? parseAmount(text) : { value: 0, unit: '' }
        if (read && read.value >= 0) onChange(read.value)
      }}
      onBlur={() => {
        if (amount?.unit) onUnit(amount.unit)
        setDraft(null)
      }}
    />
  )
}

/**
 * Tableau des données, comme dans un tableur : Entrée descend d'une ligne, et la
 * dernière ligne, toujours vide, devient une donnée dès qu'on y écrit.
 */
export default function ChartDataTable({ data, unit, colors, colorOf, onChange, onUnit, onRemove }: Props) {
  const root = useRef<HTMLDivElement>(null)
  // Identifiant réservé à la ligne vide : elle garde le focus en devenant une vraie donnée.
  const [spare, setSpare] = useState(nextId)
  const [dragged, setDragged] = useState<number | null>(null)

  const rows: (ChartDatum & { spare?: boolean })[] =
    data.length < MAX_CHART_DATA ? [...data, { id: spare, label: '', value: 0, spare: true }] : data

  // Plusieurs données à retenir : l'étoile laisse place à leur ordre de présentation.
  const order = highlighted(data)

  const write = (row: ChartDatum & { spare?: boolean }, changes: Partial<ChartDatum>) => {
    if (row.spare) {
      onChange([...data, { id: row.id, label: '', value: 0, ...changes }])
      setSpare(nextId())
    } else {
      onChange(data.map(d => (d.id === row.id ? { ...d, ...changes } : d)))
    }
  }

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= data.length) return
    const next = [...data]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }

  const focusCell = (row: number, column: string) =>
    root.current?.querySelector<HTMLInputElement>(`[data-cell="${row}:${column}"]`)?.focus()

  const onKeyDown = (e: React.KeyboardEvent) => {
    const cell = (e.target as HTMLElement).dataset.cell
    if (!cell) return
    const [row, column] = [Number(cell.split(':')[0]), cell.split(':')[1]]
    const step = e.key === 'ArrowDown' || (e.key === 'Enter' && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'Enter' ? -1 : 0
    if (!step) return
    e.preventDefault()
    // Alt déplace la ligne elle-même ; le focus la suit, puisqu'elle garde sa clé.
    if (e.altKey) { if (row < data.length) move(row, row + step) }
    // Une donnée finie, on enchaîne sur le nom de la suivante.
    else focusCell(row + step, e.key === 'Enter' && row + step === data.length ? 'label' : column)
  }

  return (
    <div ref={root} className={styles.table} data-colors={colors || undefined} onKeyDown={onKeyDown}>
      <div className={styles.head}>
        <span />
        {colors && <span />}
        <span>Nom</span>
        <label className={styles.unit}>
          Valeur
          <input
            type="text" value={unit} maxLength={12} placeholder="unité" aria-label="Unité des valeurs (%, k€…)"
            onChange={e => onUnit(e.target.value)}
          />
        </label>
        <span />
      </div>
      {rows.map((row, i) => {
        const name = row.label || `ligne ${i + 1}`
        return (
          <div
            key={row.id}
            className={styles.row}
            data-hot={row.highlight || undefined}
            data-spare={row.spare || undefined}
            data-dragged={dragged === i || undefined}
            onDragOver={e => {
              if (dragged === null || row.spare) return
              e.preventDefault()
              if (dragged !== i) { move(dragged, i); setDragged(i) }
            }}
            onDrop={e => e.preventDefault()}
          >
            {row.spare ? <span className={styles.plus}><Icon name="plus" size={13} /></span> : (
              <span
                className={styles.grip} draggable title="Glisser pour déplacer (ou Alt + flèches)" aria-hidden="true"
                onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); setDragged(i) }}
                onDragEnd={() => setDragged(null)}
              />
            )}
            {colors && (row.spare ? <span /> : (
              <ColorPicker value={row.color ?? colorOf(row, i)} label={`Couleur de « ${name} »`} onChange={hex => write(row, { color: hex })} />
            ))}
            <input
              type="text" className={styles.cell} data-cell={`${i}:label`} value={row.label} maxLength={60}
              placeholder={row.spare ? 'Ajouter…' : 'Nom'} aria-label={row.spare ? 'Nom de la nouvelle donnée' : `Nom de la donnée ${i + 1}`}
              onChange={e => write(row, { label: e.target.value })}
            />
            <ValueCell
              cell={`${i}:value`} value={row.value} label={row.spare ? 'Valeur de la nouvelle donnée' : `Valeur de « ${name} »`}
              onChange={value => { if (value !== row.value) write(row, { value }) }}
              onUnit={found => { if (!unit) onUnit(found) }}
            />
            {row.spare ? <span /> : (
              <span className={styles.tools}>
                <button
                  type="button" className={styles.star} aria-pressed={!!row.highlight} title="Mettre en avant"
                  aria-label={`Mettre en avant « ${name} »`} onClick={() => onChange(toggleHighlight(data, row.id))}
                >
                  {row.highlight && order.length > 1 ? <b>{order.indexOf(i) + 1}</b> : <Icon name="star" size={15} />}
                </button>
                <button type="button" className={styles.remove} title="Supprimer" aria-label={`Supprimer « ${name} »`} onClick={() => onRemove(row.id)}>
                  <Icon name="close" size={13} />
                </button>
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
