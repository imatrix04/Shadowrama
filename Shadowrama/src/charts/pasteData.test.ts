import { describe, expect, it } from 'vitest'
import { applyPaste, parseAmount, parseTable } from './pasteData'
import { draggedValue, pixelsPerUnit } from './dragValue'
import { splitAnnotation } from './story'

const pairs = (text: string) => parseTable(text)?.rows.map(r => [r.label, r.value])

describe('lecture des nombres', () => {
  it.each([
    ['1 234,5 k€', 1234.5, 'k€'], ['1\u202f200', 1200, ''], ['1,234.56', 1234.56, ''], ['1.234.567', 1234567, ''],
    ['32 %', 32, '%'], ['€1200', 1200, '€'], ['-12', -12, ''], ['12,', 12, ''],
  ])('%s', (text, value, unit) => expect(parseAmount(text)).toEqual({ value, unit }))
  it.each(['T1', '', 'douze', '12/03/2024'])('« %s » n\'est pas un nombre', text => expect(parseAmount(text)).toBeNull())
})

describe('collage d\'un tableau', () => {
  it('Excel avec en-tête et unité', () => {
    const table = parseTable('Trimestre\tVentes\r\nT1\t32 %\r\nT2\t54 %\r\n')
    expect(table).toEqual({ rows: [{ label: 'T1', value: 32 }, { label: 'T2', value: 54 }], unit: '%', negatives: false })
  })
  it('années en première colonne', () => expect(pairs('2023\t10\n2024\t20')).toEqual([['2023', 10], ['2024', 20]]))
  it('colonne de texte entre le nom et la valeur', () => expect(pairs('A\tNord\t5\nB\tSud\t7')).toEqual([['A', 5], ['B', 7]]))
  it('tableau à l\'horizontale', () => {
    expect(pairs('T1\tT2\n32\t54')).toEqual([['T1', 32], ['T2', 54]])
    expect(pairs('\t2023\t2024\nVentes\t32\t54')).toEqual([['2023', 32], ['2024', 54]])
  })
  it('CSV à la française et texte libre', () => {
    expect(pairs('"Paris";1 200,5\nLyon;800')).toEqual([['Paris', 1200.5], ['Lyon', 800]])
    expect(pairs('Lot 2 45\nParis : 1 200\nT1,32')).toEqual([['Lot 2', 45], ['Paris', 1200], ['T1', 32]])
  })
  it('valeurs seules, négatives, ou rien d\'utile', () => {
    expect(pairs('12\n14')).toEqual([[undefined, 12], [undefined, 14]])
    expect(parseTable('A\t-5\nB\t3')).toMatchObject({ negatives: true, rows: [{ value: 0 }, { value: 3 }] })
    expect(parseTable('bonjour')).toBeNull()
    expect(parseTable('')).toBeNull()
  })

  const data = [{ id: 1, label: 'T1', value: 1, highlight: true }, { id: 2, label: 'T2', value: 2 }]
  let id = 10
  const paste = (text: string, at = 0) => applyPaste(data, parseTable(text)!, at, () => id++)
  it('un tableau remplace tout ; la mise en avant suit son nom, sinon la plus grande valeur', () => {
    expect(paste('T0\t9\nT1\t5').map(d => !!d.highlight)).toEqual([false, true])
    expect(paste('A\t9\nB\t5').map(d => !!d.highlight)).toEqual([true, false])
  })
  it('des valeurs seules remplissent à partir de la ligne, sans toucher aux noms', () => {
    expect(paste('7\n8', 1)).toMatchObject([{ label: 'T1', value: 1 }, { id: 2, label: 'T2', value: 7 }, { label: '', value: 8 }])
  })
  it('jamais plus de 24 données', () => {
    const many = Array.from({ length: 40 }, (_, i) => i + 1)
    expect(paste(many.map(n => `L${n}\t${n}`).join('\n'))).toHaveLength(24)
    expect(paste(many.join('\n'), 2)).toHaveLength(24)
  })
})

describe('glisser une valeur', () => {
  it('déduit l\'échelle de ce qui est affiché', () => {
    expect(pixelsPerUnit([{ value: 10, at: -100 }, { value: 30, at: -60 }], 300)).toBe(2)
    expect(pixelsPerUnit([{ value: 10, at: 0 }], 100)).toBe(7)
    expect(pixelsPerUnit([], 100)).toBeGreaterThan(0)
  })
  it('arrondit à un pas lisible, sans passer sous zéro', () => {
    expect(draggedValue(50, 21, 2, 78, true)).toBe(61)
    expect(draggedValue(1200, 33, 1, 1200, true)).toBe(1230)
    expect(draggedValue(1.2, 10, 100, 5.4, false)).toBe(1.3)
    expect(draggedValue(5, -999, 1, 78, true)).toBe(0)
  })
})

it('sépare le chiffre de la phrase', () => {
  expect(splitAnnotation('+90 % au T4')).toEqual({ figure: '+90 %', phrase: 'au T4' })
  expect(splitAnnotation('ça marche +20')).toEqual({ figure: '', phrase: 'ça marche +20' })
})
