import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { WORKOUTS } from './data/workouts'
import { beepFinish, beepPhase, beepTick, unlockAudio, vibrate } from './lib/feedback'
import { reconcile, remainingMs, startSession, type SessionState } from './lib/session'
import { addHistoryOnce, storage } from './lib/storage'
import { totalSeconds } from './lib/timeline'
import type { HistoryEntry, Preferences, Workout } from './types'

// ——— Roteamento por hash: funciona em qualquer hospedagem estática e no botão "voltar" do celular.
export function useRoute(): string {
  const [hash, setHash] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => {
    const on = () => setHash(window.location.hash.slice(1) || '/')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const url = `#${path}`
  const depth = (window.history.state?.depth as number | undefined) ?? 0
  if (opts.replace) window.history.replaceState({ depth }, '', url)
  else window.history.pushState({ depth: depth + 1 }, '', url)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

/** Volta dentro do app; se a tela foi aberta direto pelo link, vai para `fallback`. */
export function goBack(fallback = '/') {
  const depth = (window.history.state?.depth as number | undefined) ?? 0
  if (depth > 0) window.history.back()
  else navigate(fallback, { replace: true })
}

interface Store {
  workouts: Workout[]
  custom: Workout[]
  history: HistoryEntry[]
  favorites: string[]
  prefs: Preferences
  active: SessionState | null
  lastResult: SessionState | null
  findWorkout: (id: string) => Workout | undefined
  isFavorite: (id: string) => boolean
  toggleFavorite: (id: string) => void
  saveCustom: (w: Workout) => void
  deleteCustom: (id: string) => void
  setPrefs: (p: Preferences) => void
  start: (w: Workout) => void
  updateSession: (fn: (s: SessionState, now: number) => SessionState) => void
  discardSession: () => void
  clearHistory: () => void
}

const Ctx = createContext<Store | null>(null)

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider ausente')
  return s
}

const LAST_KEY = 'folego.last.v1'

export function StoreProvider({ children }: { children: ReactNode }) {
  const [history, setHistory] = useState(storage.history)
  const [favorites, setFavorites] = useState(storage.favorites)
  const [custom, setCustom] = useState(storage.custom)
  const [prefs, setPrefsState] = useState(storage.prefs)
  // Sessão em andamento: restaurada e reconciliada com o relógio ao abrir o app.
  const [active, setActive] = useState<SessionState | null>(() => {
    const s = storage.active()
    return s ? reconcile(s, Date.now()).state : null
  })
  const [lastResult, setLastResult] = useState<SessionState | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null')
    } catch {
      return null
    }
  })

  useEffect(() => storage.setHistory(history), [history])
  useEffect(() => storage.setFavorites(favorites), [favorites])
  useEffect(() => storage.setCustom(custom), [custom])
  useEffect(() => storage.setPrefs(prefs), [prefs])
  useEffect(() => storage.setActive(active), [active])
  useEffect(() => {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify(lastResult))
    } catch {
      /* ignora */
    }
  }, [lastResult])

  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const activeRef = useRef(active)
  activeRef.current = active

  // ——— Motor: reconcilia com o relógio em ticks curtos e sempre que a aba volta ao primeiro plano.
  const lastTick = useRef('')
  useEffect(() => {
    if (!active || active.status !== 'running') return
    const tick = () => {
      const cur = activeRef.current
      if (!cur || cur.status !== 'running') return
      const now = Date.now()
      const { state, transitions } = reconcile(cur, now)
      const p = prefsRef.current
      if (transitions > 0) {
        activeRef.current = state
        setActive(state)
        // Ao voltar de segundo plano com várias transições, um aviso só, do estado atual.
        if (document.visibilityState === 'visible') {
          if (state.status === 'done') {
            if (p.sound) beepFinish()
            if (p.vibration) vibrate([120, 80, 120, 80, 240])
          } else {
            const phase = state.timeline[state.index].phase
            if (p.sound) beepPhase(phase)
            if (p.vibration) vibrate(phase === 'work' ? [90, 60, 90] : 160)
          }
        }
        return
      }
      if (p.sound && p.countdown && document.visibilityState === 'visible') {
        const sec = Math.ceil(remainingMs(state, now) / 1000)
        const key = `${state.sessionId}:${state.index}:${sec}`
        if (sec >= 1 && sec <= 3 && lastTick.current !== key && state.timeline[state.index].seconds > 5) {
          lastTick.current = key
          beepTick()
        }
      }
    }
    const id = window.setInterval(tick, 200)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    window.addEventListener('pageshow', tick)
    tick()
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [active?.status, active?.sessionId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ——— Conclusão: registra uma única vez por sessão (o sessionId é a chave).
  useEffect(() => {
    if (!active || active.status !== 'done') return
    const s = active
    const entry: HistoryEntry = {
      sessionId: s.sessionId,
      workoutId: s.workout.id,
      title: s.workout.title,
      modality: s.workout.modality,
      finishedAt: s.finishedAt ?? Date.now(),
      activeSeconds: Math.round(s.activeMs / 1000),
      plannedSeconds: totalSeconds(s.timeline),
      completedIntervals: s.completed,
      skippedIntervals: s.skipped,
      totalIntervals: s.timeline.length,
      completed: !s.endedEarly,
      snapshot: s.workout,
    }
    setHistory((h) => addHistoryOnce(h, entry))
    setLastResult(s)
    setActive(null)
    navigate('/resumo', { replace: true })
  }, [active])

  const workouts = useMemo(() => [...custom, ...WORKOUTS], [custom])

  const findWorkout = useCallback(
    (id: string) => {
      if (id === 'ultimo') return history[0]?.snapshot
      return workouts.find((w) => w.id === id)
    },
    [workouts, history],
  )

  const value: Store = {
    workouts,
    custom,
    history,
    favorites,
    prefs,
    active,
    lastResult,
    findWorkout,
    isFavorite: (id) => favorites.includes(id),
    toggleFavorite: (id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [id, ...f])),
    saveCustom: (w) => setCustom((c) => (c.some((x) => x.id === w.id) ? c.map((x) => (x.id === w.id ? w : x)) : [w, ...c])),
    deleteCustom: (id) => {
      setCustom((c) => c.filter((x) => x.id !== id))
      setFavorites((f) => f.filter((x) => x !== id))
    },
    setPrefs: setPrefsState,
    start: (w) => {
      unlockAudio() // precisa acontecer dentro do toque do usuário
      const s = startSession(w, Date.now())
      activeRef.current = s
      setActive(s)
      if (prefsRef.current.sound) beepPhase(s.timeline[0].phase)
      navigate('/agora')
    },
    updateSession: (fn) => {
      const cur = activeRef.current
      if (!cur) return
      const next = fn(cur, Date.now())
      activeRef.current = next
      setActive(next)
    },
    discardSession: () => {
      activeRef.current = null
      setActive(null)
    },
    clearHistory: () => setHistory([]),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
