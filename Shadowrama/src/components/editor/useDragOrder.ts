import { useEffect, useRef, useState } from 'react'

interface Slot { top: number; bottom: number }

/** Place visée par l'élément `from` décalé de `dy` : il prend celle d'un voisin dès que son bord en passe le milieu. */
export function dropIndex(slots: Slot[], from: number, dy: number): number {
  const top = slots[from].top + dy
  const bottom = slots[from].bottom + dy
  let to = from
  while (to < slots.length - 1 && bottom > (slots[to + 1].top + slots[to + 1].bottom) / 2) to++
  while (to > 0 && top < (slots[to - 1].top + slots[to - 1].bottom) / 2) to--
  return to
}

interface Drag { from: number; to: number; dy: number; step: number; settling: boolean }

const SETTLE_MS = 160
/** Distance au bord du panneau à partir de laquelle il défile. */
const EDGE = 40

/**
 * Réordonne une liste verticale à la souris ou au doigt : l'élément saisi suit le
 * pointeur, les autres glissent pour lui faire place, puis il se pose.
 */
export function useDragOrder(onMove: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const commit = useRef(onMove)
  useEffect(() => { commit.current = onMove })
  const stop = useRef<() => void>(() => {})
  useEffect(() => () => stop.current(), [])

  const start = (e: React.PointerEvent, from: number) => {
    const el = list.current
    if (!el || drag || e.button !== 0) return
    e.preventDefault()
    const slots = [...el.children].map(c => c.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom }))
    if (slots.length < 2) return
    const gap = slots[1].top - slots[0].bottom
    const step = slots[from].bottom - slots[from].top + gap
    let scroller = el.parentElement
    while (scroller && scroller.scrollHeight <= scroller.clientHeight) scroller = scroller.parentElement
    const origin = e.clientY + (scroller?.scrollTop ?? 0)
    let to = from
    let timer: ReturnType<typeof setTimeout> | undefined

    const move = (m: PointerEvent) => {
      if (scroller) {
        const box = scroller.getBoundingClientRect()
        if (m.clientY > box.bottom - EDGE) scroller.scrollTop += 10
        else if (m.clientY < box.top + EDGE) scroller.scrollTop -= 10
      }
      // Bornée à la liste : la carte ne s'envole pas ailleurs.
      const dy = Math.min(slots[slots.length - 1].bottom - slots[from].bottom,
        Math.max(slots[0].top - slots[from].top, m.clientY + (scroller?.scrollTop ?? 0) - origin))
      to = dropIndex(slots, from, dy)
      setDrag({ from, to, dy, step, settling: false })
    }
    const end = (m: PointerEvent) => {
      release()
      if (m.type === 'pointercancel') to = from
      const dy = to > from ? slots[to].bottom - slots[from].bottom : slots[to].top - slots[from].top
      setDrag({ from, to, dy, step, settling: true })
      timer = setTimeout(() => {
        setDrag(null)
        if (to !== from) commit.current(from, to)
      }, SETTLE_MS)
    }
    const release = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    stop.current = () => { release(); clearTimeout(timer) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    setDrag({ from, to, dy: 0, step, settling: false })
  }

  const styleOf = (index: number): React.CSSProperties | undefined => {
    if (!drag) return undefined
    const slide = `transform ${SETTLE_MS}ms var(--ease-out)`
    if (index === drag.from) {
      return { transform: `translateY(${drag.dy}px)`, transition: drag.settling ? slide : 'none', position: 'relative', zIndex: 1 }
    }
    const shift = index > drag.from && index <= drag.to ? -drag.step : index < drag.from && index >= drag.to ? drag.step : 0
    return { transform: `translateY(${shift}px)`, transition: slide }
  }

  return { list, start, styleOf, dragged: drag?.from ?? null, target: drag?.to ?? null }
}
