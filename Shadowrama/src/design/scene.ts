import type { DesignLevel } from '../ai/designLevel'
import type { MotionSettings, ParticleSettings, Slide, SlideBackground } from '../types'
import { PARTICLE_PRESETS, mergeParticles } from '../ultra/particles'
import { getPreset } from '../ultra/presets'
import { measureText } from './textMetrics'
import type { Theme } from './themes'

/** Conditions de mise en scène d'une diapositive. */
export interface Stage {
  theme: Theme
  level: DesignLevel
  ultra: boolean
  /** Position dans le diaporama, à partir de 0 : fait tourner mouvements et angles. */
  index: number
  /** Moment fort (ouverture, chiffre clé, conclusion) : fond et transition plus marqués. */
  strong: boolean
}

/** Les effets du mode Ultra Design sont-ils à la fois possibles et voulus ? */
export const rich = (stage: Pick<Stage, 'ultra' | 'level'>) => stage.ultra && stage.level !== 'sobre'

function particlesFor({ theme, level, strong }: Stage): ParticleSettings | undefined {
  if (!strong && level !== 'spectaculaire') return undefined
  const preset = PARTICLE_PRESETS.find(p => p.id === theme.particles.preset)
  const base = mergeParticles({ ...preset?.settings, ...theme.particles.tweak })
  const { accent, accent2, text } = theme.colors
  const settings: ParticleSettings = {
    ...base,
    colors: theme.dark ? [accent, accent2, text] : [accent, accent2],
    // La fusion lumineuse et le halo délavent les couleurs sur un fond clair.
    ...(!theme.dark && { additive: false, glow: 0 }),
  }
  // Derrière un contenu à lire, l'ambiance reste une trace.
  const quiet = strong ? (level === 'spectaculaire' ? 1 : 0.6) : 0.4
  return {
    ...settings,
    count: Math.round(settings.count * quiet),
    opacity: Math.round(settings.opacity * (strong ? 1 : 0.55) * 100) / 100,
  }
}

/** Fond d'une diapositive, avec une image de l'utilisateur en option (sous un voile). */
export function sceneBackground(stage: Stage, image?: string): SlideBackground {
  const { bg, bgEnd } = stage.theme.colors
  if (image && stage.ultra) {
    return { type: 'image', color: bg, image, imageFit: 'cover', overlay: { color: bg, opacity: 0.7 } }
  }
  if (!rich(stage)) return { type: 'color', color: bg }
  const particles = particlesFor(stage)
  return {
    type: 'gradient',
    // Fond de repli : la même charte reste lisible si le mode Ultra est coupé.
    color: bg,
    gradient: { from: bg, to: bgEnd, angle: 135 + (stage.index % 4) * 30 },
    animated: stage.strong && stage.level === 'spectaculaire',
    ...(particles && { particles }),
  }
}

export function sceneTransition(stage: Stage): Slide['transition'] {
  if (stage.index === 0) return undefined
  if (stage.level === 'sobre') return { preset: 'fade' }
  if (!stage.ultra) return { preset: stage.strong ? 'zoom' : 'slide' }
  if (stage.strong) return { preset: stage.theme.transitions.strong }
  // Titres et cartes sont à des places voisines d'un modèle à l'autre : ils se transforment.
  return { preset: stage.level === 'spectaculaire' ? 'morph' : stage.theme.transitions.main }
}

/** Rôle d'un bloc dans la mise en scène. */
export type Role = 'decor' | 'title' | 'item' | 'hero'

const BASIC_MOTIONS: Record<Role, string[]> = {
  decor: ['fade'],
  title: ['slide-left', 'zoom-in', 'slide-up'],
  item: ['slide-up', 'fade'],
  hero: ['zoom-in'],
}

/** Texte animé, pour décider s'il peut être découpé en lettres ou en mots. */
export interface AnimatedText { content: string; fontSize: number; width: number; fontFamily?: string; bold?: boolean }

export function sceneMotion(role: Role, stage: Stage, delay: number, text?: AnimatedText): MotionSettings {
  const { theme, level, ultra, index } = stage
  const settings = (preset: string): MotionSettings => ({ preset, ...(delay > 0 && { delay: Math.round(delay * 100) / 100 }) })
  if (level === 'sobre') return settings('fade')
  const pool = !ultra ? BASIC_MOTIONS[role] : role === 'decor' ? ['fade-scale'] : theme.motions[role]
  const id = pool[index % pool.length]
  const split = getPreset(id)?.split
  if (split) {
    const lines = text ? measureText(text.content, text.fontSize, text.width, text).lines : 0
    // Lettre par lettre, un texte de plusieurs lignes se couperait au milieu des mots ;
    // mot par mot, un texte long ferait attendre.
    const fits = text && (split === 'chars' ? lines === 1 && text.content.length <= 30 : text.content.length <= 90)
    if (!fits) return settings('fade-up')
  }
  return settings(id)
}
