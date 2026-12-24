import { useState } from 'react'
import { THEMES } from '../../design/themes'
import type { Theme } from '../../design/themes'
import type { SlideTheme } from '../../types'
import { fontStack } from '../../utils/fonts'
import { Segmented } from './PanelWidgets'
import controls from './PanelControls.module.css'
import styles from './ThemePanel.module.css'

type Scope = 'all' | 'slide'

interface Props {
  slideIndex: number
  /** Thème de la diapositive affichée. */
  current: SlideTheme | undefined
  /** Le dégradé de fond d'un thème n'apparaît qu'en mode Ultra Design. */
  ultra: boolean
  /** `themeId` null : retirer le thème. */
  onApply: (themeId: string | null, scope: Scope) => void
}

const GROUPS: { label: string; themes: Theme[] }[] = [
  { label: 'Sombres', themes: THEMES.filter(t => t.dark) },
  { label: 'Clairs', themes: THEMES.filter(t => !t.dark) },
]

/** Galerie des chartes graphiques : les mêmes que celles de l'assistant IA, utilisables sans lui. */
export default function ThemePanel({ slideIndex, current, ultra, onApply }: Props) {
  const [scope, setScope] = useState<Scope>('all')
  return (
    <>
      <p className={controls.subtle}>
        Couleurs, polices, fond et transitions. L'assistant IA suit le thème choisi. <strong>Ctrl+Z</strong> annule.
      </p>
      <Segmented
        aria-label="Où appliquer le thème"
        options={[{ value: 'all', label: 'Tout' }, { value: 'slide', label: `Diapo ${slideIndex + 1}` }]}
        value={scope}
        onChange={setScope}
      />
      <button
        type="button"
        className={`${styles.card} ${styles.none} ${current ? '' : styles.active}`}
        aria-pressed={!current}
        onClick={() => onApply(null, scope)}
      >
        <span className={styles.name}>Aucun</span>
        <span className={styles.mood}>Retire le thème : fond, couleurs et police par défaut</span>
      </button>
      {GROUPS.map(group => (
        <section key={group.label} aria-label={`Thèmes ${group.label.toLowerCase()}`}>
          <h4 className={styles.group}>{group.label}</h4>
          <div className={styles.grid}>
            {group.themes.map(({ id, label, mood, colors, fonts, boldTitles, radius }) => {
              const active = current?.id === id
              return (
                <button
                  key={id}
                  type="button"
                  className={`${styles.card} ${active ? styles.active : ''}`}
                  aria-pressed={active}
                  onClick={() => onApply(id, scope)}
                >
                  <span
                    className={styles.preview}
                    aria-hidden="true"
                    style={{ background: ultra ? `linear-gradient(135deg, ${colors.bg}, ${colors.bgEnd})` : colors.bg }}
                  >
                    <span style={{ color: colors.text, fontFamily: fontStack(fonts.title), fontWeight: boldTitles ? 700 : 400 }} className={styles.sample}>
                      Titre
                    </span>
                    <span className={styles.bar} style={{ background: colors.accent }} />
                    <span className={styles.surface} style={{ background: colors.surface, borderRadius: Math.min(8, radius / 2) }}>
                      <span style={{ background: colors.accent }} />
                      <span style={{ background: colors.accent2 }} />
                      <span style={{ background: colors.muted }} />
                    </span>
                  </span>
                  <span className={styles.name}>{label}</span>
                  <span className={styles.mood}>{mood}</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}
