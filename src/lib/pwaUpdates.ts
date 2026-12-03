export const UPDATE_RELOAD_KEY = 'dayform-update-reload'
export const UPDATE_CHECK_INTERVAL = 60_000

/** Wait for the downloaded worker to finish precaching before reloading. */
export async function checkRegistration(registration: ServiceWorkerRegistration, timeout = 25_000): Promise<boolean> {
  await registration.update()
  const worker = registration.installing ?? registration.waiting
  if (!worker) return false
  if (worker.state === 'activated') return true
  return new Promise<boolean>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer)
      worker.removeEventListener('statechange', changed)
      if (error) reject(error)
      else resolve(true)
    }
    const changed = () => {
      if (worker.state === 'activated') finish()
      else if (worker.state === 'redundant') finish(new Error('The update could not be installed.'))
    }
    const timer = setTimeout(() => finish(new Error('The update is taking longer than expected. Try again.')), timeout)
    worker.addEventListener('statechange', changed)
    // Also recovers a waiting worker left by the previous prompt-based release.
    if (worker.state === 'installed') worker.postMessage({ type: 'SKIP_WAITING' })
    changed()
  })
}

export function reloadNotice(raw: string | null, currentBuild: string, now = Date.now()): string | null {
  if (!raw) return null
  try {
    const marker = JSON.parse(raw) as { build?: unknown; at?: unknown; reason?: unknown }
    if (typeof marker.build !== 'string' || typeof marker.at !== 'number' || marker.at > now || now - marker.at > 120_000) return null
    if (marker.build !== currentBuild) return 'App updated to latest version'
    return marker.reason === 'manual' ? 'You’re already on the latest version' : null
  } catch { return null }
}
