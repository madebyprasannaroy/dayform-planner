import { AnimatePresence, motion } from 'framer-motion'
import { BellRing, Check, X } from 'lucide-react'
import { haptic, useApp } from '../context/AppContext'

export default function ReminderInbox() {
  const { state, dismissReminder } = useApp()
  const alerts = state.reminderInbox ?? []
  return <AnimatePresence>{alerts.length > 0 && <motion.section className="reminder-inbox" aria-label="Due reminders" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><header><BellRing size={19} /><div><strong>A little nudge.</strong><span>{alerts.length} {alerts.length === 1 ? 'reminder' : 'reminders'} waiting for you</span></div><button className="text-button" onClick={() => { haptic(); dismissReminder() }}><Check size={15} />Dismiss all</button></header><div className="reminder-inbox-list" role="status" aria-live="polite">{alerts.map(alert => <div className="reminder-alert" key={alert.id}><span className="eyebrow">{alert.kind === 'task' ? 'TASK DUE' : 'EVENT'}</span><div><strong>{alert.title}</strong><time dateTime={alert.scheduledAt}>{new Date(alert.scheduledAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></div><button className="icon-button" aria-label={`Dismiss reminder: ${alert.title}`} onClick={() => { haptic(); dismissReminder(alert.id) }}><X size={17} /></button></div>)}</div></motion.section>}</AnimatePresence>
}
