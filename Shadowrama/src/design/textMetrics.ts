/**
 * Estimation de la place prise par un texte, sans navigateur : les outils de
 * l'assistant sont des fonctions pures, ils ne peuvent pas mesurer un élément.
 *
 * Largeurs moyennes, en fraction de la taille de police, relevées dans les
 * polices embarquées et regroupées par famille de caractères : étroits, larges,
 * majuscules, chiffres, minuscules, espace.
 */
type Widths = [narrow: number, wide: number, upper: number, digit: number, lower: number, space: number]

const FONT_WIDTHS: Record<string, { regular: Widths; bold: Widths }> = {
  'Inter': { regular: [0.314, 0.948, 0.671, 0.6, 0.579, 0.281], bold: [0.346, 0.974, 0.69, 0.627, 0.601, 0.237] },
  'Montserrat': { regular: [0.288, 1.006, 0.704, 0.602, 0.609, 0.262], bold: [0.322, 1.024, 0.722, 0.627, 0.637, 0.283] },
  'Lato': { regular: [0.29, 0.88, 0.651, 0.58, 0.521, 0.193], bold: [0.3, 0.893, 0.656, 0.58, 0.534, 0.193] },
  'Merriweather': { regular: [0.354, 0.996, 0.673, 0.596, 0.568, 0.237], bold: [0.37, 1.014, 0.687, 0.609, 0.585, 0.237] },
  'IBM Plex Mono': { regular: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6], bold: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6] },
  'Bricolage Grotesque': { regular: [0.259, 0.899, 0.627, 0.585, 0.568, 0.253], bold: [0.293, 0.94, 0.654, 0.607, 0.594, 0.23] },
  'Space Grotesk': { regular: [0.307, 0.886, 0.618, 0.599, 0.594, 0.257], bold: [0.33, 0.878, 0.62, 0.601, 0.59, 0.254] },
  'Playfair Display': { regular: [0.302, 0.853, 0.632, 0.486, 0.526, 0.249], bold: [0.321, 0.878, 0.668, 0.527, 0.539, 0.233] },
  'Oswald': { regular: [0.24, 0.761, 0.476, 0.472, 0.418, 0.229], bold: [0.287, 0.798, 0.522, 0.508, 0.473, 0.256] },
  'Bebas Neue': { regular: [0.269, 0.57, 0.383, 0.4, 0.389, 0.16], bold: [0.269, 0.57, 0.383, 0.4, 0.389, 0.16] },
  'IM Fell English': { regular: [0.298, 0.843, 0.712, 0.442, 0.478, 0.218], bold: [0.298, 0.843, 0.712, 0.442, 0.478, 0.218] },
  'Caveat': { regular: [0.257, 0.628, 0.5, 0.45, 0.368, 0.242], bold: [0.26, 0.63, 0.504, 0.449, 0.374, 0.242] },
  'Dancing Script': { regular: [0.27, 0.71, 0.58, 0.524, 0.389, 0.26], bold: [0.295, 0.747, 0.618, 0.558, 0.399, 0.26] },
  'Pacifico': { regular: [0.362, 0.913, 0.779, 0.522, 0.451, 0.265], bold: [0.362, 0.913, 0.779, 0.522, 0.451, 0.265] },
  'Permanent Marker': { regular: [0.382, 0.898, 0.654, 0.554, 0.544, 0.37], bold: [0.382, 0.898, 0.654, 0.554, 0.544, 0.37] },
}

/** Police héritée par un bloc sans `fontFamily` (voir --heading dans le thème). */
const DEFAULT_FONT = 'Bricolage Grotesque'
/** Les moyennes sous-estiment certains mots : on compte un peu plus large. */
const SAFETY = 1.05
/** Sur quelques signes (« 3 M€ »), rien ne compense l'écart à la moyenne : marge plus large. */
const SHORT_TEXT = 8
const SHORT_SAFETY = 1.14
/** Marges intérieures du bloc texte (voir createTextualBlock). */
const PAD_X = 12
const PAD_Y = 8

export interface TextStyle {
  fontFamily?: string
  bold?: boolean
  lineHeight?: number
  letterSpacing?: number
}

function charWidth(char: string, w: Widths): number {
  if (/\s/.test(char)) return w[5]
  if (/[iljtfrI.,;:'’!|()[\]·-]/.test(char)) return w[0]
  if (/[mwMWœŒæÆ%@—…]/.test(char)) return w[1]
  if (/[0-9€$£]/.test(char)) return w[3]
  if ((char.codePointAt(0) ?? 0) > 0x2000 && !/[«»“”‘–•]/.test(char)) return 1.2
  return char !== char.toLowerCase() ? w[2] : w[4]
}

export function textWidth(text: string, fontSize: number, style: TextStyle = {}): number {
  const font = FONT_WIDTHS[style.fontFamily || DEFAULT_FONT] ?? FONT_WIDTHS[DEFAULT_FONT]
  const widths = style.bold ? font.bold : font.regular
  let total = 0
  for (const char of text) total += charWidth(char, widths) * fontSize * SAFETY + (style.letterSpacing ?? 0)
  return total
}

export interface TextMeasure {
  lines: number
  /** Hauteur du texte, marges du bloc comprises. */
  height: number
  /** Largeur de la ligne la plus longue. */
  width: number
  /** Un mot est plus large que le bloc : il serait coupé n'importe où. */
  brokenWord: boolean
}

/** Mise à la ligne mot à mot dans un bloc de largeur `width`, comme le navigateur. */
export function measureText(text: string, fontSize: number, width: number, style: TextStyle = {}): TextMeasure {
  const available = Math.max(1, width - PAD_X)
  const margin = text.length <= SHORT_TEXT ? SHORT_SAFETY : 1
  const space = textWidth(' ', fontSize, style) * margin
  let lines = 0
  let widest = 0
  let brokenWord = false
  for (const paragraph of text.split('\n')) {
    let current = 0
    lines++
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const w = textWidth(word, fontSize, style) * margin
      // Un mot seul s'écarte plus de la moyenne qu'une ligne : on se garde de le couper.
      if (w * 1.08 > available) {
        brokenWord = true
        lines += Math.max(0, Math.ceil(w / available) - 1)
      }
      if (current > 0 && current + space + w > available) {
        lines++
        current = w
      } else {
        current += (current > 0 ? space : 0) + w
      }
      widest = Math.max(widest, Math.min(current, available))
    }
  }
  return { lines, width: widest, height: lines * fontSize * (style.lineHeight ?? 1.4) + PAD_Y, brokenWord }
}

export interface FitBox { width: number; height: number; max: number; min: number }

const fitsAt = (text: string, size: number, box: FitBox, style: TextStyle) => {
  const m = measureText(text, size, box.width, style)
  return !m.brokenWord && m.height <= box.height
}

/** Plus grande taille à laquelle le texte tient dans la boîte, ou null si même `min` déborde. */
export function fitFontSize(text: string, box: FitBox, style: TextStyle = {}): number | null {
  for (let size = box.max; size >= box.min; size -= size > 40 ? 2 : 1) {
    if (fitsAt(text, size, box, style)) return size
  }
  return null
}

/** Longueur approximative qui tiendrait à la taille minimale : sert à dire de combien raccourcir. */
export function maxLength(text: string, box: FitBox, style: TextStyle = {}): number {
  let low = 0
  let high = text.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (fitsAt(text.slice(0, mid), box.min, box, style)) low = mid
    else high = mid - 1
  }
  return low
}
