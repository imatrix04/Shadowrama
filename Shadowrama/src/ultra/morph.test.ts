import { afterEach, describe, expect, it } from 'vitest'
import type { BlockData, Slide } from '../types'
import { matchBlocks } from './morph'
import { mosaicPath, runSlideTransition } from './slideTransitionRunner'
import { SLIDE_TRANSITIONS } from './slideTransitions'

const block = (b: Partial<BlockData> & { id: number; type: string }) => ({ x: 0, y: 0, width: 100, height: 100, ...b }) as BlockData
const slide = (id: number, ...blocks: BlockData[]): Slide => ({ id, blocks })
const shape = (id: number, x: number, extra: object = {}) => block({ id, type: 'shape', shape: 'rectangle', backgroundColor: '#fff', x, ...extra } as never)
const text = (id: number, content: string, extra: object = {}) => block({ id, type: 'text', content, ...extra } as never)

describe('matchBlocks', () => {
  it('suit chaque bloc d’une diapositive dupliquée puis réarrangée', () => {
    const image = (id: number, x: number) => block({ id, type: 'image', src: 'media/a.png', x } as never)
    const pairs = matchBlocks(
      slide(1, text(1, 'Bonjour'), image(2, 0), shape(3, 0), shape(4, 300)),
      slide(2, shape(14, 320), shape(13, 40), image(12, 800), text(11, 'Bonjour', { x: 700, fontSize: 40 })),
    )
    expect(Object.fromEntries(pairs.map(p => [p.from, p.to]))).toEqual({ 1: 11, 2: 12, 3: 13, 4: 14 })
    expect(pairs.every(p => p.same)).toBe(true)
  })

  it('enchaîne les titres différents, mais pas deux textes sans rapport ni deux images différentes', () => {
    const image = (id: number, src: string) => block({ id, type: 'image', src } as never)
    const pairs = matchBlocks(
      slide(1, text(1, 'Un', { type: 'title' }), text(2, 'Avant'), image(3, 'a')),
      slide(2, text(11, 'Deux', { type: 'title' }), text(12, 'Après'), image(13, 'b')),
    )
    expect(pairs).toEqual([{ from: 1, to: 11, same: false }])
  })

  it('garde ensemble une carte et son texte', () => {
    const pairs = matchBlocks(
      slide(1, shape(1, 600), text(2, 'Trois', { x: 600 })),
      slide(2, shape(11, 400), text(12, 'Trois', { x: 400 }), shape(13, 650)),
    )
    expect(pairs).toContainEqual({ from: 1, to: 11, same: true })
  })

  it('n’emploie un bloc qu’une fois et laisse les formes trop différentes', () => {
    const pairs = matchBlocks(slide(1, shape(1, 0)), slide(2, shape(11, 5), shape(12, 10), shape(13, 0, { shape: 'star' })))
    expect(pairs).toEqual([{ from: 1, to: 11, same: true }])
    expect(matchBlocks(slide(1, shape(1, 0, { width: 8, height: 8 })), slide(2, shape(11, 0, { width: 900, height: 500 })))).toEqual([])
  })
})

describe('runSlideTransition', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it.each(SLIDE_TRANSITIONS.filter(t => t.duration > 0))('$id laisse la diapositive d’arrivée intacte', transition => {
    const stage = document.body.appendChild(document.createElement('div'))
    const [a, b] = [shape(1, 0), shape(2, 200)]
    const layer = (data: BlockData) => {
      const el = stage.appendChild(document.createElement('div'))
      el.innerHTML = `<div data-block-id="${data.id}" style="left: ${data.x}px; opacity: 1;"><div data-shape-fill style="background-color: red;"></div></div>`
      return el
    }
    const [outgoing, incoming] = [layer(a), layer(b)]
    const before = incoming.innerHTML
    const [from, to] = [slide(1, a), slide(2, b)]
    const running = runSlideTransition({
      stage, outgoing, incoming, transition, morph: { from, to, pairs: matchBlocks(from, to), backdrop: null },
    })
    running.finish()
    expect(stage.children).toHaveLength(2)
    expect(incoming.innerHTML).toBe(before)
    for (const property of ['clip-path', 'filter', 'opacity', 'visibility', 'transform']) {
      expect(incoming.style.getPropertyValue(property), property).toBe('')
    }
  })

  it('ouvre tous les carreaux de la mosaïque', () => {
    expect(mosaicPath(0)).toBe('M0 0Z')
    expect(mosaicPath(1).match(/M/g)).toHaveLength(144)
  })
})
