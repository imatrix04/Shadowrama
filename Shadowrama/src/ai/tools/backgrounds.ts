import type { ParticleSettings, SlideBackground } from '../../types'
import {
  PARTICLE_MOTIONS, PARTICLE_MOUSE_MODES, PARTICLE_PRESETS, PARTICLE_SHAPES, mergeParticles,
} from '../../ultra/particles'
import { DEFAULT_LIVING, LIVING_BACKGROUNDS, MAX_LIVING_COLORS, livingColors, normalizeLiving } from '../../ultra/livingBackground'
import { resolveTheme } from '../../design/themes'
import { MAX_FORM_TEXT, MIN_FORM_PARTICLES, normalizeForm } from '../../ultra/particleForm'
import { describeBackground, describeParticles } from './read'
import {
  MAX_LINKED_PARTICLES, asColor, asImageAttachment, asNumber, asObject, fail,
  ok, replaceSlide, slideIndex, slideRef,
} from './shared'
import type { ToolFamily } from './shared'

/** Fond et particules d'une diapositive. */
export const backgroundTools: ToolFamily = {
  defs: [
    {
      name: 'set_slide_background',
      description:
        "Change le fond d'une diapositive : couleur unie, ou (mode Ultra Design uniquement) dégradé, animé ou non, "
        + "ou image jointe par l'utilisateur. Pour un dégradé ou une image déjà en place, les champs omis gardent leur "
        + 'valeur. `overlay` pose un voile uni sur un dégradé ou une image, pour garder le texte lisible.',
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          type: { type: 'string', enum: ['color', 'gradient', 'image'] },
          color: { type: 'string', description: 'Pour type=color. Ex : #1a1a2e' },
          from: { type: 'string', description: 'Pour type=gradient : couleur de départ.' },
          to: { type: 'string', description: 'Pour type=gradient : couleur d\'arrivée.' },
          angle: { type: 'number', description: 'Pour type=gradient : degrés, 0 = bas vers haut, 90 = gauche vers droite.' },
          animated: { type: 'boolean', description: 'Pour type=gradient : le dégradé bouge lentement en boucle.' },
          attachment: { type: 'integer', description: 'Pour type=image : numéro de la pièce jointe (une image).' },
          fit: { type: 'string', enum: ['cover', 'contain'], description: 'Pour type=image : recouvrante (défaut) ou ajustée.' },
          overlay: {
            type: ['object', 'null'],
            description: 'Voile, pour type=gradient ou image. color : #rrggbb ; opacity : 0 à 0.9. null le retire.',
            properties: { color: { type: 'string' }, opacity: { type: 'number' } },
          },
        },
        required: ['slide', 'type'],
      },
    },
    {
      name: 'set_slide_living_background',
      description:
        'Pose, modifie ou retire (`kind` à null) un décor animé sur le fond d\'une diapositive, sous les particules et les '
        + 'blocs (mode Ultra Design uniquement). Les champs omis gardent leur valeur ; sans `colors`, un nouveau décor prend les accents du thème.',
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          kind: { type: ['string', 'null'], enum: [...LIVING_BACKGROUNDS.map(b => b.id), null] },
          colors: { type: 'array', items: { type: 'string' }, description: `1 à ${MAX_LIVING_COLORS} couleurs.` },
          speed: { type: 'number', description: '0.1 à 4. 1 = normal.' },
          opacity: { type: 'number', description: '0.05 à 1. 0.6 par défaut, 0.2 à 0.4 derrière un contenu à lire.' },
          grain: { type: 'number', description: 'Grain de pellicule, 0 à 1.' },
        },
        required: ['slide'],
      },
    },
    {
      name: 'set_slide_particles',
      description:
        "Ajoute, modifie ou retire un champ de particules animé en arrière-plan d'une diapositive "
        + '(mode Ultra Design uniquement). Part d\'un `preset` (ids dans get_reference) ou des réglages '
        + 'actuels, puis applique les champs fournis. `enabled` à false retire les particules. '
        + "Le fond n'est pas modifié : choisis des couleurs de particules visibles sur ce fond.",
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          enabled: { type: 'boolean', description: 'false pour désactiver les particules.' },
          preset: { type: 'string', description: "Point de départ : id de preset (get_reference)." },
          count: { type: 'integer', description: 'Nombre de particules, 1 à 300.' },
          shape: { type: 'string', enum: PARTICLE_SHAPES.map(s => s.value) },
          motion: { type: 'string', enum: PARTICLE_MOTIONS.map(m => m.value) },
          speed: { type: 'number', description: 'Multiplicateur de vitesse, 0.1 à 4. 1 = normal.' },
          size: { type: 'number', description: 'Rayon moyen en px, 1 à 30.' },
          opacity: { type: 'number', description: '0.05 à 1.' },
          colors: { type: 'array', items: { type: 'string' }, description: '1 à 4 couleurs.' },
          glow: { type: 'number', description: 'Halo en px, 0 à 40.' },
          twinkle: { type: 'boolean' },
          rotate: { type: 'boolean' },
          direction: { type: 'number', description: 'Degrés, pour motion=stream. 0 = vers la droite, 90 = vers le bas.' },
          sizeVariation: { type: 'number', description: 'Dispersion des tailles, 0 (identiques) à 1.' },
          additive: { type: 'boolean', description: 'Fusion lumineuse : à réserver aux fonds sombres.' },
          links: { type: 'boolean', description: `Relier les particules proches par des traits (${MAX_LINKED_PARTICLES} particules au plus).` },
          linkDistance: { type: 'number', description: 'Portée des liens en px, 30 à 300.' },
          linkWidth: { type: 'number', description: 'Épaisseur des liens en px, 0.5 à 4.' },
          linkColor: { type: ['string', 'null'], description: 'Couleur des liens ; null = celle des particules.' },
          image: { type: 'integer', description: "Numéro d'une image jointe, utilisée comme motif des particules (remplace `shape`)." },
          imageTint: { type: 'boolean', description: 'Teinter ce motif avec `colors`.' },
          depth: { type: 'number', description: 'Profondeur, 0 (plat) à 1 : plans proches et lointains, parallaxe au curseur.' },
          quiet: { type: 'number', description: 'Effacement derrière les textes, 0 à 1. 0.8 conseillé dès qu\'il y a du texte.' },
          trail: { type: 'number', description: 'Traînée derrière chaque particule, 0 à 1.' },
          burst: { type: 'boolean', description: 'Les particules jaillissent du centre à l\'arrivée : pour un moment fort.' },
          form: {
            type: ['object', 'null'],
            description: `Les particules se rassemblent pour former un mot court ou une icône ; null pour y renoncer. Prévois ${MIN_FORM_PARTICLES} à 300 particules de taille 2 à 3 et un espace sans autre bloc.`,
            properties: {
              text: { type: 'string', description: `Le mot, ${MAX_FORM_TEXT} caractères au plus.` },
              icon: { type: 'string', description: 'Ou un id d\'icône (bloc icon dans get_reference, sauf les « trait-… »).' },
              x: { type: 'number', description: 'Centre horizontal, 0 à 1.' },
              y: { type: 'number', description: 'Centre vertical, 0 à 1.' },
              size: { type: 'number', description: 'Hauteur, en part de celle de la diapositive, 0.1 à 1.' },
            },
          },
          mouse: { type: 'string', enum: PARTICLE_MOUSE_MODES.map(m => m.value), description: 'Réaction au curseur en présentation.' },
          mouseRadius: { type: 'number', description: "Rayon d'influence du curseur en px, 40 à 400." },
          mouseStrength: { type: 'number', description: 'Force de la réaction, 0.1 à 2.' },
        },
        required: ['slide'],
      },
    },
  ],
  handlers: {
    set_slide_background(slides, input, ctx) {
      const i = slideIndex(slides, input.slide)
      const previous = slides[i].background
      const type = input.type === 'color' || input.type === 'gradient' || input.type === 'image'
        ? input.type : fail('`type` doit valoir « color », « gradient » ou « image ».')
      if (type !== 'color' && !ctx.ultra) {
        fail("Les dégradés et images de fond exigent le mode Ultra Design, qui n'est pas activé. Utilisez type=color.")
      }
      // Un champ sans effet sur ce type de fond est refusé plutôt qu'ignoré :
      // le modèle croirait sinon l'avoir réglé.
      const reserved: [string, SlideBackground['type'][]][] = [
        ['animated', ['gradient']], ['attachment', ['image']], ['fit', ['image']], ['overlay', ['gradient', 'image']],
      ]
      for (const [key, types] of reserved) {
        if (input[key] !== undefined && !types.includes(type)) fail(`\`${key}\` ne s'applique qu'à type=${types.join(' ou ')}.`)
      }

      let background: SlideBackground
      if (type === 'color') {
        background = { type, color: asColor(input.color, '`color`') }
      } else if (type === 'gradient') {
        const old = previous?.type === 'gradient' ? previous : undefined
        if (input.animated !== undefined && typeof input.animated !== 'boolean') fail('`animated` doit être true ou false.')
        const animated = input.animated ?? old?.animated
        background = {
          type,
          gradient: {
            from: asColor(input.from ?? old?.gradient?.from, '`from`'),
            to: asColor(input.to ?? old?.gradient?.to, '`to`'),
            angle: asNumber(input.angle ?? old?.gradient?.angle ?? 135, '`angle`', 0, 360),
          },
          ...(animated !== undefined && { animated: animated === true }),
        }
      } else {
        const old = previous?.type === 'image' ? previous : undefined
        const image = input.attachment === undefined
          ? old?.image ?? fail("`attachment` est requis : numéro de l'image jointe à placer en fond.")
          : asImageAttachment(input.attachment, '`attachment`', ctx).key
        const fit = input.fit ?? old?.imageFit ?? 'cover'
        if (fit !== 'cover' && fit !== 'contain') fail('`fit` doit valoir « cover » ou « contain ».')
        background = { type, image, imageFit: fit as 'cover' | 'contain' }
      }

      if (input.overlay !== undefined && input.overlay !== null) {
        const o = asObject(input.overlay, '`overlay`')
        const color = o.color ?? previous?.overlay?.color ?? '#000000'
        // Le rendu du voile décompose la couleur en rouge, vert et bleu : seul ce format convient.
        if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) fail('`overlay.color` doit être au format #rrggbb.')
        background.overlay = {
          color: color as string,
          opacity: asNumber(o.opacity ?? previous?.overlay?.opacity ?? 0.35, '`overlay.opacity`', 0, 0.9),
        }
      } else if (input.overlay === undefined && previous?.overlay && type !== 'color') {
        background.overlay = previous.overlay
      }
      // Les particules vivent dans le fond, mais n'en dépendent pas : on les garde.
      if (previous?.particles) background.particles = previous.particles
      if (previous?.living) background.living = previous.living
      const next = replaceSlide(slides, i, { ...slides[i], background })
      return ok(next, { slide: i + 1, background: describeBackground(background) }, `Fond de la diapositive ${i + 1}`, i)
    },

    set_slide_living_background(slides, input, ctx) {
      if (!ctx.ultra) fail("Les fonds vivants exigent le mode Ultra Design, qui n'est pas activé.")
      const i = slideIndex(slides, input.slide)
      const bg: SlideBackground = slides[i].background ?? { type: 'color' }
      const label = `Fond vivant de la diapositive ${i + 1}`
      if (input.kind === null) {
        const plain = { ...bg }
        delete plain.living
        return ok(replaceSlide(slides, i, { ...slides[i], background: plain }), { slide: i + 1, living: null }, label, i)
      }
      const kind = input.kind === undefined ? bg.living?.kind : LIVING_BACKGROUNDS.find(b => b.id === input.kind)?.id
      if (!kind) fail(`\`kind\` doit valoir : ${LIVING_BACKGROUNDS.map(b => b.id).join(', ')}, ou null.`)
      const base = bg.living ?? { ...DEFAULT_LIVING, colors: livingColors(resolveTheme(slides[i].theme)?.colors) }
      const list = input.colors
      if (list !== undefined && (!Array.isArray(list) || list.length < 1 || list.length > MAX_LIVING_COLORS)) {
        fail(`\`colors\` doit contenir de 1 à ${MAX_LIVING_COLORS} couleurs.`)
      }
      const living = normalizeLiving({
        kind,
        colors: list === undefined ? base.colors : (list as unknown[]).map(c => asColor(c, '`colors`')),
        speed: input.speed === undefined ? base.speed : asNumber(input.speed, '`speed`', 0.1, 4),
        opacity: input.opacity === undefined ? base.opacity : asNumber(input.opacity, '`opacity`', 0.05, 1),
        grain: input.grain === undefined ? base.grain : asNumber(input.grain, '`grain`', 0, 1),
      })
      const next = replaceSlide(slides, i, { ...slides[i], background: { ...bg, living } })
      return ok(next, { slide: i + 1, living }, label, i)
    },

    set_slide_particles(slides, input, ctx) {
      if (!ctx.ultra) fail("Les particules d'arrière-plan exigent le mode Ultra Design, qui n'est pas activé.")
      const i = slideIndex(slides, input.slide)
      const bg: SlideBackground = slides[i].background ?? { type: 'color' }
      const label = `Particules de la diapositive ${i + 1}`

      if (input.enabled === false) {
        if (!bg.particles) return ok(slides, { slide: i + 1, particles: 'aucune' }, undefined, i)
        const off = replaceSlide(slides, i, { ...slides[i], background: { ...bg, particles: { ...bg.particles, enabled: false } } })
        return ok(off, { slide: i + 1, particles: 'désactivées' }, label, i)
      }

      let base: Partial<ParticleSettings> | undefined = bg.particles
      if (input.preset !== undefined) {
        const preset = PARTICLE_PRESETS.find(p => p.id === input.preset)
        if (!preset) fail(`Preset « ${String(input.preset)} » inconnu. Disponibles : ${PARTICLE_PRESETS.map(p => p.id).join(', ')}.`)
        base = preset!.settings
      }
      const p = mergeParticles(base)
      const oneOf = <T extends string>(value: unknown, list: { value: T }[], what: string): T => {
        const found = list.find(o => o.value === value)
        if (!found) fail(`${what} doit valoir : ${list.map(o => o.value).join(', ')}.`)
        return found!.value
      }
      const flag = (value: unknown, what: string): boolean => {
        if (typeof value !== 'boolean') fail(`${what} doit être true ou false.`)
        return value as boolean
      }

      p.enabled = true
      if (input.count !== undefined) p.count = Math.round(asNumber(input.count, '`count`', 1, 300))
      if (input.shape !== undefined) p.shape = oneOf(input.shape, PARTICLE_SHAPES, '`shape`')
      if (input.motion !== undefined) p.motion = oneOf(input.motion, PARTICLE_MOTIONS, '`motion`')
      if (input.speed !== undefined) p.speed = asNumber(input.speed, '`speed`', 0.1, 4)
      if (input.size !== undefined) p.size = asNumber(input.size, '`size`', 1, 30)
      if (input.opacity !== undefined) p.opacity = asNumber(input.opacity, '`opacity`', 0.05, 1)
      if (input.glow !== undefined) p.glow = asNumber(input.glow, '`glow`', 0, 40)
      if (input.direction !== undefined) p.direction = asNumber(input.direction, '`direction`', 0, 360)
      if (input.twinkle !== undefined) p.twinkle = flag(input.twinkle, '`twinkle`')
      if (input.rotate !== undefined) p.rotate = flag(input.rotate, '`rotate`')
      if (input.sizeVariation !== undefined) p.sizeVariation = asNumber(input.sizeVariation, '`sizeVariation`', 0, 1)
      if (input.additive !== undefined) p.additive = flag(input.additive, '`additive`')
      if (input.links !== undefined) p.links = { ...p.links, enabled: flag(input.links, '`links`') }
      if (input.linkDistance !== undefined) p.links = { ...p.links, distance: asNumber(input.linkDistance, '`linkDistance`', 30, 300) }
      if (input.linkWidth !== undefined) p.links = { ...p.links, width: asNumber(input.linkWidth, '`linkWidth`', 0.5, 4) }
      if (input.linkColor !== undefined) {
        p.links = { ...p.links, color: input.linkColor === null ? undefined : asColor(input.linkColor, '`linkColor`') }
      }
      if (input.mouse !== undefined) p.mouse = { ...p.mouse, mode: oneOf(input.mouse, PARTICLE_MOUSE_MODES, '`mouse`') }
      if (input.mouseRadius !== undefined) p.mouse = { ...p.mouse, radius: asNumber(input.mouseRadius, '`mouseRadius`', 40, 400) }
      if (input.mouseStrength !== undefined) p.mouse = { ...p.mouse, strength: asNumber(input.mouseStrength, '`mouseStrength`', 0.1, 2) }
      if (input.image !== undefined) {
        p.image = asImageAttachment(input.image, '`image`', ctx).key
        p.shape = 'image'
      }
      if (input.depth !== undefined) p.depth = asNumber(input.depth, '`depth`', 0, 1)
      if (input.quiet !== undefined) p.quiet = asNumber(input.quiet, '`quiet`', 0, 1)
      if (input.trail !== undefined) p.trail = asNumber(input.trail, '`trail`', 0, 1)
      if (input.burst !== undefined) p.burst = flag(input.burst, '`burst`')
      if (input.form === null) delete p.form
      else if (input.form !== undefined) {
        const f = asObject(input.form, '`form`')
        if ((f.text === undefined) === (f.icon === undefined)) fail('`form` prend soit `text`, soit `icon`.')
        for (const key of ['x', 'y', 'size'] as const) if (f[key] !== undefined) asNumber(f[key], `\`form.${key}\``, key === 'size' ? 0.1 : 0, 1)
        p.form = normalizeForm({ ...f, kind: f.text === undefined ? 'icon' : 'text', value: f.text ?? f.icon })
          ?? fail('`form` : mot vide ou icône inconnue (voir le bloc icon dans get_reference).')
        // Trop peu nombreuses, les particules ne dessineraient rien de lisible.
        if (input.count === undefined) p.count = Math.max(p.count, 280)
      }
      if (input.imageTint !== undefined) p.imageTint = flag(input.imageTint, '`imageTint`')
      if (input.colors !== undefined) {
        if (!Array.isArray(input.colors) || input.colors.length < 1 || input.colors.length > 4) {
          fail('`colors` doit contenir de 1 à 4 couleurs.')
        }
        p.colors = (input.colors as unknown[]).map(c => asColor(c, '`colors`'))
      }

      const next = replaceSlide(slides, i, { ...slides[i], background: { ...bg, particles: p } })
      return ok(next, {
        slide: i + 1,
        particles: describeParticles(p),
        ...(p.links.enabled && p.count > MAX_LINKED_PARTICLES && {
          warning: `Au-delà de ${MAX_LINKED_PARTICLES} particules, les liens ne sont pas dessinés : baisse \`count\`.`,
        }),
      }, label, i)
    },
  },
}
