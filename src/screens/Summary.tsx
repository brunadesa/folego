import { Icon } from '../components/Icon'
import { FavButton } from '../components/ui'
import { weekStats } from '../lib/storage'
import { fmtClock, totalSeconds } from '../lib/timeline'
import { navigate, useStore } from '../store'

export function Summary() {
  const { lastResult: s, history, start } = useStore()
  if (!s) {
    return (
      <div className="screen">
        <div className="empty">
          <p>Nenhum resumo disponível.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/', { replace: true })}>Início</button>
        </div>
      </div>
    )
  }
  const done = !s.endedEarly
  const active = Math.round(s.activeMs / 1000)
  const planned = totalSeconds(s.timeline)
  const works = s.timeline.filter((i) => i.phase === 'work').length
  const week = weekStats(history, Date.now())

  return (
    <div className={`screen summary ${done ? 'is-done' : 'is-partial'}`}>
      <div className="summary-hero">
        <div className="burst" aria-hidden="true">
          <Icon name={done ? 'trophy' : 'check'} size={44} />
        </div>
        <p className="eyebrow">{done ? 'Treino concluído' : 'Treino encerrado antes do fim'}</p>
        <h1>{s.workout.title}</h1>
      </div>

      <section className="summary-stats" aria-label="Resultado">
        <div className="stat big">
          <strong data-testid="sum-time">{fmtClock(active)}</strong>
          <span>tempo realizado</span>
          <small>planejado {fmtClock(planned)}</small>
        </div>
        <div className="stat">
          <strong data-testid="sum-intervals">
            {s.completed}
            <small>/{s.timeline.length}</small>
          </strong>
          <span>intervalos concluídos</span>
          {s.skipped > 0 && <small>{s.skipped} pulado{s.skipped > 1 ? 's' : ''}</small>}
        </div>
        <div className="stat">
          <strong>{works}</strong>
          <span>blocos de exercício no treino</span>
        </div>
      </section>

      <section className="week-mini">
        <Icon name="chart" size={18} />
        <span>
          Nesta semana: <strong>{week.completed}</strong> {week.completed === 1 ? 'treino concluído' : 'treinos concluídos'} · <strong>{week.minutes}</strong> min
        </span>
      </section>

      <div className="summary-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/', { replace: true })}>
          <Icon name="home" size={20} /> Voltar ao início
        </button>
        <div className="row">
          <button type="button" className="btn btn-outline" onClick={() => start(s.workout)}>
            <Icon name="repeat" size={18} /> Fazer de novo
          </button>
          <span className="fav-inline">
            <FavButton id={s.workout.id} title={s.workout.title} /> Favoritar
          </span>
        </div>
      </div>
    </div>
  )
}
