import { describe, expect, it } from 'vitest'
import { parseFeatures } from './useFeatures'

describe('parseFeatures', () => {
  it('verrouille tout par défaut', () => {
    expect(parseFeatures(null)).toEqual({ alignment: false, chart: false, mistral: false })
    expect(parseFeatures('')).toEqual({ alignment: false, chart: false, mistral: false })
  })

  it('déverrouille chaque fonctionnalité indépendamment', () => {
    expect(parseFeatures('{"chart":true}')).toEqual({ alignment: false, chart: true, mistral: false })
    expect(parseFeatures('{"alignment":true,"chart":true}')).toEqual({ alignment: true, chart: true, mistral: false })
  })

  it("ne déverrouille que sur un « true » explicite", () => {
    expect(parseFeatures('{"alignment":true}')).toEqual({ alignment: true, chart: false, mistral: false })
    expect(parseFeatures('{"alignment":"true"}')).toEqual({ alignment: false, chart: false, mistral: false })
    expect(parseFeatures('{"alignment":1}')).toEqual({ alignment: false, chart: false, mistral: false })
  })

  it('ignore les clés inconnues', () => {
    expect(parseFeatures('{"nimporte":true}')).toEqual({ alignment: false, chart: false, mistral: false })
  })

  it('reste verrouillé quand le stockage est corrompu', () => {
    expect(parseFeatures('{pas du json')).toEqual({ alignment: false, chart: false, mistral: false })
    expect(parseFeatures('42')).toEqual({ alignment: false, chart: false, mistral: false })
    expect(parseFeatures('null')).toEqual({ alignment: false, chart: false, mistral: false })
  })
})
