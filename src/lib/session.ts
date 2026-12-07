import type { Interval, Workout } from '../types'
import { buildTimeline } from './timeline'

/**
 * Motor do treino guiado. Todas as funções são puras e recebem `now`:
 * o tempo é sempre derivado do relógio (Date.now), nunca da contagem de ticks.
 * Assim, se a aba ficar em segundo plano ou a tela bloquear, basta reconciliar
 * ao voltar para chegar ao intervalo e ao tempo corretos.
 */
export interface SessionState {
  sessionId: string
  workout: Workout
  timeline: Interval[]
  index: number
  status: 'running' | 'paused' | 'done'
  /** Momento em que o intervalo atual termina (quando rodando). */
  endAt: number | null
  /** Restante do intervalo atual (quando pausado). */
  remainingMs: number
  /** Tempo de treino acumulado até `runningSince`. */
  activeMs: number
  runningSince: number | null
  completed: number
  skipped: number
  startedAt: number
  finishedAt?: number
  endedEarly?: boolean
}

export function newSessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function startSession(workout: Workout, now: number, sessionId = newSessionId()): SessionState {
  const timeline = buildTimeline(workout)
  const first = timeline[0]
  return {
    sessionId,
    workout,
    timeline,
    index: 0,
    status: 'running',
    endAt: now + first.seconds * 1000,
    remainingMs: first.seconds * 1000,
    activeMs: 0,
    runningSince: now,
    completed: 0,
    skipped: 0,
    startedAt: now,
  }
}

const durMs = (s: SessionState, i = s.index) => s.timeline[i].seconds * 1000

function finish(s: SessionState, at: number, early = false): SessionState {
  const activeMs = s.activeMs + (s.status === 'running' && s.runningSince != null ? Math.max(0, at - s.runningSince) : 0)
  return {
    ...s,
    status: 'done',
    activeMs,
    runningSince: null,
    endAt: null,
    remainingMs: 0,
    finishedAt: at,
    endedEarly: early,
  }
}

/** Avança quantos intervalos já terminaram de fato. Retorna também quantas transições ocorreram. */
export function reconcile(s: SessionState, now: number): { state: SessionState; transitions: number } {
  if (s.status !== 'running' || s.endAt == null) return { state: s, transitions: 0 }
  let state = s
  let transitions = 0
  while (state.status === 'running' && state.endAt != null && now >= state.endAt) {
    const endedAt = state.endAt
    const next = state.index + 1
    transitions++
    if (next >= state.timeline.length) {
      state = finish({ ...state, completed: state.completed + 1 }, endedAt)
    } else {
      state = { ...state, index: next, completed: state.completed + 1, endAt: endedAt + durMs(state, next) }
    }
  }
  return { state, transitions }
}

export function pause(s0: SessionState, now: number): SessionState {
  const s = reconcile(s0, now).state
  if (s.status !== 'running' || s.endAt == null || s.runningSince == null) return s
  return {
    ...s,
    status: 'paused',
    remainingMs: Math.max(0, s.endAt - now),
    activeMs: s.activeMs + (now - s.runningSince),
    runningSince: null,
    endAt: null,
  }
}

export function resume(s: SessionState, now: number): SessionState {
  if (s.status !== 'paused') return s
  return { ...s, status: 'running', endAt: now + s.remainingMs, runningSince: now }
}

export function restartInterval(s0: SessionState, now: number): SessionState {
  const s = reconcile(s0, now).state
  if (s.status === 'done') return s
  if (s.status === 'running') return { ...s, endAt: now + durMs(s) }
  return { ...s, remainingMs: durMs(s) }
}

export function skip(s0: SessionState, now: number): SessionState {
  const s = reconcile(s0, now).state
  if (s.status === 'done') return s
  const next = s.index + 1
  const skipped = s.skipped + 1
  if (next >= s.timeline.length) return finish({ ...s, skipped }, now)
  if (s.status === 'running') return { ...s, index: next, skipped, endAt: now + durMs(s, next) }
  return { ...s, index: next, skipped, remainingMs: durMs(s, next) }
}

export function endEarly(s0: SessionState, now: number): SessionState {
  const s = reconcile(s0, now).state
  if (s.status === 'done') return s
  return finish(s, now, true)
}

export function remainingMs(s: SessionState, now: number): number {
  if (s.status === 'running' && s.endAt != null) return Math.max(0, s.endAt - now)
  if (s.status === 'paused') return s.remainingMs
  return 0
}

export function activeMs(s: SessionState, now: number): number {
  if (s.status === 'running' && s.runningSince != null) return s.activeMs + (now - s.runningSince)
  return s.activeMs
}
