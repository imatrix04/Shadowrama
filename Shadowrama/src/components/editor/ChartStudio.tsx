import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { BlockData, ChartBlockData, ChartDatum, ChartKind } from '../../types'
import { applyPaste, parseTable } from '../../charts/pasteData'
import { storyBeats } from '../../charts/story'
import type { Theme } from '../../design/themes'
import { MAX_CHART_DATA, datumColor, focusOrder, highlighted, noteOf, setHighlights, toggleHighlight } from '../../utils/chart'
import { nextId } from '../../utils/ids'
import Icon from '../ui/Icon'
import ChartDataTable from './ChartDataTable'
import ChartFocusList from './ChartFocusList'
import ChartStage from './ChartStage'
import { Segmented } from './PanelWidgets'
import styles from './ChartStudio.module.css'

interface Props {
  block: ChartBlockData
  theme: Theme
  /** Ouvre l'entrée d'historique : tout le passage dans l'atelier s'annule d'un seul Ctrl+Z. */
  onGestureStart: () => void
  onUpdate: (id: number, changes: Partial<BlockData>) => void
  /** Remet le graphique dans l'état où il était à l'ouverture. */
  onRevert: () => void
  onClose: () => void
}

/** Un type se choisit d'après ce qu'on veut montrer. */
const KINDS: { kind: ChartKind; goal: string; label: string; art: React.ReactNode }[] = [
  { kind: 'column', goal: 'Comparer', label: 'Colonnes', art: <path d="M5 20v-7M12 20V5M19 20v-10" strokeWidth={4} /> },
  { kind: 'bar', goal: 'Classer', label: 'Barres', art: <path d="M4 5h16M4 12h11M4 19h6" strokeWidth={4} /> },
  { kind: 'line', goal: 'Suivre', label: 'Courbe', art: <path d="M3 18l6-6 4 3 8-10" strokeWidth={2.4} /> },
  { kind: 'area', goal: 'Suivre', label: 'Aire', art: <><path d="M3 17l6-6 4 3 8-9v15H3z" fill="currentColor" fillOpacity={0.35} stroke="none" /><path d="M3 17l6-6 4 3 8-9" strokeWidth={2.4} /></> },
  { kind: 'donut', goal: 'Répartir', label: 'Anneau', art: <><circle cx={12} cy={12} r={7} strokeWidth={5} opacity={0.4} /><path d="M12 5a7 7 0 0 1 6 10.6" strokeWidth={5} strokeLinecap="butt" /></> },
  { kind: 'pie', goal: 'Répartir', label: 'Camembert', art: <><circle cx={12} cy={12} r={9} fill="currentColor" fillOpacity={0.35} stroke="none" /><path d="M12 12V3a9 9 0 0 1 7.8 13.5z" fill="currentColor" stroke="none" /></> },
]

/** Le message du graphique, rangé dans la première donnée mise en avant : chacune porte alors le sien. */
function ownNotes(block: ChartBlockData): ChartDatum[] {
  const data = Array.isArray(block.data) ? block.data : []
  const first = highlighted(data)[0]
  const note = first === undefined ? '' : noteOf({ data, annotation: block.annotation }, first)
  return note ? data.map((d, i) => (i === first ? { ...d, note } : d)) : data
}

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'

/**
 * Atelier du graphique : l'aperçu d'un côté, les données de l'autre. Tout s'applique
 * en direct ; l'aperçu lui-même se manipule (clic pour mettre en avant, glissement
 * pour changer une valeur).
 */
export default function ChartStudio({ block, theme, onGestureStart, onUpdate, onRevert, onClose }: Props) {
  const dialog = useRef<HTMLDivElement>(null)
  const heading = useId()
  const touched = useRef(false)
  /** Étape montrée ; null = vue d'ensemble, celle où l'on travaille. */
  const [step, setStep] = useState<number | null>(null)
  const [playing, setPlaying] = useState<number | null>(null)
  const [notice, setNotice] = useState<{ text: string; before: Partial<ChartBlockData> } | null>(null)
  const data = ownNotes(block)
  const [ownColors, setOwnColors] = useState(() => data.some(d => d.color))

  const classic = !block.look || block.look === 'classic'
  const order = focusOrder(data)
  const beats = storyBeats({ data })
  const zoomed = step === null ? null : beats[step]?.hero ?? null

  useEffect(() => { dialog.current?.focus() }, [])

  const update = (changes: Partial<ChartBlockData>) => {
    if (!touched.current) { touched.current = true; onGestureStart() }
    onUpdate(block.id, changes as Partial<BlockData>)
  }
  const goTo = (next: number | null) => { setPlaying(null); setStep(next) }
  const zoomOn = (id: number) => goTo(beats.findIndex(b => b.hero === id))
  /** Les messages vivent dans les données : celui du graphique, s'il y en avait un, vient d'y être rangé. */
  const withData = (next: ChartDatum[]): Partial<ChartBlockData> =>
    (block.annotation && highlighted(data).length ? { data: next, annotation: '' } : { data: next })
  const setData = (next: ChartDatum[]) => {
    setNotice(null)
    goTo(null)
    update(withData(next))
  }
  /** Changement brutal : on propose de revenir en arrière. */
  const replace = (changes: Partial<ChartBlockData>, text: string) => {
    goTo(null)
    update({ ...changes, ...(changes.data && withData(changes.data)) })
    setNotice({ text, before: { data, unit: block.unit ?? '' } })
  }

  const onPaste = (e: React.ClipboardEvent) => {
    const target = e.target as HTMLElement
    const cell = target.dataset.cell
    // Titre, unité, phrase : du texte ordinaire.
    if (!cell && target.tagName === 'INPUT') return
    const text = e.clipboardData.getData('text/plain')
    if (cell && !/[\t\n;]/.test(text.trim())) return
    const table = parseTable(text)
    e.preventDefault()
    if (!table) {
      setNotice({ text: 'Aucun nombre trouvé dans ce qui a été collé.', before: {} })
      return
    }
    // Quitter la case d'abord : son brouillon masquerait la valeur collée.
    if (cell) dialog.current?.focus()
    const next = applyPaste(data, table, cell ? Number(cell.split(':')[0]) : data.length, nextId)
    const count = table.rows.length
    replace({ data: next, ...(table.unit ? { unit: table.unit } : {}) }, [
      `${count} donnée${count > 1 ? 's' : ''} collée${count > 1 ? 's' : ''}.`,
      count > MAX_CHART_DATA && `Les ${MAX_CHART_DATA} premières sont gardées.`,
      table.negatives && 'Les valeurs négatives sont ramenées à 0.',
    ].filter(Boolean).join(' '))
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Les raccourcis de l'éditeur (Suppr, Ctrl+Z…) ne doivent pas agir derrière la fenêtre.
    e.stopPropagation()
    if (e.key === 'Escape') onClose()
    if (e.key !== 'Tab' || !dialog.current?.contains(e.target as Node)) return
    const all = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const [first, last] = [all[0], all[all.length - 1]]
    if (e.shiftKey ? e.target === first || e.target === dialog.current : e.target === last) {
      e.preventDefault()
      ;(e.shiftKey ? last : first)?.focus()
    }
  }

  return createPortal(
    <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }} onKeyDown={onKeyDown}>
      <div ref={dialog} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} onPaste={onPaste}>
        <header className={styles.header}>
          <h2 id={heading}><Icon name="chart" size={16} /> Atelier graphique</h2>
          <button type="button" className={styles.ghost} onClick={() => { if (touched.current) onRevert(); onClose() }}>Annuler</button>
          <button type="button" className={styles.done} onClick={onClose}>Terminé</button>
        </header>

        <section className={styles.view} aria-label="Aperçu">
          <div className={styles.kinds} role="radiogroup" aria-label="Type de graphique">
            {KINDS.map(k => (
              <button
                key={k.kind} type="button" role="radio" aria-checked={block.chartKind === k.kind} className={styles.kind}
                onClick={() => { goTo(null); update({ chartKind: k.kind }) }}
              >
                <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{k.art}</svg>
                <strong>{k.goal}</strong>
                <span>{k.label}</span>
              </button>
            ))}
          </div>

          <p className={styles.tip}>
            {block.chartKind === 'pie' || block.chartKind === 'donut'
              ? 'Cliquez une ou plusieurs parts pour les mettre en avant.'
              : 'Cliquez une ou plusieurs données pour les mettre en avant, tirez-les pour changer leur valeur.'}
          </p>

          <ChartStage
            block={{ ...block, data }} theme={theme} step={step} zoomed={zoomed !== null} playing={playing}
            onPick={i => setData(toggleHighlight(data, data[i].id))}
            onValue={(i, value) => setData(data.map((d, j) => (j === i ? { ...d, value } : d)))}
          />

          <div className={styles.steps}>
            {!classic && order.length > 0 && block.story !== 'none' && (
              <>
                <button type="button" aria-pressed={playing === null && step === null} onClick={() => goTo(null)}>Vue d'ensemble</button>
                {order.map((i, place) => (
                  <button key={data[i].id} type="button" aria-pressed={playing === null && zoomed === data[i].id} title="Zoom sur cette donnée" onClick={() => zoomOn(data[i].id)}>
                    <b>{place + 1}</b> <span>{data[i].label || 'Sans nom'}</span>
                  </button>
                ))}
                <button type="button" className={styles.play} onClick={() => setPlaying(n => (n ?? 0) + 1)}>
                  <Icon name="play" size={13} /> Voir l'animation
                </button>
              </>
            )}
          </div>
        </section>

        <section className={styles.side} aria-label="Contenu">
          <div className={styles.group}>
            <h3><b>1</b> Vos données</h3>
            <ChartDataTable
              data={data} unit={block.unit ?? ''} colors={ownColors}
              colorOf={(d, i) => (classic ? datumColor(block, d, i) : d.highlight || !order.length ? theme.colors.accent : theme.colors.muted)}
              onChange={setData}
              onUnit={unit => update({ unit })}
              onRemove={id => replace({ data: data.filter(d => d.id !== id) }, `« ${data.find(d => d.id === id)?.label || 'Donnée'} » supprimée.`)}
            />
            <div className={styles.notice} role="status">
              {notice ? (
                <>
                  <span>{notice.text}</span>
                  {notice.before.data && <button type="button" onClick={() => { update(notice.before); setNotice(null) }}>Rétablir</button>}
                </>
              ) : (
                <span>Depuis Excel : copiez, puis <kbd>Ctrl</kbd> <kbd>V</kbd> ici.</span>
              )}
            </div>
            <div className={styles.options}>
              <Segmented
                aria-label="Couleurs des données"
                options={[{ value: 'auto', label: classic ? 'Couleurs auto' : 'Couleurs du thème' }, { value: 'own', label: 'Les miennes' }]}
                value={ownColors ? 'own' : 'auto'}
                onChange={v => {
                  setOwnColors(v === 'own')
                  if (v === 'auto' && data.some(d => d.color)) setData(data.map(d => { const rest = { ...d }; delete rest.color; return rest }))
                }}
              />
              <button type="button" className={styles.link} disabled={!data.length} onClick={() => replace({ data: [] }, 'Tableau vidé.')}>Tout vider</button>
            </div>
          </div>

          <div className={styles.group}>
            <h3><b>2</b> Ce qu'il faut retenir</h3>
            {order.length ? (
              <>
                <ChartFocusList
                  block={{ ...block, data }} order={order} classic={classic} onZoom={id => { if (!classic && block.story !== 'none') zoomOn(id) }}
                  onNote={(id, note) => update(withData(data.map(d => (d.id === id ? { ...d, note } : d))))}
                  onOrder={ids => setData(setHighlights(data, ids))}
                />
                <p className={styles.hint}>
                  {classic ? 'Seul le premier message est affiché, à côté de sa donnée.'
                    : order.length > 1 ? 'En présentation, chaque clic zoome sur une donnée puis recule vers la suivante. Laissé vide, le chiffre est calculé.'
                    : 'Laissez vide : le chiffre est calculé pour vous.'}
                </p>
              </>
            ) : (
              <p className={styles.hint}>Cliquez une ou plusieurs données dans l'aperçu, ou leur étoile dans le tableau : elles prendront toute la lumière.</p>
            )}
            {classic && (
              <button type="button" className={styles.link} onClick={() => update({ look: 'theme', showGrid: false })}>
                Passer au style du thème, avec chiffre géant
              </button>
            )}
          </div>

          <div className={styles.group}>
            <h3><b>3</b> Titre</h3>
            <input
              type="text" className={styles.cell} value={block.title ?? ''} maxLength={160} placeholder="Facultatif : les ventes repartent"
              aria-label="Titre du graphique" onFocus={() => goTo(null)} onChange={e => update({ title: e.target.value })}
            />
          </div>
        </section>
      </div>
    </div>,
    document.body,
  )
}
