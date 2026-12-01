import { useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays, Check, Clock3, Plus } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { EMPTY_UP_NEXT, UP_NEXT_KEY, getUpNext, widgetSnapshot } from '../lib/upNext'

export default function UpNextBar({ onQuickAdd }: { onQuickAdd: () => void }) {
  const { state, now, completeTask, completeEvent, notify } = useApp()
  const item = useMemo(() => getUpNext(state, Math.max(now, Date.now())), [state.tasks, state.events, state.ghostMode, now])
  useEffect(() => { try { localStorage.setItem(UP_NEXT_KEY, JSON.stringify(widgetSnapshot(item))) } catch { /* Widget caching must never interrupt task entry. */ } }, [item, state.tasks, state.events])
  const complete = () => { if (!item) return; navigator.vibrate?.(15); if (item.kind === 'event') completeEvent(item.id); else { completeTask(item.id); const reward = state.tasks.find(t => t.id === item.id)?.linkedReward; notify(reward ? `Done. Your reward: ${reward}` : 'One less thing on your mind. Task complete.') } }
  return <section className="up-next-bar" aria-label="Up Next"><div className="up-next-inner"><span className="up-next-label"><Clock3 size={14} /><span>UP NEXT</span></span><motion.div key={item ? `${item.kind}-${item.id}` : 'empty'} className="up-next-item" initial={{ opacity: .4 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .12 }} aria-live="polite" aria-atomic="true">{item ? <>{item.priority ? <span className={`up-next-priority priority-${item.priority}`}><i />{item.priority === 'med' ? 'Med' : item.priority === 'high' ? 'High' : 'Low'}</span> : <span className="up-next-event"><CalendarDays size={12} />Event</span>}<span className="up-next-text" title={`${item.deadlineText ? `${item.deadlineText}: ` : ''}${item.title}`}>{item.deadlineText && <strong>{item.deadlineText}: </strong>}{item.title}</span></> : <button className="up-next-empty" onClick={() => { navigator.vibrate?.(15); onQuickAdd() }}>{EMPTY_UP_NEXT.title}</button>}</motion.div>{item ? <button type="button" className="up-next-complete" aria-label={`Complete ${item.kind}: ${item.title}`} title="Check this off" onClick={complete}><Check size={18} strokeWidth={2.3} /></button> : <button type="button" className="up-next-complete" aria-label="Add your first task" onClick={() => { navigator.vibrate?.(15); onQuickAdd() }}><Plus size={18} /></button>}</div></section>
}
