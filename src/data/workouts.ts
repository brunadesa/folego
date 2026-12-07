import type { Workout } from '../types'

const w = (x: Omit<Workout, 'main'> & { main: Partial<Workout['main']> & Pick<Workout['main'], 'exercises' | 'work' | 'rest'> }): Workout => ({
  ...x,
  main: { rounds: 1, roundRest: 0, ...x.main },
})

/**
 * Catálogo inicial. As durações são calculadas pela sequência real
 * (aquecimento + trabalho + pausas + volta à calma); os testes conferem cada uma.
 */
export const WORKOUTS: Workout[] = [
  // ——— 5 minutos
  w({
    id: 'hiit-express',
    title: 'HIIT Express',
    description: 'Quatro movimentos explosivos em 20/10 para acelerar o coração em pouco tempo.',
    modality: 'hiit',
    level: 'intermediario',
    intensity: 'alta',
    warmup: [
      { exerciseId: 'polichinelo-sem-salto', seconds: 30 },
      { exerciseId: 'circulo-bracos', seconds: 20 },
    ],
    main: { exercises: ['polichinelo', 'agachamento-salto', 'escalador', 'corrida-joelho-alto'], work: 20, rest: 10, rounds: 2 },
    cooldown: [{ exerciseId: 'respiracao', seconds: 20 }],
  }),
  w({
    id: 'despertar-sem-saltos',
    title: 'Despertar sem saltos',
    description: 'Cardio leve e silencioso para tirar o corpo do modo sentado.',
    modality: 'cardio-sem-saltos',
    level: 'iniciante',
    intensity: 'moderada',
    warmup: [
      { exerciseId: 'marcha', seconds: 30 },
      { exerciseId: 'circulo-bracos', seconds: 30 },
    ],
    main: { exercises: ['joelho-alto-marchado', 'polichinelo-sem-salto', 'soco-alternado', 'skater-sem-salto'], work: 30, rest: 15 },
    cooldown: [
      { exerciseId: 'alongamento-quadriceps', seconds: 40 },
      { exerciseId: 'respiracao', seconds: 35 },
    ],
  }),
  w({
    id: 'pausa-ativa',
    title: 'Pausa ativa: mobilidade',
    description: 'Solta coluna, ombros e quadril entre uma tarefa e outra.',
    modality: 'mobilidade',
    level: 'iniciante',
    intensity: 'leve',
    warmup: [{ exerciseId: 'respiracao', seconds: 30 }],
    main: { exercises: ['gato-vaca', 'rotacao-toracica', 'avanco-rotacao', 'abertura-peitoral', 'rotacao-quadril'], work: 40, rest: 5 },
    cooldown: [{ exerciseId: 'postura-crianca', seconds: 50 }],
  }),

  // ——— 10 minutos
  w({
    id: 'tabata-duplo',
    title: 'Tabata em três rodadas',
    description: 'Burpee, salto, escalador e afundo com salto. Curto, intenso e sem enrolação.',
    modality: 'hiit',
    level: 'avancado',
    intensity: 'alta',
    warmup: [
      { exerciseId: 'polichinelo', seconds: 30 },
      { exerciseId: 'agachamento', seconds: 30 },
      { exerciseId: 'avanco-rotacao', seconds: 30 },
      { exerciseId: 'joelho-alto-marchado', seconds: 30 },
    ],
    main: { exercises: ['burpee', 'agachamento-salto', 'escalador', 'afundo-salto'], work: 20, rest: 10, rounds: 3, roundRest: 30 },
    cooldown: [
      { exerciseId: 'alongamento-posterior', seconds: 30 },
      { exerciseId: 'alongamento-quadriceps', seconds: 30 },
      { exerciseId: 'respiracao', seconds: 30 },
    ],
  }),
  w({
    id: 'cardio-silencioso',
    title: 'Cardio silencioso',
    description: 'Sem saltos e sem barulho: ideal para apartamento e para poupar as articulações.',
    modality: 'cardio-sem-saltos',
    level: 'iniciante',
    intensity: 'moderada',
    warmup: [
      { exerciseId: 'marcha', seconds: 45 },
      { exerciseId: 'rotacao-quadril', seconds: 30 },
      { exerciseId: 'circulo-bracos', seconds: 30 },
    ],
    main: { exercises: ['joelho-alto-marchado', 'agachamento', 'soco-alternado', 'deslocamento-lateral', 'chute-frontal'], work: 30, rest: 15, rounds: 2 },
    cooldown: [
      { exerciseId: 'alongamento-posterior', seconds: 30 },
      { exerciseId: 'respiracao', seconds: 30 },
    ],
  }),
  w({
    id: 'corpo-inteiro-essencial',
    title: 'Corpo inteiro essencial',
    description: 'Pernas, peito, glúteos e abdômen em duas rodadas, sem saltos.',
    modality: 'corpo-inteiro',
    level: 'iniciante',
    intensity: 'moderada',
    warmup: [
      { exerciseId: 'marcha', seconds: 30 },
      { exerciseId: 'rotacao-quadril', seconds: 30 },
      { exerciseId: 'circulo-bracos', seconds: 30 },
    ],
    main: { exercises: ['agachamento', 'flexao-inclinada', 'ponte', 'afundo-reverso', 'prancha'], work: 30, rest: 15, rounds: 2, roundRest: 40 },
    cooldown: [
      { exerciseId: 'postura-crianca', seconds: 30 },
      { exerciseId: 'respiracao', seconds: 20 },
    ],
  }),

  // ——— 15 minutos
  w({
    id: 'hiit-ritmo-forte',
    title: 'HIIT ritmo forte',
    description: 'Seis movimentos em 40/20, duas rodadas. Combina saltos com força de braço.',
    modality: 'hiit',
    level: 'intermediario',
    intensity: 'alta',
    warmup: [
      { exerciseId: 'polichinelo-sem-salto', seconds: 30 },
      { exerciseId: 'agachamento', seconds: 30 },
      { exerciseId: 'avanco-rotacao', seconds: 30 },
    ],
    main: {
      exercises: ['polichinelo', 'agachamento-salto', 'flexao', 'corrida-joelho-alto', 'escalador', 'skater'],
      work: 40,
      rest: 20,
      rounds: 2,
      roundRest: 60,
    },
    cooldown: [
      { exerciseId: 'alongamento-quadriceps', seconds: 35 },
      { exerciseId: 'respiracao', seconds: 35 },
    ],
  }),
  w({
    id: 'forca-sem-saltos',
    title: 'Força sem saltos',
    description: 'Fortalecimento de corpo inteiro com peso do corpo. Joelhos agradecem.',
    modality: 'corpo-inteiro',
    level: 'intermediario',
    intensity: 'moderada',
    warmup: [
      { exerciseId: 'marcha', seconds: 30 },
      { exerciseId: 'gato-vaca', seconds: 30 },
      { exerciseId: 'rotacao-quadril', seconds: 30 },
    ],
    main: {
      exercises: ['agachamento-sumo', 'flexao', 'afundo-reverso', 'super-homem', 'ponte-unilateral', 'prancha-alta-toque'],
      work: 40,
      rest: 20,
      rounds: 2,
      roundRest: 60,
    },
    cooldown: [
      { exerciseId: 'alongamento-posterior', seconds: 35 },
      { exerciseId: 'postura-crianca', seconds: 35 },
    ],
  }),
  w({
    id: 'mobilidade-completa',
    title: 'Mobilidade completa',
    description: 'Quinze minutos para coluna, quadril e ombros. Bom para dias de descanso.',
    modality: 'mobilidade',
    level: 'iniciante',
    intensity: 'leve',
    warmup: [
      { exerciseId: 'respiracao', seconds: 45 },
      { exerciseId: 'circulo-bracos', seconds: 45 },
    ],
    main: {
      exercises: ['gato-vaca', 'rotacao-toracica', 'avanco-rotacao', 'abertura-peitoral', 'inclinacao-lateral', 'rotacao-quadril'],
      work: 45,
      rest: 10,
      rounds: 2,
    },
    cooldown: [
      { exerciseId: 'alongamento-posterior', seconds: 50 },
      { exerciseId: 'postura-crianca', seconds: 60 },
      { exerciseId: 'respiracao', seconds: 50 },
    ],
  }),

  // ——— 20 minutos
  w({
    id: 'hiit-completo',
    title: 'HIIT completo',
    description: 'Oito estações em 40/20. O treino mais exigente do catálogo.',
    modality: 'hiit',
    level: 'avancado',
    intensity: 'alta',
    warmup: [
      { exerciseId: 'marcha', seconds: 30 },
      { exerciseId: 'polichinelo-sem-salto', seconds: 30 },
      { exerciseId: 'agachamento', seconds: 30 },
      { exerciseId: 'avanco-rotacao', seconds: 30 },
      { exerciseId: 'circulo-bracos', seconds: 30 },
    ],
    main: {
      exercises: ['burpee', 'agachamento-salto', 'flexao', 'skater', 'escalador', 'afundo-salto', 'corrida-joelho-alto', 'bicicleta'],
      work: 40,
      rest: 20,
      rounds: 2,
      roundRest: 60,
    },
    cooldown: [
      { exerciseId: 'alongamento-quadriceps', seconds: 35 },
      { exerciseId: 'respiracao', seconds: 35 },
    ],
  }),
  w({
    id: 'cardio-baixo-impacto',
    title: 'Cardio baixo impacto',
    description: 'Vinte minutos de cardio contínuo sem nenhum salto. Sobe o fôlego sem castigar os joelhos.',
    modality: 'cardio-sem-saltos',
    level: 'intermediario',
    intensity: 'moderada',
    warmup: [
      { exerciseId: 'marcha', seconds: 40 },
      { exerciseId: 'rotacao-quadril', seconds: 30 },
      { exerciseId: 'circulo-bracos', seconds: 30 },
    ],
    main: {
      exercises: [
        'joelho-alto-marchado',
        'skater-sem-salto',
        'burpee-sem-salto',
        'soco-alternado',
        'agachamento-pulso',
        'escalador-lento',
        'chute-frontal',
        'joelho-cotovelo-em-pe',
      ],
      work: 40,
      rest: 20,
      rounds: 2,
      roundRest: 60,
    },
    cooldown: [
      { exerciseId: 'alongamento-posterior', seconds: 40 },
      { exerciseId: 'alongamento-quadriceps', seconds: 40 },
      { exerciseId: 'respiracao', seconds: 40 },
    ],
  }),
  w({
    id: 'circuito-corpo-inteiro',
    title: 'Circuito corpo inteiro',
    description: 'Oito exercícios em 45/15, sem saltos, com foco em força e resistência.',
    modality: 'corpo-inteiro',
    level: 'avancado',
    intensity: 'alta',
    warmup: [
      { exerciseId: 'marcha', seconds: 30 },
      { exerciseId: 'gato-vaca', seconds: 30 },
      { exerciseId: 'rotacao-quadril', seconds: 30 },
      { exerciseId: 'avanco-rotacao', seconds: 30 },
    ],
    main: {
      exercises: ['agachamento-pulso', 'flexao', 'afundo-lateral', 'escalador', 'ponte-unilateral', 'prancha-alta-toque', 'bom-dia', 'inseto-morto'],
      work: 45,
      rest: 15,
      rounds: 2,
      roundRest: 60,
    },
    cooldown: [
      { exerciseId: 'alongamento-posterior', seconds: 30 },
      { exerciseId: 'postura-crianca', seconds: 30 },
      { exerciseId: 'respiracao', seconds: 30 },
    ],
  }),
]

/** Aquecimento e volta à calma padrão do criador de treinos. */
export const DEFAULT_WARMUP = [
  { exerciseId: 'marcha', seconds: 30 },
  { exerciseId: 'rotacao-quadril', seconds: 30 },
]
export const DEFAULT_COOLDOWN = [
  { exerciseId: 'alongamento-posterior', seconds: 30 },
  { exerciseId: 'respiracao', seconds: 30 },
]

export const MODALITY_LABEL = {
  hiit: 'HIIT',
  'cardio-sem-saltos': 'Cardio sem saltos',
  'corpo-inteiro': 'Corpo inteiro',
  mobilidade: 'Mobilidade',
} as const

export const LEVEL_LABEL = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
} as const

export const INTENSITY_LABEL = {
  leve: 'Leve',
  moderada: 'Moderada',
  alta: 'Alta',
} as const
