import type { Phase } from '../types'

/** Avisos sonoros e vibração. O AudioContext só é criado após um toque do usuário (exigência dos navegadores móveis). */
let ctx: AudioContext | null = null

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

function tone(freq: number, start: number, dur: number, vol = 0.18, type: OscillatorType = 'sine') {
  if (!ctx) return
  const t = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

export function beepTick() {
  unlockAudio()
  tone(660, 0, 0.09, 0.12, 'triangle')
}

export function beepPhase(phase: Phase) {
  unlockAudio()
  switch (phase) {
    case 'work':
      tone(880, 0, 0.12, 0.2, 'square')
      tone(1175, 0.14, 0.22, 0.2, 'square')
      break
    case 'rest':
      tone(523, 0, 0.35, 0.18, 'sine')
      break
    case 'warmup':
      tone(660, 0, 0.18, 0.16, 'triangle')
      break
    case 'cooldown':
      tone(587, 0, 0.18, 0.16, 'sine')
      tone(440, 0.2, 0.3, 0.16, 'sine')
      break
  }
}

export function beepFinish() {
  unlockAudio()
  tone(523, 0, 0.16, 0.18, 'triangle')
  tone(659, 0.16, 0.16, 0.18, 'triangle')
  tone(784, 0.32, 0.4, 0.2, 'triangle')
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* sem suporte */
  }
}
