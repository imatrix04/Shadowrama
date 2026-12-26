import type { BlockData, BlockEffects, MotionPhase, MotionSettings } from '../../types'
import { getPreset, hasIntensity, isMotionSide } from '../../ultra/presets'
import {
  BLEND_MODES, EFFECT_KEYS, asColor, asNumber, asObject, fail,
  findBlock, ok, replaceSlide, slideIndex, slideRef,
} from './shared'
import type { Input, ToolContext, ToolFamily } from './shared'

const EFFECT_SCHEMA = {
  shadow: {
    type: ['object', 'null'],
    description: 'Ombre portée. x, y : -100 à 100 ; blur : 0 à 120 ; color.',
    properties: { x: { type: 'number' }, y: { type: 'number' }, blur: { type: 'number' }, color: { type: 'string' } },
  },
  glow: {
    type: ['object', 'null'],
    description: 'Halo lumineux. blur : 0 à 80 ; color.',
    properties: { blur: { type: 'number' }, color: { type: 'string' } },
  },
  gradient: {
    type: ['object', 'null'],
    description: 'Dégradé. from, to : couleurs ; angle : 0 à 360 (0 = bas vers haut, 90 = gauche vers droite).',
    properties: { from: { type: 'string' }, to: { type: 'string' }, angle: { type: 'number' } },
  },
  blur: { type: ['number', 'null'], description: 'Flou en px, 0 à 40.' },
  brightness: { type: ['number', 'null'], description: '0 à 3, 1 = neutre.' },
  saturate: { type: ['number', 'null'], description: '0 à 3, 1 = neutre.' },
  contrast: { type: ['number', 'null'], description: '0 à 3, 1 = neutre.' },
  blendMode: { type: ['string', 'null'], enum: [...BLEND_MODES, null] },
  corners: {
    type: ['object', 'number', 'null'],
    description: 'Arrondi par coin en px, 0 à 200 : un nombre pour tous les coins, ou { tl, tr, br, bl }.',
    properties: { tl: { type: 'number' }, tr: { type: 'number' }, br: { type: 'number' }, bl: { type: 'number' } },
  },
  textStroke: {
    type: ['object', 'null'],
    description: 'Contour du texte. width : 0 à 10 ; color.',
    properties: { width: { type: 'number' }, color: { type: 'string' } },
  },
  glass: {
    type: ['object', 'null'],
    description: 'Verre dépoli (glassmorphism) : floute ce qui est DERRIÈRE le bloc, donc à placer devant une image, une forme ou un fond. blur : 0 à 60 px ; tint : couleur de la teinte ; opacity : 0 à 1 (teinte, ~0.1 à 0.25) ; radius : arrondi 0 à 200 px ; reactive : true = reflet qui suit la souris et flou renforcé au survol, false = verre statique. Optionnels : saturate 50 à 300 (%, défaut 160) ; border 0 à 1 (liseré lumineux, défaut 0.28) ; grain 0 à 1 (givre, défaut 0) ; tint2 : seconde couleur, la teinte devient un dégradé ; sheen 0 à 1 (reflet souris) ; tilt 0 à 20 (inclinaison 3D en degrés, mode réactif) ; shine : true = balayage lumineux automatique.',
    properties: { blur: { type: 'number' }, tint: { type: 'string' }, tint2: { type: 'string' }, opacity: { type: 'number' }, radius: { type: 'number' }, reactive: { type: 'boolean' }, saturate: { type: 'number' }, border: { type: 'number' }, grain: { type: 'number' }, sheen: { type: 'number' }, tilt: { type: 'number' }, shine: { type: 'boolean' } },
  },
  float: {
    type: ['object', 'null'],
    description: 'Flottement doux en boucle. amplitude : 2 à 60 px ; duration : 1 à 10 s.',
    properties: { amplitude: { type: 'number' }, duration: { type: 'number' } },
  },
}

const PHASE_LABELS: Record<MotionPhase, string> = { in: 'entrée', out: 'sortie', emphasis: 'mise en valeur' }

/** Réglages d'un mouvement, validés. `blockType` : bloc qui le reçoit. */
export function asMotion(input: Input, phase: MotionPhase, ctx: ToolContext, blockType: string): MotionSettings {
  const id = typeof input.preset === 'string' ? input.preset : fail('`preset` doit être un id ou null.')
  const preset = getPreset(id) ?? fail(`Mouvement inconnu : « ${id} ». Voir get_reference.`)
  if (preset.phase !== phase) fail(`« ${id} » est un mouvement de phase « ${preset.phase} » (${PHASE_LABELS[preset.phase]}), pas « ${phase} ».`)
  if (preset.tier === 'ultra' && !ctx.ultra) fail(`Le mouvement « ${id} » exige le mode Ultra Design.`)
  if (preset.only && !preset.only.includes(blockType)) fail(`« ${id} » ne s'applique qu'aux blocs : ${preset.only.join(', ')}.`)
  const settings: MotionSettings = { preset: id }
  if (input.speed !== undefined) settings.speed = asNumber(input.speed, '`speed`', 0.25, 4)
  if (input.delay !== undefined) settings.delay = asNumber(input.delay, '`delay`', 0, 10)
  if (input.stagger !== undefined) settings.stagger = asNumber(input.stagger, '`stagger`', 0, 1)
  if (input.side !== undefined) {
    if (!preset.side) fail(`« ${id} » n'a pas de côté. Voir \`side\` dans get_reference.`)
    settings.side = isMotionSide(input.side) ? input.side : fail('`side` doit valoir left, top, right ou bottom.')
  }
  if (input.intensity !== undefined) {
    if (!hasIntensity(preset)) fail(`« ${id} » n'a pas d'intensité réglable.`)
    settings.intensity = asNumber(input.intensity, '`intensity`', 0.25, 2)
  }
  if (input.loop !== undefined) {
    if (phase !== 'emphasis' || typeof input.loop !== 'boolean') fail('`loop` (true ou false) ne concerne que la phase emphasis.')
    settings.loop = input.loop === true
  }
  return settings
}

/** Applique les effets fournis par-dessus les actuels ; `null` retire un effet. */
export function asEffects(input: Input, current: BlockEffects | undefined, ctx: ToolContext): BlockEffects {
  if (!ctx.ultra) fail("Les effets visuels exigent le mode Ultra Design, qui n'est pas activé.")
  const unknown = Object.keys(input).find(k => !(EFFECT_KEYS as readonly string[]).includes(k))
  if (unknown) fail(`Champ « ${unknown} » inconnu. Effets : ${EFFECT_KEYS.join(', ')}.`)
  const effects: Record<string, unknown> = { ...current }
  const given = EFFECT_KEYS.filter(k => input[k] !== undefined)

  const num = (o: Input, key: string, min: number, max: number, fallback?: number) =>
    o[key] === undefined && fallback !== undefined ? fallback : asNumber(o[key], `\`${key}\``, min, max)
  const color = (o: Input, key: string, fallback: string) =>
    o[key] === undefined ? fallback : asColor(o[key], `\`${key}\``)

  for (const key of given) {
    const value = input[key]
    if (value === null) { delete effects[key]; continue }
    switch (key) {
      case 'shadow': {
        const o = asObject(value, '`shadow`')
        effects.shadow = { x: num(o, 'x', -100, 100, 0), y: num(o, 'y', -100, 100, 4), blur: num(o, 'blur', 0, 120, 12), color: color(o, 'color', 'rgba(0,0,0,0.4)') }
        break
      }
      case 'glow': {
        const o = asObject(value, '`glow`')
        effects.glow = { blur: num(o, 'blur', 0, 80, 16), color: color(o, 'color', '#ffffff') }
        break
      }
      case 'gradient': {
        const o = asObject(value, '`gradient`')
        effects.gradient = { from: asColor(o.from, '`from`'), to: asColor(o.to, '`to`'), angle: num(o, 'angle', 0, 360, 135) }
        break
      }
      case 'blur': effects.blur = asNumber(value, '`blur`', 0, 40); break
      case 'brightness': effects.brightness = asNumber(value, '`brightness`', 0, 3); break
      case 'saturate': effects.saturate = asNumber(value, '`saturate`', 0, 3); break
      case 'contrast': effects.contrast = asNumber(value, '`contrast`', 0, 3); break
      case 'blendMode': {
        if (typeof value !== 'string' || !(BLEND_MODES as readonly string[]).includes(value)) {
          fail(`\`blendMode\` doit valoir : ${BLEND_MODES.join(', ')}.`)
        }
        effects.blendMode = value
        break
      }
      case 'corners': {
        if (typeof value === 'number') {
          const r = asNumber(value, '`corners`', 0, 200)
          effects.corners = { tl: r, tr: r, br: r, bl: r }
        } else {
          const o = asObject(value, '`corners`')
          effects.corners = { tl: num(o, 'tl', 0, 200, 0), tr: num(o, 'tr', 0, 200, 0), br: num(o, 'br', 0, 200, 0), bl: num(o, 'bl', 0, 200, 0) }
        }
        break
      }
      case 'textStroke': {
        const o = asObject(value, '`textStroke`')
        effects.textStroke = { width: num(o, 'width', 0, 10, 1), color: color(o, 'color', '#000000') }
        break
      }
      case 'glass': {
        const o = asObject(value, '`glass`')
        effects.glass = {
          blur: num(o, 'blur', 0, 60, 16),
          tint: color(o, 'tint', '#ffffff'),
          opacity: num(o, 'opacity', 0, 1, 0.12),
          radius: num(o, 'radius', 0, 200, 16),
          reactive: o.reactive !== false,
          saturate: num(o, 'saturate', 50, 300, 160),
          border: num(o, 'border', 0, 1, 0.28),
          grain: num(o, 'grain', 0, 1, 0),
          sheen: num(o, 'sheen', 0, 1, 1),
          tilt: num(o, 'tilt', 0, 20, 0),
          shine: o.shine === true,
          ...(o.tint2 != null ? { tint2: color(o, 'tint2', '#ffffff') } : {}),
        }
        break
      }
      case 'float': {
        const o = asObject(value, '`float`')
        effects.float = { amplitude: num(o, 'amplitude', 2, 60, 12), duration: num(o, 'duration', 1, 10, 4) }
        break
      }
    }
  }
  return effects as BlockEffects
}

/** Mouvements et effets visuels des blocs. */
export const motionTools: ToolFamily = {
  defs: [
    {
      name: 'set_block_motion',
      description:
        "Règle l'animation d'entrée (`in`), de sortie (`out`) ou la mise en valeur (`emphasis`, jouée une fois le bloc en place, en boucle par défaut) d'un bloc. `preset` à null pour la retirer. "
        + 'Ids disponibles dans get_reference.',
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          id: { type: 'integer' },
          phase: { type: 'string', enum: ['in', 'emphasis', 'out'] },
          preset: { type: ['string', 'null'] },
          speed: { type: 'number', description: '0.25 à 4. 1 = normal.' },
          delay: { type: 'number', description: 'Secondes avant le départ, 0 à 10.' },
          stagger: { type: 'number', description: 'Pour les presets de texte : décalage entre lettres/mots, 0 à 1 s.' },
          side: { type: 'string', enum: ['left', 'top', 'right', 'bottom'], description: "Côté d'où vient l'entrée, ou vers lequel part la sortie. Seulement pour les presets qui ont `side` dans get_reference." },
          intensity: { type: 'number', description: 'Ampleur du mouvement, 0.25 à 2. 1 = normale.' },
          loop: { type: 'boolean', description: 'Pour emphasis : false pour un seul passage.' },
        },
        required: ['slide', 'id', 'phase', 'preset'],
      },
    },
    {
      name: 'set_block_effects',
      description:
        "Règle les effets visuels d'un bloc (mode Ultra Design uniquement). Chaque effet fourni remplace "
        + "l'actuel ; `null` retire cet effet ; `reset: true` retire d'abord tous les effets du bloc. "
        + 'Le dégradé remplace la couleur unie des formes et des textes. Le texte doit rester lisible '
        + 'après un flou ou un dégradé.',
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          id: { type: 'integer' },
          reset: { type: 'boolean', description: 'Retire tous les effets avant d\'appliquer ceux fournis.' },
          ...EFFECT_SCHEMA,
        },
        required: ['slide', 'id'],
      },
    },
  ],
  handlers: {
    set_block_motion(slides, input, ctx) {
      const i = slideIndex(slides, input.slide)
      const slide = slides[i]
      const block = findBlock(slide, input.id)
      const phase = input.phase === 'in' || input.phase === 'out' || input.phase === 'emphasis'
        ? input.phase : fail('`phase` doit valoir « in », « emphasis » ou « out ».')
      const motion = { ...block.motion }
      if (input.preset === null) {
        delete motion[phase]
      } else {
        motion[phase] = asMotion(input, phase, ctx, block.type)
      }
      const next = replaceSlide(slides, i, {
        ...slide,
        blocks: slide.blocks.map(b => (b.id === block.id ? ({ ...b, motion } as BlockData) : b)),
      })
      return ok(next, { id: block.id, phase, preset: input.preset }, 'Animation réglée', i)
    },

    set_block_effects(slides, input, ctx) {
      if (!ctx.ultra) fail("Les effets visuels exigent le mode Ultra Design, qui n'est pas activé.")
      const i = slideIndex(slides, input.slide)
      const slide = slides[i]
      const block = findBlock(slide, input.id)
      const reset = input.reset
      const wanted = Object.fromEntries(Object.entries(input).filter(([k]) => !['slide', 'id', 'reset'].includes(k)))
      if (Object.keys(wanted).length === 0 && reset !== true) fail('Aucun effet à modifier.')
      const effects = asEffects(wanted, reset === true ? undefined : block.effects, ctx)

      const next = replaceSlide(slides, i, {
        ...slide,
        blocks: slide.blocks.map(b => (b.id === block.id
          ? ({ ...b, effects: Object.keys(effects).length > 0 ? effects : undefined } as BlockData)
          : b)),
      })
      return ok(next, { id: block.id, effects }, 'Effets réglés', i)
    },
  },
}
