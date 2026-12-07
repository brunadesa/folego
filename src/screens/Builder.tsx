import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { JumpBadge, Sheet, Stepper, Toggle, TopBar } from '../components/ui'
import { EXERCISE_LIST, FAMILY_LABEL, getExercise } from '../data/exercises'
import { DEFAULT_COOLDOWN, DEFAULT_WARMUP, LEVEL_LABEL, MODALITY_LABEL } from '../data/workouts'
import { buildTimeline, fmtClock, fmtDuration, hasJumps, totalSeconds } from '../lib/timeline'
import { goBack, navigate, useStore } from '../store'
import type { Intensity, Level, Modality, Workout } from '../types'

function deriveModality(ids: string[]): Modality {
  const exs = ids.map(getExercise)
  if (exs.every((e) => e.family.startsWith('mob-') || e.family === 'relax')) return 'mobilidade'
  if (exs.some((e) => e.jump)) return 'hiit'
  if (exs.every((e) => ['cardio', 'lateral', 'burpee', 'core-cardio'].includes(e.family))) return 'cardio-sem-saltos'
  return 'corpo-inteiro'
}

function deriveIntensity(modality: Modality, work: number, rest: number): Intensity {
  if (modality === 'mobilidade') return 'leve'
  const ratio = work / Math.max(1, work + rest)
  if (ratio >= 0.66) return 'alta'
  if (ratio >= 0.5) return 'moderada'
  return 'leve'
}

export function Builder({ editId }: { editId?: string }) {
  const { custom, saveCustom } = useStore()
  const editing = editId ? custom.find((w) => w.id === editId) : undefined

  const [draftId] = useState(() => editing?.id ?? `meu-${Date.now().toString(36)}`)
  const [createdAt] = useState(() => editing?.createdAt ?? Date.now())
  const [title, setTitle] = useState(editing?.title ?? '')
  const [ids, setIds] = useState<string[]>(editing?.main.exercises ?? [])
  const [work, setWork] = useState(editing?.main.work ?? 30)
  const [rest, setRest] = useState(editing?.main.rest ?? 15)
  const [rounds, setRounds] = useState(editing?.main.rounds ?? 2)
  const [roundRest, setRoundRest] = useState(editing?.main.roundRest ?? 30)
  const [warm, setWarm] = useState(editing ? editing.warmup.length > 0 : true)
  const [cool, setCool] = useState(editing ? editing.cooldown.length > 0 : true)
  const [level, setLevel] = useState<Level>(editing?.level ?? 'iniciante')
  const [picker, setPicker] = useState(false)
  const [pickNoJump, setPickNoJump] = useState(false)
  const [query, setQuery] = useState('')
  const [touched, setTouched] = useState(false)

  const draft: Workout | null = useMemo(() => {
    if (ids.length === 0) return null
    const modality = deriveModality(ids)
    return {
      id: draftId,
      title: title.trim() || 'Meu treino',
      description: `${ids.length} exercícios · ${work}s de trabalho, ${rest}s de descanso, ${rounds} ${rounds === 1 ? 'rodada' : 'rodadas'}.`,
      modality,
      level,
      intensity: deriveIntensity(modality, work, rest),
      warmup: warm ? DEFAULT_WARMUP : [],
      main: { exercises: ids, work, rest, rounds, roundRest: rounds > 1 ? roundRest : 0 },
      cooldown: cool ? DEFAULT_COOLDOWN : [],
      custom: true,
      createdAt,
    }
  }, [ids, title, work, rest, rounds, roundRest, warm, cool, level, draftId, createdAt])

  const total = draft ? totalSeconds(draft) : 0
  const intervals = draft ? buildTimeline(draft).length : 0
  const titleError = touched && !title.trim()
  const listError = touched && ids.length === 0

  const save = () => {
    setTouched(true)
    if (!draft || !title.trim()) return
    saveCustom(draft)
    navigate(`/treino/${draft.id}`, { replace: true })
  }

  const move = (i: number, d: -1 | 1) =>
    setIds((xs) => {
      const j = i + d
      if (j < 0 || j >= xs.length) return xs
      const c = [...xs]
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = EXERCISE_LIST.filter((e) => (!pickNoJump || !e.jump) && (!q || e.name.toLowerCase().includes(q)))
    const map = new Map<string, typeof filtered>()
    for (const e of filtered) map.set(e.family, [...(map.get(e.family) ?? []), e])
    return [...map.entries()]
  }, [pickNoJump, query])

  return (
    <div className="screen builder">
      <TopBar title={editing ? 'Editar treino' : 'Criar treino'} onBack={editing ? () => goBack('/criar') : undefined} />

      <label className="field">
        <span>Nome do treino</span>
        <input
          type="text"
          value={title}
          maxLength={40}
          placeholder="Ex.: Pernas antes do trabalho"
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={titleError}
          aria-describedby={titleError ? 'title-err' : undefined}
        />
        {titleError && <small id="title-err" className="err">Dê um nome ao treino.</small>}
      </label>

      <section className="builder-sec">
        <div className="sec-head">
          <h2>Exercícios <small>{ids.length}</small></h2>
          <button type="button" className="btn btn-ghost sm" onClick={() => setPicker(true)}>
            <Icon name="plus" size={18} /> Adicionar
          </button>
        </div>
        {ids.length === 0 ? (
          <button type="button" className={`empty-add ${listError ? 'has-err' : ''}`} onClick={() => setPicker(true)}>
            <Icon name="plus" size={26} />
            <span>Escolha os exercícios do bloco principal</span>
            {listError && <small className="err">Adicione pelo menos um exercício.</small>}
          </button>
        ) : (
          <ol className="pick-list">
            {ids.map((id, i) => {
              const ex = getExercise(id)
              return (
                <li key={`${id}-${i}`}>
                  <span className="pick-num">{i + 1}</span>
                  <span className="pick-name">
                    {ex.name}
                    {ex.jump && <Icon name="jump" size={14} aria-label="com salto" />}
                  </span>
                  <button type="button" className="icon-btn sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${ex.name}`}>
                    <Icon name="up" size={18} />
                  </button>
                  <button type="button" className="icon-btn sm" onClick={() => move(i, 1)} disabled={i === ids.length - 1} aria-label={`Descer ${ex.name}`}>
                    <Icon name="down" size={18} />
                  </button>
                  <button type="button" className="icon-btn sm" onClick={() => setIds((xs) => xs.filter((_, k) => k !== i))} aria-label={`Remover ${ex.name}`}>
                    <Icon name="close" size={18} />
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <section className="builder-sec">
        <h2>Tempo</h2>
        <Stepper label="Tempo ativo" value={work} onChange={setWork} min={10} max={120} step={5} format={(v) => `${v}s`} />
        <Stepper label="Descanso" value={rest} onChange={setRest} min={0} max={90} step={5} format={(v) => `${v}s`} />
        <Stepper label="Rodadas" value={rounds} onChange={setRounds} min={1} max={8} step={1} />
        {rounds > 1 && <Stepper label="Pausa entre rodadas" value={roundRest} onChange={setRoundRest} min={0} max={180} step={15} format={(v) => (v ? `${v}s` : 'igual ao descanso')} />}
      </section>

      <section className="builder-sec">
        <h2>Estrutura</h2>
        <Toggle label="Aquecimento" hint="Marcha + rotação de quadril · 1 min" checked={warm} onChange={setWarm} />
        <Toggle label="Volta à calma" hint="Alongamento + respiração · 1 min" checked={cool} onChange={setCool} />
        <fieldset className="chip-group">
          <legend>Nível</legend>
          <div className="chips">
            {(Object.keys(LEVEL_LABEL) as Level[]).map((l) => (
              <button key={l} type="button" className={`chip ${level === l ? 'on' : ''}`} aria-pressed={level === l} onClick={() => setLevel(l)}>
                {LEVEL_LABEL[l]}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      <div className="sticky-cta builder-cta">
        <div className="final-dur" aria-live="polite">
          <span>Duração final</span>
          <strong data-testid="builder-total">{draft ? fmtClock(total) : '0:00'}</strong>
          {draft && (
            <small>
              {intervals} intervalos · {MODALITY_LABEL[draft.modality]} · {hasJumps(draft) ? 'com saltos' : 'sem saltos'}
            </small>
          )}
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={save}>
          <Icon name="check" size={20} /> Salvar
        </button>
      </div>
      {draft && <p className="muted small center">≈ {fmtDuration(total)}, calculado com aquecimento, pausas e volta à calma.</p>}

      <Sheet open={picker} onClose={() => setPicker(false)} title="Adicionar exercícios">
        <div className="picker-tools">
          <label className="search">
            <Icon name="search" size={18} />
            <input type="search" placeholder="Buscar" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar exercício" />
          </label>
          <button type="button" className={`chip ${pickNoJump ? 'on' : ''}`} aria-pressed={pickNoJump} onClick={() => setPickNoJump(!pickNoJump)}>
            Sem saltos
          </button>
        </div>
        {groups.map(([fam, exs]) => (
          <div key={fam} className="pick-group">
            <h3>{FAMILY_LABEL[fam] ?? fam}</h3>
            <ul>
              {exs.map((e) => {
                const count = ids.filter((x) => x === e.id).length
                return (
                  <li key={e.id}>
                    <button type="button" className={`pick-opt ${count ? 'on' : ''}`} onClick={() => setIds((xs) => [...xs, e.id])}>
                      <span>
                        <strong>{e.name}</strong>
                        <small>{e.cue}</small>
                      </span>
                      {e.jump && <JumpBadge jumps />}
                      <span className="pick-add" aria-hidden="true">
                        {count ? `×${count}` : <Icon name="plus" size={18} />}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        <div className="sheet-foot">
          <button type="button" className="btn btn-primary wide" onClick={() => setPicker(false)}>
            Pronto · {ids.length} {ids.length === 1 ? 'exercício' : 'exercícios'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
