import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useApp } from '../context/AppContext'
import { checkRegistration, reloadNotice, UPDATE_CHECK_INTERVAL, UPDATE_RELOAD_KEY } from '../lib/pwaUpdates'

declare const __APP_BUILD_ID__: string
const UpdateContext = createContext<{ checking: boolean; check: () => void } | null>(null)

/** One registration for the entire app, shared by the Journey update button. */
export default function UpdatePrompt({ children }: { children: ReactNode }) {
  const { notify } = useApp()
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const checkingRef = useRef(false), reloading = useRef(false), lastCheck = useRef(0), consumedNotice = useRef(false)
  const [checking, setChecking] = useState(false)
  const reload = useCallback((reason: 'update' | 'manual') => {
    if (reloading.current) return
    reloading.current = true
    // Session-only marker survives reload. Application localStorage is untouched.
    try { sessionStorage.setItem(UPDATE_RELOAD_KEY, JSON.stringify({ build: __APP_BUILD_ID__, at: Date.now(), reason })) } catch { /* Reload still works if session storage is unavailable. */ }
    window.location.reload()
  }, [])
  const check = useCallback(async (manual = false) => {
    if (checkingRef.current || reloading.current) return
    if (!navigator.onLine) { if (manual) notify('You’re offline. Reconnect to check for updates.'); return }
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) { if (manual) notify('Update checks are available in the installed app or production preview.'); return }
    if (!manual && (document.visibilityState !== 'visible' || Date.now() - lastCheck.current < 15_000)) return
    checkingRef.current = true
    setChecking(true)
    lastCheck.current = Date.now()
    try {
      const current = registration.current ?? await navigator.serviceWorker.getRegistration()
      if (!current) { if (manual) notify('The app is getting ready. Try checking again in a moment.'); return }
      registration.current = current
      const updated = await checkRegistration(current)
      if (updated || manual) reload(updated ? 'update' : 'manual')
    } catch {
      if (manual) notify('Could not check for updates. Your saved data is safe. Try again when connected.')
    } finally { checkingRef.current = false; setChecking(false) }
  }, [notify, reload])

  useRegisterSW({
    immediate: true,
    onRegisteredSW(_url, current) { registration.current = current; void check() },
    onNeedReload() { reload('update') },
    onOfflineReady() { notify('Ready for the offline days, too.') },
  })

  useEffect(() => {
    if (consumedNotice.current) return
    consumedNotice.current = true
    try {
      const raw = sessionStorage.getItem(UPDATE_RELOAD_KEY)
      sessionStorage.removeItem(UPDATE_RELOAD_KEY)
      const message = reloadNotice(raw, __APP_BUILD_ID__)
      if (message) notify(message)
    } catch { /* A blocked session store must never prevent app startup. */ }
  }, [notify])
  useEffect(() => {
    const resume = () => { void check() }
    const timer = window.setInterval(resume, UPDATE_CHECK_INTERVAL)
    window.addEventListener('focus', resume)
    window.addEventListener('online', resume)
    document.addEventListener('visibilitychange', resume)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', resume)
      window.removeEventListener('online', resume)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [check])
  return <UpdateContext.Provider value={{ checking, check: () => { void check(true) } }}>{children}</UpdateContext.Provider>
}

export function CheckForUpdateButton() {
  const updates = useContext(UpdateContext)
  if (!updates) throw new Error('CheckForUpdateButton requires UpdatePrompt')
  return <button className="button update-check-button" disabled={updates.checking} aria-busy={updates.checking} onClick={() => { navigator.vibrate?.(12); updates.check() }}><RefreshCw size={16} className={updates.checking ? 'update-check-spinning' : undefined} />{updates.checking ? 'Checking…' : 'Check for Update'}</button>
}
