import { useState } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { haptic } from '../context/AppContext'
import { requestReminderPermission } from '../lib/notifications'

export default function ReminderToggle({ enabled, onChange }: { enabled: boolean; onChange: (enabled: boolean) => void }) {
  const [hint, setHint] = useState('Checks while the app is open, and when you return. No closed-app alarm.')
  const [pending, setPending] = useState(false)
  return <div className="reminder-control"><button type="button" className={`reminder-switch ${enabled ? 'enabled' : ''}`} role="switch" aria-checked={enabled} aria-label="Reminder Alert" disabled={pending} onClick={async () => { haptic(); onChange(!enabled); if (!enabled) { setPending(true); setHint(await requestReminderPermission()); setPending(false) } }}><span className="reminder-switch-icon">{enabled ? <BellRing size={20} /> : <Bell size={20} />}</span><span><strong>Reminder Alert</strong><small>{pending ? 'Checking browser permission…' : enabled ? 'A gentle nudge, right on time.' : 'Keep this moment on your radar.'}</small></span><span className="toggle-track"><span /></span></button><p className="reminder-hint" role="status">{hint}</p></div>
}
