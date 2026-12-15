import { useSyncExternalStore } from 'react'

/** Подія Chromium, якою можна самим відкрити системне вікно встановлення. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

export interface PwaState {
  /** чи збережено весь застосунок на пристрій */
  offline: 'unsupported' | 'loading' | 'ready' | 'error'
  canInstall: boolean
  installed: boolean
}

let state: PwaState = { offline: 'unsupported', canInstall: false, installed: false }
let promptEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function patch(next: Partial<PwaState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const usePwa = () => useSyncExternalStore(subscribe, () => state)

/** Просимо систему не стирати дані, коли бракує місця (там і прогрес, і питання). */
function keepStorage() {
  navigator.storage?.persist?.().catch(() => {})
}

export function initPwa() {
  const standalone = matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true)
  if (standalone) {
    patch({ installed: true })
    keepStorage()
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptEvent = e as InstallPromptEvent
    patch({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    promptEvent = null
    patch({ canInstall: false, installed: true })
    keepStorage()
  })
  if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) void registerWorker()
}

async function registerWorker() {
  patch({ offline: 'loading' })
  navigator.serviceWorker.ready.then(() => patch({ offline: 'ready' }))
  try {
    const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    const worker = reg.installing
    worker?.addEventListener('statechange', () => {
      // не всі файли завантажились; якщо попередня версія вже збережена — вона далі працює
      if (worker.state === 'redundant' && !reg.active) patch({ offline: 'error' })
    })
  } catch {
    if (state.offline !== 'ready') patch({ offline: 'error' })
  }
}

export async function promptInstall() {
  const e = promptEvent
  if (!e) return
  // подію можна використати лише раз
  promptEvent = null
  patch({ canInstall: false })
  await e.prompt()
}
