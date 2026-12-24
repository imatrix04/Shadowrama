import gsap from 'gsap'
import { EARLY_ENTRANCE } from './slideTransitions'
import type { BlockData, ShapeBlockData, Slide, TextBlockData, TitleBlockData } from '../types'

/**
 * Transition « morphing » : les éléments communs à deux diapositives glissent et
 * se transforment de l'une à l'autre au lieu de disparaître et de réapparaître.
 *
 * `matchBlocks` décide qui devient quoi, à partir des seules données ; `runMorph`
 * anime ensuite les blocs déjà affichés par la présentation.
 */
export interface MorphPair {
  from: number
  to: number
  /** Même contenu : seul le bloc d'arrivée est montré. Sinon les deux se fondent en route. */
  same: boolean
}

type Textual = TextBlockData | TitleBlockData
const isTextual = (b: BlockData): b is Textual => b.type === 'text' || b.type === 'title'
const fontSizeOf = (b: Textual) => b.fontSize ?? (b.type === 'title' ? 40 : 18)

/** Au-delà, deux formes sont trop différentes pour qu'on lise une transformation. */
const MAX_SHAPE_COST = 2.5

/** Écart de place et de taille entre deux blocs ; 0 = superposés. */
function distance(a: BlockData, b: BlockData): number {
  const dx = a.x + a.width / 2 - b.x - b.width / 2
  const dy = a.y + a.height / 2 - b.y - b.height / 2
  const size = (p: number, q: number) => Math.abs(Math.log(Math.max(1, p) / Math.max(1, q)))
  return Math.hypot(dx, dy) / 540 + 0.4 * (size(a.width, b.width) + size(a.height, b.height))
}

const ROUND = new Set(['rectangle', 'circle'])

/** Coût d'une association, ou null si les deux blocs n'ont rien de commun. */
function pairCost(a: BlockData, b: BlockData): number | null {
  if (isTextual(a) && isTextual(b)) {
    const content = a.content.trim()
    return content && content === b.content.trim() ? distance(a, b) * 0.1 : null
  }
  if (a.type === 'image' && b.type === 'image') return a.src && a.src === b.src ? distance(a, b) * 0.1 : null
  if (a.type === 'chart' && b.type === 'chart') {
    const data = (c: typeof a) => JSON.stringify([c.chartKind, c.data.map(d => [d.label, d.value])])
    return data(a) === data(b) ? 0 : null
  }
  if (a.type === 'table' && b.type === 'table') return JSON.stringify(a.cells) === JSON.stringify(b.cells) ? 0 : null
  if (a.type === 'shape' && b.type === 'shape') {
    if (a.shape !== b.shape && !(ROUND.has(a.shape) && ROUND.has(b.shape))) return null
    const cost = distance(a, b) + (a.shape === b.shape ? 0 : 0.5) + (a.backgroundColor === b.backgroundColor ? 0 : 0.25)
    return cost <= MAX_SHAPE_COST ? cost : null
  }
  // Vidéo, page web et carrousel repartiraient de zéro en route : ils entrent normalement.
  return null
}

/** Une forme simple passe d'une couleur et d'un arrondi à l'autre ; les autres rendus se fondent. */
function sameLook(a: BlockData, b: BlockData): boolean {
  if (isTextual(a) && isTextual(b)) {
    return a.fontFamily === b.fontFamily && (a.fontWeight ?? 'normal') === (b.fontWeight ?? 'normal')
      && (a.fontStyle ?? 'normal') === (b.fontStyle ?? 'normal')
      && JSON.stringify(a.effects?.gradient) === JSON.stringify(b.effects?.gradient)
  }
  if (a.type === 'shape' && b.type === 'shape') {
    const plain = (s: ShapeBlockData) => ROUND.has(s.shape) && !s.effects?.gradient
    if (plain(a) && plain(b)) return true
    return a.backgroundColor === b.backgroundColor && JSON.stringify([a.customShape, a.effects?.gradient]) === JSON.stringify([b.customShape, b.effects?.gradient])
  }
  return true
}

/** Le centre de `inner` est-il posé sur `outer` ? */
const holds = (outer: BlockData, inner: BlockData) => {
  const [x, y] = [inner.x + inner.width / 2, inner.y + inner.height / 2]
  return x > outer.x && x < outer.x + outer.width && y > outer.y && y < outer.y + outer.height
}

const mainTitle = (blocks: BlockData[], used: ReadonlySet<number>) =>
  blocks
    .filter((b): b is TitleBlockData => b.type === 'title' && !used.has(b.id) && !!b.content.trim())
    .sort((a, b) => fontSizeOf(b) - fontSizeOf(a))[0]

/** Associe chaque bloc à son équivalent sur l'autre diapositive, les plus proches d'abord. */
export function matchBlocks(from: Slide, to: Slide): MorphPair[] {
  const usedFrom = new Set<number>()
  const usedTo = new Set<number>()
  const pairs: MorphPair[] = []
  const link = (a: BlockData, b: BlockData, same: boolean) => {
    usedFrom.add(a.id)
    usedTo.add(b.id)
    pairs.push({ from: a.id, to: b.id, same })
  }
  const pairUp = (shapes: boolean, cost: (a: BlockData, b: BlockData) => number | null) => {
    from.blocks.filter(a => (a.type === 'shape') === shapes)
      .flatMap(a => to.blocks.flatMap(b => {
        const value = cost(a, b)
        return value === null ? [] : [{ a, b, value }]
      }))
      .sort((p, q) => p.value - q.value)
      .forEach(({ a, b }) => {
        if (!usedFrom.has(a.id) && !usedTo.has(b.id)) link(a, b, sameLook(a, b))
      })
  }
  pairUp(false, pairCost)
  // Une carte suit le texte qu'elle porte, même si une autre carte était plus proche.
  const [fromIds, toIds] = [from, to].map(s => new Map(s.blocks.map(b => [b.id, b])))
  const carried = pairs.map(p => [fromIds.get(p.from)!, toIds.get(p.to)!] as const)
  pairUp(true, (a, b) => {
    const cost = pairCost(a, b)
    return cost !== null && carried.some(([x, y]) => holds(a, x) && holds(b, y)) ? cost * 0.1 : cost
  })
  // Le titre d'une diapositive devient celui de la suivante, même si le texte change.
  const [a, b] = [mainTitle(from.blocks, usedFrom), mainTitle(to.blocks, usedTo)]
  if (a && b) link(a, b, false)
  return pairs
}

interface Anchor { x: number; y: number; width: number; height: number }

const textNode = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-text-content]')

/**
 * Point fixe d'un texte dans son bloc, à mi-hauteur des lignes et du côté `align`.
 * Les deux textes d'une paire doivent employer le même côté : c'est ce point
 * qu'on superpose.
 */
function textAnchor(el: HTMLElement, block: Textual, align: Textual['textAlign']): Anchor {
  const center = { x: block.width / 2, y: block.height / 2, width: 0, height: 0 }
  const node = textNode(el)
  // Tourné, le bloc pivote autour de son centre : les mesures à l'écran ne correspondent plus.
  if (!node || block.rotation || typeof document.createRange !== 'function') return center
  const range = document.createRange()
  range.selectNodeContents(node)
  if (typeof range.getBoundingClientRect !== 'function') return center
  const [box, text] = [el.getBoundingClientRect(), range.getBoundingClientRect()]
  if (!box.width || !text.width) return center
  const scale = box.width / block.width
  const [left, top] = [(text.left - box.left) / scale, (text.top - box.top) / scale]
  const [width, height] = [text.width / scale, text.height / scale]
  const x = align === 'left' ? left : align === 'right' ? left + width : left + width / 2
  return { x, y: top + height / 2, width, height }
}

export interface MorphOptions {
  outgoing: HTMLElement
  incoming: HTMLElement
  /** Fond d'arrivée, posé dans la couche sortante sous ses blocs. */
  backdrop: HTMLElement | null
  from: Slide
  to: Slide
  pairs: MorphPair[]
  duration: number
  ease: string
}

const blockNode = (layer: HTMLElement, id: number) => layer.querySelector<HTMLElement>(`[data-block-id="${id}"]`)

export function runMorph({ outgoing, incoming, backdrop, from, to, pairs, duration, ease }: MorphOptions): { timeline: gsap.core.Timeline; cleanup: () => void } {
  const timeline = gsap.timeline()
  const restore: (() => void)[] = []
  /** Anime un style écrit par React, puis lui rend sa valeur exacte. */
  const tweenStyle = (el: HTMLElement, start: gsap.TweenVars, end: gsap.TweenVars) => {
    const original = el.style.cssText
    restore.push(() => { el.style.cssText = original })
    timeline.fromTo(el, start, { ...end, duration, ease }, 0)
  }

  if (backdrop) timeline.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: duration * 0.8, ease: 'power1.inOut' }, 0)
  const particles = incoming.querySelector(':scope > canvas')
  if (particles) timeline.fromTo(particles, { opacity: 0 }, { opacity: 1, duration, ease: 'none', clearProps: 'opacity' }, 0)
  // Deux numéros superposés seraient illisibles : l'ancien cède la place tout de suite.
  const number = outgoing.querySelector('[data-slide-number]')
  if (number) timeline.set(number, { autoAlpha: 0 }, 0)

  /**
   * Fait passer un texte sortant au-dessus des blocs d'arrivée, le temps qu'il
   * s'efface : dans sa couche, une carte venue se poser dessus le cacherait d'un coup.
   */
  const lift = (el: HTMLElement) => {
    const copy = el.cloneNode(true) as HTMLElement
    copy.style.zIndex = '1000'
    incoming.appendChild(copy)
    restore.push(() => copy.remove())
    timeline.set(el, { autoAlpha: 0 }, 0)
    return copy
  }

  const byId = (slide: Slide) => new Map(slide.blocks.map(b => [b.id, b]))
  const [fromBlocks, toBlocks] = [byId(from), byId(to)]

  for (const pair of pairs) {
    const [a, b] = [fromBlocks.get(pair.from), toBlocks.get(pair.to)]
    let elA = blockNode(outgoing, pair.from)
    const elB = blockNode(incoming, pair.to)
    if (!a || !b || !elA || !elB) continue
    const [opacityA, opacityB] = [a.opacity ?? 1, b.opacity ?? 1]
    const [turnA, turnB] = [a.rotation ?? 0, b.rotation ?? 0]
    let same = pair.same

    if (isTextual(a) && isTextual(b)) {
      // Même texte : on superpose les centres, l'alignement a pu changer. Sinon, le
      // bord aligné, pour que deux titres de longueurs différentes ne glissent pas.
      const align = same || a.textAlign !== b.textAlign ? 'center' : b.textAlign
      const [pa, pb] = [textAnchor(elA, a, align), textAnchor(elB, b, align)]
      const ratio = fontSizeOf(a) / fontSizeOf(b)
      // Des retours à la ligne différents : agrandi, l'un ne recouvre plus l'autre.
      if (Math.abs(pa.width - pb.width * ratio) > pa.width * 0.04 + 2 || Math.abs(pa.height - pb.height * ratio) > pa.height * 0.3 + 2) same = false
      const dx = a.x + pa.x - b.x - pb.x
      const dy = a.y + pa.y - b.y - pb.y
      const origin = (p: Anchor) => `${p.x}px ${p.y}px`
      tweenStyle(elB,
        { x: dx, y: dy, scale: ratio, rotation: turnA, transformOrigin: origin(pb) },
        { x: 0, y: 0, scale: 1, rotation: turnB })
      gsap.set(elB, { zIndex: 1001 })
      if (same) timeline.fromTo(elB, { opacity: opacityA }, { opacity: opacityB, duration, ease }, 0)
      else {
        // L'un après l'autre : deux textes à demi effacés l'un sur l'autre ne se lisent pas.
        timeline.fromTo(elB, { opacity: 0 }, { opacity: opacityB, duration: duration * 0.45, ease: 'power1.out' }, duration * 0.45)
        elA = lift(elA)
        timeline.fromTo(elA,
          { x: 0, y: 0, scale: 1, rotation: turnA, transformOrigin: origin(pa) },
          { x: -dx, y: -dy, scale: 1 / ratio, rotation: turnB, duration, ease }, 0)
      }
      const [inkA, inkB] = [textNode(elA), textNode(elB)]
      if (same && inkA && inkB && !b.effects?.gradient) {
        const color = getComputedStyle(inkB).color
        tweenStyle(inkB, { color: getComputedStyle(inkA).color }, { color })
      }
    } else {
      const box = (p: BlockData, rotation: number) => ({ left: p.x, top: p.y, width: p.width, height: p.height, rotation })
      const resizes = b.type === 'shape' || b.type === 'image'
      if (resizes) {
        // Vraies dimensions plutôt qu'une échelle : arrondis et bordures ne se déforment pas.
        tweenStyle(elB, { ...box(a, turnA), opacity: same ? opacityA : 0 }, { ...box(b, turnB), opacity: opacityB })
        if (!same) timeline.fromTo(elA, box(a, turnA), { ...box(b, turnB), duration, ease }, 0)
      } else {
        tweenStyle(elB, {
          x: a.x + a.width / 2 - b.x - b.width / 2, y: a.y + a.height / 2 - b.y - b.height / 2,
          scaleX: a.width / b.width, scaleY: a.height / b.height, rotation: turnA, opacity: opacityA,
        }, { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: turnB, opacity: opacityB })
      }
      const [fillA, fillB] = [elA, elB].map(el => el.querySelector<HTMLElement>('[data-shape-fill]'))
      if (same && fillA && fillB && a.type === 'shape' && b.type === 'shape') {
        const look = (el: HTMLElement, s: ShapeBlockData) => ({
          backgroundColor: getComputedStyle(el).backgroundColor,
          ...(a.shape !== b.shape && { borderRadius: s.shape === 'circle' ? Math.min(s.width, s.height) / 2 : s.borderRadius ?? 4 }),
          ...(a.shape === 'rectangle' && b.shape === 'rectangle' && { borderRadius: s.borderRadius ?? 4 }),
        })
        tweenStyle(fillB, look(fillA, a), look(fillB, b))
      }
    }
    if (same) timeline.set(elA, { autoAlpha: 0 }, 0)
    else timeline.to(elA, { opacity: 0, duration: duration * 0.5, ease: 'power1.in' }, 0)
  }

  const matchedFrom = new Set(pairs.map(p => p.from))
  const matchedTo = new Set(pairs.map(p => p.to))
  for (const block of from.blocks) {
    const el = !matchedFrom.has(block.id) && blockNode(outgoing, block.id)
    if (el) timeline.to(isTextual(block) ? lift(el) : el, { opacity: 0, duration: duration * 0.4, ease: 'power1.out' }, 0)
  }
  for (const block of to.blocks) {
    // Un bloc qui a sa propre entrée la joue ; les autres apparaissent en fondu.
    if (matchedTo.has(block.id) || block.motion?.in || (block.animation && block.animation.type !== 'none')) continue
    const el = blockNode(incoming, block.id)
    if (el) {
      const start = duration * EARLY_ENTRANCE
      timeline.fromTo(el, { opacity: 0 }, { opacity: block.opacity ?? 1, duration: duration - start, ease: 'power1.out' }, start)
    }
  }
  return { timeline, cleanup: () => restore.forEach(fn => fn()) }
}
