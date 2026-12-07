import { describe, expect, it } from 'vitest'
import { WORKOUTS } from '../data/workouts'
import { EXERCISES, compatibleAlternatives } from '../data/exercises'
import { BUCKETS, bucketOf, buildTimeline, hasJumps, totalSeconds } from './timeline'
import { endEarly, pause, reconcile, remainingMs, restartInterval, resume, skip, startSession, activeMs } from './session'
import { addHistoryOnce, startOfWeek, weekStats } from './storage'
import type { HistoryEntry } from '../types'

describe('catálogo', () => {
  it('tem ao menos 8 treinos e cobre os quatro tempos, com opção sem saltos em cada um', () => {
    expect(WORKOUTS.length).toBeGreaterThanOrEqual(8)
    for (const b of BUCKETS) {
      const inBucket = WORKOUTS.filter((w) => bucketOf(w) === b)
      expect(inBucket.length, `faixa ${b}`).toBeGreaterThan(0)
      expect(inBucket.some((w) => !hasJumps(w)), `sem saltos em ${b}`).toBe(true)
    }
  })

  it('todos os exercícios referenciados existem', () => {
    for (const w of WORKOUTS) {
      for (const i of buildTimeline(w)) expect(EXERCISES[i.exerciseId!], `${w.id}: ${i.exerciseId}`).toBeTruthy()
    }
  })

  it('durações reais batem com a faixa anunciada', () => {
    const real = Object.fromEntries(WORKOUTS.map((w) => [w.id, totalSeconds(w)]))
    expect(real).toEqual({
      'hiit-express': 300,
      'despertar-sem-saltos': 300,
      'pausa-ativa': 300,
      'tabata-duplo': 600,
      'cardio-silencioso': 600,
      'corpo-inteiro-essencial': 600,
      'hiit-ritmo-forte': 900,
      'forca-sem-saltos': 900,
      'mobilidade-completa': 900,
      'hiit-completo': 1200,
      'cardio-baixo-impacto': 1200,
      'circuito-corpo-inteiro': 1200,
    })
  })

  it('modalidade "cardio sem saltos" de fato não tem salto', () => {
    for (const w of WORKOUTS.filter((x) => x.modality === 'cardio-sem-saltos')) expect(hasJumps(w)).toBe(false)
  })

  it('variação compatível respeita família e restrição de salto', () => {
    const alts = compatibleAlternatives('agachamento', false)
    expect(alts.every((a) => a.family === 'squat' && !a.jump)).toBe(true)
    expect(compatibleAlternatives('agachamento', true).some((a) => a.jump)).toBe(true)
  })
})

describe('linha do tempo', () => {
  it('sem descanso após o último exercício e pausa maior entre rodadas', () => {
    const w = WORKOUTS.find((x) => x.id === 'tabata-duplo')!
    const t = buildTimeline(w)
    const main = t.filter((i) => i.phase === 'work' || i.phase === 'rest')
    expect(main.at(-1)!.phase).toBe('work')
    const roundRests = t.filter((i) => i.label === 'Pausa entre rodadas')
    expect(roundRests).toHaveLength(2)
    expect(roundRests.every((r) => r.seconds === 30)).toBe(true)
    expect(t.filter((i) => i.phase === 'work')).toHaveLength(12)
  })
})

describe('motor do treino', () => {
  const w = WORKOUTS.find((x) => x.id === 'hiit-express')!
  const T0 = 1_000_000

  it('transições acontecem no tempo certo', () => {
    const s = startSession(w, T0, 'a')
    expect(s.timeline[0].seconds).toBe(30)
    expect(reconcile(s, T0 + 29_999).state.index).toBe(0)
    const r = reconcile(s, T0 + 30_000)
    expect(r.state.index).toBe(1)
    expect(r.transitions).toBe(1)
    expect(remainingMs(r.state, T0 + 30_000)).toBe(20_000)
  })

  it('recupera vários intervalos de uma vez ao voltar de segundo plano', () => {
    const s = startSession(w, T0, 'a')
    // 30 + 20 (aquecimento) + 20 trabalho + 10 descanso = 80 s; +5 s dentro do 2º trabalho
    const r = reconcile(s, T0 + 85_000)
    expect(r.state.index).toBe(4)
    expect(r.state.timeline[4].phase).toBe('work')
    expect(r.transitions).toBe(4)
    expect(remainingMs(r.state, T0 + 85_000)).toBe(15_000)
  })

  it('pausa preserva o restante, mesmo com muito tempo parado', () => {
    let s = startSession(w, T0, 'a')
    s = pause(s, T0 + 12_000)
    expect(s.remainingMs).toBe(18_000)
    expect(remainingMs(s, T0 + 600_000)).toBe(18_000)
    expect(reconcile(s, T0 + 600_000).state.index).toBe(0)
    s = resume(s, T0 + 600_000)
    expect(remainingMs(s, T0 + 605_000)).toBe(13_000)
    expect(activeMs(s, T0 + 605_000)).toBe(17_000)
  })

  it('reiniciar e avançar', () => {
    let s = startSession(w, T0, 'a')
    s = restartInterval(s, T0 + 10_000)
    expect(remainingMs(s, T0 + 10_000)).toBe(30_000)
    s = skip(s, T0 + 11_000)
    expect(s.index).toBe(1)
    expect(s.skipped).toBe(1)
    expect(remainingMs(s, T0 + 11_000)).toBe(20_000)
  })

  it('conclui ao fim da sequência com tempo ativo igual ao planejado', () => {
    const s = startSession(w, T0, 'a')
    const done = reconcile(s, T0 + 10_000_000).state
    expect(done.status).toBe('done')
    expect(done.endedEarly).toBe(false)
    expect(done.completed).toBe(done.timeline.length)
    expect(done.activeMs).toBe(300_000)
    expect(done.finishedAt).toBe(T0 + 300_000)
  })

  it('encerrar antes registra parcial', () => {
    const s = endEarly(startSession(w, T0, 'a'), T0 + 45_000)
    expect(s.status).toBe('done')
    expect(s.endedEarly).toBe(true)
    expect(s.completed).toBe(1)
    expect(s.activeMs).toBe(45_000)
  })
})

describe('histórico', () => {
  const entry = (id: string, at: number, completed = true): HistoryEntry => ({
    sessionId: id,
    workoutId: 'x',
    title: 'x',
    modality: 'hiit',
    finishedAt: at,
    activeSeconds: 600,
    plannedSeconds: 600,
    completedIntervals: 10,
    skippedIntervals: 0,
    totalIntervals: 10,
    completed,
    snapshot: WORKOUTS[0],
  })

  it('registra apenas uma conclusão por sessão', () => {
    let h: HistoryEntry[] = []
    h = addHistoryOnce(h, entry('s1', 1))
    h = addHistoryOnce(h, entry('s1', 2))
    expect(h).toHaveLength(1)
  })

  it('soma a semana a partir de segunda-feira', () => {
    const wed = new Date(2026, 11, 9, 12).getTime() // quarta
    const monday = startOfWeek(wed)
    expect(new Date(monday).getDay()).toBe(1)
    const h = [entry('a', monday + 1000), entry('b', wed, false), entry('c', monday - 1000)]
    const st = weekStats(h, wed)
    expect(st.completed).toBe(1)
    expect(st.minutes).toBe(20)
  })
})
