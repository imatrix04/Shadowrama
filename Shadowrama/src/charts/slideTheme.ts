import { createContext } from 'react'
import { neutralTheme, resolveTheme } from '../design/themes'
import type { Theme } from '../design/themes'
import { mixHex } from '../design/contrast'
import type { Slide } from '../types'
import { normalizeHex } from '../utils/color'

/** Couleur moyenne du fond réellement affiché, pour une diapositive sans thème. */
function backdrop({ background }: Pick<Slide, 'background'>, ultra: boolean): string {
  if (ultra && background?.type === 'gradient' && background.gradient) return mixHex(background.gradient.from, background.gradient.to)
  // Image : contenu inconnu, on se fie à son voile, sinon on la suppose sombre.
  if (ultra && background?.type === 'image' && background.image) return normalizeHex(background.overlay?.color) ?? '#1f1b17'
  return normalizeHex(background?.color)
    ?? normalizeHex(getComputedStyle(document.documentElement).getPropertyValue('--slide-bg')) ?? '#1f1b17'
}

/** Thème d'une diapositive, ou palette par défaut accordée à son fond. */
export const themeOfSlide = (slide: Pick<Slide, 'background' | 'theme'>, ultra: boolean): Theme =>
  resolveTheme(slide.theme) ?? neutralTheme(backdrop(slide, ultra))

/** Thème de la diapositive qui porte le bloc. Posé partout où une diapositive est dessinée. */
export const SlideThemeContext = createContext<Theme | null>(null)
