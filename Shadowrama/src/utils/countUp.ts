/** Nombre trouvé dans un texte, prêt à être recompté depuis zéro. */
export interface CountedNumber {
  value: number
  /** Texte complet, avec `current` à la place du nombre, écrit de la même façon. */
  at: (current: number) => string
}

const SPACES = /[\s\u00a0\u202f]/
const GROUPS = /^\d{1,3}(?:([\s\u00a0\u202f.,'’])\d{3})(?:\1\d{3})*/

/**
 * Premier nombre d'un texte (« 1 250 € », « 98,5 % », « +12.4 M »). Null s'il n'y en a pas.
 * Espaces de milliers, séparateur décimal et nombre de décimales sont conservés.
 */
export function findNumber(text: string): CountedNumber | null {
  const start = text.search(/\d/)
  if (start < 0) return null
  const rest = text.slice(start)
  const grouped = GROUPS.exec(rest)
  // « 1 250 » se groupe par milliers ; « 12 3456 » sont deux nombres.
  const isGrouped = grouped && !/\d/.test(rest[grouped[0].length] ?? '')
  const integer = isGrouped ? grouped[0] : /^\d+/.exec(rest)![0]
  const separator = isGrouped ? grouped[1] : ''
  const decimal = /^([.,])(\d+)/.exec(rest.slice(integer.length))
  const isDecimal = decimal && decimal[1] !== separator
  const digits = isDecimal ? decimal[2].length : 0
  const raw = integer + (isDecimal ? decimal[0] : '')
  const value = Number(integer.replace(/\D/g, '') + (isDecimal ? `.${decimal[2]}` : ''))
  if (!Number.isFinite(value) || value === 0) return null

  const before = text.slice(0, start)
  const after = text.slice(start + raw.length)
  // Un zéro en tête (« 07 ») garde sa largeur pendant le décompte.
  const pad = /^0\d/.test(integer) ? integer.length : 0
  return {
    value,
    at(current) {
      const [int, dec] = current.toFixed(digits).split('.')
      const body = separator
        ? int.replace(/\B(?=(\d{3})+$)/g, SPACES.test(separator) ? '\u00a0' : separator)
        : int.padStart(pad, '0')
      return `${before}${body}${dec ? decimal![1] + dec : ''}${after}`
    },
  }
}
