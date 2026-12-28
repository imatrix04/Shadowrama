// types.ts
import type { IconName } from './components/ui/Icon'
import type { FeatureKey } from './hooks/useFeatures'

export interface BlockProperty {
  key: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'color' | 'select' | 'float' | 'file'
      | 'shapePolygon' | 'icon' | 'boolean' | 'carouselItems' | 'url' | 'chartData' | 'tableData'
  options?: { label: string; value: string; /** Pile CSS pour afficher l'option dans sa propre police. */ fontFamily?: string }[]
  accept?: string
  /** Affiche le champ si la valeur du champ `key` vaut `value` ; `a|b` accepte plusieurs valeurs. */
  showIf?: { key: string; value: string }
  /** Se règle dans l'atelier du bloc (voir ChartStudio) : absent du menu contextuel. */
  studio?: boolean
}

export type AnimationType = 'fadeIn' | 'slideInLeft' | 'slideInRight' | 'slideInUp' | 'zoomIn' | 'none'

export interface AnimationConfig {
  type: AnimationType
  duration?: number   // secondes, défaut 0.6
  delay?: number      // secondes, défaut 0
  ease?: string       // ex: 'power2.out', défaut 'power2.out'
}


// ── Mode Ultra Design ───────────────────────────────────────────────────────
// Tout est optionnel : un projet créé en mode simple reste valide, et un projet
// Ultra s'ouvre en mode simple — les effets et séquences sont alors ignorés au
// rendu, mais conservés dans le fichier.

export interface Shadow {
  x: number
  y: number
  blur: number
  color: string
}

export interface Glow {
  blur: number
  color: string
}

export interface Gradient {
  from: string
  to: string
  /** Degrés. 0 = de bas en haut, 90 = de gauche à droite. */
  angle: number
}

export interface CornerRadius {
  tl: number
  tr: number
  br: number
  bl: number
}

/**
 * Verre dépoli (« glassmorphism ») : floute ce qui se trouve DERRIÈRE le bloc,
 * avec une teinte translucide et un liseré clair.
 */
export interface Glass {
  /** Flou de l'arrière-plan, en pixels. */
  blur: number
  /** Teinte du verre. */
  tint: string
  /** Opacité de la teinte, 0–1. */
  opacity: number
  /** Arrondi des coins, en pixels. */
  radius: number
  /** Réagit à la souris : reflet qui suit le curseur, flou renforcé au survol.
   *  Faux : verre statique, identique en permanence. */
  reactive: boolean
  // Réglages ajoutés ensuite : tous optionnels, pour que les projets déjà
  // enregistrés gardent leur rendu (voir resolveGlass pour les valeurs par défaut).
  /** Saturation de l'arrière-plan, en %. 100 = neutre. */
  saturate?: number
  /** Intensité du liseré lumineux, 0–1. */
  border?: number
  /** Grain de givre, 0–1. */
  grain?: number
  /** Seconde teinte : la teinte devient un dégradé diagonal tint → tint2. */
  tint2?: string
  /** Intensité du reflet qui suit la souris, 0–1 (mode réactif). */
  sheen?: number
  /** Inclinaison 3D vers le curseur, en degrés max (mode réactif). 0 = aucune. */
  tilt?: number
  /** Balayage lumineux automatique, indépendant de la souris. */
  shine?: boolean
}

/** Effets visuels avancés, appliqués par-dessus le rendu propre au bloc. */
export interface BlockEffects {
  shadow?: Shadow
  glow?: Glow
  glass?: Glass
  /** Remplace la couleur unie du bloc quand il en accepte une (forme, texte). */
  gradient?: Gradient
  /** Flou gaussien, en pixels. */
  blur?: number
  /** 1 = neutre. */
  brightness?: number
  saturate?: number
  contrast?: number
  blendMode?: 'normal' | 'multiply' | 'screen' | 'overlay' | 'difference' | 'exclusion' | 'luminosity'
  /** Arrondi par coin, indépendant du `borderRadius` simple. */
  corners?: CornerRadius
  textStroke?: { width: number; color: string }
  /** Flottement doux en boucle, amplifié au survol de la souris. */
  float?: { amplitude: number; duration: number }
}

/** Propriétés animables. Toutes optionnelles : une étape ne touche que ce qu'elle nomme. */
export interface Keyframe {
  opacity?: number
  /** Décalages en pixels, relatifs à la position du bloc. */
  x?: number
  y?: number
  scale?: number
  /** Degrés, en plus de la rotation propre au bloc. */
  rotate?: number
  skewX?: number
  skewY?: number
  blur?: number
  /** Décalages en pourcentage de la taille du bloc (ou du fragment de texte). */
  xPercent?: number
  yPercent?: number
  /** Rotations 3D, en degrés. */
  rotateX?: number
  rotateY?: number
  /** Partie masquée depuis chaque bord : haut, droite, bas, gauche, en pourcentage.
   *  Négatif : la zone visible déborde du bloc, pour ne pas rogner une ombre. */
  inset?: [number, number, number, number]
  /** Écart entre les couches rouge et cyan d'une image « glitch », en pixels. */
  chroma?: number
}

export interface AnimationStep {
  to: Keyframe
  /** Secondes. */
  duration: number
  ease?: string
}

/** `emphasis` : mise en valeur, jouée une fois le bloc en place. */
export type MotionPhase = 'in' | 'out' | 'emphasis'

/** Côté d'où vient (entrée) ou vers lequel part (sortie) un mouvement. */
export type MotionSide = 'left' | 'top' | 'right' | 'bottom'

export interface MotionPreset {
  id: string
  label: string
  tier: 'basic' | 'ultra'
  phase: MotionPhase
  family: 'fondu' | 'glissement' | 'echelle' | 'rotation' | 'flou' | 'texte' | 'masque' | '3d' | 'effet' | 'boucle'
  from: Keyframe
  steps: AnimationStep[]
  split?: 'chars' | 'words'
  /** Côté d'origine. Présent : le mouvement peut venir des quatre côtés. */
  side?: MotionSide
  /** Point fixe d'une rotation 3D, en pourcentage du bloc. Absent = le centre. */
  origin?: [number, number]
  /** Mise en valeur : secondes de repos entre deux passages. */
  pause?: number
  /** Mécanique propre (voir ultra/emphasis, et ultra/timeline pour les entrées). `steps` n'en donne que la durée. */
  kind?: 'shine' | 'kenburns' | 'draw' | 'count'
  /** Types de blocs sur lesquels le mouvement a un effet. Absent = tous. */
  only?: string[]
}

/** Réglages d'une phase sur un bloc donné. */
export interface MotionSettings {
  preset: string
  /** Multiplicateur de la durée du preset. 1 = durée d'origine. */
  speed?: number
  /** Secondes avant le démarrage. */
  delay?: number
  /** Décalage entre les fragments d'un texte découpé, en secondes. */
  stagger?: number
  /** Côté choisi, pour un mouvement qui en a un. Absent = celui du preset. */
  side?: MotionSide
  /** Ampleur, 0.25 à 2. 1 = celle du preset. */
  intensity?: number
  /** Mise en valeur : false la joue une seule fois. */
  loop?: boolean
}

export interface BlockMotion {
  in?: MotionSettings
  out?: MotionSettings
  emphasis?: MotionSettings
}

// Champs communs à TOUS les blocs, quel que soit leur type.
// Les descripteurs de champs éditables ne sont volontairement PAS stockés ici :
// ils sont résolus depuis BLOCKS_CONFIG via `getBlockProperties(block.type)`.
// Les embarquer dans le bloc les figeait dans le fichier .shma, si bien qu'un
// projet enregistré ne voyait jamais les champs ajoutés dans les versions
// suivantes.
export interface BaseBlockData {
  id: number
  x: number
  y: number
  width: number
  height: number
  zIndex?: number
  animation?: AnimationConfig
  /** 0–1. Était propre aux formes ; remontée ici pour valoir aussi pour le
   *  texte, les titres et les images. La clé étant inchangée, les projets
   *  enregistrés restent lisibles. */
  opacity?: number
  /** Degrés, sens horaire. Appliquée au rendu du bloc (voir Block.tsx). */
  rotation?: number
  /** Police du texte (nom du catalogue, voir utils/fonts). Absent = police par défaut. Sans effet
   *  sur les blocs sans texte (image, forme, vidéo…). */
  fontFamily?: string
  /** Mode Ultra Design : effets visuels avancés. */
  effects?: BlockEffects
  /** Mode Ultra Design : séquences d'entrée et de sortie. Prend le pas sur
   *  `animation`, conservée pour les projets antérieurs. */
  motion?: BlockMotion
}

// ── Un type par bloc, avec SES props spécifiques ──

export type ImageFit = 'cover' | 'contain' | 'fill'

/**
 * Champs de rendu d'une image, partagés par le bloc image et par chaque vue
 * d'un carrousel. Source de vérité unique : ajouter un réglage ici le rend
 * disponible des deux côtés (voir blocks/registry/ImageSurface).
 */
export interface MediaFrameData {
  borderRadius?: number
  objectFit?: ImageFit
  /** Découpe le média dans la forme du polygone (voir utils/shapePolygon). */
  shapeMode?: 'none' | 'grid'
  customShape?: [number, number][]
}

export interface ImageRenderData extends MediaFrameData {
  src: string
  alt?: string
}

export interface ImageBlockData extends BaseBlockData, ImageRenderData {
  type: 'image'
}

// ── Carrousel (mode Ultra Design) ───────────────────────────────────────────

/** Une vue du carrousel : tous les réglages d'un bloc image, par image. */
export interface CarouselItem extends ImageRenderData {
  id: number
  /** Légende en surimpression. Vide = aucune. */
  caption?: string
}

export type CarouselTransition =
  | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down'
  | 'fade' | 'zoom' | 'flip' | 'stack'

export interface CarouselBlockData extends BaseBlockData {
  type: 'carousel'
  items: CarouselItem[]
  transition?: CarouselTransition
  /** Durée d'un changement de vue, en secondes. */
  transitionSeconds?: number
  /** Courbe CSS (`cubic-bezier(...)`, `ease-in-out`…). */
  ease?: string
  autoplay?: boolean
  /** Secondes d'affichage d'une vue avant la suivante. */
  interval?: number
  /** Revient à la première vue après la dernière. */
  loop?: boolean
  pauseOnHover?: boolean
  showArrows?: boolean
  showDots?: boolean
  controlColor?: string
  /** Arrondi du cadre, indépendant de celui de chaque image. */
  borderRadius?: number
  backgroundColor?: string
  /** Lent zoom sur la vue affichée (effet Ken Burns). */
  kenBurns?: boolean
}

export type ShapeKind =
  | 'rectangle' | 'circle' | 'triangle'
  | 'arrow-up' | 'arrow-down' | 'arrow-left' | 'arrow-right'
  | 'line' | 'star' | 'hexagon' | 'grid'

export interface ShapeBlockData extends BaseBlockData {
  type: 'shape'
  shape: ShapeKind
  backgroundColor: string
  borderRadius?: number
  borderColor?: string
  borderWidth?: number
  /** Polygone dessiné à la main, utilisé quand `shape === 'grid'`. */
  customShape?: [number, number][]
}

/** Icône, ou trait dessiné à la main (voir blocks/iconArt). */
export interface IconBlockData extends BaseBlockData {
  type: 'icon'
  icon: string
  color?: string
  /** 0.5 à 6, 2 par défaut. */
  strokeWidth?: number
}

export interface TextBlockData extends BaseBlockData {
  type: 'text'
  content: string
  fontSize?: number
  color?: string
  textAlign?: 'left' | 'center' | 'right'
  /** Alignement dans la hauteur du bloc : le texte était toujours collé en haut. */
  verticalAlign?: 'top' | 'middle' | 'bottom'
  fontWeight?: 'normal' | 'bold'
  fontStyle?: 'normal' | 'italic'
  /** Multiplicateur (1.4 = 140 %). */
  lineHeight?: number
  /** En pixels, peut être négatif. */
  letterSpacing?: number
}

export interface TitleBlockData extends BaseBlockData {
  type: 'title'
  content: string
  fontSize?: number
  color?: string
  textAlign?: 'left' | 'center' | 'right'
  /** Alignement dans la hauteur du bloc : le texte était toujours collé en haut. */
  verticalAlign?: 'top' | 'middle' | 'bottom'
  fontWeight?: 'normal' | 'bold'
  fontStyle?: 'normal' | 'italic'
  /** Multiplicateur (1.4 = 140 %). */
  lineHeight?: number
  /** En pixels, peut être négatif. */
  letterSpacing?: number
}

// ── Page web ────────────────────────────────────────────────────────────────

/**
 * Une page web vivante, affichée dans un `<webview>` Electron : on peut y
 * naviguer, cliquer, saisir, aussi bien dans l'éditeur (après un double-clic)
 * qu'en présentation.
 */
export interface WebviewBlockData extends BaseBlockData {
  type: 'webview'
  /** Page de départ, toujours en http(s) (voir utils/webUrl). Vide = pas encore choisie. */
  url: string
  /** Barre de navigation (précédent, suivant, recharger, adresse). Vrai par défaut. */
  showToolbar?: boolean
  borderRadius?: number
}

     // ── Vidéo ───────────────────────────────────────────────────────────────────

export interface VideoBlockData extends BaseBlockData, MediaFrameData {
  type: 'video'
  /** Clé média (`media/vid-….mp4`). Vide = pas encore choisie. */
  src: string
  autoplay?: boolean
  loop?: boolean
  muted?: boolean
  /** 0–1. */
  volume?: number
  showControls?: boolean
  /** Multiplicateur de vitesse, 1 = normale. */
  playbackRate?: number
  /** Secondes. */
  startTime?: number
  /** Secondes ; 0 ou absent = jusqu'à la fin. */
  endTime?: number
}

// ── Graphique ───────────────────────────────────────────────────────────────

export type ChartKind = 'column' | 'bar' | 'line' | 'area' | 'pie' | 'donut'

/** Une donnée du graphique : une barre, un point ou une part de camembert. */
export interface ChartDatum {
  id: number
  label: string
  /** Positive ou nulle : les valeurs négatives sont ramenées à 0 au rendu. */
  value: number
  /** Remplace la couleur calculée (palette ou couleur unique) pour cette donnée. */
  color?: string
  /** Donnée mise en avant : elle garde sa couleur, celles qui ne le sont pas passent en gris. */
  highlight?: boolean
  /** Place dans l'ordre de présentation des données mises en avant ; sans elle, l'ordre du graphique. */
  rank?: number
  /** Message de cette donnée (« +90 % au T4 »), quand elle est mise en avant. */
  note?: string
}

export type ChartEase = 'smooth' | 'bounce' | 'linear'

/** « theme » suit le thème de la diapositive ; « classic » est le rendu des projets antérieurs aux styles. */
export type ChartLookId = 'theme' | 'keynote' | 'neon' | 'glass' | 'editorial' | 'classic'

/** Comment s'enchaînent en présentation les données, la mise en avant et le chiffre géant. */
export type ChartStory = 'click' | 'auto' | 'none'

/**
 * Graphique dessiné en SVG, sans dépendance. L'animation ne tourne qu'en
 * présentation et dans l'éditeur (`mode`) ; vignettes et export PowerPoint
 * montrent toujours le graphique terminé.
 */
export interface ChartBlockData extends BaseBlockData {
  type: 'chart'
  chartKind: ChartKind
  data: ChartDatum[]
  /** Style (voir `charts/look`). Absent = classique. */
  look?: ChartLookId
  /** Déroulé en présentation ; « click » par défaut. Sans effet en style classique. */
  story?: ChartStory
  /** Titre affiché en haut du bloc. */
  title?: string
  /** Message à retenir (« +90 % au T4 ») : celui de la première donnée mise en avant si elle n'a pas de `note`, sinon placé sous le titre. */
  annotation?: string
  /** Libellé sous le total, au centre de l'anneau. */
  totalLabel?: string
  /** Palette (une couleur par donnée) ou couleur unique (`accentColor`). */
  colorMode?: 'palette' | 'single'
  accentColor?: string
  /** Couleur des textes et du quadrillage. */
  textColor?: string
  fontSize?: number
  /** Texte accolé aux valeurs : « % », « k€ »… */
  unit?: string
  showLabels?: boolean
  showValues?: boolean
  showGrid?: boolean
  /** Légende (camembert et anneau). */
  showLegend?: boolean
  /** Courbe lissée (courbe et aire). */
  smooth?: boolean
  /** Épaisseur de l'anneau, 0.2–0.9 (anneau). */
  ringWidth?: number
  backgroundColor?: string
  borderRadius?: number
  /** Anime l'apparition du graphique. */
  animated?: boolean
  /** Durée de l'animation, en secondes. */
  animSeconds?: number
  /** Attente avant le départ, en secondes. */
  animDelay?: number
  animEase?: ChartEase
  /** Les données apparaissent l'une après l'autre plutôt que toutes ensemble. */
  cascade?: boolean
}

// ── Tableau ─────────────────────────────────────────────────────────────────

/**
 * Tableau de texte : une grille régulière de cellules, colonnes et lignes de
 * tailles égales. Rendu en HTML, exporté en tableau PowerPoint natif et
 * reconstruit depuis un tableau PowerPoint à l'import.
 */
export interface TableBlockData extends BaseBlockData {
  type: 'table'
  /** Lignes de cellules ; toutes de même longueur (voir utils/table). */
  cells: string[][]
  /** La première ligne est un en-tête. Vrai par défaut. */
  headerRow?: boolean
  fontSize?: number
  /** Couleur du texte du corps ; absent = couleur du thème. */
  textColor?: string
  textAlign?: 'left' | 'center' | 'right'
  headerColor?: string
  headerTextColor?: string
  /** Lignes alternées teintées. */
  striped?: boolean
  stripeColor?: string
  borderColor?: string
  borderWidth?: number
  /** Fond du corps du tableau. */
  backgroundColor?: string
  borderRadius?: number
}

// ── L'union discriminée ──
export type BlockData =
  | ImageBlockData
  | ShapeBlockData
  | IconBlockData
  | TextBlockData
  | TitleBlockData
  | CarouselBlockData
  | WebviewBlockData
  | VideoBlockData
  | ChartBlockData
  | TableBlockData

export interface BlockConfig {
  type: BlockData['type']
  label: string
  /** Nom d'icône (voir components/ui/Icon). */
  icon: IconName
  /** Réservé au mode Ultra Design : masqué de la palette sans lui, mais un
   *  bloc déjà posé reste dans le projet (rendu dégradé, voir CarouselBlock). */
  ultraOnly?: boolean
  /** Bloc en bêta : proposé seulement si cette fonctionnalité est activée dans
   *  les Paramètres. Un bloc déjà posé reste affiché et modifiable. */
  beta?: FeatureKey
  defaultProps: Partial<BlockData>
  properties: BlockProperty[]
}

export interface BlockComponentProps<T extends BlockData = BlockData> {
  block: T
  onUpdate?: (id: number, changes: Partial<T>) => void
  isEditing?: boolean
  onStartEdit?: () => void
  onStopEdit?: () => void
  /** Mode Ultra Design. Absent = rendu statique (vignettes du panneau diapos). */
  ultra?: boolean
  mode?: 'edit' | 'present'
  /** Diaporama automatique : vidéos et carrousels défilent d'eux-mêmes. */
  autoRun?: boolean
  /** Graphique : étape de son récit à montrer (voir `charts/story`). */
  step?: number
  /** Graphique arrivé par morphing : ses données sont déjà en place. */
  settled?: boolean
}

/** Transition appliquée EN ENTRANT sur cette diapositive. */
export interface SlideTransitionSettings {
  preset: string
  /** Multiplicateur de la durée du preset. 1 = durée d'origine. */
  speed?: number
}

// ── Particules d'arrière-plan (mode Ultra Design) ───────────────────────────

export type ParticleShape =
  | 'circle' | 'glow' | 'square' | 'triangle' | 'star' | 'ring' | 'line' | 'cross'
  /** Image importée (voir `ParticleSettings.image`). */
  | 'image'

export type ParticleMotion =
  /** Dérive libre, direction aléatoire par particule. */
  | 'drift'
  /** Flux dirigé, orienté par `direction`. */
  | 'stream'
  /** Bulles montantes. */
  | 'rise'
  /** Neige / pluie. */
  | 'fall'
  /** Rotation autour du centre de la diapositive. */
  | 'swirl'
  /** Ondulation sinusoïdale horizontale. */
  | 'wave'
  /** Quasi immobiles, respiration d'échelle. */
  | 'pulse'

export type ParticleMouseMode = 'none' | 'repel' | 'attract' | 'grow' | 'connect'

export interface ParticleLinks {
  enabled: boolean
  /** Distance maximale, en pixels, entre deux particules reliées. */
  distance: number
  width: number
  /** Vide = la couleur de la particule d'origine. */
  color?: string
}

export interface ParticleMouse {
  mode: ParticleMouseMode
  /** Rayon d'influence du curseur, en pixels. */
  radius: number
  /** 0–2. */
  strength: number
}

/**
 * Champ de particules posé par-dessus le fond, sous les blocs.
 *
 * Tous les champs sont requis : la lecture d'un projet passe par
 * `mergeParticles` (voir ultra/particles), qui complète ce qui manque.
 */
export interface ParticleSettings {
  enabled: boolean
  count: number
  shape: ParticleShape
  motion: ParticleMotion
  /** Multiplicateur. 1 = vitesse de référence. */
  speed: number
  /** Rayon moyen, en pixels. */
  size: number
  /** 0–1 : dispersion des tailles autour de `size`. */
  sizeVariation: number
  opacity: number
  /** 1 à 4 couleurs, tirées au sort par particule. */
  colors: string[]
  /** Halo, en pixels (0 = aucun). */
  glow: number
  /** Fusion additive : les particules s'éclaircissent en se superposant. */
  additive: boolean
  /** Scintillement de l'opacité. */
  twinkle: boolean
  /** Rotation propre des formes non circulaires. */
  rotate: boolean
  /** Degrés, utilisé par `motion: 'stream'`. 0 = vers la droite. */
  direction: number
  links: ParticleLinks
  mouse: ParticleMouse
  /** Clé média (voir mediaStore) ou URL de l'image des particules, pour
   *  `shape: 'image'`. Optionnel : sans image, la forme retombe sur des points. */
  image?: string
  /** Teint l'image avec les couleurs des particules (utile pour un pictogramme
   *  blanc ou noir). Sinon l'image garde ses propres couleurs. */
  imageTint?: boolean
  /** Profondeur, 0–1 : les particules proches sont plus grosses, plus vives et suivent davantage le curseur. */
  depth?: number
  /** Les particules jaillissent du centre à l'arrivée sur la diapositive. */
  burst?: boolean
  /** Zones calmes, 0–1 : à quel point les particules s'effacent derrière les textes. */
  quiet?: number
  /** Traînée, 0–1 (0 = aucune). */
  trail?: number
  /** Mot ou icône que les particules viennent former. */
  form?: ParticleForm
}

export interface ParticleForm {
  kind: 'text' | 'icon'
  /** Le mot, ou l'identifiant de l'icône. */
  value: string
  /** Centre, en fraction de la diapositive. */
  x: number
  y: number
  /** Hauteur, en fraction de celle de la diapositive. */
  size: number
}

export type LivingKind = 'aurora' | 'waves' | 'rays' | 'grid'

/** Décor animé posé sur le fond (voir ultra/livingBackground). */
export interface LivingBackground {
  kind: LivingKind
  /** 1 à 4 couleurs « #rrggbb ». */
  colors: string[]
  speed: number
  /** 0–1. */
  opacity: number
  /** Grain de pellicule, 0–1. */
  grain: number
}

/**
 * Fond d'une diapositive.
 *
 * Hors mode Ultra Design, seul `type: 'color'` a un effet au rendu (voir
 * `getSlideBackgroundStyle`) : dégradé, image et particules restent enregistrés
 * dans le projet mais inertes, comme les transitions et séquences Ultra.
 */
export interface SlideBackground {
  type: 'color' | 'gradient' | 'image'
  /** Couleur du type 'color'. Pour un dégradé ou une image : fond de repli hors mode Ultra Design. */
  color?: string
  /** Réutilise le type existant des dégradés de bloc (from/to/angle). */
  gradient?: Gradient
  /** Anime doucement le dégradé en boucle. Ignoré hors type 'gradient'. */
  animated?: boolean
  /** Clé média (voir mediaStore) pour une image importée, ou URL directe. */
  image?: string
  imageFit?: 'cover' | 'contain'
  /** Superposition unie par-dessus le fond, pour garder le texte lisible sur
   *  une image ou un dégradé chargé. */
  overlay?: { color: string; opacity: number }
  /** Champ de particules animé, indépendant du type de fond. */
  particles?: ParticleSettings
  /** Décor animé, sous les particules et indépendant du type de fond. */
  living?: LivingBackground
}

export interface Slide {
  id: number
  blocks: BlockData[]
  transition?: SlideTransitionSettings
  background?: SlideBackground
  /** Secondes d'affichage en diaporama automatique. Absent = durée par défaut. */
  duration?: number
  /** Charte graphique posée par l'assistant (voir design/themes). Les blocs gardent leurs
   *  propres couleurs : ce champ sert à prolonger la charte sur les diapositives suivantes. */
  theme?: SlideTheme
  /** Modèle de mise en page d'origine (voir design/compositions), pour varier d'une diapositive à l'autre. */
  composition?: string
}

export interface SlideTheme {
  id: string
  /** Couleurs de marque, à la place de celles du thème (« #rrggbb »). */
  accent?: string
  accent2?: string
}

// ── Numérotation des diapositives ────────────────────────────────────────────
// Réglage de PROJET (et non de diapositive) : il vit hors de l'historique.

export type NumberingFormat = 'n' | 'n-total' | 'nn' | 'roman'

export type NumberingPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'

/** Pose de départ du mode manuel : le numéro rejoint son état de repos. */
export interface NumberingCustomMotion {
  from: Keyframe
  /** Secondes. */
  duration: number
  ease: string
}

/** Animation d'entrée du numéro. Réservée au mode Ultra Design (enregistrée,
 *  mais inerte hors Ultra). */
export interface NumberingAnimation {
  /** Id d'un preset d'entrée, `count` (compteur) ou `custom` (manuel). */
  preset: string
  speed?: number
  delay?: number
  custom?: NumberingCustomMotion
}

export interface SlideNumbering {
  enabled: boolean
  format: NumberingFormat
  position: NumberingPosition
  /** Pixels, sur la diapositive de 960×540. */
  size: number
  /** Absent = couleur automatique, lisible sur le fond de la diapositive. */
  color?: string
  opacity: number
  bold: boolean
  /** Numéro de la première diapositive. */
  startAt: number
  /** Pas de numéro sur la première diapositive (page de titre). */
  skipFirst: boolean
  animation?: NumberingAnimation
}

/** État d'une couche de diapositive pendant une transition. */
export interface SlideKeyframe {
  opacity?: number
  /** Pourcentage de la largeur/hauteur de la diapositive. */
  xPercent?: number
  yPercent?: number
  scale?: number
  rotateY?: number
  rotateZ?: number
  blur?: number
}

export interface SlideTransition {
  id: string
  label: string
  /** `ultra` n'est proposé qu'en mode Ultra Design. */
  tier: 'basic' | 'ultra'
  /** Secondes. */
  duration: number
  ease?: string
  /** Cible de la diapositive qui s'en va (elle part de l'état neutre). */
  from: SlideKeyframe
  /** État de départ de la diapositive qui arrive (elle rejoint l'état neutre). */
  to: SlideKeyframe
  /** Ajoute une perspective au conteneur, nécessaire aux rotations 3D. */
  perspective?: boolean
  /** Mécanique propre, que deux états de couche ne suffisent pas à décrire (voir
   *  slideTransitionRunner). `from` et `to` sont alors vides. */
  kind?: 'morph' | 'iris' | 'curtain' | 'mosaic' | 'cube' | 'panel'
  /** Conseil d'emploi, montré à l'utilisateur et lu par l'IA. */
  hint?: string
}

// ── Échappatoire typée pour les composants génériques (panneau de propriétés) ──
// On centralise le seul endroit où on accède dynamiquement par clé.
export function getBlockField(block: BlockData, key: string): unknown {
  return (block as unknown as Record<string, unknown>)[key]
}

export function setBlockField<T extends BlockData>(
  block: T,
  key: string,
  value: unknown
): T {
  return { ...block, [key]: value }
}