/** Une donnée telle qu'elle est affichée : sa valeur et la position de son extrémité, le long de l'axe des valeurs. */
export interface Tip {
  value: number
  /** En pixels, dans le sens où la valeur grandit. */
  at: number
}

/** Pixels pour une unité de valeur, déduits de l'affichage ; `size` sert de repère quand tout est égal. */
export function pixelsPerUnit(tips: Tip[], size: number): number {
  const shown = tips.filter(t => t.value > 0).sort((a, b) => a.value - b.value)
  const [low, high] = [shown[0], shown[shown.length - 1]]
  if (high && high.value > low.value) {
    const slope = (high.at - low.at) / (high.value - low.value)
    if (slope > 0) return slope
  }
  return (size * 0.7) / (high?.value || 100)
}

/** Valeur après un glissement, arrondie à un pas lisible pour l'échelle du graphique. */
export function draggedValue(start: number, pixels: number, slope: number, max: number, whole: boolean): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(max, 1e-6) / 50))
  const grid = whole ? Math.max(1, step) : step
  const value = Math.max(0, Math.round((start + pixels / slope) / grid) * grid)
  return Number(value.toPrecision(12))
}
