import { getExercise } from '../data/exercises'
import type { Interval, Workout } from '../types'

/** Monta a sequência real de intervalos. A duração anunciada sai daqui. */
export function buildTimeline(w: Workout): Interval[] {
  const out: Interval[] = []
  for (const m of w.warmup) {
    out.push({ phase: 'warmup', seconds: m.seconds, exerciseId: m.exerciseId, label: 'Aquecimento' })
  }
  const { exercises, work, rest, rounds, roundRest } = w.main
  for (let r = 1; r <= rounds; r++) {
    exercises.forEach((id, i) => {
      out.push({ phase: 'work', seconds: work, exerciseId: id, round: r, rounds, label: 'Exercício' })
      const lastOfRound = i === exercises.length - 1
      const lastOverall = lastOfRound && r === rounds
      if (lastOverall) return
      const pause = lastOfRound && roundRest > 0 ? roundRest : rest
      if (pause > 0) {
        const nextId = lastOfRound ? exercises[0] : exercises[i + 1]
        out.push({
          phase: 'rest',
          seconds: pause,
          exerciseId: nextId,
          round: r,
          rounds,
          label: lastOfRound ? 'Pausa entre rodadas' : 'Descanso',
        })
      }
    })
  }
  for (const m of w.cooldown) {
    out.push({ phase: 'cooldown', seconds: m.seconds, exerciseId: m.exerciseId, label: 'Volta à calma' })
  }
  return out
}

export function totalSeconds(w: Workout | Interval[]): number {
  const t = Array.isArray(w) ? w : buildTimeline(w)
  return t.reduce((s, i) => s + i.seconds, 0)
}

export function hasJumps(w: Workout): boolean {
  const ids = [...w.warmup.map((m) => m.exerciseId), ...w.main.exercises, ...w.cooldown.map((m) => m.exerciseId)]
  return ids.some((id) => getExercise(id).jump)
}

export type DurationBucket = 5 | 10 | 15 | 20
export const BUCKETS: DurationBucket[] = [5, 10, 15, 20]

/** Faixa de tempo mais próxima da duração real. */
export function bucketOf(w: Workout): DurationBucket {
  const min = totalSeconds(w) / 60
  let best: DurationBucket = 5
  for (const b of BUCKETS) if (Math.abs(b - min) < Math.abs(best - min)) best = b
  return best
}

export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

/** "12 min 30 s" — para leitura, não para cronômetro. */
export function fmtDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const m = Math.floor(s / 60)
  const r = s % 60
  if (m === 0) return `${r} s`
  return r ? `${m} min ${r} s` : `${m} min`
}

export function workCount(t: Interval[]): number {
  return t.filter((i) => i.phase === 'work').length
}
