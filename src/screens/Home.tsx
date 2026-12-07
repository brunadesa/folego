import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { FavButton, IntensityMeter, JumpBadge, MODALITY_ICON, WorkoutCard } from '../components/ui'
import { LEVEL_LABEL, MODALITY_LABEL } from '../data/workouts'
import { useOnline } from '../lib/pwa'
import { weekStats } from '../lib/storage'
import { BUCKETS, bucketOf, fmtClock, hasJumps, totalSeconds, type DurationBucket } from '../lib/timeline'
import { navigate, useStore } from '../store'

const DAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

export function Home() {
  const { workouts, history, favorites, prefs, active, findWorkout } = useStore()
  const [bucket, setBucket] = useState<DurationBucket | null>(null)
  const [noJump, setNoJump] = useState(prefs.noJumpDefault)
  const [pick, setPick] = useState(0)
  const online = useOnline()

  const options = useMemo(() => {
    if (!bucket) return []
    return workouts.filter((w) => bucketOf(w) === bucket && (!noJump || !hasJumps(w)))
  }, [bucket, noJump, workouts])

  const suggestion = options.length ? options[pick % options.length] : null
  const stats = weekStats(history, Date.now())
  const last = history[0]
  const favs = favorites.map((id) => findWorkout(id)).filter((w) => w != null)
  const todayIdx = (new Date().getDay() + 6) % 7
  const activeDays = new Set([...stats.days].map((d) => (d + 6) % 7))

  return (
    <div className="screen home">
      <header className="home-head">
        <div className="brand" aria-label="Fôlego">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="bolt" size={18} />
          </span>
          Fôlego
        </div>
        <p className="home-sub">Treinos curtos em casa, sem equipamento.</p>
        {!online && (
          <p className="offline-pill" role="status">
            <span className="dot" aria-hidden="true" /> Sem internet: tudo continua funcionando
          </p>
        )}
      </header>

      {active && (
        <button type="button" className="resume-banner" onClick={() => navigate('/agora')}>
          <span className="pulse-dot" aria-hidden="true" />
          <span>
            <strong>Treino em andamento</strong>
            <small>{active.workout.title} · {active.status === 'paused' ? 'pausado' : 'rodando'}</small>
          </span>
          <Icon name="play" size={20} />
        </button>
      )}

      <section className="ask card-hero" aria-labelledby="ask-title">
        <h1 id="ask-title">Quanto tempo você tem?</h1>
        <div className="time-grid" role="group" aria-label="Escolha a duração">
          {BUCKETS.map((b) => (
            <button
              key={b}
              type="button"
              className={`time-btn ${bucket === b ? 'on' : ''}`}
              aria-pressed={bucket === b}
              onClick={() => {
                setBucket(b)
                setPick(0)
              }}
            >
              <span className="num">{b}</span>
              <span className="unit">min</span>
            </button>
          ))}
        </div>
        <button type="button" className={`chip-toggle ${noJump ? 'on' : ''}`} aria-pressed={noJump} onClick={() => { setNoJump(!noJump); setPick(0) }}>
          <Icon name={noJump ? 'check' : 'noJump'} size={16} />
          Hoje sem saltos
        </button>
      </section>

      {bucket && (
        <section className="suggestion" aria-live="polite" key={`${bucket}-${noJump}-${pick}`}>
          {suggestion ? (
            <div className={`sugg-card mod-${suggestion.modality}`}>
              <div className="sugg-top">
                <span className="mod-chip">
                  <Icon name={MODALITY_ICON[suggestion.modality]} size={16} />
                  {MODALITY_LABEL[suggestion.modality]}
                </span>
                <FavButton id={suggestion.id} title={suggestion.title} />
              </div>
              <p className="eyebrow">Sugestão para {bucket} minutos</p>
              <h2>{suggestion.title}</h2>
              <p className="sugg-desc">{suggestion.description}</p>
              <div className="wcard-meta">
                <span className="time">
                  <Icon name="clock" size={16} />
                  <strong>{fmtClock(totalSeconds(suggestion))}</strong>
                </span>
                <span className="lvl">{LEVEL_LABEL[suggestion.level]}</span>
                <IntensityMeter value={suggestion.intensity} />
                <JumpBadge jumps={hasJumps(suggestion)} />
              </div>
              <div className="sugg-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate(`/treino/${suggestion.id}`)}>
                  <Icon name="play" size={20} /> Começar
                </button>
                {options.length > 1 && (
                  <button type="button" className="btn btn-ghost" onClick={() => setPick((p) => p + 1)}>
                    <Icon name="shuffle" size={18} /> Outra opção
                  </button>
                )}
              </div>
              {options.length > 1 && (
                <p className="muted small">
                  Opção {(pick % options.length) + 1} de {options.length}
                </p>
              )}
            </div>
          ) : (
            <div className="empty">
              <p>Nenhum treino de {bucket} minutos com esse filtro.</p>
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/criar')}>
                Montar um treino
              </button>
            </div>
          )}
        </section>
      )}

      {last && (
        <button type="button" className="repeat-card" onClick={() => navigate('/treino/ultimo')}>
          <span className="repeat-icon" aria-hidden="true">
            <Icon name="repeat" size={22} />
          </span>
          <span>
            <small>Repetir último treino</small>
            <strong>{last.title}</strong>
            <small>{fmtClock(totalSeconds(last.snapshot))} · {hasJumps(last.snapshot) ? 'com saltos' : 'sem saltos'}</small>
          </span>
          <Icon name="play" size={20} />
        </button>
      )}

      <section className="week-card" aria-labelledby="week-title">
        <div className="week-head">
          <h2 id="week-title">Sua semana</h2>
          <button type="button" className="link" onClick={() => navigate('/progresso')}>Ver histórico</button>
        </div>
        <div className="week-stats">
          <div>
            <strong data-testid="week-completed">{stats.completed}</strong>
            <span>{stats.completed === 1 ? 'treino concluído' : 'treinos concluídos'}</span>
          </div>
          <div>
            <strong data-testid="week-minutes">{stats.minutes}</strong>
            <span>minutos acumulados</span>
          </div>
        </div>
        <ol className="week-days" aria-label="Dias com treino nesta semana">
          {DAYS.map((d, i) => (
            <li key={i} className={`${activeDays.has(i) ? 'done' : ''} ${i === todayIdx ? 'today' : ''}`}>
              <span aria-hidden="true">{activeDays.has(i) ? <Icon name="check" size={14} /> : d}</span>
              <span className="sr-only">{['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'][i]}: {activeDays.has(i) ? 'treinou' : 'sem treino'}</span>
            </li>
          ))}
        </ol>
      </section>

      {favs.length > 0 && (
        <section aria-labelledby="fav-title">
          <h2 id="fav-title" className="section-title">Favoritos</h2>
          <div className="hscroll">
            {favs.map((w) => (
              <WorkoutCard key={w.id} w={w} compact />
            ))}
          </div>
        </section>
      )}

      <button type="button" className="btn btn-outline wide" onClick={() => navigate('/treinos')}>
        <Icon name="grid" size={18} /> Ver todos os treinos
      </button>
    </div>
  )
}
