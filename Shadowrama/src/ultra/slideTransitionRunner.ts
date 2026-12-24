import gsap from 'gsap'
import type { SlideKeyframe, SlideTransition } from '../types'
import { runMorph } from './morph'
import type { MorphOptions } from './morph'
import { transitionDuration } from './slideTransitions'

/** État neutre : la diapositive occupe sa place, pleinement visible. */
const NEUTRAL: Required<SlideKeyframe> = {
  opacity: 1,
  xPercent: 0,
  yPercent: 0,
  scale: 1,
  rotateY: 0,
  rotateZ: 0,
  blur: 0,
}

function toVars(frame: SlideKeyframe): gsap.TweenVars {
  const merged = { ...NEUTRAL, ...frame }
  return {
    opacity: merged.opacity,
    xPercent: merged.xPercent,
    yPercent: merged.yPercent,
    scale: merged.scale,
    rotationY: merged.rotateY,
    rotation: merged.rotateZ,
    filter: merged.blur > 0 ? `blur(${merged.blur}px)` : 'blur(0px)',
  }
}

interface Options {
  /** Conteneur des deux couches : reçoit les éléments ajoutés le temps de la transition. */
  stage: HTMLElement
  outgoing: HTMLElement
  incoming: HTMLElement
  transition: SlideTransition
  speed?: number
  /** Couleurs du volet : celle qui recouvre, puis celle qui la précède. */
  colors?: [string, string]
  /** Requis par le morphing seulement. */
  morph?: Pick<MorphOptions, 'from' | 'to' | 'pairs' | 'backdrop'>
}

export interface RunningTransition {
  /** Amène la transition à son terme et retire tout ce qu'elle a ajouté. */
  finish: () => void
}

const DEFAULT_COLORS: [string, string] = ['#6c8cff', '#3fd0ff']

/** Carreaux de la mosaïque, pour une scène de 960 × 540. */
const TILE = 60
const COLUMNS = 16
const ROWS = 9
/** Temps que met un carreau à s'ouvrir, en part de la transition. */
const TILE_SPAN = 0.35

/** Tracé des carreaux ouverts à l'avancement `p` (0 à 1). Ordre dispersé mais toujours le même. */
export function mosaicPath(p: number): string {
  let path = ''
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLUMNS; col++) {
      const start = (((row * COLUMNS + col) * 89) % (ROWS * COLUMNS)) / (ROWS * COLUMNS) * (1 - TILE_SPAN)
      const open = Math.min(1, Math.max(0, (p - start) / TILE_SPAN))
      if (open <= 0) continue
      // Un demi-pixel de recouvrement évite un quadrillage visible entre carreaux ouverts.
      const half = (TILE / 2) * open + 0.5
      const [x, y] = [(col + 0.5) * TILE, (row + 0.5) * TILE]
      path += `M${x - half} ${y - half}h${half * 2}v${half * 2}h${-half * 2}Z`
    }
  }
  return path || 'M0 0Z'
}

/** Calque posé au-dessus des deux diapositives, à leurs dimensions. */
function overlay(stage: HTMLElement): HTMLElement {
  const frame = document.createElement('div')
  frame.style.cssText = 'position:absolute;inset:0;overflow:hidden;border-radius:8px;z-index:3;pointer-events:none'
  return stage.appendChild(frame)
}

/** Copie figée d'une couche. Le contenu d'un canvas ne suit pas `cloneNode` : on le recopie. */
function mirror(layer: HTMLElement): { copy: HTMLElement; sync: () => void } {
  const copy = layer.cloneNode(true) as HTMLElement
  const [sources, targets] = [layer, copy].map(el => [...el.querySelectorAll('canvas')])
  const sync = () => sources.forEach((source, i) => {
    const target = targets[i]
    if (!source.width || !source.height) return
    if (target.width !== source.width) target.width = source.width
    if (target.height !== source.height) target.height = source.height
    const ctx = target.getContext('2d')
    ctx?.clearRect(0, 0, target.width, target.height)
    ctx?.drawImage(source, 0, 0)
  })
  return { copy, sync }
}

/**
 * Joue une transition entre deux couches de diapositive.
 *
 * Cas courant : les deux trajectoires démarrent ensemble ; la sortante quitte
 * l'état neutre vers `from`, l'entrante le rejoint depuis `to`. Leur croisement
 * fait la transition. Les autres mécaniques sont désignées par `kind`.
 *
 * À la fin, la couche entrante doit avoir un style vierge : elle devient la
 * diapositive courante et ne doit garder aucune transformation résiduelle.
 */
export function runSlideTransition({ stage, outgoing, incoming, transition, speed = 1, colors, morph }: Options): RunningTransition {
  const duration = transitionDuration(transition, speed)
  const ease = transition.ease ?? 'power2.inOut'
  let timeline = gsap.timeline()
  let cleanup = () => {}

  switch (transition.kind) {
    case 'morph':
      if (morph) ({ timeline, cleanup } = runMorph({ outgoing, incoming, ...morph, duration, ease }))
      break

    case 'iris': {
      const diameter = 2 * 0.72 * Math.hypot(960, 540) / Math.SQRT2
      const frame = overlay(stage)
      const ring = document.createElement('div')
      // Sur deux fonds identiques, l'ouverture ne se verrait pas sans ce liseré.
      ring.style.cssText = 'position:absolute;left:50%;top:50%;box-sizing:border-box;border-radius:50%;transform:translate(-50%,-50%)'
      ring.style.border = `4px solid ${(colors ?? DEFAULT_COLORS)[0]}`
      frame.appendChild(ring)
      cleanup = () => frame.remove()
      timeline.fromTo(ring, { width: 0, height: 0 }, { width: diameter, height: diameter, duration, ease }, 0)
      timeline.fromTo(incoming,
        { clipPath: 'circle(0% at 50% 50%)' },
        // 72 % : le cercle atteint alors les coins d'une diapositive 16:9.
        { clipPath: 'circle(72% at 50% 50%)', duration, ease, clearProps: 'clipPath' }, 0)
      timeline.to(outgoing, { scale: 1.08, duration, ease }, 0)
      break
    }

    case 'curtain': {
      const { copy, sync } = mirror(outgoing)
      sync()
      stage.appendChild(copy)
      cleanup = () => copy.remove()
      gsap.set(outgoing, { zIndex: 2, clipPath: 'inset(0 50% 0 0)' })
      gsap.set(copy, { zIndex: 2, clipPath: 'inset(0 0 0 50%)' })
      timeline.to(outgoing, { xPercent: -51, duration, ease, onUpdate: sync }, 0)
      timeline.to(copy, { xPercent: 51, duration, ease }, 0)
      timeline.fromTo(incoming, { scale: 0.92 }, { scale: 1, duration, ease, clearProps: 'transform' }, 0)
      break
    }

    case 'mosaic': {
      const state = { p: 0 }
      const draw = () => { incoming.style.clipPath = `path('${mosaicPath(state.p)}')` }
      draw()
      cleanup = () => { incoming.style.clipPath = '' }
      timeline.to(state, { p: 1, duration, ease, onUpdate: draw }, 0)
      break
    }

    case 'cube': {
      // L'axe passe derrière la diapositive, à une demi-largeur : les deux couches
      // sont alors deux faces voisines d'un même cube.
      const transformOrigin = '50% 50% -480px'
      timeline.fromTo(outgoing, { rotationY: 0, transformOrigin }, { rotationY: -90, duration, ease }, 0)
      timeline.fromTo(incoming, { rotationY: 90, transformOrigin }, { rotationY: 0, duration, ease, clearProps: 'transform,transformOrigin' }, 0)
      // De l'ombre sur la face qui se détourne donne le relief.
      timeline.fromTo(outgoing, { filter: 'brightness(1)' }, { filter: 'brightness(0.35)', duration, ease }, 0)
      timeline.fromTo(incoming, { filter: 'brightness(0.35)' }, { filter: 'brightness(1)', duration, ease, clearProps: 'filter' }, 0)
      break
    }

    case 'panel': {
      const frame = overlay(stage)
      const [main, lead] = colors ?? DEFAULT_COLORS
      const [leading, covering] = [lead, main].map(color => {
        const panel = document.createElement('div')
        panel.style.cssText = 'position:absolute;top:0;bottom:0;left:-15%;width:130%'
        panel.style.background = color
        frame.appendChild(panel)
        return panel
      })
      cleanup = () => frame.remove()
      const half = duration * 0.44
      const lag = duration * 0.12
      for (const [panel, delay] of [[leading, 0], [covering, lag]] as const) {
        timeline.fromTo(panel, { xPercent: -115, skewX: -10 }, { xPercent: 0, skewX: 0, duration: half, ease: 'power3.in' }, delay)
      }
      // La diapositive change pendant que tout est recouvert.
      timeline.fromTo(incoming, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.001, clearProps: 'opacity,visibility' }, half + lag)
      timeline.set(leading, { autoAlpha: 0 }, half + lag)
      timeline.to(covering, { xPercent: 115, skewX: -10, duration: half, ease: 'power3.out' }, half + lag)
      break
    }

    default:
      timeline.fromTo(outgoing, toVars({}), { ...toVars(transition.from), duration, ease }, 0)
      timeline.fromTo(incoming, toVars(transition.to), { ...toVars({}), duration, ease, clearProps: 'transform,filter,opacity' }, 0)
  }

  return {
    finish: () => {
      // Un minuteur peut couper la transition une image trop tôt : on la mène au
      // bout pour que l'entrante soit exactement à sa place.
      timeline.progress(1).kill()
      cleanup()
    },
  }
}
