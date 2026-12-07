import { useEffect, useRef, type ReactNode } from 'react'
import { INTENSITY_LABEL, LEVEL_LABEL, MODALITY_LABEL } from '../data/workouts'
import { fmtClock, hasJumps, totalSeconds } from '../lib/timeline'
import { navigate, useStore } from '../store'
import type { Modality, Phase, Workout } from '../types'
import { Icon, type IconName } from './Icon'

export const MODALITY_ICON: Record<Modality, IconName> = {
  hiit: 'flame',
  'cardio-sem-saltos': 'footprints',
  'corpo-inteiro': 'body',
  mobilidade: 'spiral',
}

export const PHASE_META: Record<Phase, { label: string; icon: IconName; hint: string }> = {
  warmup: { label: 'Aquecimento', icon: 'sun', hint: 'Ritmo leve, prepare o corpo' },
  work: { label: 'Exercício', icon: 'bolt', hint: 'Esforço máximo com boa técnica' },
  rest: { label: 'Descanso', icon: 'wind', hint: 'Respire e prepare o próximo' },
  cooldown: { label: 'Volta à calma', icon: 'leaf', hint: 'Desacelere e alongue' },
}

export function JumpBadge({ jumps }: { jumps: boolean }) {
  return (
    <span className={`badge ${jumps ? 'badge-jump' : 'badge-nojump'}`}>
      <Icon name={jumps ? 'jump' : 'noJump'} size={15} />
      {jumps ? 'Com saltos' : 'Sem saltos'}
    </span>
  )
}

export function IntensityMeter({ value }: { value: Workout['intensity'] }) {
  const n = value === 'leve' ? 1 : value === 'moderada' ? 2 : 3
  return (
    <span className="intensity" aria-label={`Intensidade ${INTENSITY_LABEL[value].toLowerCase()}`}>
      <span className="bars" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={i <= n ? 'on' : ''} />
        ))}
      </span>
      {INTENSITY_LABEL[value]}
    </span>
  )
}

export function FavButton({ id, title, className = '' }: { id: string; title: string; className?: string }) {
  const { isFavorite, toggleFavorite } = useStore()
  const on = isFavorite(id)
  return (
    <button
      type="button"
      className={`icon-btn fav ${on ? 'on' : ''} ${className}`}
      aria-pressed={on}
      aria-label={on ? `Remover ${title} dos favoritos` : `Favoritar ${title}`}
      onClick={(e) => {
        e.stopPropagation()
        toggleFavorite(id)
      }}
    >
      <Icon name="heart" size={22} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}

export function WorkoutCard({ w, compact = false }: { w: Workout; compact?: boolean }) {
  const secs = totalSeconds(w)
  return (
    <article className={`wcard mod-${w.modality} ${compact ? 'compact' : ''}`}>
      <button type="button" className="wcard-hit" onClick={() => navigate(`/treino/${w.id}`)} aria-label={`Abrir ${w.title}, ${fmtClock(secs)} minutos`} />
      <div className="wcard-top">
        <span className="mod-chip">
          <Icon name={MODALITY_ICON[w.modality]} size={16} />
          {MODALITY_LABEL[w.modality]}
        </span>
        {w.custom && <span className="tag-custom">Meu treino</span>}
        <FavButton id={w.id} title={w.title} />
      </div>
      <h3 className="wcard-title">{w.title}</h3>
      {!compact && <p className="wcard-desc">{w.description}</p>}
      <div className="wcard-meta">
        <span className="time">
          <Icon name="clock" size={16} />
          <strong>{fmtClock(secs)}</strong>
        </span>
        <span className="lvl">{LEVEL_LABEL[w.level]}</span>
        <IntensityMeter value={w.intensity} />
        <JumpBadge jumps={hasJumps(w)} />
      </div>
    </article>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function TopBar({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
      ) : (
        <span />
      )}
      {title && <h1 className="topbar-title">{title}</h1>}
      <div className="topbar-right">{right}</div>
    </header>
  )
}

export function BottomNav({ route }: { route: string }) {
  const items: { path: string; label: string; icon: IconName; match: (r: string) => boolean }[] = [
    { path: '/', label: 'Início', icon: 'home', match: (r) => r === '/' },
    { path: '/treinos', label: 'Treinos', icon: 'grid', match: (r) => r.startsWith('/treino') },
    { path: '/criar', label: 'Criar', icon: 'plus', match: (r) => r.startsWith('/criar') },
    { path: '/progresso', label: 'Progresso', icon: 'chart', match: (r) => r.startsWith('/progresso') },
  ]
  return (
    <nav className="bottomnav" aria-label="Navegação principal">
      {items.map((it) => {
        const on = it.match(route)
        return (
          <a key={it.path} href={`#${it.path}`} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault()
              if (!on) navigate(it.path)
            }}
          >
            <Icon name={it.icon} size={22} />
            <span>{it.label}</span>
          </a>
        )
      })}
    </nav>
  )
}

export function Stepper({ label, value, onChange, min, max, step, format }: {
  label: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step: number
  format?: (v: number) => string
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span className="stepper-label">{label}</span>
      <div className="stepper-ctrl">
        <button type="button" onClick={() => onChange(clamp(value - step))} disabled={value <= min} aria-label={`Diminuir ${label}`}>
          <Icon name="minus" size={18} />
        </button>
        <output aria-live="polite">{format ? format(value) : value}</output>
        <button type="button" onClick={() => onChange(clamp(value + step))} disabled={value >= max} aria-label={`Aumentar ${label}`}>
          <Icon name="plus" size={18} />
        </button>
      </div>
    </div>
  )
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="toggle">
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
    </label>
  )
}
