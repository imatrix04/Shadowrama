import type { BlockConfig, BlockComponentProps, BlockData, BlockProperty } from '../types'
import type { ComponentType } from 'react'

import textConfig from './configs/text.config'
import titleConfig from './configs/title.config'
import imageConfig from './configs/image.config'
import shapeConfig from './configs/shape.config'
import iconConfig from './configs/icon.config'
import carouselConfig from './configs/carousel.config'
import webviewConfig from './configs/webview.config'
import videoConfig from './configs/video.config'
import chartConfig from './configs/chart.config'
import tableConfig from './configs/table.config'

import TextBlock from './registry/TextBlock'
import TitleBlock from './registry/TitleBlock'
import ImageBlock from './registry/ImageBlock'
import ShapeBlock from './registry/ShapeBlock'
import IconBlock from './registry/IconBlock'
import CarouselBlock from './registry/CarouselBlock'
import WebviewBlock from './registry/WebviewBlock'
import VideoBlock from './registry/VideoBlock'
import ChartBlock from './registry/ChartBlock'
import TableBlock from './registry/TableBlock'

export const BLOCKS_CONFIG: BlockConfig[] = [
  textConfig,
  titleConfig,
  imageConfig,
  shapeConfig,
  iconConfig,
  carouselConfig,
  videoConfig,
  chartConfig,
  tableConfig,
  webviewConfig,
]

export const BLOCKS_REGISTRY: Record<string, ComponentType<BlockComponentProps>> = {
  text: TextBlock as ComponentType<BlockComponentProps>,
  title: TitleBlock as ComponentType<BlockComponentProps>,
  image: ImageBlock as ComponentType<BlockComponentProps>,
  shape: ShapeBlock as ComponentType<BlockComponentProps>,
  icon: IconBlock as ComponentType<BlockComponentProps>,
  carousel: CarouselBlock as ComponentType<BlockComponentProps>,
  video: VideoBlock as ComponentType<BlockComponentProps>,
  webview: WebviewBlock as ComponentType<BlockComponentProps>,
  chart: ChartBlock as ComponentType<BlockComponentProps>,
  table: TableBlock as ComponentType<BlockComponentProps>,
}
/**
 * Champs valables pour tous les blocs, ajoutés après ceux du type.
 * Les déclarer ici évite de les recopier dans les quatre configs — et de les
 * oublier dans un cinquième bloc à venir.
 */
const COMMON_PROPERTIES: BlockProperty[] = [
  { key: 'opacity', label: 'Opacité', type: 'float' },
  { key: 'rotation', label: 'Rotation (°)', type: 'number' },
]

const CONFIG_BY_TYPE = new Map(BLOCKS_CONFIG.map(c => [c.type, c]))

export function getBlockConfig(type: string): BlockConfig | undefined {
  return CONFIG_BY_TYPE.get(type as BlockData['type'])
}

/**
 * Champs éditables d'un bloc, résolus à l'affichage depuis sa config.
 * Source de vérité unique : faire évoluer un `*.config.ts` s'applique aussi
 * aux projets déjà enregistrés.
 */
export function getBlockProperties(type: string): BlockProperty[] {
  const own = CONFIG_BY_TYPE.get(type as BlockData['type'])?.properties
  if (!own) return []
  return [...own, ...COMMON_PROPERTIES]
}

export function isKnownBlockType(type: unknown): type is BlockData['type'] {
  return typeof type === 'string' && CONFIG_BY_TYPE.has(type as BlockData['type'])
}