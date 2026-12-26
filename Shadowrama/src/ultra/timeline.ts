import gsap from 'gsap'
import type { Keyframe, MotionPreset, MotionSettings } from '../types'
import { getPreset, resolvePreset } from './presets'

/** État de repos du bloc, à ne jamais écraser (voir useBlockAnimation). */
export interface RestState {
  opacity: number
  rotation: number
}

/**
 * Traduit un keyframe en variables GSAP.
 *
 * `rotate` s'ajoute à la rotation propre du bloc, et `blur` passe par un filtre.
 * Le filtre est écrit sur l'élément de mouvement, jamais sur la couche d'effets :
 * sans cette séparation, une animation de flou effacerait les ombres et filtres
 * réglés sur le bloc (voir EffectLayer).
 */
export function toTweenVars(frame: Keyframe, rest: RestState): gsap.TweenVars {
  const vars: gsap.TweenVars = {}
  if (frame.opacity !== undefined) vars.opacity = frame.opacity * rest.opacity
  if (frame.x !== undefined) vars.x = frame.x
  if (frame.y !== undefined) vars.y = frame.y
  if (frame.scale !== undefined) vars.scale = frame.scale
  if (frame.skewX !== undefined) vars.skewX = frame.skewX
  if (frame.skewY !== undefined) vars.skewY = frame.skewY
  vars.rotation = rest.rotation + (frame.rotate ?? 0)
  if (frame.xPercent !== undefined) vars.xPercent = frame.xPercent
  if (frame.yPercent !== undefined) vars.yPercent = frame.yPercent
  if (frame.rotateX !== undefined) vars.rotationX = frame.rotateX
  if (frame.rotateY !== undefined) vars.rotationY = frame.rotateY
  if (frame.rotateX !== undefined || frame.rotateY !== undefined) vars.transformPerspective = 900
  if (frame.inset) {
    // Un polygone plutôt que `inset()` : le navigateur abrège ce dernier quand les
    // quatre valeurs sont égales, et GSAP ne saurait plus passer de l'un à l'autre.
    const [t, r, b, l] = frame.inset
    vars.clipPath = `polygon(${l}% ${t}%, ${100 - r}% ${t}%, ${100 - r}% ${100 - b}%, ${l}% ${100 - b}%)`
  }
  if (frame.chroma !== undefined) {
    vars.filter = `drop-shadow(${frame.chroma}px 0px 0px rgba(255, 45, 111, 0.8)) drop-shadow(${-frame.chroma}px 0px 0px rgba(31, 224, 255, 0.8))`
  }
  if (frame.blur !== undefined) {
    vars.filter = frame.blur > 0 ? `blur(${frame.blur}px)` : 'blur(0px)'
  }
  return vars
}

const CHAR_CLASS = 'ultra-split-char'

/**
 * Découpe le texte d'un élément en fragments animables.
 *
 * Renvoie les fragments, et une fonction pour restaurer le texte d'origine :
 * l'élément peut être `contentEditable`, il ne doit pas rester farci de `<span>`
 * après l'aperçu.
 */
export function splitText(el: HTMLElement, mode: 'chars' | 'words'): {
  fragments: HTMLElement[]
  restore: () => void
} {
  const original = el.innerHTML
  const text = el.innerText

  const pieces = text.split(/(\s+)/)

  el.textContent = ''
  const fragments: HTMLElement[] = []
  const addFragment = (parent: HTMLElement, content: string) => {
    const span = document.createElement('span')
    span.className = CHAR_CLASS
    span.textContent = content
    span.style.display = 'inline-block'
    span.style.willChange = 'transform, opacity'
    parent.appendChild(span)
    fragments.push(span)
  }

  for (const piece of pieces) {
    // Les espaces restent du texte brut : les envelopper casserait le retour
    // à la ligne automatique.
    if (/^\s+$/.test(piece)) {
      el.appendChild(document.createTextNode(piece))
      continue
    }
    if (!piece) continue
    if (mode === 'words') {
      addFragment(el, piece)
      continue
    }
    // Les lettres d'un mot restent groupées : sinon le retour à la ligne le couperait
    // en deux, et le texte sauterait en reprenant sa forme à la fin.
    const word = document.createElement('span')
    word.style.display = 'inline-block'
    el.appendChild(word)
    for (const char of Array.from(piece)) addFragment(word, char)
  }

  return {
    fragments,
    restore: () => { el.innerHTML = original },
  }
}

/** Point fixe du mouvement. Un bloc déjà tourné garde le sien, sinon il changerait de place. */
const originVars = (preset: MotionPreset, rest: RestState): gsap.TweenVars =>
  preset.origin && !rest.rotation ? { transformOrigin: `${preset.origin[0]}% ${preset.origin[1]}%` } : {}

export interface BuildOptions {
  settings: MotionSettings
  rest: RestState
  /** Élément portant le texte, si le preset découpe. */
  textElement?: HTMLElement | null
  preset?: MotionPreset
}

export interface BuiltTimeline {
  timeline: gsap.core.Timeline
  /** À appeler à la fin ou à l'annulation : restaure le texte découpé. */
  cleanup: () => void
}

/**
 * Construit une timeline GSAP à partir d'un preset.
 *
 * Les étapes s'enchaînent dans l'ordre ; un preset découpé anime ses fragments
 * en cascade plutôt que l'élément entier.
 */
export function buildTimeline(target: HTMLElement, options: BuildOptions): BuiltTimeline | null {
  const base: MotionPreset | undefined = options.preset ?? getPreset(options.settings.preset)
  if (!base) return null
  const preset = resolvePreset(base, options.settings)

  const speed = options.settings.speed && options.settings.speed > 0 ? options.settings.speed : 1

  let cleanup = () => {}
  let animated: HTMLElement | HTMLElement[] = target
  let stagger = 0

  if (preset.split && options.textElement) {
    const split = splitText(options.textElement, preset.split)
    if (split.fragments.length > 0) {
      animated = split.fragments
      cleanup = split.restore
      // Un texte long ne doit pas s'étirer indéfiniment : on resserre la cascade
      // au-delà d'une trentaine de fragments.
      const requested = options.settings.stagger ?? (preset.split === 'chars' ? 0.035 : 0.09)
      stagger = split.fragments.length > 30 ? requested * 0.5 : requested
    }
  }

  // Appliqué immédiatement, HORS de la timeline : sinon ce .set() hériterait
  // du délai de la timeline et le bloc resterait visible (à son état de repos)
  // pendant tout le délai, au lieu d'être caché dès le montage.
  gsap.set(animated, { ...toTweenVars(preset.from, options.rest), ...originVars(preset, options.rest) })

  const timeline = gsap.timeline({ delay: options.settings.delay ?? 0 })

  for (const step of preset.steps) {
    timeline.to(animated, {
      ...toTweenVars(step.to, options.rest),
      duration: step.duration / speed,
      ease: step.ease ?? 'power2.out',
      ...(stagger ? { stagger } : {}),
    })
  }

  // En place, plus rien ne doit rogner une ombre, ni décaler le pivot du mouvement suivant.
  if (preset.phase === 'in' && !Array.isArray(animated)) {
    const frames = [preset.from, ...preset.steps.map(s => s.to)]
    if (frames.some(f => f.inset)) timeline.set(target, { clipPath: 'none' })
    if (frames.some(f => f.chroma !== undefined)) timeline.set(target, { filter: 'none' })
    if (preset.origin) timeline.set(target, { transformOrigin: '50% 50%' })
  }

  return { timeline, cleanup }
}

/** Remet un élément animé dans son état de repos, sans transition. */
export function gsapReset(el: HTMLElement, opacity: number) {
  gsap.set(el, { clearProps: 'transform,transformOrigin,filter,clipPath', opacity })
}

export function exitRestVars(base: MotionPreset, rest: RestState, settings: MotionSettings): gsap.TweenVars {
  const preset = resolvePreset(base, settings)
  let merged: Keyframe = {}
  for (const step of preset.steps) merged = { ...merged, ...step.to }
  return { ...toTweenVars(merged, rest), ...originVars(preset, rest) }
}