import { dayKey, shiftedDay } from '../context/AppContext'
import type { AppState, Priority } from '../context/AppContext'

export interface WidgetUpNext { title: string; priority: Priority | null; deadlineText: string }
export interface UpNextItem extends WidgetUpNext { id: string; kind: 'task' | 'event'; deadline: number | null }
export const EMPTY_UP_NEXT: WidgetUpNext = { title: 'No urgent tasks — Tap + to add', priority: null, deadlineText: '' }
export const UP_NEXT_KEY = 'widget_up_next'
const ranks: Record<Priority, number> = { high: 0, med: 1, low: 2 }

function duration(milliseconds: number): string {
  const minutes = Math.max(1, Math.ceil(milliseconds / 60000))
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)}d`
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`
}
export function deadlineText(date: string, time: string | undefined, kind: UpNextItem['kind'], now: number): string {
  const today = dayKey(new Date(now)), tomorrow = shiftedDay(1, new Date(now))
  const deadline = new Date(`${date}T${time || '23:59:59.999'}`).getTime()
  if (!Number.isFinite(deadline)) return ''
  const remaining = deadline - now
  if (remaining < 0) return `Overdue by ${duration(-remaining)}`
  const clock = time ? new Date(`${date}T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''
  if (date === today) {
    if (!time) return 'Due today'
    if (remaining < 60000) return kind === 'task' ? 'Due now' : 'Now'
    return kind === 'task' ? `Due in ${duration(remaining)}` : `Today ${clock}`
  }
  if (date === tomorrow) return time ? `Tomorrow ${clock}` : 'Due tomorrow'
  const day = new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(date.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}) })
  return `${kind === 'task' ? 'Due ' : ''}${day}${clock ? `, ${clock}` : ''}`
}

export function getUpNext(state: Pick<AppState, 'tasks' | 'events' | 'ghostMode'>, now = Date.now()): UpNextItem | null {
  const tasks = state.tasks.filter(t => (t.status === 'today' || t.status === 'future') && (!state.ghostMode || t.priority === 'high'))
  const upcoming: UpNextItem[] = []
  for (const task of tasks) {
    if (!task.dueDate) continue
    const deadline = new Date(`${task.dueDate}T${task.dueTime || '23:59:59.999'}`).getTime()
    if (Number.isFinite(deadline) && deadline >= now) upcoming.push({ id: task.id, kind: 'task', title: task.title, priority: task.priority, deadline, deadlineText: deadlineText(task.dueDate, task.dueTime, 'task', now) })
  }
  for (const event of state.events) {
    if (event.type !== 'event' || event.completedAt) continue
    const deadline = new Date(`${event.date}T${event.time}`).getTime()
    if (Number.isFinite(deadline) && deadline >= now) upcoming.push({ id: event.id, kind: 'event', title: event.title, priority: null, deadline, deadlineText: deadlineText(event.date, event.time, 'event', now) })
  }
  upcoming.sort((a, b) => a.deadline! - b.deadline! || (a.kind === b.kind ? (a.priority ? ranks[a.priority] : 0) - (b.priority ? ranks[b.priority] : 0) : a.kind === 'event' ? -1 : 1) || a.id.localeCompare(b.id))
  if (upcoming.length) return upcoming[0]
  const task = [...tasks].sort((a, b) => ranks[a.priority] - ranks[b.priority] || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))[0]
  return task ? { id: task.id, kind: 'task', title: task.title, priority: task.priority, deadline: null, deadlineText: task.dueDate ? deadlineText(task.dueDate, task.dueTime, 'task', now) : '' } : null
}
export function widgetSnapshot(item: UpNextItem | null): WidgetUpNext {
  return item ? { title: item.title, priority: item.priority, deadlineText: item.deadlineText } : { ...EMPTY_UP_NEXT }
}
export function quickAddLaunch(url: string): { requested: boolean; cleanUrl: string } {
  const parsed = new URL(url, 'https://dayform.local')
  const requested = parsed.searchParams.get('action') === 'quick-add'
  if (requested) parsed.searchParams.delete('action')
  return { requested, cleanUrl: `${parsed.pathname}${parsed.search}${parsed.hash}` }
}
