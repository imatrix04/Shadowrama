import type { CSSProperties } from 'react'
import type { Keyframe, MotionPreset, SlideTransition } from '../types'

type ResolvedKeyframe = Required<Pick<Keyframe, 'opacity' | 'x' | 'y' | 'scale' | 'rotate' | 'skewX' | 'skewY' | 'blur'>> & Keyframe

const REST: ResolvedKeyframe = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, skewX: 0, skewY: 0, blur: 0 }

function resolve(base: ResolvedKeyframe, patch: Keyframe): ResolvedKeyframe {
  return { ...base, ...patch }
}

// Les déplacements et flous réels (parfois ±160px) sont bien trop grands pour
// une puce de 16×11px : on les réduit à une échelle qui reste lisible dans
// la mini-scène, sans toucher aux valeurs utilisées par la vraie animation.
const shrinkOffset = (v: number) => `${Math.max(-14, Math.min(14, v / 8))}px`
const shrinkBlur = (v: number) => `${Math.min(4, v / 6)}px`

/** 3D et masque : absents, la puce garde les valeurs neutres de sa feuille de style. */
function extra(index: 0 | 1, f: Keyframe): Record<string, string> {
  return {
    ...(f.rotateX !== undefined && { [`--demo-rx${index}`]: `${f.rotateX * 0.8}deg` }),
    ...(f.rotateY !== undefined && { [`--demo-ry${index}`]: `${f.rotateY * 0.8}deg` }),
    ...(f.inset && { [`--demo-c${index}`]: `inset(${f.inset.map(v => `${v}%`).join(' ')})` }),
  }
}

/**
 * Style à poser sur le conteneur du preset : des variables CSS custom que la
 * puce (`.motionChip`) consomme dans sa `@keyframes`. Une seule animation
 * générique sert pour tous les presets — seules ces variables changent.
 */
export function previewStyle(preset: MotionPreset): CSSProperties {
  const from = resolve(REST, preset.from)
  // `from` d'une sortie est vide (le bloc part de son état de repos) : le
  // pli initial est donc REST, et les étapes mènent vers l'état caché.
  // Une mise en valeur finit où elle commence : on montre son état le plus marqué.
  const steps = preset.phase === 'emphasis' ? preset.steps.slice(0, 1) : preset.steps
  const to = steps.reduce((state, step) => resolve(state, step.to), from)
  // Un déplacement relatif à la taille du bloc se traduit à l'échelle de la puce.
  const percent = (v = 0) => v * 0.6

  return {
    ...extra(0, from),
    ...extra(1, to),
    '--demo-o0': from.opacity,
    '--demo-x0': shrinkOffset(from.x + percent(from.xPercent)),
    '--demo-y0': shrinkOffset(from.y + percent(from.yPercent)),
    '--demo-s0': from.scale,
    '--demo-r0': `${from.rotate}deg`,
    '--demo-kx0': `${from.skewX}deg`,
    '--demo-ky0': `${from.skewY}deg`,
    '--demo-b0': shrinkBlur(from.blur),
    '--demo-o1': to.opacity,
    '--demo-x1': shrinkOffset(to.x + percent(to.xPercent)),
    '--demo-y1': shrinkOffset(to.y + percent(to.yPercent)),
    '--demo-s1': to.scale,
    '--demo-r1': `${to.rotate}deg`,
    '--demo-kx1': `${to.skewX}deg`,
    '--demo-ky1': `${to.skewY}deg`,
    '--demo-b1': shrinkBlur(to.blur),
  } as CSSProperties
}
/**
 * Même mini-scène pour une transition de diapositive : la puce joue l'arrivée
 * de la diapositive entrante, de son état de départ (`to`) vers le repos.
 * Les rotations 3D n'existent pas dans la mini-scène : un léger biais les évoque.
 */
export function transitionPreviewStyle(transition: SlideTransition): CSSProperties {
  const t = transition.to
  return {
    '--demo-o0': t.opacity ?? 1,
    '--demo-x0': shrinkOffset((t.xPercent ?? 0) * 1.1),
    '--demo-y0': shrinkOffset((t.yPercent ?? 0) * 1.1),
    '--demo-s0': Math.min(1.6, Math.max(0.4, t.scale ?? 1)),
    '--demo-r0': `${t.rotateZ ?? 0}deg`,
    '--demo-kx0': `${(t.rotateY ?? 0) * 0.3}deg`,
    '--demo-ky0': '0deg',
    '--demo-b0': shrinkBlur(t.blur ?? 0),
    '--demo-o1': 1,
    '--demo-x1': '0px',
    '--demo-y1': '0px',
    '--demo-s1': 1,
    '--demo-r1': '0deg',
    '--demo-kx1': '0deg',
    '--demo-ky1': '0deg',
    '--demo-b1': '0px',
  } as CSSProperties
}
