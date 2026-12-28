import { expect, it } from 'vitest'
import { dropIndex } from './useDragOrder'

it('vise la place d\'un voisin une fois son milieu passé', () => {
  const slots = [{ top: 0, bottom: 100 }, { top: 110, bottom: 210 }, { top: 220, bottom: 320 }]
  expect(dropIndex(slots, 0, 40)).toBe(0)
  expect(dropIndex(slots, 0, 70)).toBe(1)
  expect(dropIndex(slots, 0, 220)).toBe(2)
  expect(dropIndex(slots, 2, -70)).toBe(1)
  expect(dropIndex(slots, 2, -220)).toBe(0)
  expect(dropIndex(slots, 1, 0)).toBe(1)
})
