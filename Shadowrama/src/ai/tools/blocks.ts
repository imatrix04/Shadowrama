import { BLOCKS_CONFIG, getBlockConfig } from '../../blocks'
import type { BlockData } from '../../types'
import { highlighted } from '../../utils/chart'
import { nextId } from '../../utils/ids'
import { MAX_TABLE_COLS, MAX_TABLE_ROWS } from '../../utils/table'
import { creamInkFor, readableTextColor } from '../../utils/textContrast'
import { asEffects, asMotion } from './motion'
import {
  MAX_BLOCKS_PER_SLIDE, MAX_CAROUSEL_ITEMS, MEDIA_BLOCKS, asInt, asObject, fail, findBlock,
  ok, replaceSlide, slideIndex, slideRef, validateProps,
} from './shared'
import type { ToolFamily } from './shared'

/** Blocs : ajout, modification, suppression, médias. */
export const blockTools: ToolFamily = {
  defs: [
    {
      name: 'add_block',
      description:
        'Ajoute un bloc (texte, titre, forme, image, vidéo, graphique, ou carrousel / page web en mode Ultra) sur une diapositive. '
        + 'GRAPHIQUE : `props.chartKind` (column, bar, line, area, pie, donut) et `props.data` = liste de { label, value, color?, highlight?, rank?, note? } ; '
        + '`highlight: true` sur une ou plusieurs données les garde en couleur et grise les autres, `note` est le message de chacune, `rank` (1, 2…) leur ordre de présentation ; `title` et `annotation` (« +90 % au T4 ») sont affichés dans le bloc ; '
        + '`look: theme` suit le thème, `story` (click, auto, none) règle les étapes en présentation ; '
        + "il s'anime à l'apparition (animated, animSeconds, cascade). "
        + `TABLEAU : \`props.cells\` = liste de lignes, chacune une liste de cellules (la première ligne est l'en-tête), `
        + `ex. [["Offre","Prix"],["Basique","9 €"]] (jusqu'à ${MAX_TABLE_ROWS} lignes × ${MAX_TABLE_COLS} colonnes), `
        + "ou du texte CSV ; la taille s'ajuste avec width/height. "
        + 'Les blocs image, vidéo et carrousel sont créés VIDES : remplis-les ensuite avec set_block_media si '
        + "l'utilisateur a joint un fichier, sinon laisse l'emplacement vide pour qu'il y ajoute le sien. "
        + '`props` suit la liste de get_reference. FORME PERSONNALISÉE : `props.customShape` = liste de points '
        + '[x, y] entre 0 et 1 (origine en haut à gauche, 3 à 60 points, dans l\'ordre du contour), ou le nom '
        + "d'un preset de get_reference ; pour un bloc forme elle passe `shape` à « grid », pour une image ou "
        + 'une vidéo elle découpe le média dans ce contour. Renvoie l\'id du bloc créé.',
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          type: { type: 'string', enum: BLOCKS_CONFIG.map(c => c.type) },
          props: { type: 'object', description: 'Propriétés du bloc : x, y, width, height, content, color, fontSize…' },
          motion: {
            type: 'object',
            description: "Entrée animée, réglée dès la création (mêmes champs que set_block_motion).",
            properties: { preset: { type: 'string' }, delay: { type: 'number' }, speed: { type: 'number' }, stagger: { type: 'number' } },
            required: ['preset'],
          },
          effects: { type: 'object', description: 'Effets visuels, mode Ultra Design (mêmes champs que set_block_effects).' },
        },
        required: ['slide', 'type'],
      },
    },
    {
      name: 'update_block',
      description: "Modifie des propriétés d'un bloc existant. Seules les propriétés fournies changent.",
      input_schema: {
        type: 'object',
        properties: { slide: slideRef, id: { type: 'integer' }, props: { type: 'object' } },
        required: ['slide', 'id', 'props'],
      },
    },
    {
      name: 'delete_block',
      description: 'Supprime un bloc.',
      input_schema: {
        type: 'object',
        properties: { slide: slideRef, id: { type: 'integer' } },
        required: ['slide', 'id'],
      },
    },
    {
      name: 'set_block_media',
      description:
        "Place des pièces jointes de l'utilisateur dans un bloc image, vidéo ou carrousel existant, par leur "
        + 'numéro (voir le contexte : « Pièces jointes »). Image et vidéo : une seule pièce jointe du bon type. '
        + 'Carrousel : une ou plusieurs images, ajoutées à la suite (ou `replace` pour tout remplacer). '
        + "Tu ne vois pas le contenu des fichiers, seulement leur nom : fie-toi à ce que dit l'utilisateur.",
      input_schema: {
        type: 'object',
        properties: {
          slide: slideRef,
          id: { type: 'integer', description: 'Id du bloc image, vidéo ou carrousel.' },
          attachments: { type: 'array', items: { type: 'integer' }, description: 'Numéros de pièces jointes.' },
          replace: { type: 'boolean', description: 'Carrousel : remplace les vues existantes au lieu de les compléter.' },
        },
        required: ['slide', 'id', 'attachments'],
      },
    },
  ],
  handlers: {
    add_block(slides, input, ctx) {
      const i = slideIndex(slides, input.slide)
      const type = typeof input.type === 'string' ? input.type : fail('`type` est requis.')
      const config = getBlockConfig(type) ?? fail(`Type de bloc inconnu : « ${type} ». Voir get_reference.`)
      if (config?.ultraOnly && !ctx.ultra) fail(`Le bloc « ${type} » exige le mode Ultra Design, qui n'est pas activé.`)
      if (config?.beta && !ctx.features?.[config.beta]) {
        fail(`Le bloc « ${type} » est une fonctionnalité bêta, non activée : l'utilisateur doit l'activer dans Paramètres → Fonctionnalités.`)
      }
      const slide = slides[i]
      if (slide.blocks.length >= MAX_BLOCKS_PER_SLIDE) fail(`Limite de ${MAX_BLOCKS_PER_SLIDE} blocs par diapositive atteinte.`)

      const props = validateProps(type, input.props)
      const motion = input.motion === undefined ? undefined : { in: asMotion(asObject(input.motion, '`motion`'), 'in', ctx, type) }
      const effects = input.effects === undefined ? undefined : asEffects(asObject(input.effects, '`effects`'), undefined, ctx)
      const block = {
        x: 100, y: 100, width: 200, height: 60,
        ...config?.defaultProps, ...props,
        ...(motion && { motion }), ...(effects && { effects }),
        type, id: nextId(),
      } as BlockData

      // Même règle que l'ajout manuel (Editor.addBlock) : sans couleur explicite,
      // le texte et les formes restent lisibles sur le fond de la diapositive.
      if ((block.type === 'text' || block.type === 'title') && !('color' in props)) {
        block.color = readableTextColor(slide.background, ctx.ultra)
      }
      if (block.type === 'table' && !('textColor' in props)) {
        block.textColor = readableTextColor(slide.background, ctx.ultra)
      }
      if (block.type === 'icon' && !('color' in props)) block.color = creamInkFor(slide.background, ctx.ultra)
      if (block.type === 'shape') {
        if (!('backgroundColor' in props)) block.backgroundColor = creamInkFor(slide.background, ctx.ultra)
        if (!('borderColor' in props)) block.borderColor = creamInkFor(slide.background, ctx.ultra, true)
      }

      const next = replaceSlide(slides, i, { ...slide, blocks: [...slide.blocks, block] })
      return ok(next, { id: block.id, slide: i + 1 }, `Ajout d'un bloc ${config?.label.toLowerCase()}`, i)
    },

    update_block(slides, input) {
      const i = slideIndex(slides, input.slide)
      const slide = slides[i]
      const block = findBlock(slide, input.id)
      // Les champs « fichier » (src, items) sont refusés par validateProps : seul set_block_media les pose.
      const changes = validateProps(block.type, input.props)
      if (Object.keys(changes).length === 0) fail('Aucune propriété à modifier.')
      // Le message d'une donnée l'emporte sur celui du graphique : une nouvelle annotation le remplace.
      if (block.type === 'chart' && 'annotation' in changes && !('data' in changes)) {
        const first = highlighted(block.data)[0]
        Object.assign(changes, { data: block.data.map((d, k) => { const rest = { ...d }; if (k === first) delete rest.note; return rest }) })
      }
      const next = replaceSlide(slides, i, {
        ...slide,
        blocks: slide.blocks.map(b => (b.id === block.id ? ({ ...b, ...changes } as BlockData) : b)),
      })
      return ok(next, { id: block.id, updated: Object.keys(changes) }, 'Bloc modifié', i)
    },

    delete_block(slides, input) {
      const i = slideIndex(slides, input.slide)
      const slide = slides[i]
      const block = findBlock(slide, input.id)
      const next = replaceSlide(slides, i, { ...slide, blocks: slide.blocks.filter(b => b.id !== block.id) })
      return ok(next, { deleted: block.id }, 'Bloc supprimé', i)
    },

    set_block_media(slides, input, ctx) {
      const i = slideIndex(slides, input.slide)
      const slide = slides[i]
      const block = findBlock(slide, input.id)
      if (!MEDIA_BLOCKS.has(block.type)) fail("Ce bloc n'est pas un bloc image, vidéo ou carrousel.")
      if (block.type === 'carousel' && !ctx.ultra) fail("Le carrousel exige le mode Ultra Design, qui n'est pas activé.")

      const available = ctx.attachments ?? []
      if (available.length === 0) fail("Aucune pièce jointe : demande à l'utilisateur d'en joindre une dans la conversation.")
      if (!Array.isArray(input.attachments) || input.attachments.length === 0) {
        fail('`attachments` doit être une liste de numéros de pièces jointes.')
      }
      const picked = (input.attachments as unknown[]).map(ref => {
        const n = asInt(ref, '`attachments`')
        return available.find(a => a.id === n)
          ?? fail(`Pièce jointe ${n} inexistante. Disponibles : ${available.map(a => a.id).join(', ')}.`)
      })
      const wanted = block.type === 'video' ? 'video' : 'image'
      const wrong = picked.find(a => a.kind !== wanted)
      if (wrong) {
        fail(`La pièce jointe ${wrong.id} (${wrong.name}) est ${wrong.kind === 'video' ? 'une vidéo' : 'une image'} : ce bloc attend ${wanted === 'video' ? 'une vidéo' : 'une image'}.`)
      }

      let changes: Partial<BlockData>
      if (block.type === 'carousel') {
        const existing = input.replace === true ? [] : (block as { items?: unknown[] }).items ?? []
        if (existing.length + picked.length > MAX_CAROUSEL_ITEMS) fail(`Un carrousel est limité à ${MAX_CAROUSEL_ITEMS} images.`)
        const added = picked.map(a => ({ id: nextId(), src: a.key, alt: a.name, objectFit: 'cover' as const }))
        changes = { items: [...existing, ...added] } as Partial<BlockData>
      } else {
        if (picked.length !== 1) fail("Ce bloc n'accepte qu'une seule pièce jointe.")
        changes = (block.type === 'image'
          ? { src: picked[0].key, alt: picked[0].name }
          : { src: picked[0].key }) as Partial<BlockData>
      }
      const next = replaceSlide(slides, i, {
        ...slide,
        blocks: slide.blocks.map(b => (b.id === block.id ? ({ ...b, ...changes } as BlockData) : b)),
      })
      return ok(next, { id: block.id, placed: picked.map(a => a.id) }, 'Média ajouté', i)
    },
  },
}
