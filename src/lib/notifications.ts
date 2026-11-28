import type { ReminderAlert } from '../context/AppContext'

export async function requestReminderPermission(): Promise<string> {
  if (!('Notification' in window) || !window.isSecureContext) return 'In-app reminders are on. Browser alerts need a supported browser over HTTPS.'
  try {
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    return permission === 'granted' ? 'Browser and in-app reminders are on while Dayform is open.' : 'In-app reminders are on. Browser notification permission was not granted.'
  } catch { return 'In-app reminders are on. This browser couldn’t enable system alerts.' }
}

export async function showLocalNotification(reminder: ReminderAlert): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const title = reminder.kind === 'task' ? 'A little nudge from Dayform' : 'An important moment is here'
  const options: NotificationOptions = { body: reminder.title, icon: '/icons/icon-192.png', tag: reminder.id }
  try {
    // The service worker API works on Android, where the Notification constructor is unsupported.
    const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (registration?.active) await registration.showNotification(title, options)
    else new Notification(title, options)
  } catch { /* The persisted in-app reminder remains available even when system delivery fails. */ }
}
