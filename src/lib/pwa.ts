import { useEffect, useState, useSyncExternalStore } from 'react'

/** Registro do service worker e aviso de versão nova. Só no build de produção. */
let waiting: ServiceWorker | null = null
let userAskedUpdate = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function setWaiting(w: ServiceWorker) {
  waiting = w
  emit()
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // Recarrega só quando a própria pessoa pediu a atualização
  // (no primeiro acesso o service worker também assume a página, e isso não deve recarregar).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userAskedUpdate) window.location.reload()
  })

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js')
      const track = (w: ServiceWorker) =>
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) setWaiting(w)
        })
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
      if (reg.installing) track(reg.installing)
      reg.addEventListener('updatefound', () => reg.installing && track(reg.installing))
      // Procura versão nova sempre que o app volta para a tela.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void reg.update().catch(() => {})
      })
    } catch {
      /* sem service worker o app segue funcionando online */
    }
  })
}

export function applyUpdate() {
  if (!waiting) return
  userAskedUpdate = true
  waiting.postMessage('SKIP_WAITING')
}

export function useUpdateAvailable(): boolean {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => waiting != null,
  )
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

/** true quando o app já está guardado neste aparelho. */
export function useOfflineReady(): boolean {
  const [ready, setReady] = useState(() => 'serviceWorker' in navigator && !!navigator.serviceWorker.controller)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const on = () => setReady(!!navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', on)
    void navigator.serviceWorker.ready.then(() => setTimeout(on, 0))
    return () => navigator.serviceWorker.removeEventListener('controllerchange', on)
  }, [])
  return ready
}
