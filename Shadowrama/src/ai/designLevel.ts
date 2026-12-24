/**
 * Niveau de mise en scène demandé à l'assistant : jusqu'où aller dans les
 * mouvements, les effets et les transitions quand il crée ou embellit.
 */
export type DesignLevel = 'sobre' | 'dynamique' | 'spectaculaire'

export const DESIGN_LEVELS: { value: DesignLevel; label: string }[] = [
  { value: 'sobre', label: 'Sobre' },
  { value: 'dynamique', label: 'Dynamique' },
  { value: 'spectaculaire', label: 'Spectaculaire' },
]

export const DEFAULT_LEVEL: DesignLevel = 'dynamique'

export function parseDesignLevel(raw: unknown): DesignLevel {
  return DESIGN_LEVELS.find(l => l.value === raw)?.value ?? DEFAULT_LEVEL
}

/**
 * Niveau réellement applicable. « Spectaculaire » repose sur le mode Ultra
 * Design : si l'utilisateur coupe ce mode ensuite, on retombe sur « Dynamique »
 * au lieu de demander à l'IA des effets que ses outils refuseraient.
 */
export function effectiveLevel(level: DesignLevel, ultra: boolean): DesignLevel {
  return level === 'spectaculaire' && !ultra ? 'dynamique' : level
}
