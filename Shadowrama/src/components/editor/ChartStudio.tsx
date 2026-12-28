import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { BlockData, ChartBlockData, ChartDatum, ChartKind } from '../../types'
import { applyPaste, parseTable } from '../../charts/pasteData'
import { chartHeadline, splitAnnotation } from '../../charts/story'
import type { Stage } from '../../charts/story'
import type { Theme } from '../../design/themes'
import { MAX_CHART_DATA, datumColor, highlightIndex, safeValue, setHighlight } from '../../utils/chart'
import { nextId } from '../../utils/ids'
import Icon from '../ui/Icon'
import ChartDataTable from './ChartDataTable'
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

const STAGES: { stage: Stage; label: string }[] = [
  { stage: 0, label: 'Données' },
  { stage: 1, label: 'Mise en avant' },
  { stage: 2, label: 'Chiffre géant' },
]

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
  const [stage, setStage] = useState<Stage>(1)
  const [playing, setPlaying] = useState<number | null>(null)
  const [notice, setNotice] = useState<{ text: string; before: Partial<ChartBlockData> } | null>(null)
  // Les deux champs se rejoignent dans l'annotation. On garde ce qui est tapé : relire
  // l'annotation à chaque frappe ferait sauter le texte d'un champ à l'autre.
  const [message, setMessage] = useState(() => splitAnnotation(block.annotation ?? ''))
  const data = Array.isArray(block.data) ? block.data : []
  const [ownColors, setOwnColors] = useState(() => data.some(d => d.color))

  const classic = !block.look || block.look === 'classic'
  const focus = highlightIndex(data)
  const hot = focus >= 0 && safeValue(data[focus].value) > 0 ? data[focus] : null
  const auto = hot ? chartHeadline({ ...block, data, annotation: '' }) : null
  const badFigure = message.figure.trim() !== '' && !splitAnnotation(message.figure).figure

  useEffect(() => { dialog.current?.focus() }, [])

  const update = (changes: Partial<ChartBlockData>) => {
    if (!touched.current) { touched.current = true; onGestureStart() }
    onUpdate(block.id, changes as Partial<BlockData>)
  }
  const goTo = (next: Stage) => { setPlaying(null); setStage(next) }
  const setData = (next: ChartDatum[]) => {
    setNotice(null)
    goTo(1)
    update({ data: next })
  }
  /** Changement brutal : on propose de revenir en arrière. */
  const replace = (changes: Partial<ChartBlockData>, text: string) => {
    goTo(1)
    update(changes)
    setNotice({ text, before: { data, unit: block.unit ?? '' } })
  }

  const write = (next: typeof message) => {
    setMessage(next)
    const figure = splitAnnotation(next.figure).figure ? next.figure.trim() : ''
    update({ annotation: [figure, next.phrase.trim()].filter(Boolean).join(' ') })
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
                onClick={() => { goTo(1); update({ chartKind: k.kind }) }}
              >
                <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{k.art}</svg>
                <strong>{k.goal}</strong>
                <span>{k.label}</span>
              </button>
            ))}
          </div>

          <p className={styles.tip}>
            {block.chartKind === 'pie' || block.chartKind === 'donut'
              ? 'Cliquez une part pour la mettre en avant.'
              : 'Cliquez une donnée pour la mettre en avant, tirez-la pour changer sa valeur.'}
          </p>

          <ChartStage
            block={{ ...block, data }} theme={theme} stage={stage} playing={playing}
            onPick={i => setData(setHighlight(data, data[i].highlight ? null : data[i].id))}
            onValue={(i, value) => setData(data.map((d, j) => (j === i ? { ...d, value } : d)))}
          />

          <div className={styles.steps}>
            {!classic && hot && block.story !== 'none' && (
              <>
                {STAGES.map(s => (
                  <button key={s.stage} type="button" aria-pressed={playing === null && stage === s.stage} onClick={() => goTo(s.stage)}>
                    <b>{s.stage + 1}</b> {s.label}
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
              colorOf={(d, i) => (classic ? datumColor(block, d, i) : d.highlight || !hot ? theme.colors.accent : theme.colors.muted)}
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
                <span>Depuis Excel : copiez vos colonnes, puis <kbd>Ctrl</kbd> <kbd>V</kbd> ici.</span>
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
            {hot ? (
              <>
                <p className={styles.hot}><Icon name="star" size={14} /> <span>{hot.label || 'Donnée sans nom'}</span> est mise en avant.</p>
                <div className={styles.pair} onFocus={() => { if (!classic && block.story !== 'none') goTo(2) }}>
                  <label>
                    Chiffre
                    <input
                      type="text" className={styles.cell} value={message.figure} maxLength={20} placeholder={classic ? '' : auto?.text}
                      aria-invalid={badFigure || undefined} onChange={e => write({ ...message, figure: e.target.value })}
                    />
                  </label>
                  <label>
                    Phrase
                    <input
                      type="text" className={styles.cell} value={message.phrase} maxLength={120} placeholder={auto?.caption}
                      onChange={e => write({ ...message, phrase: e.target.value })}
                    />
                  </label>
                </div>
                <p className={styles.hint}>
                  {badFigure ? 'Écrivez un nombre, par exemple +90 %, x3 ou 1 200 k€.'
                    : classic ? 'Affiché à côté de la donnée.' : 'Laissez vide : le chiffre est calculé pour vous.'}
                </p>
              </>
            ) : (
              <p className={styles.hint}>Cliquez une donnée dans l'aperçu, ou son étoile dans le tableau : elle prendra toute la lumière.</p>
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
              aria-label="Titre du graphique" onFocus={() => goTo(1)} onChange={e => update({ title: e.target.value })}
            />
          </div>
        </section>
      </div>
    </div>,
    document.body,
  )
}
