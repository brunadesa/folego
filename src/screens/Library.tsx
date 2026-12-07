import { useState } from 'react'
import { Icon } from '../components/Icon'
import { TopBar, WorkoutCard } from '../components/ui'
import { INTENSITY_LABEL, LEVEL_LABEL, MODALITY_LABEL } from '../data/workouts'
import { BUCKETS, bucketOf, hasJumps } from '../lib/timeline'
import { useStore } from '../store'
import type { Intensity, Level, Modality } from '../types'

type Filters = {
  duration: number | null
  level: Level | null
  intensity: Intensity | null
  modality: Modality | null
  noJump: boolean
  favs: boolean
}

const EMPTY: Filters = { duration: null, level: null, intensity: null, modality: null, noJump: false, favs: false }

function ChipGroup<T extends string | number>({ label, options, value, onChange, render }: {
  label: string
  options: readonly T[]
  value: T | null
  onChange: (v: T | null) => void
  render: (v: T) => string
}) {
  return (
    <fieldset className="chip-group">
      <legend>{label}</legend>
      <div className="chips">
        <button type="button" className={`chip ${value === null ? 'on' : ''}`} aria-pressed={value === null} onClick={() => onChange(null)}>
          Todos
        </button>
        {options.map((o) => (
          <button key={String(o)} type="button" className={`chip ${value === o ? 'on' : ''}`} aria-pressed={value === o} onClick={() => onChange(value === o ? null : o)}>
            {render(o)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Library() {
  const { workouts, isFavorite } = useStore()
  const [f, setF] = useState<Filters>(EMPTY)
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((x) => ({ ...x, [k]: v }))

  const list = workouts.filter(
    (w) =>
      (f.duration == null || bucketOf(w) === f.duration) &&
      (f.level == null || w.level === f.level) &&
      (f.intensity == null || w.intensity === f.intensity) &&
      (f.modality == null || w.modality === f.modality) &&
      (!f.noJump || !hasJumps(w)) &&
      (!f.favs || isFavorite(w.id)),
  )
  const dirty = JSON.stringify(f) !== JSON.stringify(EMPTY)

  return (
    <div className="screen">
      <TopBar title="Treinos" />
      <div className="filters">
        <ChipGroup label="Duração" options={BUCKETS} value={f.duration as (typeof BUCKETS)[number] | null} onChange={(v) => set('duration', v)} render={(v) => `${v} min`} />
        <ChipGroup label="Modalidade" options={Object.keys(MODALITY_LABEL) as Modality[]} value={f.modality} onChange={(v) => set('modality', v)} render={(v) => MODALITY_LABEL[v]} />
        <ChipGroup label="Nível" options={Object.keys(LEVEL_LABEL) as Level[]} value={f.level} onChange={(v) => set('level', v)} render={(v) => LEVEL_LABEL[v]} />
        <ChipGroup label="Intensidade" options={Object.keys(INTENSITY_LABEL) as Intensity[]} value={f.intensity} onChange={(v) => set('intensity', v)} render={(v) => INTENSITY_LABEL[v]} />
        <div className="chips">
          <button type="button" className={`chip ${f.noJump ? 'on' : ''}`} aria-pressed={f.noJump} onClick={() => set('noJump', !f.noJump)}>
            <Icon name="noJump" size={16} /> Só sem saltos
          </button>
          <button type="button" className={`chip ${f.favs ? 'on' : ''}`} aria-pressed={f.favs} onClick={() => set('favs', !f.favs)}>
            <Icon name="heart" size={16} /> Favoritos
          </button>
        </div>
      </div>

      <div className="results-head">
        <p aria-live="polite">
          <strong>{list.length}</strong> {list.length === 1 ? 'treino' : 'treinos'}
        </p>
        {dirty && (
          <button type="button" className="link" onClick={() => setF(EMPTY)}>
            Limpar filtros
          </button>
        )}
      </div>

      <div className="card-list">
        {list.map((w) => (
          <WorkoutCard key={w.id} w={w} />
        ))}
        {list.length === 0 && (
          <div className="empty">
            <p>Nenhum treino com essa combinação de filtros.</p>
            <button type="button" className="btn btn-ghost" onClick={() => setF(EMPTY)}>
              Limpar filtros
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
