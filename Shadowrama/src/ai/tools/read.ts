import { BLOCKS_CONFIG, getBlockProperties } from '../../blocks'
import { ICONS } from '../../blocks/iconArt'
import type { BlockData, ParticleSettings, Slide, SlideBackground } from '../../types'
import { LIVING_BACKGROUNDS } from '../../ultra/livingBackground'
import { PARTICLE_MOTIONS, PARTICLE_PRESETS, PARTICLE_SHAPES } from '../../ultra/particles'
import { MOTION_PRESETS, presetDuration } from '../../ultra/presets'
import { availableTransitions } from '../../ultra/slideTransitions'
import { DEFAULT_NUMBERING, NUMBERING_FORMATS, NUMBERING_POSITIONS } from '../../utils/numbering'
import { POLYGON_PRESETS } from '../../utils/shapePolygon'
import { DEFAULT_SLIDE_DURATION } from '../../utils/slideshow'
import {
  EFFECT_KEYS, FORBIDDEN_PROPERTY_TYPES, GEOMETRY_KEYS, MAX_POLYGON_POINTS, MEDIA_BLOCKS, MIN_POLYGON_POINTS,
  NUMBER_RANGES, SLIDE_HEIGHT, SLIDE_WIDTH, ok, slideIndex, slideRef,
} from './shared'
import type { ToolContext, ToolFamily } from './shared'

/** Réglages des particules sans la clé média de leur image. */
export function describeParticles(p: ParticleSettings): Omit<ParticleSettings, 'image'> {
  const out = { ...p }
  delete out.image
  return out
}

export function describeBackground(bg: SlideBackground | undefined): unknown {
  if (!bg) return { type: 'color', color: 'défaut du thème' }
  // Ce qui se pose par-dessus n'importe quel type de fond.
  const layers = {
    ...(bg.living && { living: bg.living }),
    ...(bg.particles?.enabled && { particles: describeParticles(bg.particles) }),
  }
  const overlay = bg.overlay && bg.overlay.opacity > 0 ? { overlay: bg.overlay } : {}
  if (bg.type === 'gradient' && bg.gradient) {
    return { type: 'gradient', ...bg.gradient, animated: !!bg.animated, ...overlay, ...layers }
  }
  if (bg.type === 'image') {
    return { type: 'image', media: bg.image ? 'rempli' : 'vide', fit: bg.imageFit ?? 'cover', ...overlay, ...layers }
  }
  return { type: 'color', color: bg.color, ...layers }
}

/** Bloc tel que le voit le modèle : jamais de clé média ni de données binaires. */
export function describeBlock(block: BlockData): Record<string, unknown> {
  const raw = block as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue
    if (key === 'src' || key === 'items') continue
    if (typeof value === 'string' && value.length > 1000) out[key] = `${value.slice(0, 1000)}…`
    else out[key] = value
  }
  if (block.type === 'carousel') {
    out.itemCount = (block as { items?: unknown[] }).items?.length ?? 0
  } else if (MEDIA_BLOCKS.has(block.type)) {
    out.media = (block as { src?: string }).src ? 'rempli' : 'vide'
  }
  if (MEDIA_BLOCKS.has(block.type)) out.note = "Fichier de l'utilisateur : posé uniquement avec set_block_media."
  return out
}

export function firstText(slide: Slide): string | undefined {
  const block = slide.blocks.find(b => b.type === 'title') ?? slide.blocks.find(b => b.type === 'text')
  const content = (block as { content?: string } | undefined)?.content
  return content ? content.replace(/\s+/g, ' ').slice(0, 80) : undefined
}

export function reference(ctx: ToolContext) {
  return {
    slide: { width: SLIDE_WIDTH, height: SLIDE_HEIGHT, unit: 'px', origin: 'coin supérieur gauche' },
    blocks: BLOCKS_CONFIG
      .filter(c => (!c.ultraOnly || ctx.ultra) && (!c.beta || ctx.features?.[c.beta]))
      .map(c => ({
        type: c.type,
        label: c.label,
        defaults: c.defaultProps,
        properties: getBlockProperties(c.type)
          .filter(p => !FORBIDDEN_PROPERTY_TYPES.has(p.type))
          .map(p => ({
            key: p.key, type: p.type,
            ...(p.type === 'icon' && { values: ICONS.map(i => i.id) }),
            ...(p.options && { values: p.options.map(o => o.value) }),
            ...(NUMBER_RANGES[p.key] && { range: NUMBER_RANGES[p.key] }),
          })),
      })),
    geometry: GEOMETRY_KEYS.map(k => ({ key: k, range: NUMBER_RANGES[k] })),
    motionPresets: MOTION_PRESETS
      .filter(p => ctx.ultra || p.tier === 'basic')
      .map(p => ({ id: p.id, label: p.label, phase: p.phase, family: p.family, seconds: Math.round(presetDuration(p) * 100) / 100,
        // Sans ce repère, le modèle pose un effet « lettre par lettre » sur une forme, où rien n'est découpé.
        ...(p.split && { onlyFor: ['text', 'title'] }),
        ...(p.only && { onlyFor: p.only }),
        ...(p.side && { side: p.side }),
      })),
    slideTransitions: availableTransitions(ctx.ultra).map(t => ({ id: t.id, label: t.label, seconds: t.duration, ...(t.hint && { note: t.hint }) })),
    numbering: {
      tool: 'set_numbering',
      formats: NUMBERING_FORMATS.map(f => ({ id: f.value, example: f.label })),
      positions: NUMBERING_POSITIONS,
      size: [10, 72],
    },
    customShape: {
      usage: 'props.customShape sur un bloc forme, image ou vidéo',
      points: `[x, y] entre 0 et 1, origine en haut à gauche, ${MIN_POLYGON_POINTS} à ${MAX_POLYGON_POINTS} points dans l'ordre du contour (sens horaire conseillé)`,
      presets: POLYGON_PRESETS.map(p => p.label),
    },
    ...(ctx.ultra && {
      effects: EFFECT_KEYS,
      particlePresets: PARTICLE_PRESETS.map(p => ({ id: p.id, label: p.label })),
      livingBackgrounds: LIVING_BACKGROUNDS.map(b => ({ id: b.id, label: b.label, note: b.hint })),
      particleShapes: PARTICLE_SHAPES.map(s => s.value),
      particleMotions: PARTICLE_MOTIONS.map(m => m.value),
    }),
    ultraDesign: ctx.ultra,
    unavailable: ctx.ultra ? [] : ['dégradés et images de fond', "particules d'arrière-plan", 'fonds vivants', 'effets visuels des blocs', 'bloc page web', 'mouvements et transitions avancés'],
  }
}

/** Lecture du projet : aucun de ces outils ne modifie les diapositives. */
export const readTools: ToolFamily = {
  defs: [
    {
      name: 'get_reference',
      description:
        "Renvoie la référence de ce qui est possible : types de blocs et leurs propriétés, mouvements, "
        + 'transitions, taille de la diapositive. À appeler avant de créer ou modifier du contenu.',
      input_schema: { type: 'object', properties: {} },
    },
    {
      name: 'get_project',
      description: "Vue d'ensemble du diaporama : une ligne par diapositive (numéro, nombre de blocs, fond, titre).",
      input_schema: { type: 'object', properties: {} },
    },
    {
      name: 'get_slide',
      description: "Contenu détaillé d'une diapositive : fond, transition et tous les blocs avec leurs propriétés et leurs id.",
      input_schema: { type: 'object', properties: { slide: slideRef }, required: ['slide'] },
    },
  ],
  handlers: {
    get_reference(slides, _input, ctx) {
      return ok(slides, reference(ctx))
    },

    get_project(slides, _input, ctx) {
      return ok(slides, {
        slideCount: slides.length,
        numbering: ctx.numbering ?? DEFAULT_NUMBERING,
        slides: slides.map((s, i) => ({
          slide: i + 1, blocks: s.blocks.length, title: firstText(s),
          background: describeBackground(s.background), transition: s.transition?.preset,
          theme: s.theme?.id, composition: s.composition,
        })),
      })
    },

    get_slide(slides, input) {
      const i = slideIndex(slides, input.slide)
      const s = slides[i]
      return ok(slides, {
        slide: i + 1,
        theme: s.theme, composition: s.composition,
        background: describeBackground(s.background),
        transition: s.transition,
        duration: s.duration ?? `${DEFAULT_SLIDE_DURATION} (défaut)`,
        blocks: s.blocks.map(describeBlock),
      })
    },
  },
}
