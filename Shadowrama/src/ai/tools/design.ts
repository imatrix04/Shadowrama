import { PICTOGRAM_IDS } from '../../blocks/iconArt'
import { applyTheme } from '../../design/applyTheme'
import { COMPOSITION_IDS, COMPOSITIONS, composeSlide, getComposition, pickVariant } from '../../design/compositions'
import type { CompositionId, Content, ContentKey, Item, Side } from '../../design/compositions'
import { reviewDeck, reviewSlide } from '../../design/review'
import type { Issue } from '../../design/review'
import { sceneBackground } from '../../design/scene'
import { THEMES, resolveTheme } from '../../design/themes'
import type { Slide, SlideTheme } from '../../types'
import { normalizeHex } from '../../utils/color'
import { DEFAULT_LEVEL } from '../designLevel'
import {
  MAX_SLIDES, asChartData, asImageAttachment, asInt, asObject, asTableCells, fail, ok, replaceSlide, slideIndex,
} from './shared'
import type { Input, ToolContext, ToolFamily } from './shared'

const MAX_ISSUES = 40
const MAX_BUILD_ROWS = 8
const MAX_BUILD_COLS = 6
const MAX_POINTS = 5
const CHART_KINDS = ['column', 'bar', 'line', 'area', 'pie', 'donut'] as const

const levelOf = (ctx: ToolContext) => ctx.level ?? DEFAULT_LEVEL

/** Thème en vigueur à cet endroit : celui de la diapositive précédente la plus proche, sinon de la suivante. */
export function themeAt(slides: Slide[], index: number): SlideTheme | undefined {
  return slides.slice(0, index).reverse().find(s => s.theme)?.theme ?? slides.slice(index).find(s => s.theme)?.theme
}

/** Thème et fond d'une nouvelle diapositive, pour prolonger la charte du diaporama. */
export function themedBase(slides: Slide[], index: number, ctx: ToolContext): Pick<Slide, 'theme' | 'background'> {
  const ref = themeAt(slides, index)
  const theme = resolveTheme(ref)
  if (!theme) return {}
  return { theme: ref, background: sceneBackground({ theme, level: levelOf(ctx), ultra: ctx.ultra, index, strong: false }) }
}

function asTheme(input: Input): SlideTheme {
  const id = input.theme
  if (typeof id !== 'string' || !THEMES.some(t => t.id === id)) {
    fail(`Thème inconnu : « ${String(id)} ». Disponibles : ${THEMES.map(t => t.id).join(', ')}.`)
  }
  const hex = (key: 'accent' | 'accent2') => {
    if (input[key] === undefined) return {}
    const color = typeof input[key] === 'string' ? normalizeHex(input[key]) : null
    return { [key]: color ?? fail(`\`${key}\` doit être une couleur #rrggbb.`) }
  }
  return { id: id as string, ...hex('accent'), ...hex('accent2') }
}

// ── Contenu d'une composition ────────────────────────────────────────────────

function asText(value: unknown, what: string): string {
  const text = typeof value === 'number' ? String(value) : value
  if (typeof text !== 'string') fail(`${what} doit être du texte.`)
  return (text as string).trim().slice(0, 600)
}

function asItems(value: unknown, [min, max]: [number, number], needsValue: boolean): Item[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    fail(`\`items\` doit être une liste de ${min} à ${max} éléments { title, text?, value? }. Au-delà, répartis-les sur plusieurs diapositives.`)
  }
  return (value as unknown[]).map((raw, i) => {
    const what = `\`items[${i}]`
    const o: Input = typeof raw === 'string' ? { title: raw } : asObject(raw, `${what}\``)
    const unknown = Object.keys(o).find(k => !['title', 'text', 'value', 'icon'].includes(k))
    if (unknown) fail(`Champ « ${unknown} » inconnu dans ${what}\` : title, text, value, icon.`)
    const item: Item = { title: asText(o.title, `${what}.title\``) }
    if (!item.title) fail(`${what}.title\` est vide.`)
    if (o.text !== undefined && o.text !== null) item.text = asText(o.text, `${what}.text\``) || undefined
    if (o.value !== undefined && o.value !== null) item.value = asText(o.value, `${what}.value\``) || undefined
    if (o.icon !== undefined && o.icon !== null) {
      if (!PICTOGRAM_IDS.includes(o.icon as string)) fail(`${what}.icon\` doit valoir : ${PICTOGRAM_IDS.join(', ')}.`)
      item.icon = o.icon as string
    }
    if (needsValue && !item.value) fail(`${what}.value\` est requis pour cette composition.`)
    return item
  })
}

function asSide(value: unknown, name: string): Side {
  const o = asObject(value, `\`${name}\``)
  if (!Array.isArray(o.points) || o.points.length < 1 || o.points.length > MAX_POINTS) {
    fail(`\`${name}.points\` doit être une liste de 1 à ${MAX_POINTS} textes courts.`)
  }
  return {
    title: asText(o.title, `\`${name}.title\``) || fail(`\`${name}.title\` est vide.`),
    points: (o.points as unknown[]).map((p, i) => asText(p, `\`${name}.points[${i}]\``) || fail(`\`${name}.points[${i}]\` est vide.`)),
  }
}

function asContent(id: CompositionId, raw: unknown, ctx: ToolContext): Content {
  const input = asObject(raw, '`content`')
  const { required, optional = [], items } = getComposition(id)
  const allowed = [...required, ...optional]
  const unknown = Object.keys(input).find(k => !(allowed as string[]).includes(k))
  if (unknown) fail(`Champ « ${unknown} » sans effet dans la composition ${id}. Champs : ${allowed.join(', ')}.`)

  const content: Content = {}
  for (const key of allowed) {
    const value = input[key]
    if (value === undefined || value === null || value === '') continue
    switch (key) {
      case 'items': content.items = asItems(value, items ?? [1, 6], id === 'stats' || id === 'timeline'); break
      case 'left': case 'right': content[key] = asSide(value, key); break
      case 'data': content.data = asChartData(value); break
      case 'chartKind':
        content.chartKind = CHART_KINDS.find(k => k === value) ?? fail(`\`chartKind\` doit valoir : ${CHART_KINDS.join(', ')}.`)
        break
      case 'cells': {
        const cells = asTableCells(value)
        if (cells.length > MAX_BUILD_ROWS || cells[0].length > MAX_BUILD_COLS) {
          fail(`Tableau limité ici à ${MAX_BUILD_ROWS} lignes × ${MAX_BUILD_COLS} colonnes : répartis-le sur plusieurs diapositives.`)
        }
        content.cells = cells
        break
      }
      case 'image': content.image = asImageAttachment(value, '`content.image`', ctx).key; break
      default: content[key] = asText(value, `\`content.${key}\``) || undefined
    }
  }
  const missing = required.find((key: ContentKey) => content[key] === undefined)
  if (missing) fail(`\`content.${missing}\` est requis pour la composition ${id}.`)
  return content
}

const describeIssues = (issues: Issue[]) => {
  const sorted = [...issues].sort((a, b) => Number(b.severity === 'erreur') - Number(a.severity === 'erreur') || a.slide - b.slide)
  return {
    errors: issues.filter(i => i.severity === 'erreur').length,
    notices: issues.filter(i => i.severity === 'avis').length,
    issues: sorted.slice(0, MAX_ISSUES),
    ...(sorted.length > MAX_ISSUES && { truncated: sorted.length - MAX_ISSUES }),
  }
}

/** Thèmes, compositions et contrôle qualité : le design à l'échelle du diaporama. */
export const designTools: ToolFamily = {
  defs: [
    {
      name: 'apply_theme',
      description:
        'Applique une charte graphique complète : palette, polices, fond, ambiance et transitions. Les diapositives '
        + 'existantes sont recolorées (textes, formes, tableaux, graphiques) sans changer leur contenu ni leur disposition ; '
        + 'les suivantes suivent le même thème. À appeler une fois avant build_slide pour un nouveau diaporama. '
        + `Thèmes : ${THEMES.map(t => `${t.id} (${t.dark ? 'sombre' : 'clair'} ; ${t.mood})`).join(' · ')}.`,
      input_schema: {
        type: 'object',
        properties: {
          theme: { type: 'string', enum: THEMES.map(t => t.id) },
          accent: { type: 'string', description: "Couleur de marque #rrggbb, seulement si l'utilisateur en donne une." },
          accent2: { type: 'string', description: 'Seconde couleur de marque #rrggbb.' },
          slides: { type: 'array', items: { type: 'integer' }, description: 'Diapositives à traiter. Toutes par défaut.' },
        },
        required: ['theme'],
      },
    },
    {
      name: 'build_slide',
      description:
        'Construit une diapositive complète à partir d\'un modèle : positions, tailles de texte, contrastes, fond, transition et '
        + 'mouvements sont réglés automatiquement selon le thème et le niveau de mise en scène. Tu choisis le modèle et tu rédiges. '
        + "Une diapositive vide en fin de diaporama est remplie, sinon une nouvelle est ajoutée. Un texte trop long est refusé avec la longueur possible. "
        + `Modèles : ${COMPOSITION_IDS.map(id => `${id} [${[...COMPOSITIONS[id].required, ...(getComposition(id).optional ?? []).map(k => `${k}?`)].join(', ')}] ${COMPOSITIONS[id].use}`
          + (COMPOSITIONS[id].variants.length > 1 ? ` Variantes : ${COMPOSITIONS[id].variants.join(', ')}.` : '')).join(' · ')}`,
      input_schema: {
        type: 'object',
        properties: {
          composition: { type: 'string', enum: COMPOSITION_IDS },
          content: {
            type: 'object',
            description: 'Uniquement les champs du modèle choisi.',
            properties: {
              title: { type: 'string' }, subtitle: { type: 'string' }, kicker: { type: 'string', description: 'Surtitre de 1 à 4 mots.' },
              text: { type: 'string' }, value: { type: 'string' }, label: { type: 'string' }, author: { type: 'string' }, button: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { title: { type: 'string' }, text: { type: 'string' }, value: { type: 'string' }, icon: { type: 'string', enum: PICTOGRAM_IDS, description: 'Modèles cards, list et steps. Pour tous les éléments ou aucun.' } },
                  required: ['title'],
                },
              },
              left: { type: 'object', properties: { title: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } } },
              right: { type: 'object', properties: { title: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } } },
              data: {
                type: 'array',
                items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' }, highlight: { type: 'boolean', description: 'Une ou plusieurs données : elles restent en couleur, les autres passent en gris.' }, note: { type: 'string', description: 'Message de cette donnée mise en avant (« +90 % au T4 »).' } }, required: ['label', 'value'] },
              },
              chartKind: { type: 'string', enum: [...CHART_KINDS] },
              unit: { type: 'string' },
              annotation: { type: 'string', description: 'Modèle chart : message très court affiché dans le graphique (« +90 % au T4 »).' },
              cells: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
              image: { type: 'integer', description: "Numéro d'une pièce jointe image." },
            },
          },
          variant: { type: 'string', description: "Facultatif : sans elle, les variantes alternent d'elles-mêmes." },
          position: { type: 'integer', description: 'Numéro que prendra la nouvelle diapositive. À la fin par défaut.' },
          replace: { type: 'integer', description: "Refait cette diapositive : TOUT son contenu est remplacé. Seulement si l'utilisateur demande de la refaire, ou si tu viens de la créer." },
          theme: { type: 'string', enum: THEMES.map(t => t.id), description: 'Pour cette diapositive seulement, si le diaporama n\'a pas de thème.' },
        },
        required: ['composition', 'content'],
      },
    },
    {
      name: 'review_presentation',
      description:
        'Contrôle qualité : textes qui débordent, chevauchements, contrastes faibles, blocs sans mouvement, transitions manquantes, '
        + 'répétitions, diapositives trop chargées. Les tailles sont estimées. À appeler après avoir créé ou refait des diapositives : '
        + 'corrige chaque « erreur » et les « avis » justifiés avant de répondre.',
      input_schema: {
        type: 'object',
        properties: { slides: { type: 'array', items: { type: 'integer' }, description: 'Diapositives à contrôler. Toutes par défaut.' } },
      },
    },
  ],
  handlers: {
    apply_theme(slides, input, ctx) {
      const ref = asTheme(input)
      const theme = resolveTheme(ref)!
      const targets = targetSlides(slides, input.slides)
      const next = applyTheme(slides, ref, targets, { ultra: ctx.ultra, level: levelOf(ctx) })
      return ok(next, {
        theme: theme.id, slides: [...targets].map(i => i + 1), colors: theme.colors, fonts: theme.fonts,
        review: describeIssues(reviewDeck(next, { ultra: ctx.ultra, level: levelOf(ctx) })
          .filter(i => i.severity === 'erreur' && targets.has(i.slide - 1))),
      }, `Thème ${theme.label}`)
    },

    build_slide(slides, input, ctx) {
      const id = COMPOSITION_IDS.find(c => c === input.composition)
        ?? fail(`Composition inconnue : « ${String(input.composition)} ». Disponibles : ${COMPOSITION_IDS.join(', ')}.`)
      if (id === 'chart' && !ctx.features?.chart) {
        fail("Le bloc Graphique est une fonctionnalité bêta, non activée : l'utilisateur doit l'activer dans Paramètres → Fonctionnalités.")
      }
      if (input.replace !== undefined && input.position !== undefined) fail('`replace` et `position` ne vont pas ensemble.')

      const last = slides.length - 1
      let index: number
      let replaced: Slide | undefined
      if (input.replace !== undefined) {
        index = slideIndex(slides, input.replace)
        replaced = slides[index]
      } else if (input.position !== undefined) {
        index = Math.min(slides.length + 1, Math.max(1, asInt(input.position, '`position`'))) - 1
      } else if (last >= 0 && slides[last].blocks.length === 0) {
        index = last
        replaced = slides[last]
      } else {
        index = slides.length
      }
      if (!replaced && slides.length >= MAX_SLIDES) fail(`Limite de ${MAX_SLIDES} diapositives atteinte.`)

      const ref = input.theme !== undefined ? asTheme({ theme: input.theme })
        : replaced?.theme ?? themeAt(slides, index)
          ?? fail("Ce diaporama n'a pas encore de thème : appelle d'abord apply_theme, ou donne `theme` pour cette seule diapositive.")
      const { variants } = getComposition(id)
      const variant = input.variant === undefined ? pickVariant(id, slides.slice(0, index))
        : variants.find(v => v === input.variant) ?? fail(`Variante inconnue pour ${id}. Disponibles : ${variants.join(', ')}.`)

      const level = levelOf(ctx)
      const built = composeSlide(id, variant, asContent(id, input.content, ctx), {
        theme: resolveTheme(ref)!, level, ultra: ctx.ultra, index,
      }, ref)
      if (built.problems.length > 0) fail(`Diapositive non créée. ${built.problems.join(' ; ')}. Raccourcis le texte ou répartis-le.`)

      const slide: Slide = replaced
        ? { ...built.slide, id: replaced.id, ...(replaced.duration !== undefined && { duration: replaced.duration }) }
        : built.slide
      const next = replaced ? replaceSlide(slides, index, slide) : [...slides.slice(0, index), slide, ...slides.slice(index)]
      const issues = reviewSlide(slide, index, { ultra: ctx.ultra, level })
      if (slides[index - 1]?.composition === id) {
        issues.push({ slide: index + 1, severity: 'avis', message: 'Même composition que la diapositive précédente.' })
      }
      return ok(next, {
        slide: index + 1, slideCount: next.length, composition: id, variant, ...(issues.length > 0 && { issues }),
      }, `Diapositive ${index + 1} : ${id.replace('_', ' ')}`, index)
    },

    review_presentation(slides, input, ctx) {
      const targets = targetSlides(slides, input.slides)
      const issues = reviewDeck(slides, { ultra: ctx.ultra, level: levelOf(ctx) }).filter(i => targets.has(i.slide - 1))
      const report = describeIssues(issues)
      const summary = report.errors > 0 ? `${report.errors} point${report.errors > 1 ? 's' : ''} à corriger` : 'rien à corriger'
      return ok(slides, report, `Contrôle qualité : ${summary}`)
    },
  },
}

function targetSlides(slides: Slide[], raw: unknown): Set<number> {
  if (raw === undefined) return new Set(slides.keys())
  if (!Array.isArray(raw) || raw.length === 0) fail('`slides` doit être une liste de numéros de diapositives.')
  return new Set((raw as unknown[]).map(n => slideIndex(slides, n)))
}
