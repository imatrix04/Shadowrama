import { expect, it } from 'vitest'
import { findNumber } from './countUp'

it('compte en gardant l’écriture du nombre', () => {
  const cases: [string, number, number, string][] = [
    ['87 %', 87, 40, '40 %'],
    ['98,5 %', 98.5, 12.34, '12,3 %'],
    ['12 500 €', 12500, 1234, '1\u00a0234 €'],
    ['1,250,000', 1250000, 1000, '1,000'],
    ['+3.75 M', 3.75, 1, '+1.00 M'],
    ['1.234,5', 1234.5, 1000, '1.000,0'],
    ['07', 7, 3, '03'],
    ['x2', 2, 1, 'x1'],
  ]
  for (const [text, value, current, shown] of cases) {
    const found = findNumber(text)!
    expect(found.value, text).toBe(value)
    expect(found.at(current), text).toBe(shown)
    expect(found.at(found.value).replace(/\u00a0/g, ' '), text).toBe(text)
  }
})

it('laisse un texte sans nombre à compter', () => {
  expect(findNumber('Bonjour')).toBeNull()
  expect(findNumber('0 défaut')).toBeNull()
})
