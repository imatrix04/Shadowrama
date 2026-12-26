import { useState } from 'react'
import { ICONS, iconArt, isDoodle } from '../../blocks/iconArt'
import styles from './IconPicker.module.css'

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

function Glyph({ id }: { id: string }) {
  const doodle = isDoodle(id)
  const { paths, viewBox: [w, h], stroke } = iconArt(id, 60, 24, doodle ? 1 : 2)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={doodle ? 50 : 20} height={20} fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths.map(d => <path key={d} d={d} />)}
    </svg>
  )
}

/** Choix d'une icône : recherche, puis grille par catégorie. `doodles` à false écarte les traits dessinés. */
export default function IconPicker({ value, onChange, doodles = true }: { value: string; onChange: (id: string) => void; doodles?: boolean }) {
  const [query, setQuery] = useState('')
  const q = plain(query.trim())
  const found = ICONS.filter(i => (doodles || !isDoodle(i.id)) && (!q || plain(`${i.label} ${i.category}`).includes(q)))
  const categories = [...new Set(found.map(i => i.category))]

  return (
    <div className={styles.picker}>
      <input className={styles.search} type="search" placeholder="Rechercher une icône" aria-label="Rechercher une icône"
        value={query} onChange={e => setQuery(e.target.value)} />
      <div className={styles.list}>
        {categories.map(category => (
          <div key={category}>
            <span className={styles.category}>{category}</span>
            <div className={styles.grid}>
              {found.filter(i => i.category === category).map(i => (
                <button key={i.id} type="button" title={i.label} aria-label={i.label} aria-pressed={i.id === value}
                  className={`${styles.icon} ${isDoodle(i.id) ? styles.wide : ''} ${i.id === value ? styles.active : ''}`}
                  onClick={() => onChange(i.id)}>
                  <Glyph id={i.id} />
                </button>
              ))}
            </div>
          </div>
        ))}
        {found.length === 0 && <p className={styles.category}>Aucune icône ne correspond.</p>}
      </div>
    </div>
  )
}
