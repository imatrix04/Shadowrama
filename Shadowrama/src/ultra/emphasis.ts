import gsap from 'gsap'
import type { BlockData, MotionSettings } from '../types'
import { getPreset, presetDuration, resolvePreset } from './presets'
import { toTweenVars } from './timeline'

/**
 * Mise en valeur d'un bloc déjà en place : pulsation, reflet, zoom lent…
 *
 * Elle a son propre élément (`frame`), distinct de celui des entrées et sorties :
 * les deux écrivent `transform` et se gêneraient sur un même nœud.
 */
export interface EmphasisTarget {
  frame: HTMLElement
  /** Rendu du bloc, sous ses effets visuels : une ombre ou un halo n'est pas rogné par le reflet. */
  content: HTMLElement
  block: BlockData
}

export interface RunningEmphasis {
  timeline: gsap.core.Timeline
  cleanup: () => void
}

const REST = { opacity: 1, rotation: 0 }

/** Les surfaces pleines reçoivent une bande claire ; un texte ou un contour, une bande légèrement translucide. */
function addShine({ content, block }: EmphasisTarget, timeline: gsap.core.Timeline, duration: number): () => void {
  const surface = (block.type === 'shape' && (block.shape === 'rectangle' || block.shape === 'circle'))
    || ((block.type === 'image' || block.type === 'video') && !(block.shapeMode === 'grid'))
  if (surface) {
    const window_ = document.createElement('span')
    const round = block.type === 'shape' && block.shape === 'circle'
    window_.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'
    window_.style.borderRadius = round ? '50%' : `${block.borderRadius ?? 0}px`
    const band = document.createElement('span')
    band.style.cssText = 'position:absolute;top:-20%;bottom:-20%;left:0;width:45%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)'
    window_.appendChild(band)
    const position = content.style.position
    content.style.position = 'relative'
    content.appendChild(window_)
    timeline.fromTo(band, { xPercent: -140, skewX: -18 }, { xPercent: 320, skewX: -18, duration, ease: 'power1.inOut' })
    return () => { window_.remove(); content.style.position = position }
  }
  const mask = 'linear-gradient(110deg, #000 42%, rgba(0, 0, 0, 0.6) 50%, #000 58%)'
  const state = { p: 100 }
  const draw = () => { content.style.maskPosition = `${state.p}% 0` }
  Object.assign(content.style, { maskImage: mask, maskSize: '300% 100%' })
  draw()
  timeline.fromTo(state, { p: 100 }, { p: 0, duration, ease: 'power1.inOut', onUpdate: draw })
  return () => { Object.assign(content.style, { maskImage: '', maskSize: '', maskPosition: '' }) }
}

/**
 * Lance la mise en valeur. `once` la joue une seule fois, en accéléré si elle est
 * longue : c'est l'aperçu de l'éditeur.
 */
export function runEmphasis(target: EmphasisTarget, settings: MotionSettings, delay: number, once = false): RunningEmphasis | null {
  const base = getPreset(settings.preset)
  if (!base || base.phase !== 'emphasis') return null
  const preset = resolvePreset(base, settings)
  const speed = settings.speed && settings.speed > 0 ? settings.speed : 1
  const slow = preset.kind === 'kenburns'
  const loops = !once && settings.loop !== false
  const timeline = gsap.timeline({
    delay, repeat: loops ? -1 : slow && once ? 1 : 0, yoyo: slow, repeatDelay: slow ? 0 : preset.pause ?? 0,
  })
  const duration = presetDuration(preset, speed)

  if (preset.kind === 'shine') return { timeline, cleanup: addShine(target, timeline, duration) }

  if (preset.kind === 'kenburns') {
    const media = target.content.querySelector<HTMLElement>('img, video')
    if (!media) return null
    // On resserre le cadrage au lieu d'agrandir l'élément : arrondis et découpes ne bougent pas.
    const state = { p: 0 }
    timeline.to(state, {
      p: 7 * Math.min(2, Math.max(0.25, settings.intensity ?? 1)), duration: once ? Math.min(2, duration) : duration, ease: 'sine.inOut',
      onUpdate: () => { media.style.setProperty('object-view-box', `inset(${state.p}%)`) },
    })
    return { timeline, cleanup: () => { media.style.removeProperty('object-view-box') } }
  }

  for (const step of preset.steps) {
    timeline.to(target.frame, { ...toTweenVars(step.to, REST), duration: step.duration / speed, ease: step.ease ?? 'sine.inOut' })
  }
  if (preset.steps.some(s => s.to.chroma !== undefined)) timeline.set(target.frame, { filter: 'none' })
  return { timeline, cleanup: () => { gsap.set(target.frame, { clearProps: 'transform,filter' }) } }
}

/**
 * Où en était la mise en valeur d'un bloc quand sa diapositive a changé. La couche
 * sortante est remontée pour la transition : sans ce relais, une image zoomée
 * reviendrait d'un coup à sa taille.
 */
const HANDOFF_TTL_MS = 500
const handoff = new Map<number, { at: number; preset: string; time: number }>()

export function leaveEmphasis(id: number, preset: string, timeline: gsap.core.Timeline): void {
  handoff.set(id, { at: performance.now(), preset, time: timeline.totalTime() })
}

export function resumeEmphasis(id: number | undefined, preset: string): number | undefined {
  const entry = id === undefined ? undefined : handoff.get(id)
  return entry && entry.preset === preset && performance.now() - entry.at < HANDOFF_TTL_MS ? entry.time : undefined
}
