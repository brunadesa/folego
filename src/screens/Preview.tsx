import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { FavButton, IntensityMeter, JumpBadge, MODALITY_ICON, PHASE_META, Sheet, TopBar } from '../components/ui'
import { compatibleAlternatives, getExercise } from '../data/exercises'
import { LEVEL_LABEL, MODALITY_LABEL } from '../data/workouts'
import { buildTimeline, fmtClock, fmtDuration, hasJumps, totalSeconds, workCount } from '../lib/timeline'
import { goBack, navigate, useStore } from '../store'
import type { Exercise, Phase, Workout } from '../types'

type Slot = { section: 'warmup' | 'main' | 'cooldown'; index: number }
const slotKey = (s: Slot) => `${s.section}:${s.index}`

function applySwaps(w: Workout, swaps: Record<string, string>): Workout {
  return {
    ...w,
    warmup: w.warmup.map((m, i) => ({ ...m, exerciseId: swaps[`warmup:${i}`] ?? m.exerciseId })),
    main: { ...w.main, exercises: w.main.exercises.map((id, i) => swaps[`main:${i}`] ?? id) },
    cooldown: w.cooldown.map((m, i) => ({ ...m, exerciseId: swaps[`cooldown:${i}`] ?? m.exerciseId })),
  }
}

function HowTo({ ex }: { ex: Exercise }) {
  return (
    <div className="howto">
      <ol>
        {ex.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {ex.easier && (
        <p className="easier">
          <strong>Mais fácil:</strong> {ex.easier}
        </p>
      )}
    </div>
  )
}

function ExerciseRow({ id, seconds, phase, slot, swapped, canSwap, onSwap }: {
  id: string
  seconds: number
  phase: Phase
  slot: Slot
  swapped: boolean
  canSwap: boolean
  onSwap: (s: Slot) => void
}) {
  const ex = getExercise(id)
  const [open, setOpen] = useState(false)
  return (
    <li className={`ex-row ph-${phase} ${swapped ? 'swapped' : ''}`}>
      <div className="ex-main">
        <button type="button" className="ex-name" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="ex-title">
            {ex.name}
            {ex.jump && (
              <span className="mini-jump" title="Com salto">
                <Icon name="jump" size={14} />
                <span className="sr-only">com salto</span>
              </span>
            )}
            {swapped && <span className="swapped-tag">trocado</span>}
          </span>
          <span className="ex-cue">{ex.cue}</span>
        </button>
        <span className="ex-sec">{seconds}s</span>
        {canSwap && (
          <button type="button" className="icon-btn swap" onClick={() => onSwap(slot)} aria-label={`Trocar ${ex.name}`}>
            <Icon name="swap" size={20} />
          </button>
        )}
      </div>
      {open && <HowTo ex={ex} />}
    </li>
  )
}

export function Preview({ id }: { id: string }) {
  const { findWorkout, start, deleteCustom, active } = useStore()
  const base = findWorkout(id)
  const [swaps, setSwaps] = useState<Record<string, string>>({})
  const [swapSlot, setSwapSlot] = useState<Slot | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [confirmReplace, setConfirmReplace] = useState(false)

  const w = useMemo(() => (base ? applySwaps(base, swaps) : null), [base, swaps])
  if (!base || !w) {
    return (
      <div className="screen">
        <TopBar onBack={() => goBack('/treinos')} title="Treino" />
        <div className="empty">
          <p>Treino não encontrado.</p>
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/treinos')}>Ver treinos</button>
        </div>
      </div>
    )
  }

  const allowJumps = hasJumps(base)
  const timeline = buildTimeline(w)
  const total = totalSeconds(timeline)
  const warmSec = w.warmup.reduce((s, m) => s + m.seconds, 0)
  const coolSec = w.cooldown.reduce((s, m) => s + m.seconds, 0)
  const mainSec = total - warmSec - coolSec
  const currentId = (s: Slot) =>
    s.section === 'main' ? w.main.exercises[s.index] : w[s.section][s.index].exerciseId
  const originalId = (s: Slot) =>
    s.section === 'main' ? base.main.exercises[s.index] : base[s.section][s.index].exerciseId
  const altsFor = (s: Slot) => {
    const orig = originalId(s)
    return [getExercise(orig), ...compatibleAlternatives(orig, allowJumps)]
  }
  const rowProps = (s: Slot) => ({
    slot: s,
    swapped: swaps[slotKey(s)] != null && swaps[slotKey(s)] !== originalId(s),
    canSwap: compatibleAlternatives(originalId(s), allowJumps).length > 0,
    onSwap: setSwapSlot,
  })

  const begin = () => {
    if (active) setConfirmReplace(true)
    else start(w)
  }

  return (
    <div className={`screen preview mod-${w.modality}`}>
      <TopBar
        onBack={() => goBack('/treinos')}
        right={
          <>
            {w.custom && (
              <>
                <button type="button" className="icon-btn" aria-label="Editar treino" onClick={() => navigate(`/criar/${w.id}`)}>
                  <Icon name="edit" />
                </button>
                <button type="button" className="icon-btn" aria-label="Excluir treino" onClick={() => setConfirmDel(true)}>
                  <Icon name="trash" />
                </button>
              </>
            )}
            <FavButton id={w.id} title={w.title} />
          </>
        }
      />

      <section className="preview-hero">
        <span className="mod-chip">
          <Icon name={MODALITY_ICON[w.modality]} size={16} />
          {MODALITY_LABEL[w.modality]}
        </span>
        <h1>{w.title}</h1>
        <p>{w.description}</p>
        <div className="wcard-meta">
          <span className="lvl">{LEVEL_LABEL[w.level]}</span>
          <IntensityMeter value={w.intensity} />
          <JumpBadge jumps={hasJumps(w)} />
        </div>
      </section>

      <section className="stat-row" aria-label="Resumo do treino">
        <div className="stat big">
          <strong data-testid="preview-total">{fmtClock(total)}</strong>
          <span>duração total</span>
        </div>
        <div className="stat">
          <strong>{workCount(timeline)}</strong>
          <span>intervalos de exercício</span>
        </div>
        <div className="stat">
          <strong>
            {w.main.work}/{w.main.rest}
          </strong>
          <span>trabalho/descanso (s)</span>
        </div>
      </section>
      <p className="calc-note">
        <Icon name="info" size={16} /> Aquecimento {fmtDuration(warmSec)} + bloco principal {fmtDuration(mainSec)} + volta à calma {fmtDuration(coolSec)}
      </p>

      {w.warmup.length > 0 && (
        <section className="seq">
          <h2 className="seq-title ph-warmup">
            <Icon name={PHASE_META.warmup.icon} size={18} /> Aquecimento <small>{fmtDuration(warmSec)}</small>
          </h2>
          <ul>
            {w.warmup.map((m, i) => (
              <ExerciseRow key={`w${i}`} id={m.exerciseId} seconds={m.seconds} phase="warmup" {...rowProps({ section: 'warmup', index: i })} />
            ))}
          </ul>
        </section>
      )}

      <section className="seq">
        <h2 className="seq-title ph-work">
          <Icon name={PHASE_META.work.icon} size={18} /> Bloco principal
          <small>
            {w.main.rounds} {w.main.rounds === 1 ? 'rodada' : 'rodadas'} · descanso {w.main.rest}s
            {w.main.roundRest > 0 && w.main.rounds > 1 ? ` · pausa entre rodadas ${w.main.roundRest}s` : ''}
          </small>
        </h2>
        <ul>
          {w.main.exercises.map((exId, i) => (
            <ExerciseRow key={`m${i}`} id={exId} seconds={w.main.work} phase="work" {...rowProps({ section: 'main', index: i })} />
          ))}
        </ul>
        {w.main.rounds > 1 && <p className="muted small">Repita a sequência acima {w.main.rounds} vezes.</p>}
      </section>

      {w.cooldown.length > 0 && (
        <section className="seq">
          <h2 className="seq-title ph-cooldown">
            <Icon name={PHASE_META.cooldown.icon} size={18} /> Volta à calma <small>{fmtDuration(coolSec)}</small>
          </h2>
          <ul>
            {w.cooldown.map((m, i) => (
              <ExerciseRow key={`c${i}`} id={m.exerciseId} seconds={m.seconds} phase="cooldown" {...rowProps({ section: 'cooldown', index: i })} />
            ))}
          </ul>
        </section>
      )}

      <p className="muted small tip">Toque no nome do exercício para ver como fazer. Use <Icon name="swap" size={14} /> para trocar por uma variação compatível.</p>

      <div className="sticky-cta">
        <button type="button" className="btn btn-primary btn-xl" onClick={begin}>
          <Icon name="play" size={22} /> Iniciar treino · {fmtClock(total)}
        </button>
      </div>

      <Sheet open={swapSlot != null} onClose={() => setSwapSlot(null)} title="Trocar movimento">
        {swapSlot && (
          <>
            <p className="muted small">
              {allowJumps ? 'Variações do mesmo grupo de movimento.' : 'Só aparecem variações sem salto, para manter o treino de baixo impacto.'}
            </p>
            <ul className="alt-list">
              {altsFor(swapSlot).map((ex) => {
                const selected = currentId(swapSlot) === ex.id
                return (
                  <li key={ex.id}>
                    <button
                      type="button"
                      className={`alt ${selected ? 'on' : ''}`}
                      aria-pressed={selected}
                      onClick={() => {
                        setSwaps((s) => ({ ...s, [slotKey(swapSlot)]: ex.id }))
                        setSwapSlot(null)
                      }}
                    >
                      <span className="alt-name">
                        {ex.name}
                        {ex.id === originalId(swapSlot) && <small> (original)</small>}
                      </span>
                      <span className="alt-cue">{ex.cue}</span>
                      <JumpBadge jumps={ex.jump} />
                      {selected && <Icon name="check" className="alt-check" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Sheet>

      <Sheet open={confirmDel} onClose={() => setConfirmDel(false)} title="Excluir treino?">
        <p>“{w.title}” será removido deste dispositivo. O histórico já registrado continua.</p>
        <div className="sheet-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmDel(false)}>Cancelar</button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              deleteCustom(w.id)
              navigate('/treinos', { replace: true })
            }}
          >
            Excluir
          </button>
        </div>
      </Sheet>

      <Sheet open={confirmReplace} onClose={() => setConfirmReplace(false)} title="Há um treino em andamento">
        <p>Começar este treino descarta “{active?.workout.title}” sem registrar.</p>
        <div className="sheet-actions">
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/agora')}>Voltar ao treino</button>
          <button type="button" className="btn btn-primary" onClick={() => start(w)}>Começar este</button>
        </div>
      </Sheet>
    </div>
  )
}
