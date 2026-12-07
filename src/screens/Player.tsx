import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { PHASE_META, Sheet } from '../components/ui'
import { getExercise } from '../data/exercises'
import { unlockAudio } from '../lib/feedback'
import { endEarly, pause, remainingMs, restartInterval, resume, skip } from '../lib/session'
import { fmtClock } from '../lib/timeline'
import { navigate, useStore } from '../store'

/** Mantém a tela acesa enquanto o treino roda (quando o navegador permite). */
function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        if (document.visibilityState === 'visible') {
          lock = await navigator.wakeLock.request('screen')
          if (cancelled) void lock.release()
        }
      } catch {
        /* bateria fraca ou sem permissão: segue sem */
      }
    }
    void acquire()
    const onVis = () => document.visibilityState === 'visible' && void acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release().catch(() => {})
    }
  }, [enabled])
}

export function Player() {
  const { active, updateSession, discardSession, prefs, setPrefs } = useStore()
  const [now, setNow] = useState(() => Date.now())
  const [showHow, setShowHow] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const running = active?.status === 'running'

  useWakeLock(running)

  // Qualquer ação (pausar, reiniciar, avançar) atualiza o relógio de exibição na hora.
  useEffect(() => {
    setNow(Date.now())
  }, [active])

  // Relógio de exibição. O estado do treino em si é reconciliado no store.
  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = 0
    const loop = (t: number) => {
      if (t - last > 100) {
        last = t
        setNow(Date.now())
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [running])

  // Anúncio para leitores de tela a cada troca de intervalo.
  const liveRef = useRef<HTMLParagraphElement>(null)
  const idx = active?.index
  useEffect(() => {
    if (!active || active.status === 'done' || !liveRef.current) return
    const it = active.timeline[active.index]
    const ex = it.exerciseId ? getExercise(it.exerciseId).name : ''
    liveRef.current.textContent =
      it.phase === 'rest' ? `Descanso, ${it.seconds} segundos. A seguir: ${ex}.` : `${PHASE_META[it.phase].label}: ${ex}, ${it.seconds} segundos.`
  }, [idx]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!active || active.status === 'done') {
    return (
      <div className="screen">
        <div className="empty">
          <p>Nenhum treino em andamento.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/', { replace: true })}>
            Escolher um treino
          </button>
        </div>
      </div>
    )
  }

  const s = active
  const interval = s.timeline[s.index]
  const meta = PHASE_META[interval.phase]
  const ex = interval.exerciseId ? getExercise(interval.exerciseId) : null
  const durMs = interval.seconds * 1000
  const rem = Math.min(durMs, remainingMs(s, now))
  const secLeft = Math.ceil(rem / 1000)
  const frac = Math.min(1, Math.max(0, rem / durMs))
  // "A seguir": próximo movimento que não seja descanso (no descanso, o atual já é o próximo exercício).
  const searchFrom = interval.phase === 'rest' ? s.index + 2 : s.index + 1
  const upcoming = s.timeline.slice(searchFrom).find((i) => i.phase !== 'rest')
  const upcomingEx = upcoming?.exerciseId ? getExercise(upcoming.exerciseId) : null
  const restBefore = interval.phase !== 'rest' && s.timeline[s.index + 1]?.phase === 'rest' ? s.timeline[s.index + 1].seconds : 0
  const plannedBefore = s.timeline.slice(0, s.index).reduce((a, i) => a + i.seconds, 0)
  const plannedTotal = s.timeline.reduce((a, i) => a + i.seconds, 0)
  const overall = (plannedBefore + interval.seconds - rem / 1000) / plannedTotal
  const R = 120
  const C = 2 * Math.PI * R
  const paused = s.status === 'paused'

  const toggle = () => {
    unlockAudio()
    updateSession((st, t) => (st.status === 'running' ? pause(st, t) : resume(st, t)))
  }

  return (
    <div className={`player ph-${interval.phase} ${paused ? 'is-paused' : ''}`} data-phase={interval.phase}>
      <p className="sr-only" aria-live="assertive" ref={liveRef} />
      <header className="player-top">
        <button type="button" className="icon-btn on-color" onClick={() => setConfirmExit(true)} aria-label="Sair do treino">
          <Icon name="close" />
        </button>
        <div className="player-progress">
          <span className="player-count">
            Intervalo <strong data-testid="interval-pos">{s.index + 1}</strong> de {s.timeline.length}
          </span>
          <div className="overall" role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overall * 100)}>
            <span style={{ width: `${overall * 100}%` }} />
          </div>
        </div>
        <button
          type="button"
          className="icon-btn on-color"
          onClick={() => {
            unlockAudio()
            setPrefs({ ...prefs, sound: !prefs.sound })
          }}
          aria-pressed={prefs.sound}
          aria-label={prefs.sound ? 'Desativar avisos sonoros' : 'Ativar avisos sonoros'}
        >
          <Icon name={prefs.sound ? 'sound' : 'mute'} />
        </button>
      </header>

      <main className="player-body" key={s.index}>
        <div className="phase-pill" data-testid="phase-label">
          <Icon name={meta.icon} size={20} />
          <span>{interval.label}</span>
          {interval.round && interval.rounds && interval.rounds > 1 && (
            <span className="round">
              Rodada {interval.round}/{interval.rounds}
            </span>
          )}
        </div>

        <div className="ring-wrap">
          <svg className="ring" viewBox="0 0 280 280" aria-hidden="true">
            <circle cx="140" cy="140" r={R} className="ring-bg" />
            <circle cx="140" cy="140" r={R} className="ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 140 140)" />
          </svg>
          <div className="ring-center">
            <span className="timer" data-testid="timer" aria-label={`${secLeft} segundos restantes`}>
              {fmtClock(secLeft)}
            </span>
            {paused ? (
              <span className="ring-state paused-label">
                <Icon name="pause" size={16} /> Pausado
              </span>
            ) : (
              <span className="ring-state">{meta.hint}</span>
            )}
          </div>
        </div>

        <div className="ex-now">
          {interval.phase === 'rest' && <p className="eyebrow">Prepare-se para</p>}
          <div className="ex-now-title">
            <h1 data-testid="exercise-name">{ex?.name}</h1>
            {ex && (
              <button type="button" className="how-btn" onClick={() => setShowHow(true)} aria-label={`Como fazer ${ex.name}${ex.easier ? ' e versão mais fácil' : ''}`}>
                <Icon name="info" size={22} />
              </button>
            )}
          </div>
          <p className="cue">{ex?.cue}</p>
        </div>

        <div className="next-up" aria-label="Próximo movimento">
          {upcomingEx ? (
            <>
              <span className="next-label">A seguir</span>
              <strong data-testid="next-name">{upcomingEx.name}</strong>
              <span className="next-meta">
                {upcoming && PHASE_META[upcoming.phase].label} · {upcoming?.seconds}s{restBefore ? ` · após ${restBefore}s de descanso` : ''}
              </span>
            </>
          ) : (
            <>
              <span className="next-label">A seguir</span>
              <strong data-testid="next-name">Fim do treino</strong>
            </>
          )}
        </div>
      </main>

      <footer className="controls">
        <button type="button" className="ctrl" onClick={() => updateSession(restartInterval)} aria-label="Reiniciar intervalo">
          <Icon name="restart" size={26} />
          <span>Reiniciar</span>
        </button>
        <button type="button" className="ctrl ctrl-main" onClick={toggle} aria-label={paused ? 'Retomar' : 'Pausar'} data-testid="toggle">
          <Icon name={paused ? 'play' : 'pause'} size={38} />
          <span>{paused ? 'Retomar' : 'Pausar'}</span>
        </button>
        <button type="button" className="ctrl" onClick={() => updateSession(skip)} aria-label="Avançar para o próximo intervalo">
          <Icon name="next" size={26} />
          <span>Avançar</span>
        </button>
      </footer>

      <Sheet open={showHow} onClose={() => setShowHow(false)} title={ex?.name ?? ''}>
        {ex && (
          <>
            <p className="cue-lg">{ex.cue}</p>
            <ol className="steps">
              {ex.steps.map((st) => (
                <li key={st}>{st}</li>
              ))}
            </ol>
            {ex.easier && (
              <p className="easier">
                <strong>Versão mais fácil:</strong> {ex.easier}
              </p>
            )}
            <p className="muted small">O cronômetro continua correndo. Pause se precisar de mais tempo.</p>
          </>
        )}
      </Sheet>

      <Sheet open={confirmExit} onClose={() => setConfirmExit(false)} title="Sair do treino?">
        <div className="sheet-stack">
          <button type="button" className="btn btn-primary" onClick={() => setConfirmExit(false)}>
            Continuar treinando
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setConfirmExit(false)
              updateSession(endEarly)
            }}
          >
            Encerrar e ver resumo
          </button>
          <button
            type="button"
            className="btn btn-ghost danger-text"
            onClick={() => {
              discardSession()
              navigate('/', { replace: true })
            }}
          >
            Descartar sem registrar
          </button>
          <p className="muted small">Encerrar registra o tempo feito como treino parcial. Só treinos completos contam em “treinos concluídos”.</p>
        </div>
      </Sheet>
    </div>
  )
}
