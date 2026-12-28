import ClassicChart from '../../charts/ClassicChart'
import StoryChart from '../../charts/StoryChart'
import type { BlockComponentProps, ChartBlockData } from '../../types'

/**
 * Bloc graphique. Un graphique sans style (projets antérieurs aux styles) garde son
 * rendu d'origine ; les autres sont mis en scène d'après leur thème (voir `charts/`).
 */
export default function ChartBlock(props: BlockComponentProps<ChartBlockData>) {
  const { look } = props.block
  return !look || look === 'classic' ? <ClassicChart {...props} /> : <StoryChart {...props} />
}
