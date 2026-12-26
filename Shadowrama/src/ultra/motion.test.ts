import gsap from 'gsap'
import { afterEach, describe, expect, it } from 'vitest'
import type { BlockData, MotionSettings } from '../types'
import { runEmphasis } from './emphasis'
import { MOTION_PRESETS, getPreset, hasIntensity, resolvePreset } from './presets'
import { buildTimeline, splitText } from './timeline'

afterEach(() => { document.body.innerHTML = ''; gsap.globalTimeline.clear() })

const from = (id: string, settings: Partial<MotionSettings>) => resolvePreset(getPreset(id)!, settings).from

describe('resolvePreset', () => {
  it('rend le preset tel quel sans réglage, et ignore un réglage invalide', () => {
    for (const preset of MOTION_PRESETS) {
      expect(resolvePreset(preset, {})).toBe(preset)
      expect(resolvePreset(preset, { side: 'nord' as never, intensity: NaN })).toBe(preset)
    }
  })

  it('fait venir un mouvement du côté choisi', () => {
    expect(from('slide-left', { side: 'right' })).toMatchObject({ x: 120, y: 0 })
    expect(from('slide-left', { side: 'top' })).toMatchObject({ x: 0, y: -120 })
    expect(from('slide-up', { side: 'left' })).toMatchObject({ x: -40, y: 0 })
    // Depuis la gauche, c'est d'abord le bord droit qui est masqué ; depuis le haut, le bas.
    expect(from('wipe', {}).inset).toEqual([-20, 100, -20, -20])
    expect(from('wipe', { side: 'top' }).inset).toEqual([-20, -20, 100, -20])
    expect(resolvePreset(getPreset('door')!, { side: 'right' }).origin).toEqual([100, 50])
    expect(from('pop', { side: 'right' })).toEqual(getPreset('pop')!.from)
  })

  it('règle l’ampleur sans toucher à l’opacité ni au masque', () => {
    expect(from('fade-up', { intensity: 0.5 })).toMatchObject({ opacity: 0, y: 20 })
    expect(from('zoom-in', { intensity: 2 }).scale).toBeCloseTo(0.6)
    expect(from('open-center', { intensity: 2 }).inset).toEqual([50, 50, 50, 50])
    expect(hasIntensity(getPreset('fade')!)).toBe(false)
    expect(hasIntensity(getPreset('pulse')!)).toBe(true)
  })
})

describe('buildTimeline', () => {
  it('laisse le bloc en place, sans masque ni pivot déplacé, après chaque entrée', () => {
    for (const preset of MOTION_PRESETS.filter(p => p.phase === 'in' && !p.split)) {
      const el = document.body.appendChild(document.createElement('div'))
      const built = buildTimeline(el, { settings: { preset: preset.id }, rest: { opacity: 1, rotation: 0 } })!
      built.timeline.progress(1)
      expect(['', 'none'], preset.id).toContain(el.style.clipPath)
      expect(['', '50% 50%'], preset.id).toContain(el.style.transformOrigin)
      expect(['', '1'], preset.id).toContain(el.style.opacity)
    }
  })
})

it('garde les lettres d’un mot ensemble pendant un découpage', () => {
  const el = document.createElement('p')
  el.innerText = 'Deux mots'
  const { fragments, restore } = splitText(el, 'chars')
  expect(fragments).toHaveLength(8)
  expect([...el.children].map(word => word.textContent)).toEqual(['Deux', 'mots'])
  restore()
})

it('compte un chiffre puis rend le texte d’origine', () => {
  const el = document.body.appendChild(document.createElement('div'))
  const text = el.appendChild(document.createElement('p'))
  text.innerText = '1 250 €'
  Object.defineProperty(text, 'innerHTML', { value: '1 250 €', writable: true })
  const built = buildTimeline(el, { settings: { preset: 'count-up' }, rest: { opacity: 1, rotation: 0 }, textElement: text })!
  expect(text.textContent).toBe('0 €')
  built.timeline.progress(1)
  expect(text.textContent).toBe('1\u00a0250 €')
  built.cleanup()
  expect(text.style.cssText).toBe('')
})

it('trace une icône puis ne laisse aucun style', () => {
  const el = document.body.appendChild(document.createElement('div'))
  el.innerHTML = '<svg><path data-draw=""></path><path data-draw=""></path></svg>'
  const built = buildTimeline(el, { settings: { preset: 'draw' }, rest: { opacity: 1, rotation: 0 } })!
  const [first] = el.querySelectorAll<SVGPathElement>('path')
  expect(first.style.opacity).toBe('0')
  built.timeline.progress(1)
  expect(parseFloat(first.style.strokeDashoffset)).toBe(0)
  expect(el.style.opacity).toBe('1')
  built.cleanup()
  for (const p of el.querySelectorAll<SVGPathElement>('path')) expect(p.style.cssText).toBe('')
})

describe('mise en valeur', () => {
  it('revient au repos à chaque passage', () => {
    for (const preset of MOTION_PRESETS.filter(p => p.phase === 'emphasis' && !p.kind)) {
      const last: Record<string, unknown> = {}
      for (const step of preset.steps) Object.assign(last, step.to)
      for (const [key, value] of Object.entries(last)) expect(value, `${preset.id}.${key}`).toBe(key === 'scale' ? 1 : 0)
    }
  })

  it('ne laisse rien dans le bloc une fois arrêtée', () => {
    const shape = { id: 1, type: 'shape', shape: 'rectangle', x: 0, y: 0, width: 10, height: 10 } as BlockData
    for (const block of [shape, { ...shape, type: 'title' } as BlockData, { ...shape, type: 'image' } as BlockData]) {
      for (const preset of MOTION_PRESETS.filter(p => p.phase === 'emphasis')) {
        const frame = document.body.appendChild(document.createElement('div'))
        const content = frame.appendChild(document.createElement('div'))
        content.innerHTML = block.type === 'image' ? '<img alt="">' : ''
        const before = content.innerHTML
        const running = runEmphasis({ frame, content, block }, { preset: preset.id }, 0)
        if (!running) { expect(preset.id).toBe('ken-burns'); continue }
        running.timeline.totalTime(0.2)
        running.timeline.kill()
        running.cleanup()
        expect(content.innerHTML.replace(' style=""', ''), preset.id).toBe(before)
        expect(content.style.cssText, preset.id).toBe('')
        expect(frame.style.transform, preset.id).toBe('')
      }
    }
  })
})
