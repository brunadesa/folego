import type { HistoryEntry, Preferences, Workout } from '../types'
import type { SessionState } from './session'

const KEYS = {
  history: 'folego.history.v1',
  favorites: 'folego.favorites.v1',
  custom: 'folego.custom.v1',
  prefs: 'folego.prefs.v1',
  active: 'folego.active.v1',
} as const

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* armazenamento cheio ou bloqueado: o app segue funcionando em memória */
  }
}

export const DEFAULT_PREFS: Preferences = { sound: true, vibration: true, countdown: true, noJumpDefault: false }

export const storage = {
  history: () => read<HistoryEntry[]>(KEYS.history, []),
  setHistory: (h: HistoryEntry[]) => write(KEYS.history, h),
  favorites: () => read<string[]>(KEYS.favorites, []),
  setFavorites: (f: string[]) => write(KEYS.favorites, f),
  custom: () => read<Workout[]>(KEYS.custom, []),
  setCustom: (c: Workout[]) => write(KEYS.custom, c),
  prefs: () => ({ ...DEFAULT_PREFS, ...read<Partial<Preferences>>(KEYS.prefs, {}) }),
  setPrefs: (p: Preferences) => write(KEYS.prefs, p),
  active: () => read<SessionState | null>(KEYS.active, null),
  setActive: (s: SessionState | null) => write(KEYS.active, s),
}

/**
 * Registra a conclusão uma única vez por sessão: se o sessionId já existe,
 * o histórico volta intacto (protege contra duplo render, recarga e cliques repetidos).
 */
export function addHistoryOnce(history: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  if (history.some((h) => h.sessionId === entry.sessionId)) return history
  return [entry, ...history]
}

/** Segunda-feira 00:00 da semana corrente, no fuso local. */
export function startOfWeek(now: number): number {
  const d = new Date(now)
  const day = (d.getDay() + 6) % 7
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - day)
  return d.getTime()
}

export function weekStats(history: HistoryEntry[], now: number) {
  const since = startOfWeek(now)
  const week = history.filter((h) => h.finishedAt >= since)
  return {
    completed: week.filter((h) => h.completed).length,
    sessions: week.length,
    minutes: Math.round(week.reduce((s, h) => s + h.activeSeconds, 0) / 60),
    days: new Set(week.map((h) => new Date(h.finishedAt).getDay())),
  }
}
