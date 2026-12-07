import { useState } from 'react'
import { Icon } from '../components/Icon'
import { MODALITY_ICON, Sheet, Toggle, TopBar } from '../components/ui'
import { useOfflineReady } from '../lib/pwa'
import { weekStats } from '../lib/storage'
import { fmtClock } from '../lib/timeline'
import { navigate, useStore } from '../store'

const fmtDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export function Progress() {
  const { history, prefs, setPrefs, clearHistory, custom } = useStore()
  const [confirm, setConfirm] = useState(false)
  const offlineReady = useOfflineReady()
  const week = weekStats(history, Date.now())
  const totalMin = Math.round(history.reduce((s, h) => s + h.activeSeconds, 0) / 60)

  return (
    <div className="screen">
      <TopBar title="Progresso" />

      <section className="week-card big">
        <h2>Esta semana</h2>
        <div className="week-stats">
          <div>
            <strong>{week.completed}</strong>
            <span>{week.completed === 1 ? 'treino concluído' : 'treinos concluídos'}</span>
          </div>
          <div>
            <strong>{week.minutes}</strong>
            <span>minutos acumulados</span>
          </div>
          <div>
            <strong>{week.days.size}</strong>
            <span>{week.days.size === 1 ? 'dia ativo' : 'dias ativos'}</span>
          </div>
        </div>
        <p className="muted small">Desde o início: {history.filter((h) => h.completed).length} treinos concluídos, {totalMin} min. Semana de segunda a domingo.</p>
      </section>

      {custom.length > 0 && (
        <section>
          <h2 className="section-title">Meus treinos</h2>
          <ul className="history">
            {custom.map((w) => (
              <li key={w.id}>
                <button type="button" className="hist-row" onClick={() => navigate(`/treino/${w.id}`)}>
                  <span className={`hist-icon mod-${w.modality}`} aria-hidden="true">
                    <Icon name={MODALITY_ICON[w.modality]} size={18} />
                  </span>
                  <span className="hist-main">
                    <strong>{w.title}</strong>
                    <small>{w.description}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="section-title">Histórico</h2>
        {history.length === 0 ? (
          <div className="empty">
            <p>Seus treinos concluídos aparecem aqui.</p>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>Fazer o primeiro</button>
          </div>
        ) : (
          <ul className="history" data-testid="history-list">
            {history.map((h) => (
              <li key={h.sessionId}>
                <div className="hist-row">
                  <span className={`hist-icon mod-${h.modality}`} aria-hidden="true">
                    <Icon name={MODALITY_ICON[h.modality]} size={18} />
                  </span>
                  <span className="hist-main">
                    <strong>{h.title}</strong>
                    <small>
                      {fmtDate.format(h.finishedAt)} · {h.completedIntervals}/{h.totalIntervals} intervalos
                    </small>
                  </span>
                  <span className="hist-side">
                    <strong>{fmtClock(h.activeSeconds)}</strong>
                    <span className={`status ${h.completed ? 'ok' : 'partial'}`}>
                      <Icon name={h.completed ? 'check' : 'minus'} size={13} />
                      {h.completed ? 'Concluído' : 'Parcial'}
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="prefs">
        <h2 className="section-title">Preferências</h2>
        <Toggle label="Avisos sonoros" hint="Bipe nas trocas de intervalo" checked={prefs.sound} onChange={(v) => setPrefs({ ...prefs, sound: v })} />
        <Toggle label="Contagem 3, 2, 1" hint="Bipes curtos antes de cada troca" checked={prefs.countdown} onChange={(v) => setPrefs({ ...prefs, countdown: v })} />
        <Toggle label="Vibração" hint="Em celulares compatíveis" checked={prefs.vibration} onChange={(v) => setPrefs({ ...prefs, vibration: v })} />
        <Toggle label="Sugerir sem saltos" hint="Já marca “Hoje sem saltos” no início" checked={prefs.noJumpDefault} onChange={(v) => setPrefs({ ...prefs, noJumpDefault: v })} />
        <p className="muted small">Tudo fica salvo apenas neste aparelho, sem cadastro.</p>
        {offlineReady && (
          <p className="offline-ok small" data-testid="offline-ready">
            <Icon name="check" size={16} /> App guardado neste aparelho: funciona sem internet.
          </p>
        )}
        {history.length > 0 && (
          <button type="button" className="btn btn-ghost danger-text" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={18} /> Apagar histórico
          </button>
        )}
      </section>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Apagar histórico?">
        <p>Isso remove os {history.length} registros deste aparelho. Favoritos e treinos criados continuam.</p>
        <div className="sheet-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Cancelar</button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              clearHistory()
              setConfirm(false)
            }}
          >
            Apagar
          </button>
        </div>
      </Sheet>
    </div>
  )
}
