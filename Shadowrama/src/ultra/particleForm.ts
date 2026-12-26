import type { ParticleForm } from '../types'
import { iconArt, isDoodle, isIconId } from '../blocks/iconArt'

export const MAX_FORM_TEXT = 24
/** En dessous, un mot ou une icône n'est plus reconnaissable. */
export const MIN_FORM_PARTICLES = 220
export const DEFAULT_FORM: ParticleForm = { kind: 'text', value: 'Bravo', x: 0.5, y: 0.5, size: 0.4 }

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback

/** Formation lue dans un fichier ou demandée par l'IA ; undefined si elle est inexploitable. */
export function normalizeForm(raw: unknown): ParticleForm | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const f = raw as Record<string, unknown>
  const kind = f.kind === 'text' || f.kind === 'icon' ? f.kind : undefined
  const value = typeof f.value === 'string' ? f.value.replace(/\s+/g, ' ').trim().slice(0, MAX_FORM_TEXT) : ''
  if (!kind || !value || (kind === 'icon' && (!isIconId(value) || isDoodle(value)))) return undefined
  return {
    kind, value,
    x: clamp(f.x, 0, 1, DEFAULT_FORM.x), y: clamp(f.y, 0, 1, DEFAULT_FORM.y), size: clamp(f.size, 0.1, 1, DEFAULT_FORM.size),
  }
}

/**
 * `count` points répartis sur les pixels pleins d'un dessin, en coordonnées 0–1.
 *
 * Une grille régulière dont le pas s'ajuste au nombre voulu : tirés au hasard, les
 * points feraient des paquets et des trous, et une lettre se lirait mal.
 */
export function samplePoints(filled: (x: number, y: number) => boolean, width: number, height: number, count: number): [number, number][] {
  let area = 0
  for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) if (filled(x, y)) area += 4
  if (area === 0 || count <= 0) return []
  let step = Math.sqrt(area / count)
  let points: [number, number][] = []
  // Le pas théorique tombe un peu à côté sur des traits fins : on le resserre jusqu'à en avoir assez.
  for (let attempt = 0; attempt < 12; attempt++) {
    points = []
    for (let y = step / 2, row = 0; y < height; y += step, row++) {
      for (let x = row % 2 ? step : step / 2; x < width; x += step) {
        if (filled(Math.floor(x), Math.floor(y))) points.push([x / width, y / height])
      }
    }
    if (points.length >= count || step <= 1) break
    step = Math.max(1, step * 0.95)
  }
  // Mélange fixe : une particule garde sa place d'une diapositive à l'autre.
  const order = points.map((p, i) => ({ p, k: (i * 7919 + 13) % 10007 })).sort((a, b) => a.k - b.k)
  return order.slice(0, count).map(o => o.p)
}

/** Places à prendre par les particules, en fraction de la diapositive. Vide si le dessin est impossible. */
export function formPoints(form: ParticleForm, count: number, aspect: number): [number, number][] {
  const height = 360
  const width = Math.round(height * aspect)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  const size = form.size * height
  ctx.translate(form.x * width, form.y * height)
  if (form.kind === 'text') {
    const font = (px: number) => `600 ${px}px Inter, "Segoe UI", sans-serif`
    ctx.font = font(size)
    const fit = Math.min(1, (width * 0.92) / Math.max(1, ctx.measureText(form.value).width))
    ctx.font = font(size * fit)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(form.value, 0, 0)
  } else {
    const { paths, viewBox: [w], stroke } = iconArt(form.value, 24, 24)
    ctx.scale(size / w, size / w)
    ctx.translate(-w / 2, -w / 2)
    Object.assign(ctx, { lineWidth: stroke * 1.1, lineCap: 'round', lineJoin: 'round' })
    for (const d of paths) ctx.stroke(new Path2D(d))
  }
  const { data } = ctx.getImageData(0, 0, width, height)
  return samplePoints((x, y) => data[(y * width + x) * 4 + 3] > 120, width, height, count)
}
