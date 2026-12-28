import { useState, useEffect, useRef, useCallback } from 'react'
import { flushSync } from 'react-dom'
import { useBlockAnimation } from '../../hooks/useBlockAnimation'
import type { Slide, SlideNumbering, BlockData } from '../../types'
import { BLOCKS_REGISTRY } from '../../blocks'
import { EffectLayer } from '../../ultra/effects'
import { viewBlock } from '../../ultra/effectStyle'
import { buildTimeline, exitRestVars } from '../../ultra/timeline'
import { getPreset, presetDuration } from '../../ultra/presets'
import { EARLY_ENTRANCE, getSlideTransition, transitionDuration } from '../../ultra/slideTransitions'
import { runSlideTransition } from '../../ultra/slideTransitionRunner'
import { matchBlocks } from '../../ultra/morph'
import type { MorphPair } from '../../ultra/morph'
import { resolveTheme } from '../../design/themes'
import { SlideThemeContext, themeOfSlide } from '../../charts/slideTheme'
import { slideSteps, stagesAt, storySeconds } from '../../charts/story'
import { leaveEmphasis, resumeEmphasis, runEmphasis } from '../../ultra/emphasis'
import { getSlideBackgroundStyle, getSlideLiving, getSlideParticles } from '../../ultra/slideBackground'
import floatStyles from './BlockFloat.module.css'
import styles from './PresentationMode.module.css'
import LivingLayer from './LivingLayer'
import ParticleLayer from './ParticleLayer'
import { quietZones } from '../../design/quietZones'
import SlideNumber from './SlideNumber'
import Icon from '../ui/Icon'
import { slideDuration } from '../../utils/slideshow'
import gsap from 'gsap'

interface Props {
  slides: Slide[]
  numbering: SlideNumbering
  onClose: () => void
  /** Hors mode Ultra, la présentation ignore effets et séquences. */
  ultra: boolean
  /** Diaporama automatique : enchaîne les diapositives en boucle. */
  auto?: boolean
}

/** Temps nécessaire pour que toutes les sorties d'une diapositive s'achèvent. */
function exitDuration(slide: Slide, staying: ReadonlySet<number>): number {
  let longest = 0
  for (const block of slide.blocks) {
    if (staying.has(block.id)) continue
    const settings = block.motion?.out
    const preset = getPreset(settings?.preset)
    if (!settings || !preset) continue
    longest = Math.max(longest, (settings.delay ?? 0) + presetDuration(preset, settings.speed ?? 1))
  }
  return longest
}

const NONE: ReadonlySet<number> = new Set()

/** Arrivée par une transition qui laisse entrer les blocs avant sa fin. */
interface Arrival {
  /** Morphing seulement. */
  pairs: MorphPair[] | null
  /** Blocs déjà en place : ils ne rejouent pas leur entrée. */
  ids: ReadonlySet<number>
  /** Attente des autres. Reste la même une fois la transition finie : la changer relancerait leur entrée. */
  delay: number
}

const CONTROLS_REVEAL_ZONE_PX = 80
const CONTROLS_HIDE_DELAY_MS = 1500

/** Diapositive telle qu'elle s'affiche dans ce mode. */
const viewSlide = (slide: Slide, ultra: boolean): Slide => ({ ...slide, blocks: slide.blocks.map(b => viewBlock(b, ultra)) })

// Petit composant wrapper qui applique le hook par bloc
function AnimatedBlockWrapper({ block, isActive, exiting, animate = true, still = false, morphedFrom, entranceDelay = 0, ultra, autoRun, step }: {
  autoRun?: boolean
  /** Étape du récit d'un graphique. */
  step?: number
  block: BlockData
  isActive: boolean
  exiting: boolean
  /** false = couche sortante figée, ne rejoue ni entrée ni sortie */
  animate?: boolean
  /** Le bloc passe d'une diapositive à l'autre par morphing : ni entrée, ni pose de sortie. */
  still?: boolean
  /** Bloc de la diapositive précédente dont il prend la suite. */
  morphedFrom?: number
  /** délai ajouté à l'entrée, le temps que la transition de diapo se termine */
  entranceDelay?: number
  /** Transmis aux blocs qui ont un rendu Ultra propre (carrousel). */
  ultra?: boolean
}) {

  const ref = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const opacity = block.opacity ?? 1
  const rotation = block.rotation ?? 0

  // Une séquence Ultra prend le pas sur l'ancienne animation simple. Le hook
  // historique n'est appelé que si aucune séquence n'est définie, sinon les deux
  // écriraient sur le même élément.
  const motionIn = block.motion?.in
  const motionOut = block.motion?.out
  // L'état de repos est communiqué au hook : sans lui, GSAP terminerait sur une
  // opacité de 1 et une rotation nulle, effaçant les réglages du bloc.
  useBlockAnimation(ref, motionIn || still ? undefined : block.animation, isActive, { opacity, rotation }, !animate, entranceDelay)

  useEffect(() => {
    const el = ref.current
    if (!el || (still && !exiting)) return

    if (!animate) {
      if (motionOut) {
        const preset = getPreset(motionOut.preset)
        if (preset) gsap.set(el, exitRestVars(preset, { opacity, rotation }, motionOut))
      }
      return
    }

    const settings = exiting ? motionOut : motionIn
    if (!settings || !isActive) return

    const built = buildTimeline(el, {
      settings: exiting ? settings : { ...settings, delay: (settings.delay ?? 0) + entranceDelay },
      rest: { opacity, rotation },
      textElement: textRef.current?.querySelector<HTMLElement>('[data-text-content]') ?? null,
    })
    if (!built) return

    built.timeline.eventCallback('onComplete', built.cleanup)
    return () => {
      built.timeline.kill()
      built.cleanup()
    }
  }, [motionIn, motionOut, exiting, isActive, opacity, rotation, animate, still, entranceDelay])

  // Mise en valeur, une fois le bloc en place.
  const emphasis = block.motion?.emphasis
  const emphasisRef = useRef<HTMLDivElement>(null)
  const entrance = still ? 0
    : motionIn ? (motionIn.delay ?? 0) + presetDuration(getPreset(motionIn.preset) ?? { steps: [] }, motionIn.speed ?? 1)
      : block.animation && block.animation.type !== 'none' ? (block.animation.delay ?? 0) + (block.animation.duration ?? 0.6) : 0
  const latestBlock = useRef(block)
  useEffect(() => { latestBlock.current = block })

  useEffect(() => {
    const [frame, content] = [emphasisRef.current, textRef.current]
    if (!emphasis || !isActive || !frame || !content) return
    const id = latestBlock.current.id
    const resumed = resumeEmphasis(animate ? morphedFrom : id, emphasis.preset)
    // La couche sortante garde la pose où sa diapositive l'a laissée.
    if (!animate && resumed === undefined) return
    const running = runEmphasis(
      { frame, content, block: latestBlock.current }, emphasis,
      resumed === undefined ? entranceDelay + entrance + (emphasis.delay ?? 0) : 0,
    )
    if (!running) return
    if (resumed !== undefined) running.timeline.totalTime(resumed)
    if (!animate) running.timeline.pause()
    return () => {
      if (animate) leaveEmphasis(id, emphasis.preset, running.timeline)
      running.timeline.kill()
      running.cleanup()
    }
  }, [emphasis, isActive, animate, morphedFrom, entranceDelay, entrance])

  const BlockComponent = BLOCKS_REGISTRY[block.type]
  if (!BlockComponent) return null

  // `block` est déjà la version filtrée par viewBlock() (voir renderBlocks plus
  // bas) : hors Ultra, `effects` est déjà vidé, donc rien de plus à vérifier ici.
  const floatFx = block.effects?.float

  return (
    <div
      ref={ref}
      data-block-id={block.id}
      className={styles.blockWrapper}
      style={{
        left: block.x, top: block.y, width: block.width, height: block.height,
        zIndex: block.zIndex ?? 0,
        // Cas sans animation : GSAP ne touche pas l'élément, le style porte tout.
        opacity,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
      }}
    >
      <div
        className={`${floatStyles.floatOuter} ${floatFx ? floatStyles.active : ''}`}
        style={floatFx ? {
          '--float-amplitude': `${floatFx.amplitude}px`,
          '--float-duration': `${floatFx.duration}s`,
        } as React.CSSProperties : undefined}
      >
        <div className={`${floatStyles.floatInner} ${floatFx ? floatStyles.active : ''}`}>
          <div ref={emphasisRef} style={{ width: '100%', height: '100%' }}>
          <EffectLayer block={block}>
            <div ref={textRef} style={{ width: '100%', height: '100%' }}>
                            <BlockComponent
                block={block}
                onUpdate={() => {}}
                isEditing={false}
                ultra={ultra}
                autoRun={animate ? autoRun : undefined}
                // La couche sortante (`animate` faux) reste inerte : une page web
                // y serait rechargée le temps d'une transition.
                mode={animate ? 'present' : undefined}
                // Un graphique arrivé par morphing est déjà dessiné.
                settled={still}
                step={step}
                onStartEdit={() => {}}
                onStopEdit={() => {}}
              />
            </div>
          </EffectLayer>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function PresentationMode({ slides, numbering, onClose, ultra, auto = false }: Props) {
  const [current, setCurrent] = useState(0)
  // Diapositive en cours de sortie : on laisse les séquences se dérouler avant
  // de basculer, sinon les blocs disparaîtraient d'un coup.
  const [exiting, setExiting] = useState(false)
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Pendant une transition, la diapositive sortante reste montée en même temps
  // que l'entrante : les deux couches s'animent en sens inverse.
  const [outgoing, setOutgoing] = useState<number | null>(null)
  /** Blocs qui restent affichés pendant les sorties, car le morphing va les emporter. */
  const [staying, setStaying] = useState<ReadonlySet<number>>(NONE)
  const [arrival, setArrival] = useState<Arrival | null>(null)
  /** Clics déjà passés sur la diapositive : ses graphiques se racontent avant qu'on la quitte. */
  const [step, setStep] = useState(0)
  /** Étape où la diapositive sortante s'est arrêtée. */
  const [outgoingStep, setOutgoingStep] = useState(0)
  const backdropRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const outgoingRef = useRef<HTMLDivElement>(null)
  const incomingRef = useRef<HTMLDivElement>(null)
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [scale, setScale] = useState(1)
  const [controlsVisible, setControlsVisible] = useState(true)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    window.electronAPI?.setFullScreen(true)
    return () => {
      window.electronAPI?.setFullScreen(false)
    }
  }, [])

  // ── Scale automatique selon la taille de l'écran
  useEffect(() => {
    const updateScale = () => {
      const el = wrapperRef.current
      if (!el) return
      const availW = el.clientWidth
      const availH = el.clientHeight
      const scaleX = availW / 960
      const scaleY = availH / 540
      setScale(Math.min(scaleX, scaleY))
    }

    updateScale()
    window.addEventListener('resize', updateScale)
    return () => window.removeEventListener('resize', updateScale)
  }, [])

  /**
   * Change de diapositive en laissant d'abord jouer les séquences de sortie.
   *
   * Sans cette attente, changer de diapo faisait disparaître les blocs
   * instantanément : les sorties étaient définies mais jamais déclenchées.
   */
  const goTo = useCallback((target: number) => {
    const index = Math.min(Math.max(target, 0), slides.length - 1)
    if (index === current || exitTimer.current || transitionTimer.current) return

    // La transition est portée par la diapositive dans laquelle on ENTRE.
    const settings = slides[index].transition
    const transition = getSlideTransition(settings?.preset)
    // Une transition Ultra reste inerte hors du mode : cohérent avec les effets
    // et les séquences, qui sont eux aussi neutralisés.
    const usable = transition && (ultra || transition.tier === 'basic') ? transition : undefined

    const seconds = usable ? transitionDuration(usable, settings?.speed ?? 1) : 0
    const pairs = usable?.kind === 'morph' ? matchBlocks(viewSlide(slides[current], ultra), viewSlide(slides[index], ultra)) : null
    const kept = pairs ? new Set(pairs.map(p => p.from)) : NONE

    // Rendu synchrone : la transition démarre avant que l'écran ne montre la
    // nouvelle diapositive déjà en place.
    const startTransition = () => {
      flushSync(() => {
        setExiting(false)
        setArrival(usable?.kind ? { pairs, ids: new Set(pairs?.map(p => p.to)), delay: seconds * EARLY_ENTRANCE } : null)
        setStaying(kept)
        if (seconds > 0) setOutgoing(current)
        setOutgoingStep(step)
        setCurrent(index)
        // En reculant, on retrouve la diapositive telle qu'on l'avait quittée.
        setStep(index < current && !auto ? slideSteps(slides[index].blocks) : 0)
      })
      if (seconds <= 0) return
      transitionTimer.current = setTimeout(() => {
        transitionTimer.current = null
        setOutgoing(null)
      }, seconds * 1000)
    }

    // Reculer doit rester instantané, y compris en mode Ultra : on ne fait
    // patienter que quand on avance, pour laisser la mise en scène se jouer.
    // Sans ça, revenir en arrière (ex: pour répondre à une question) oblige
    // à subir toute la sortie de la diapo courante avant de basculer.
    const goingForward = index > current
    const wait = ultra && goingForward ? exitDuration(slides[current], kept) : 0
    if (wait <= 0) {
      startTransition()
      return
    }

    setStaying(kept)
    setExiting(true)
    exitTimer.current = setTimeout(() => {
      exitTimer.current = null
      startTransition()
    }, wait * 1000)
  }, [current, slides, ultra, step, auto])

  // En diaporama automatique, les graphiques se déroulent d'eux-mêmes.
  const steps = auto ? 0 : slideSteps(slides[current].blocks)
  const forward = useCallback(() => {
    // Une étape pendant une transition passerait inaperçue.
    if (step >= steps) goTo(current + 1)
    else if (!exitTimer.current && !transitionTimer.current) setStep(step + 1)
  }, [step, steps, goTo, current])
  const backward = useCallback(() => {
    if (step <= 0) goTo(current - 1)
    else if (!exitTimer.current && !transitionTimer.current) setStep(step - 1)
  }, [step, goTo, current])

  // Joue la transition une fois les deux couches montées.
  useEffect(() => {
    if (outgoing === null) return
    const settings = slides[current]?.transition
    const transition = getSlideTransition(settings?.preset)
    if (!transition || !stageRef.current || !outgoingRef.current || !incomingRef.current) return

    const accents = resolveTheme(slides[current].theme)?.colors
    const running = runSlideTransition({
      stage: stageRef.current,
      outgoing: outgoingRef.current,
      incoming: incomingRef.current,
      transition,
      speed: settings?.speed ?? 1,
      colors: accents && [accents.accent, accents.accent2],
      morph: arrival?.pairs ? {
        from: viewSlide(slides[outgoing], ultra), to: viewSlide(slides[current], ultra), pairs: arrival.pairs, backdrop: backdropRef.current,
      } : undefined,
    })
    return running.finish
  }, [outgoing, current, slides, arrival, ultra])

  // Une transition en cours ne doit pas survivre à la fermeture.
  useEffect(() => () => {
    if (exitTimer.current) clearTimeout(exitTimer.current)
    if (transitionTimer.current) clearTimeout(transitionTimer.current)
  }, [])

  // ── Diaporama automatique : passe à la suivante après la durée propre à la
  // diapositive, puis repart de la première après la dernière. Le minuteur
  // redémarre à chaque changement (aussi après une navigation manuelle) et
  // n'est armé qu'une fois la transition terminée.
  const transitioning = outgoing !== null || exiting
  useEffect(() => {
    if (!auto || transitioning || slides.length < 2) return
    const timer = setTimeout(() => {
      goTo(current + 1 < slides.length ? current + 1 : 0)
      // Un graphique qui se raconte n'est pas coupé avant la fin.
    }, Math.max(slideDuration(slides[current]), storySeconds(slides[current].blocks)) * 1000)
    return () => clearTimeout(timer)
  }, [auto, transitioning, current, slides, goTo])

  // ── Clavier
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') forward()
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') backward()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [forward, backward, onClose])

  // ── Affichage/masquage des contrôles selon la position de la souris
  const handleMouseMove = (e: React.MouseEvent) => {
    const distanceFromBottom = window.innerHeight - e.clientY

    if (distanceFromBottom <= CONTROLS_REVEAL_ZONE_PX) {
      setControlsVisible(true)
      if (hideTimeout.current) clearTimeout(hideTimeout.current)
    } else {
      // on relance un délai avant de masquer, pour éviter un clignotement
      if (hideTimeout.current) clearTimeout(hideTimeout.current)
      hideTimeout.current = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_DELAY_MS)
    }
  }

  useEffect(() => {
    return () => {
      if (hideTimeout.current) clearTimeout(hideTimeout.current)
    }
  }, [])

  // ── Navigation par clic : gauche = précédent, droite = suivant
  const handleSlideAreaClick = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const midpoint = rect.width / 2

    if (clickX < midpoint) backward()
    else forward()
  }

  const slide = slides[current]
  const outgoingSlide = outgoing !== null ? slides[outgoing] : null
  const activeTransition = getSlideTransition(slides[current]?.transition?.preset)
  const needsPerspective = outgoingSlide !== null && activeTransition?.perspective === true

  const transitionSettings = slides[current]?.transition
  const usableActiveTransition = activeTransition && (ultra || activeTransition.tier === 'basic')
  ? activeTransition
  : undefined
  const transitionSeconds = outgoing !== null && usableActiveTransition
  ? transitionDuration(usableActiveTransition, transitionSettings?.speed ?? 1)
  : 0

  const morphing = outgoing !== null && !!arrival?.pairs

  /** Blocs d'une couche, triés par profondeur. */
  const renderBlocks = (source: typeof slide, active: boolean, isExiting: boolean, animate = true, entranceDelay = 0, still = NONE) => {
  const stages = auto ? null : stagesAt(source.blocks, animate ? step : outgoingStep)
  return (
  <SlideThemeContext value={themeOfSlide(source, ultra)}>
  {source.blocks
    .slice()
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .map(block => (
      <AnimatedBlockWrapper
        key={block.id}
        block={viewBlock(block, ultra)}
        isActive={active}
        exiting={isExiting && !staying.has(block.id)}
        animate={animate}
        still={still.has(block.id)}
        morphedFrom={animate ? arrival?.pairs?.find(p => p.to === block.id)?.from : undefined}
        entranceDelay={entranceDelay}
        ultra={ultra}
        autoRun={auto}
        step={stages?.get(block.id)}
      />
    ))}
  </SlideThemeContext>
  )
  }

  return (
    <div className={styles.overlay}>
      <div
        ref={wrapperRef}
        className={styles.slideWrapper}
        onMouseMove={handleMouseMove}
        onClick={handleSlideAreaClick}
      >
        <div
          ref={stageRef}
          className={`${styles.stage} ${needsPerspective ? styles.stagePerspective : ''}`}
          style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
        >
          {/* La couche sortante n'existe que le temps de la transition. Elle est
              rendue en premier pour passer sous l'entrante. */}
          {outgoingSlide && (() => {
            const bg = getSlideBackgroundStyle(outgoingSlide.background, ultra)
            return (
              <div
                ref={outgoingRef}
                className={`${styles.slide} ${bg.animated ? styles.slideBgAnimated : ''}`}
                style={bg.style}
              >
                {/* La diapo qui s'en va ne réagit plus au curseur : deux champs
                    interactifs superposés donneraient un rendu confus. */}
                <LivingLayer living={getSlideLiving(outgoingSlide.background, ultra)} />
                <ParticleLayer
                  settings={getSlideParticles(outgoingSlide.background, ultra)}
                  interactive={false}
                  zones={quietZones(outgoingSlide.blocks)}
                />
                {morphing && (
                  <div ref={backdropRef} className={styles.morphBackdrop} style={getSlideBackgroundStyle(slide.background, ultra).style}>
                    <LivingLayer living={getSlideLiving(slide.background, ultra)} />
                  </div>
                )}
                {renderBlocks(outgoingSlide, true, false, false, 0, staying)}
                <SlideNumber
                  index={slides.indexOf(outgoingSlide)}
                  total={slides.length}
                  numbering={numbering}
                  background={outgoingSlide.background}
                  ultra={ultra}
                />
              </div>
            )
          })()}
          {(() => {
            const bg = getSlideBackgroundStyle(slide.background, ultra)
            return (
              <div
                // La clé force un remontage à chaque changement : les blocs rejouent
                // ainsi leur séquence d'entrée sur la nouvelle diapositive.
                key={slide.id}
                ref={incomingRef}
                className={`${styles.slide} ${bg.animated && !morphing ? styles.slideBgAnimated : ''}`}
                // Pendant un morphing, son fond est joué par la couche sortante (voir morphBackdrop).
                style={morphing ? { backgroundColor: 'transparent' } : bg.style}
              >
                {!morphing && <LivingLayer living={getSlideLiving(slide.background, ultra)} />}
                <ParticleLayer
                  settings={getSlideParticles(slide.background, ultra)}
                  interactive
                  zones={quietZones(slide.blocks)}
                  delay={(arrival ? arrival.delay : transitionSeconds) * 0.6}
                />
                {renderBlocks(slide, true, exiting, true, arrival ? arrival.delay : transitionSeconds, arrival?.ids)}
                <SlideNumber
                  index={current}
                  total={slides.length}
                  numbering={numbering}
                  background={slide.background}
                  ultra={ultra}
                  playKey={1}
                  entranceDelay={arrival ? arrival.delay : transitionSeconds}
                />
              </div>
            )
          })()}
        </div>
      </div>

      <div
        className={`${styles.controls} ${controlsVisible ? styles.controlsVisible : ''}`}
        onClick={e => e.stopPropagation()}
      >
        <button
          className={styles.btn}
          onClick={backward}
          disabled={current === 0 && step === 0}
          aria-label="Diapositive précédente"
        >
          <Icon name="chevronLeft" size={18} />
        </button>
        <span className={styles.counter}>{current + 1} / {slides.length}</span>
        <button
          className={styles.btn}
          onClick={forward}
          disabled={current === slides.length - 1 && step >= steps}
          aria-label="Diapositive suivante"
        >
          <Icon name="chevronRight" size={18} />
        </button>
        <span className={styles.divider} aria-hidden="true" />
        <button
          className={`${styles.btn} ${styles.closeBtn}`}
          onClick={onClose}
          title="Quitter (Échap)"
          aria-label="Quitter la présentation"
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  )
}