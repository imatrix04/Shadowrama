import type { BlockConfig } from '../../types'
import { DEFAULT_ICON, DEFAULT_ICON_STROKE } from '../iconArt'

const iconConfig: BlockConfig = {
  type: 'icon',
  label: 'Icône',
  icon: 'smile',
  defaultProps: {
    icon: DEFAULT_ICON,
    // Pas de couleur ici : elle est posée à la création d'après le fond (voir addBlock dans Editor.tsx).
    strokeWidth: DEFAULT_ICON_STROKE,
    width: 120,
    height: 120,
  },
  properties: [
    { key: 'icon', label: 'Icône ou trait', type: 'icon' },
    { key: 'color', label: 'Couleur', type: 'color' },
    { key: 'strokeWidth', label: 'Épaisseur du trait', type: 'float' },
  ],
}

export default iconConfig
