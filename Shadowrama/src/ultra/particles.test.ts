import { describe, expect, it } from 'vitest'
import { parseManifestSlides } from '../utils/fileManager'
import { normalizeForm, samplePoints } from './particleForm'
import { depthScale, mergeParticles, quietness } from './particles'

describe('zones calmes et profondeur', () => {
  const zones = [{ x: 100, y: 100, width: 200, height: 50 }]
  it('efface dans le texte, en fondu autour, et pas au loin', () => {
    expect(quietness(150, 120, zones)).toBe(1)
    const edge = quietness(317, 120, zones)
    expect(edge).toBeGreaterThan(0.3)
    expect(edge).toBeLessThan(0.7)
    expect(quietness(500, 400, zones)).toBe(0)
    expect(quietness(150, 120, [])).toBe(0)
  })

  it('sans profondeur, tous les plans sont identiques', () => {
    expect(depthScale(0, 0)).toBe(1)
    expect(depthScale(1, 0)).toBe(1)
    expect(depthScale(0, 1)).toBeLessThan(0.5)
    expect(depthScale(1, 1)).toBeGreaterThan(1.5)
  })
})

describe('formation d’un mot', () => {
  it('répartit autant de points que demandé, tous dans le dessin, toujours aux mêmes places', () => {
    const inside = (x: number, y: number) => x >= 20 && x < 120 && y >= 30 && y < 70
    const points = samplePoints(inside, 200, 100, 200)
    expect(points).toHaveLength(200)
    expect(points.every(([x, y]) => inside(Math.floor(x * 200), Math.floor(y * 100)))).toBe(true)
    expect(samplePoints(inside, 200, 100, 200)).toEqual(points)
    expect(samplePoints(() => false, 200, 100, 50)).toEqual([])
  })

  it('borne les valeurs et refuse un mot vide, une icône inconnue ou un trait', () => {
    expect(normalizeForm({ kind: 'text', value: '  Bravo   à tous ', size: 9 })).toEqual({ kind: 'text', value: 'Bravo à tous', x: 0.5, y: 0.5, size: 1 })
    expect(normalizeForm({ kind: 'icon', value: 'coeur' })?.value).toBe('coeur')
    for (const bad of [null, { kind: 'text', value: ' ' }, { kind: 'icon', value: 'zzz' }, { kind: 'icon', value: 'trait-vague' }, { value: 'x' }]) {
      expect(normalizeForm(bad)).toBeUndefined()
    }
  })
})

describe('compatibilité des fichiers', () => {
  const open = (particles: object) => parseManifestSlides(JSON.stringify({
    version: 2, slides: [{ id: 1, blocks: [], background: { type: 'color', color: '#000000', particles } }],
  }))[0].background!.particles!

  it('un ancien champ de particules garde son rendu', () => {
    const old = open({ enabled: true, count: 50 })
    for (const key of ['depth', 'quiet', 'trail', 'burst', 'form']) expect(old).not.toHaveProperty(key)
  })

  it('relit les nouveaux réglages et répare ceux qui sont faux', () => {
    const form = { kind: 'icon' as const, value: 'fusee', x: 0.2, y: 0.3, size: 0.6 }
    const all = mergeParticles({ depth: 0.5, quiet: 0.8, trail: 0.4, burst: true, form })
    expect(open(all)).toEqual(all)
    expect(open({ enabled: true, depth: 'x', quiet: 7, form: { kind: 'icon', value: 'zzz' } })).toMatchObject({ quiet: 1 })
  })
})
