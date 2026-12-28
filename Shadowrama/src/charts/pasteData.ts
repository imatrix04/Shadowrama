import type { ChartDatum } from '../types'
import { MAX_CHART_DATA, highlighted, safeValue, setHighlights } from '../utils/chart'

/** Nombre écrit par un humain, avec l'unité qui le suit ou le précède (« 1 234,5 k€ », « 32 % »). */
export interface Amount {
  value: number
  unit: string
}

const AMOUNT = /^([€$£])?\s*([+\-−–])?\s*(\d[\d\s.,'’]*)([^\d\s.,'’]\D{0,7})?$/

export function parseAmount(text: string): Amount | null {
  const match = AMOUNT.exec(text.trim())
  if (!match) return null
  const [, currency = '', sign = '', digits, suffix = ''] = match
  let plain = digits.replace(/[\s'’]/g, '')
  const last = Math.max(plain.lastIndexOf(','), plain.lastIndexOf('.'))
  if (last >= 0) {
    const mark = plain[last]
    // Un séparateur répété groupe les milliers ; sinon le dernier est la décimale.
    const grouping = plain.split(mark).length > 2
    plain = grouping
      ? plain.replace(/[.,]/g, '')
      : `${plain.slice(0, last).replace(/[.,]/g, '')}.${plain.slice(last + 1)}`
  }
  const value = Number(plain)
  if (!Number.isFinite(value)) return null
  return { value: /[-−–]/.test(sign) ? -value : value, unit: suffix.trim() || currency }
}

export interface PastedRow {
  /** Absent : seules des valeurs ont été copiées. */
  label?: string
  value: number
}

export interface PastedTable {
  rows: PastedRow[]
  /** Unité commune à toutes les valeurs, sinon vide. */
  unit: string
  /** Des valeurs négatives ont été ramenées à zéro. */
  negatives: boolean
}

/** « Paris : 1 200 », « T1 32 », « T1,32 » : un nom, puis un nombre bien formé. */
const LOOSE_LINE = /^(.+?)(?:\s*[:=,]\s*|\s+)([+\-−–]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d+)?\s*\D{0,8})$/

const unquote = (cell: string) => cell.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"').trim()
const isAmount = (cell: string) => parseAmount(cell) !== null

function toCells(lines: string[]): string[][] {
  const separator = ['\t', ';', '|'].find(s => lines.some(l => l.includes(s)))
  if (separator) return lines.map(l => l.split(separator).map(unquote))
  if (lines.every(isAmount)) return lines.map(l => [l])
  return lines.map(l => {
    const match = LOOSE_LINE.exec(l.trim())
    return match ? [unquote(match[1]), match[2]] : [unquote(l)]
  })
}

/** Tableau « à l'horizontale » (noms sur une ligne, valeurs sur la suivante) remis à la verticale. */
function upright(cells: string[][]): string[][] {
  if (cells.length !== 2) return cells
  const [names, values] = cells
  if (values.length < 2 || names.length !== values.length) return cells
  // Première colonne d'en-têtes de ligne : « (vide) T1 T2 » au-dessus de « Ventes 32 54 ».
  const from = !isAmount(values[0]) && values.length > 2 ? 1 : 0
  const horizontal = values.slice(from).every(isAmount) && (from === 1 && !names[0] || !names.slice(from).some(isAmount))
  return horizontal ? names.slice(from).map((name, i) => [name, values[from + i]]) : cells
}

/** Lit un tableau copié depuis Excel, Google Sheets, un CSV ou un simple texte. `null` : rien d'exploitable. */
export function parseTable(text: string): PastedTable | null {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim())
  let cells = upright(toCells(lines))
  // Une ligne de nombres seuls : autant de valeurs.
  if (cells.length === 1 && cells[0].length > 1 && cells[0].every(isAmount)) cells = cells[0].map(c => [c])

  const width = Math.max(0, ...cells.map(c => c.length))
  const amounts = (column: number) => cells.filter(row => isAmount(row[column] ?? '')).length
  let column = 0
  if (width > 1) {
    // Première colonne = noms (même des années) ; valeurs = première colonne surtout faite de nombres.
    column = Array.from({ length: width - 1 }, (_, i) => i + 1).find(c => amounts(c) * 2 >= cells.length) ?? -1
    if (column < 0) return null
  }

  const units = new Set<string>()
  let negatives = false
  const rows: PastedRow[] = []
  for (const row of cells) {
    const amount = parseAmount(row[column] ?? '')
    // En-tête, total sans valeur, ligne de texte : ignorés.
    if (!amount) continue
    units.add(amount.unit)
    if (amount.value < 0) negatives = true
    rows.push({ ...(width > 1 ? { label: row[0].slice(0, 60) } : {}), value: safeValue(amount.value) })
  }
  if (!rows.length) return null
  return { rows, unit: units.size === 1 ? [...units][0] : '', negatives }
}

/**
 * Pose les lignes collées. Un tableau complet remplace les données ; une seule
 * ligne ou des valeurs seules se rangent à partir de la ligne `at`.
 */
export function applyPaste(data: ChartDatum[], { rows }: PastedTable, at: number, makeId: () => number): ChartDatum[] {
  if (rows.length > 1 && rows[0].label !== undefined) {
    const stars = highlighted(data).map(i => data[i]).filter(d => d.label)
    const next: ChartDatum[] = rows.slice(0, MAX_CHART_DATA).map(r => ({ id: makeId(), label: r.label ?? '', value: r.value }))
    // Les mises en avant suivent leur nom, avec leur message ; à défaut, la plus grande valeur.
    const kept = stars.flatMap(star => {
      const match = next.find(d => d.label === star.label)
      if (match && star.note) match.note = star.note
      return match ? [match.id] : []
    })
    return setHighlights(next, kept.length ? kept : [next.reduce((a, b) => (b.value > a.value ? b : a)).id])
  }
  const next = [...data]
  rows.forEach((r, i) => {
    const row = Math.min(at, data.length) + i
    if (row >= MAX_CHART_DATA) return
    next[row] = { ...(next[row] ?? { id: makeId(), label: '' }), ...r }
  })
  return next
}
