/** Mélange CSS : fonctionne aussi avec les couleurs rgba() choisies par l'utilisateur. */
export const mix = (from: string, to: string, t: number) =>
  t <= 0 ? from : t >= 1 ? to : `color-mix(in srgb, ${to} ${Math.round(t * 1000) / 10}%, ${from})`

export const fade = (color: string, opacity: number) => `color-mix(in srgb, ${color} ${Math.round(opacity * 1000) / 10}%, transparent)`

export const halo = (color: string, size: number, strength: number): React.CSSProperties | undefined =>
  strength > 0.01 && size > 0.5
    ? { filter: `drop-shadow(0 0 ${Math.round(size * 10) / 10}px ${fade(color, strength)})` }
    : undefined
