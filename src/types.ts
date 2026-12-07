export type Modality = 'hiit' | 'cardio-sem-saltos' | 'corpo-inteiro' | 'mobilidade'
export type Level = 'iniciante' | 'intermediario' | 'avancado'
export type Intensity = 'leve' | 'moderada' | 'alta'
export type Phase = 'warmup' | 'work' | 'rest' | 'cooldown'

export interface Exercise {
  id: string
  name: string
  /** Movimentos da mesma família são trocáveis entre si. */
  family: string
  jump: boolean
  /** Orientação de execução para ler em 2–3 segundos. */
  cue: string
  /** Passo a passo curto. */
  steps: string[]
  /** Variação simplificada, quando fizer sentido. */
  easier?: string
}

export interface TimedMove {
  exerciseId: string
  seconds: number
}

export interface Workout {
  id: string
  title: string
  description: string
  modality: Modality
  level: Level
  intensity: Intensity
  warmup: TimedMove[]
  main: {
    exercises: string[]
    work: number
    rest: number
    rounds: number
    /** Pausa maior entre rodadas (substitui o descanso comum). 0 = usa o descanso comum. */
    roundRest: number
  }
  cooldown: TimedMove[]
  custom?: boolean
  createdAt?: number
}

export interface Interval {
  phase: Phase
  seconds: number
  /** Exercício do intervalo. Em descansos, é o próximo exercício. */
  exerciseId?: string
  round?: number
  rounds?: number
  label: string
}

export interface HistoryEntry {
  sessionId: string
  workoutId: string
  title: string
  modality: Modality
  finishedAt: number
  /** Tempo efetivamente treinado (sem pausas), em segundos. */
  activeSeconds: number
  plannedSeconds: number
  completedIntervals: number
  skippedIntervals: number
  totalIntervals: number
  /** true = chegou ao fim da sequência; false = encerrado antes. */
  completed: boolean
  /** Cópia do treino como foi feito (com trocas), para "repetir último". */
  snapshot: Workout
}

export interface Preferences {
  sound: boolean
  vibration: boolean
  countdown: boolean
  noJumpDefault: boolean
}
