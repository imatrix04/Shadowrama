import type { Slide, SlideNumbering } from '../../types'
import { getSlideTransition } from '../../ultra/slideTransitions'
import { nextId } from '../../utils/ids'
import { DEFAULT_NUMBERING, NUMBERING_FORMATS, NUMBERING_POSITIONS, slideNumberText } from '../../utils/numbering'
import { DEFAULT_SLIDE_DURATION, MAX_SLIDE_DURATION, MIN_SLIDE_DURATION } from '../../utils/slideshow'
import { themedBase } from './design'
import { MAX_SLIDES, asColor, asInt, asNumber, fail, ok, replaceSlide, slideIndex, slideRef } from './shared'
import type { ToolFamily } from './shared'

/** Diapositives : ajout, ordre, transition, durée, numérotation. */
export const slideTools: ToolFamily = {
  defs: [
    {
      name: 'add_slide',
      description: 'Ajoute une diapositive vide, avec le fond du thème du diaporama s\'il en a un. Sans `position`, elle est ajoutée à la fin. Renvoie son numéro.',
      input_schema: {
        type: 'object',
        properties: { position: { type: 'integer', description: 'Numéro que prendra la nouvelle diapositive.' } },
      },
    },
    {
      name: 'delete_slide',
      description: 'Supprime une diapositive et tous ses blocs. Impossible de supprimer la dernière.',
      input_schema: { type: 'object', properties: { slide: slideRef }, required: ['slide'] },
    },
    {
      name: 'move_slide',
      description: 'Déplace une diapositive à une autre position.',
      input_schema: {
        type: 'object',
        properties: { slide: slideRef, to: { type: 'integer', description: 'Nouvelle position (à partir de 1).' } },
        required: ['slide', 'to'],
      },
    },
    {
      name: 'set_slide_transition',
      description:
        "Règle la transition jouée EN ENTRANT sur une diapositive. `preset` à null pour la retirer. "
        + 'Ids disponibles dans get_reference.',
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          preset: { type: ['string', 'null'] },
          speed: { type: 'number', description: 'Multiplicateur de vitesse, 0.25 à 4. 1 = normal.' },
        },
        required: ['slide', 'preset'],
      },
    },
    {
      name: 'set_slide_duration',
      description:
        "Règle le temps d'affichage d'une diapositive en diaporama AUTOMATIQUE (sans effet en diaporama manuel). "
        + `\`seconds\` à null rétablit la durée par défaut (${DEFAULT_SLIDE_DURATION} s).`,
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          seconds: { type: ['number', 'null'], description: `${MIN_SLIDE_DURATION} à ${MAX_SLIDE_DURATION} secondes.` },
        },
        required: ['slide', 'seconds'],
      },
    },
    {
      name: 'set_numbering',
      description:
        'Règle la numérotation des diapositives (réglage du projet entier, pas d\'une seule diapositive) : '
        + 'le numéro est affiché automatiquement sur chaque diapositive et se met à jour quand on les ajoute, '
        + 'supprime ou déplace. Utilise cet outil plutôt que d\'écrire des numéros dans des blocs texte. '
        + 'Seuls les champs fournis changent ; `enabled: true` suffit pour numéroter avec les réglages actuels.',
      input_schema: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean', description: 'true pour afficher les numéros, false pour les retirer.' },
          format: {
            type: 'string',
            enum: NUMBERING_FORMATS.map(f => f.value),
            description: 'n = « 3 », nn = « 03 », n-total = « 3 / 12 », roman = « III ».',
          },
          position: { type: 'string', enum: [...NUMBERING_POSITIONS] },
          size: { type: 'number', description: 'Taille en px, 10 à 72.' },
          color: { type: ['string', 'null'], description: 'Couleur ; null = automatique, lisible sur le fond de chaque diapositive.' },
          opacity: { type: 'number', description: '0.1 à 1.' },
          bold: { type: 'boolean' },
          startAt: { type: 'integer', description: 'Numéro de la première diapositive, 0 à 9999. Défaut 1.' },
          skipFirst: { type: 'boolean', description: 'true = pas de numéro sur la première diapositive (page de titre).' },
        },
      },
    },
  ],
  handlers: {
    add_slide(slides, input, ctx) {
      if (slides.length >= MAX_SLIDES) fail(`Limite de ${MAX_SLIDES} diapositives atteinte.`)
      const position = input.position === undefined
        ? slides.length + 1
        : Math.min(slides.length + 1, Math.max(1, asInt(input.position, '`position`')))
      const next = [...slides]
      next.splice(position - 1, 0, { id: nextId(), blocks: [], ...themedBase(slides, position - 1, ctx) })
      return ok(next, { slide: position, slideCount: next.length }, `Nouvelle diapositive ${position}`, position - 1)
    },

    delete_slide(slides, input) {
      const i = slideIndex(slides, input.slide)
      if (slides.length === 1) fail('Impossible de supprimer la dernière diapositive.')
      const next = slides.filter((_, idx) => idx !== i)
      return ok(next, { deleted: i + 1, slideCount: next.length }, `Diapositive ${i + 1} supprimée`,
        Math.min(i, next.length - 1))
    },

    move_slide(slides, input) {
      const from = slideIndex(slides, input.slide)
      const to = Math.min(slides.length, Math.max(1, asInt(input.to, '`to`'))) - 1
      const next = [...slides]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return ok(next, { from: from + 1, to: to + 1 }, `Diapositive ${from + 1} déplacée en ${to + 1}`, to)
    },

    set_slide_transition(slides, input, ctx) {
      const i = slideIndex(slides, input.slide)
      let transition: Slide['transition']
      if (input.preset === null) {
        transition = undefined
      } else {
        const id = typeof input.preset === 'string' ? input.preset : fail('`preset` doit être un id ou null.')
        const preset = getSlideTransition(id) ?? fail(`Transition inconnue : « ${id} ». Voir get_reference.`)
        if (preset.tier === 'ultra' && !ctx.ultra) fail(`La transition « ${id} » exige le mode Ultra Design.`)
        transition = { preset: id }
        if (input.speed !== undefined) transition.speed = asNumber(input.speed, '`speed`', 0.25, 4)
      }
      const next = replaceSlide(slides, i, { ...slides[i], transition })
      return ok(next, { slide: i + 1, transition: transition?.preset ?? null }, `Transition de la diapositive ${i + 1}`, i)
    },

    set_slide_duration(slides, input) {
      const i = slideIndex(slides, input.slide)
      const slide = { ...slides[i] }
      if (input.seconds === null) delete slide.duration
      else slide.duration = asNumber(input.seconds, '`seconds`', MIN_SLIDE_DURATION, MAX_SLIDE_DURATION)
      return ok(replaceSlide(slides, i, slide), { slide: i + 1, seconds: slide.duration ?? DEFAULT_SLIDE_DURATION },
        `Durée de la diapositive ${i + 1}`, i)
    },

    set_numbering(slides, input, ctx) {
      const allowed = ['enabled', 'format', 'position', 'size', 'color', 'opacity', 'bold', 'startAt', 'skipFirst']
      const unknown = Object.keys(input).find(k => !allowed.includes(k))
      if (unknown) fail(`Champ « ${unknown} » inconnu. Champs : ${allowed.join(', ')}.`)
      if (Object.keys(input).length === 0) fail('Aucun réglage à modifier.')

      const flag = (value: unknown, what: string): boolean => {
        if (typeof value !== 'boolean') fail(`${what} doit être true ou false.`)
        return value as boolean
      }
      const current = ctx.numbering ?? DEFAULT_NUMBERING
      const n: SlideNumbering = { ...current }

      if (input.enabled !== undefined) n.enabled = flag(input.enabled, '`enabled`')
      if (input.format !== undefined) {
        const found = NUMBERING_FORMATS.find(f => f.value === input.format)
        if (!found) fail(`\`format\` doit valoir : ${NUMBERING_FORMATS.map(f => f.value).join(', ')}.`)
        n.format = found!.value
      }
      if (input.position !== undefined) {
        const found = NUMBERING_POSITIONS.find(p => p === input.position)
        if (!found) fail(`\`position\` doit valoir : ${NUMBERING_POSITIONS.join(', ')}.`)
        n.position = found!
      }
      if (input.size !== undefined) n.size = Math.round(asNumber(input.size, '`size`', 10, 72))
      if (input.opacity !== undefined) n.opacity = asNumber(input.opacity, '`opacity`', 0.1, 1)
      if (input.bold !== undefined) n.bold = flag(input.bold, '`bold`')
      if (input.skipFirst !== undefined) n.skipFirst = flag(input.skipFirst, '`skipFirst`')
      if (input.startAt !== undefined) n.startAt = Math.round(asNumber(input.startAt, '`startAt`', 0, 9999))
      if (input.color !== undefined) {
        if (input.color === null) delete n.color
        else n.color = asColor(input.color, '`color`')
      }

      const label = !n.enabled ? 'Numérotation désactivée' : current.enabled ? 'Numérotation modifiée' : 'Numérotation des diapositives'
      return {
        slides,
        numbering: n,
        isError: false,
        label,
        result: JSON.stringify({
          numbering: n,
          example: slideNumberText(Math.min(1, slides.length - 1), slides.length, { ...n, enabled: true, skipFirst: false }),
        }),
      }
    },
  },
}
