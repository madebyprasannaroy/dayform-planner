import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { showLocalNotification } from '../lib/notifications'

export type Theme = 'paper' | 'terminal'
export type Priority = 'high' | 'med' | 'low'
export type TaskStatus = 'today' | 'future' | 'dump' | 'completed' | 'graveyard'
export interface HabitCheckIn { date: string; timestamp: string; outcome: 'completed' | 'resisted'; streak: number }
export interface Habit { id: string; title: string; type: 'build' | 'break'; hp: number; currentStreak: number; bestStreak: number; slipLogs: { trigger: string; timestamp: string }[]; lastCheckInDate?: string; checkIns?: HabitCheckIn[]; createdAt?: string }
export interface Task { id: string; title: string; priority: Priority; estimatedMinutes: 15 | 30 | 60 | 120; status: TaskStatus; dueDate: string | null; createdAt: string; completedAt: string | null; linkedReward: string; dueTime?: string; reminderEnabled?: boolean; reminderFiredAt?: string; buriedAt?: string }
export interface CalendarEvent { id: string; title: string; date: string; time: string; type: 'event' | 'capsule'; message: string; unlockDate: string | null; reminderEnabled?: boolean; reminderFiredAt?: string; openedAt?: string; completedAt?: string }
export interface QuickTaskInput { title: string; priority: Priority; dueDate?: string; dueTime?: string }
export interface CapsuleMemory { id: string; title: string; message: string; unlockDate: string; openedAt: string }
export interface ReminderAlert { id: string; sourceId: string; kind: 'task' | 'event'; title: string; scheduledAt: string; receivedAt: string }
export interface FutureTaskInput { title: string; dueDate: string; priority: Priority; estimatedMinutes: Task['estimatedMinutes']; dueTime?: string; reminderEnabled: boolean }
export type EventInput = Pick<CalendarEvent, 'title' | 'date' | 'time' | 'type' | 'message' | 'unlockDate' | 'reminderEnabled'>
export interface DailyLog { date: string; mood: string; reflectionNote: string; tasksCompleted: number; streakSnapshot: Record<string, number> }
export interface AppState { version: 1; demoCleanupVersion?: 1; theme: Theme; ghostMode: boolean; dailyCapacity: number; habits: Habit[]; tasks: Task[]; events: CalendarEvent[]; dailyLogs: DailyLog[]; activityDates: string[]; lastDecayDate: string; memories?: CapsuleMemory[]; reminderInbox?: ReminderAlert[] }

export const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export const shiftedDay = (offset: number, from = new Date()) => { const date = new Date(from); date.setDate(date.getDate() + offset); return dayKey(date) }
export const elapsedDays = (from: string, to = dayKey()) => Math.max(0, Math.round((Date.parse(`${to.slice(0, 10)}T12:00:00Z`) - Date.parse(`${from.slice(0, 10)}T12:00:00Z`)) / 86400000))
export const formatMinutes = (minutes: number) => minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`
const STORAGE_KEY = 'dayform-state-v1'
export const createInitialState = (): AppState => ({
  version: 1, demoCleanupVersion: 1, theme: 'paper', ghostMode: false, dailyCapacity: 360,
  lastDecayDate: dayKey(), habits: [], tasks: [], events: [], dailyLogs: [], activityDates: [], memories: [], reminderInbox: [],
})

/** Remove only the old, fixed demo identities; keep personal records and earned progress. */
export function removeDemoData(state: AppState): AppState {
  if (state.demoCleanupVersion === 1) return state
  const habitIds = new Set(['read', 'move', 'scroll'])
  const taskIds = new Set(['proposal', 'walk', 'desk', 'plan', 'idea'])
  const eventIds = new Set(['review', 'capsule'])
  const demoReflection = 'A slow start, but I found my rhythm. Small steps still count.'
  const hasDemo = state.habits.some(h => habitIds.has(h.id)) || state.tasks.some(t => taskIds.has(t.id)) || state.events.some(e => eventIds.has(e.id)) || state.dailyLogs.some(l => l.reflectionNote === demoReflection) || (state.memories ?? []).some(m => eventIds.has(m.id))
  if (!hasDemo) return { ...state, demoCleanupVersion: 1 }
  const tasks = state.tasks.filter(t => !taskIds.has(t.id))
  const habits = state.habits.filter(h => !habitIds.has(h.id))
  const events = state.events.filter(e => !eventIds.has(e.id))
  const memories = (state.memories ?? []).filter(m => !eventIds.has(m.id))
  const demoCompletions = new Map<string, number>()
  state.tasks.forEach(t => { if (taskIds.has(t.id) && t.status === 'completed' && t.completedAt) { const date = dayKey(new Date(t.completedAt)); demoCompletions.set(date, (demoCompletions.get(date) ?? 0) + 1) } })
  const dailyLogs = state.dailyLogs.filter(l => l.reflectionNote !== demoReflection).map(l => ({ ...l, tasksCompleted: Math.max(0, l.tasksCompleted - (demoCompletions.get(l.date) ?? 0)), streakSnapshot: Object.fromEntries(Object.entries(l.streakSnapshot).filter(([id]) => !habitIds.has(id))) }))
  // Rebuild activity from surviving records so the seeded seven-day streak disappears.
  const activityDates = new Set(dailyLogs.map(l => l.date))
  tasks.forEach(t => { if (t.status === 'completed' && t.completedAt) activityDates.add(dayKey(new Date(t.completedAt))) })
  habits.forEach(h => { if (h.lastCheckInDate) activityDates.add(h.lastCheckInDate); h.checkIns?.forEach(c => activityDates.add(c.date)); h.slipLogs.forEach(l => activityDates.add(dayKey(new Date(l.timestamp)))) })
  memories.forEach(m => activityDates.add(dayKey(new Date(m.openedAt))))
  return { ...state, demoCleanupVersion: 1, theme: 'paper', ghostMode: false, dailyCapacity: 360, tasks, habits, events, dailyLogs, memories, activityDates: [...activityDates].sort(), reminderInbox: (state.reminderInbox ?? []).filter(r => !(r.kind === 'task' ? taskIds : eventIds).has(r.sourceId)) }
}

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const str = (v: unknown) => typeof v === 'string'
const date = (v: unknown) => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v as string) && dayKey(new Date(`${v}T12:00:00`)) === v
const timestamp = (v: unknown) => str(v) && Number.isFinite(Date.parse(v as string))
const count = (v: unknown) => Number.isInteger(v) && (v as number) >= 0
const oneOf = (v: unknown, values: unknown[]) => values.includes(v)
const time = (v: unknown) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const reminderFields = (item: Record<string, unknown>) => (item.reminderEnabled === undefined || typeof item.reminderEnabled === 'boolean') && (item.reminderFiredAt === undefined || timestamp(item.reminderFiredAt))
export function validateBackup(value: unknown): value is AppState {
  if (!isObject(value) || value.version !== 1 || !oneOf(value.theme, ['paper', 'terminal']) || typeof value.ghostMode !== 'boolean' || !Number.isInteger(value.dailyCapacity) || Number(value.dailyCapacity) < 15 || Number(value.dailyCapacity) > 1440 || !date(value.lastDecayDate)) return false
  const list = (v: unknown, check: (item: Record<string, unknown>) => boolean) => Array.isArray(v) && v.length <= 10000 && v.every(item => isObject(item) && check(item))
  const unique = (v: unknown) => Array.isArray(v) && new Set(v.map(item => item.id)).size === v.length
  if (value.demoCleanupVersion !== undefined && value.demoCleanupVersion !== 1) return false
  return list(value.habits, h => str(h.id) && str(h.title) && !!h.title && oneOf(h.type, ['build', 'break']) && count(h.hp) && Number(h.hp) <= 100 && count(h.currentStreak) && count(h.bestStreak) && Number(h.bestStreak) >= Number(h.currentStreak) && (h.lastCheckInDate === undefined || date(h.lastCheckInDate)) && (h.createdAt === undefined || timestamp(h.createdAt)) && (h.checkIns === undefined || list(h.checkIns, c => date(c.date) && timestamp(c.timestamp) && count(c.streak) && oneOf(c.outcome, ['completed', 'resisted']))) && list(h.slipLogs, l => str(l.trigger) && timestamp(l.timestamp)))
    && list(value.tasks, t => str(t.id) && str(t.title) && !!t.title && oneOf(t.priority, ['high', 'med', 'low']) && oneOf(t.estimatedMinutes, [15, 30, 60, 120]) && oneOf(t.status, ['today', 'future', 'dump', 'completed', 'graveyard']) && (t.dueDate === null || date(t.dueDate)) && timestamp(t.createdAt) && (t.completedAt === null || timestamp(t.completedAt)) && (t.status !== 'completed' || timestamp(t.completedAt)) && str(t.linkedReward) && (t.dueTime === undefined || time(t.dueTime)) && (t.buriedAt === undefined || timestamp(t.buriedAt)) && reminderFields(t))
    && list(value.events, e => str(e.id) && str(e.title) && date(e.date) && time(e.time) && oneOf(e.type, ['event', 'capsule']) && str(e.message) && (e.unlockDate === null || date(e.unlockDate)) && (e.type !== 'capsule' || date(e.unlockDate)) && (e.openedAt === undefined || timestamp(e.openedAt)) && (e.completedAt === undefined || timestamp(e.completedAt)) && reminderFields(e))
    && list(value.dailyLogs, l => date(l.date) && str(l.mood) && str(l.reflectionNote) && count(l.tasksCompleted) && isObject(l.streakSnapshot) && Object.values(l.streakSnapshot).every(count))
    && Array.isArray(value.activityDates) && value.activityDates.every(date) && unique(value.habits) && unique(value.tasks) && unique(value.events)
    && (value.memories === undefined || (list(value.memories, m => str(m.id) && str(m.title) && str(m.message) && date(m.unlockDate) && timestamp(m.openedAt)) && unique(value.memories)))
    && (value.reminderInbox === undefined || (list(value.reminderInbox, r => str(r.id) && str(r.sourceId) && oneOf(r.kind, ['task', 'event']) && str(r.title) && timestamp(r.scheduledAt) && timestamp(r.receivedAt)) && unique(value.reminderInbox)))
}

export const haptic = () => navigator.vibrate?.(12)
export function isValidQuickTask(input: QuickTaskInput): boolean {
  return !!input.title.trim() && oneOf(input.priority, ['high', 'med', 'low']) && (!input.dueDate || date(input.dueDate)) && (!input.dueTime || (!!input.dueDate && time(input.dueTime)))
}
export function addQuickTaskState(state: AppState, input: QuickTaskInput, id: string, timestamp = new Date().toISOString()): AppState {
  if (!isValidQuickTask(input)) return state
  const today = dayKey(new Date(timestamp))
  const task: Task = { id, title: input.title.trim().slice(0, 160), priority: input.priority, estimatedMinutes: 30, status: input.dueDate && input.dueDate > today ? 'future' : 'today', dueDate: input.dueDate || null, dueTime: input.dueTime || undefined, createdAt: timestamp, completedAt: null, linkedReward: '' }
  return { ...state, tasks: [...state.tasks, task] }
}
export function completeEventState(state: AppState, id: string, timestamp = new Date().toISOString()): AppState {
  if (!state.events.some(e => e.id === id && e.type === 'event' && !e.completedAt)) return state
  return { ...state, events: state.events.map(e => e.id === id ? { ...e, completedAt: timestamp, reminderEnabled: false } : e), reminderInbox: (state.reminderInbox ?? []).filter(r => r.kind !== 'event' || r.sourceId !== id) }
}
export function checkHabitState(state: AppState, id: string, trigger?: string, timestamp = new Date().toISOString()): AppState {
  const habit = state.habits.find(h => h.id === id)
  const today = dayKey(new Date(timestamp))
  if (!habit || (trigger && habit.type !== 'break') || (!trigger && habit.lastCheckInDate === today)) return state
  const checkIns = (habit.checkIns ?? []).filter(c => c.date !== today)
  const next = habit.lastCheckInDate && elapsedDays(habit.lastCheckInDate, today) > 1 ? 1 : habit.currentStreak + 1
  const updated: Habit = trigger
    ? { ...habit, hp: Math.max(0, habit.hp - 40), currentStreak: 0, lastCheckInDate: undefined, checkIns, slipLogs: [...habit.slipLogs, { trigger, timestamp }] }
    : { ...habit, hp: Math.min(100, habit.hp + (habit.type === 'build' ? 20 : 15)), currentStreak: next, bestStreak: Math.max(habit.bestStreak, next), lastCheckInDate: today, checkIns: [...checkIns, { date: today, timestamp, outcome: habit.type === 'build' ? 'completed' : 'resisted', streak: next }] }
  return { ...state, activityDates: [...new Set([...state.activityDates, today])], habits: state.habits.map(h => h.id === id ? updated : h) }
}
export function scheduleTaskState(state: AppState, id: string, dueDate: string): AppState {
  if (!date(dueDate) || dueDate < dayKey()) return state
  return { ...state, tasks: state.tasks.map(t => t.id === id && t.status === 'dump' ? { ...t, status: dueDate === dayKey() ? 'today' : 'future', dueDate, dueTime: undefined, completedAt: null, reminderEnabled: false, reminderFiredAt: undefined, buriedAt: undefined } : t) }
}
export function buryTaskState(state: AppState, id: string, now = new Date().toISOString()): AppState {
  return { ...state, tasks: state.tasks.map(t => t.id === id && t.status === 'dump' ? { ...t, status: 'graveyard', buriedAt: now, dueDate: null, dueTime: undefined, completedAt: null, reminderEnabled: false, reminderFiredAt: undefined } : t) }
}
export function convertDumpState(state: AppState, id: string, type: Habit['type'], habitId: string): AppState {
  const task = state.tasks.find(t => t.id === id && t.status === 'dump')
  if (!task) return state
  return { ...state, tasks: state.tasks.filter(t => t.id !== id), habits: [...state.habits, { id: habitId, title: task.title, type, hp: 60, currentStreak: 0, bestStreak: 0, slipLogs: [], checkIns: [], createdAt: new Date().toISOString() }] }
}
export function deleteBuriedTaskState(state: AppState, id: string): AppState {
  return { ...state, tasks: state.tasks.filter(t => t.id !== id || t.status !== 'graveyard') }
}
export function rolloverTodayTasks(state: AppState, destination: 'future' | 'dump'): Task[] {
  return state.tasks.map(t => t.status === 'today' ? { ...t, status: destination, dueDate: destination === 'future' ? shiftedDay(1) : null, dueTime: destination === 'future' ? t.dueTime : undefined, reminderEnabled: destination === 'future' && !!t.reminderEnabled, reminderFiredAt: undefined } : t)
}
export function openCapsuleState(state: AppState, id: string, now = new Date().toISOString()): AppState {
  const capsule = state.events.find(e => e.id === id && e.type === 'capsule')
  if (!capsule || capsule.openedAt || !capsule.unlockDate || capsule.unlockDate > dayKey(new Date(now))) return state
  return { ...state, events: state.events.map(e => e.id === id ? { ...e, openedAt: now } : e), memories: [...(state.memories ?? []).filter(m => m.id !== id), { id, title: capsule.title, message: capsule.message, unlockDate: capsule.unlockDate, openedAt: now }] }
}
export function getDueReminders(state: AppState, now = Date.now()): ReminderAlert[] {
  const due: ReminderAlert[] = []
  const add = (kind: ReminderAlert['kind'], id: string, title: string, date: string, time: string) => {
    const scheduled = new Date(`${date}T${time}:00`).getTime()
    if (Number.isFinite(scheduled) && scheduled <= now) due.push({ id: `${kind}:${id}:${scheduled}`, sourceId: id, kind, title, scheduledAt: new Date(scheduled).toISOString(), receivedAt: new Date(now).toISOString() })
  }
  state.tasks.filter(t => (t.status === 'future' || t.status === 'today') && t.dueDate && t.reminderEnabled && !t.reminderFiredAt).forEach(t => add('task', t.id, t.title, t.dueDate!, t.dueTime || '09:00'))
  state.events.filter(e => e.type === 'event' && !e.completedAt && e.reminderEnabled && !e.reminderFiredAt).forEach(e => add('event', e.id, e.title, e.date, e.time))
  return due.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
}
export function checkRemindersState(state: AppState, now = Date.now()): AppState {
  const due = getDueReminders(state, now)
  if (!due.length) return state
  const taskIds = new Set(due.filter(r => r.kind === 'task').map(r => r.sourceId))
  const eventIds = new Set(due.filter(r => r.kind === 'event').map(r => r.sourceId))
  const firedAt = new Date(now).toISOString()
  const inbox = new Map((state.reminderInbox ?? []).map(r => [r.id, r]))
  due.forEach(r => inbox.set(r.id, r))
  return { ...state, tasks: state.tasks.map(t => taskIds.has(t.id) ? { ...t, reminderFiredAt: firedAt } : t), events: state.events.map(e => eventIds.has(e.id) ? { ...e, reminderFiredAt: firedAt } : e), reminderInbox: [...inbox.values()] }
}

export function maintainState(state: AppState): AppState {
  const today = dayKey()
  if (state.lastDecayDate >= today) return state
  const gap = elapsedDays(state.lastDecayDate)
  return { ...state, lastDecayDate: today, habits: state.habits.map(h => ({ ...h, hp: state.ghostMode ? h.hp : Math.max(0, h.hp - Math.max(0, gap - (h.lastCheckInDate === state.lastDecayDate ? 1 : 0)) * 10), currentStreak: !state.ghostMode && (!h.lastCheckInDate || elapsedDays(h.lastCheckInDate) > 1) ? 0 : h.currentStreak })), tasks: state.tasks.map(t => t.status === 'future' && t.dueDate && t.dueDate <= today ? { ...t, status: 'today' } : t) }
}
export function initialState(): AppState {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) { const state: unknown = JSON.parse(raw); if (validateBackup(state)) return maintainState(removeDemoData(state)) } } catch { /* Storage may be unavailable; retain a usable in-memory app. */ }
  return createInitialState()
}
export const comboFor = (tasks: Task[], now = Date.now()) => {
  const times = tasks.filter(t => t.status === 'completed' && t.completedAt).map(t => Date.parse(t.completedAt!)).filter(t => t <= now).sort((a, b) => b - a)
  if (!times.length || now - times[0] > 7200000) return 1
  let chain = 1
  for (let i = 1; i < times.length && times[i - 1] - times[i] <= 7200000; i++) chain++
  return [1, 1.2, 1.5, 2][Math.min(chain - 1, 3)]
}
interface AppContextValue {
  state: AppState; notice: string; notify: (message: string) => void; combo: number; streak: number; now: number;
  toggleTheme: () => void; toggleGhost: () => void; setCapacity: (minutes: number) => void;
  addHabit: (title: string, type: Habit['type']) => void; checkHabit: (id: string, trigger?: string) => void;
  addTask: (task: Pick<Task, 'title' | 'priority' | 'estimatedMinutes' | 'linkedReward'>) => void;
  addQuickTask: (task: QuickTaskInput) => boolean; completeEvent: (id: string) => void;
  completeTask: (id: string) => void; moveTask: (id: string, status: 'future' | 'dump' | 'today', priority?: Priority) => void;
  addFutureTask: (task: FutureTaskInput) => void; addEvent: (event: EventInput) => void; openCapsule: (id: string) => void;
  addDumpItem: (title: string) => void; scheduleTask: (id: string, date: string) => void; convertDump: (id: string, type: Habit['type']) => void;
  buryTask: (id: string) => void; deleteBuriedTask: (id: string) => void; dismissReminder: (id?: string) => void;
  finishDay: (destination: 'future' | 'dump', mood: string, reflection: string) => void;
  exportBackup: () => void; importBackup: (file: File) => Promise<void>;
}
const AppContext = createContext<AppContextValue | null>(null)
export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState)
  const [notice, notify] = useState('')
  const [now, setNow] = useState(Date.now())
  const deliveredReminders = useRef(new Set<string>())
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { notify('Storage is full or unavailable. Export a backup to keep your changes.') } document.documentElement.dataset.theme = state.theme; document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.theme === 'paper' ? '#F4F1EA' : '#0D0F12') }, [state])
  useEffect(() => { const check = () => { setNow(Date.now()); setState(maintainState) }; const timer = window.setInterval(check, 15000); const visible = () => { if (document.visibilityState === 'visible') check() }; window.addEventListener('focus', check); document.addEventListener('visibilitychange', visible); return () => { clearInterval(timer); window.removeEventListener('focus', check); document.removeEventListener('visibilitychange', visible) } }, [])
  useEffect(() => {
    const due = getDueReminders(state, now)
    if (!due.length) return
    setState(s => checkRemindersState(s, now))
    for (const reminder of due) { if (deliveredReminders.current.has(reminder.id)) continue; deliveredReminders.current.add(reminder.id); void showLocalNotification(reminder) }
  }, [state, now])
  useEffect(() => { if (!notice) return; const id = setTimeout(() => notify(''), 6000); return () => clearTimeout(id) }, [notice])
  const activity = (s: AppState) => [...new Set([...s.activityDates, dayKey()])]
  let streak = 0
  for (let i = state.activityDates.includes(dayKey()) ? 0 : 1; state.activityDates.includes(shiftedDay(-i)); i++) streak++
  const value: AppContextValue = {
    state, notice, notify, streak, now, combo: comboFor(state.tasks, now),
    toggleTheme: () => setState(s => ({ ...s, theme: s.theme === 'paper' ? 'terminal' : 'paper' })),
    toggleGhost: () => setState(s => ({ ...maintainState(s), ghostMode: !s.ghostMode })),
    setCapacity: minutes => setState(s => ({ ...s, dailyCapacity: Math.max(15, Math.min(1440, minutes)) })),
    addHabit: (title, type) => { if (!title.trim()) return; setState(s => ({ ...s, habits: [...s.habits, { id: crypto.randomUUID(), title: title.trim().slice(0, 100), type, hp: 60, currentStreak: 0, bestStreak: 0, slipLogs: [], checkIns: [], createdAt: new Date().toISOString() }] })); notify('A small beginning. Habit added.') },
    checkHabit: (id, trigger) => { setState(s => checkHabitState(s, id, trigger)); notify(trigger ? 'Logged without judgment. You get another chance.' : 'Small action. Real momentum.') },
    addTask: task => { if (!task.title.trim()) return; setState(s => ({ ...s, tasks: [...s.tasks, { ...task, title: task.title.trim().slice(0, 160), id: crypto.randomUUID(), status: 'today', dueDate: dayKey(), createdAt: new Date().toISOString(), completedAt: null }] })); notify('Added to your day.') },
    addQuickTask: task => { if (!isValidQuickTask(task)) return false; const id = crypto.randomUUID(), timestamp = new Date().toISOString(); setState(s => addQuickTaskState(s, task, id, timestamp)); notify(task.dueDate && task.dueDate > dayKey() ? 'Saved to your Calendar. A little room for later.' : 'Added to Today. One thought, captured.'); return true },
    completeEvent: id => { const timestamp = new Date().toISOString(); setState(s => completeEventState(s, id, timestamp)); notify('Important moment, checked off.') },
    completeTask: id => { const timestamp = new Date().toISOString(); setNow(Date.parse(timestamp)); setState(s => ({ ...s, activityDates: activity(s), tasks: s.tasks.map(t => t.id === id && t.status !== 'completed' ? { ...t, status: 'completed', completedAt: timestamp } : t), reminderInbox: (s.reminderInbox ?? []).filter(r => r.kind !== 'task' || r.sourceId !== id) })) },
    moveTask: (id, status, priority) => { setState(s => ({ ...s, tasks: s.tasks.map(t => t.id === id ? { ...t, status, priority: priority ?? t.priority, dueDate: status === 'future' ? shiftedDay(1) : status === 'today' ? dayKey() : null, completedAt: null, dueTime: undefined, reminderEnabled: false, reminderFiredAt: undefined, buriedAt: undefined } : t), reminderInbox: (s.reminderInbox ?? []).filter(r => r.sourceId !== id || r.kind !== 'task') })); notify(status === 'future' ? 'Tomorrow has room for this.' : status === 'dump' ? 'Off your mind. Into the Dump.' : 'Moved into today.') },
    addFutureTask: task => { if (!task.title.trim() || !date(task.dueDate) || task.dueDate < dayKey()) return; setState(s => ({ ...s, tasks: [...s.tasks, { ...task, dueTime: task.dueTime || (task.reminderEnabled ? '09:00' : undefined), title: task.title.trim().slice(0, 160), id: crypto.randomUUID(), status: task.dueDate === dayKey() ? 'today' : 'future', createdAt: new Date().toISOString(), completedAt: null, linkedReward: '' }] })); notify('A little space saved for later.') },
    addEvent: event => { if (!event.title.trim() || !date(event.date) || !time(event.time) || (event.type === 'capsule' && (!event.message.trim() || !event.unlockDate || !date(event.unlockDate) || event.unlockDate <= dayKey()))) return; setState(s => ({ ...s, events: [...s.events, { ...event, id: crypto.randomUUID(), title: event.title.trim().slice(0, 160), message: event.message.trim().slice(0, 2000), reminderEnabled: event.type === 'event' && event.reminderEnabled }] })); notify(event.type === 'capsule' ? 'Sealed with a little hope. See you in the future.' : 'Your important moment is on the calendar.') },
    openCapsule: id => { setState(s => openCapsuleState(s, id)); notify('A note from past you. Saved to your Journey.') },
    addDumpItem: title => { if (!title.trim()) return; setState(s => ({ ...s, tasks: [{ id: crypto.randomUUID(), title: title.trim().slice(0, 500), priority: 'med', estimatedMinutes: 30, status: 'dump', dueDate: null, createdAt: new Date().toISOString(), completedAt: null, linkedReward: '' }, ...s.tasks] })); notify('Captured. Your mind can let go.') },
    scheduleTask: (id, date) => { setState(s => scheduleTaskState(s, id, date)); notify('A place on the calendar. One less loose end.') },
    convertDump: (id, type) => { const habitId = crypto.randomUUID(); setState(s => convertDumpState(s, id, type, habitId)); notify('Thought → ritual. Find your new habit in Today.') },
    buryTask: id => { setState(s => buryTaskState(s, id)); notify('Laid to rest. You can always bring it back.') },
    deleteBuriedTask: id => { setState(s => deleteBuriedTaskState(s, id)); notify('Let go for good.') },
    dismissReminder: id => setState(s => ({ ...s, reminderInbox: id ? (s.reminderInbox ?? []).filter(r => r.id !== id) : [] })),
    finishDay: (destination, mood, reflection) => { setState(s => ({ ...s, activityDates: activity(s), tasks: rolloverTodayTasks(s, destination), reminderInbox: (s.reminderInbox ?? []).filter(r => r.kind !== 'task' || !s.tasks.some(t => t.id === r.sourceId && t.status === 'today')), dailyLogs: [...s.dailyLogs.filter(l => l.date !== dayKey()), { date: dayKey(), mood, reflectionNote: reflection.trim(), tasksCompleted: s.tasks.filter(t => t.status === 'completed' && t.completedAt && dayKey(new Date(t.completedAt)) === dayKey()).length, streakSnapshot: Object.fromEntries(s.habits.map(h => [h.id, h.currentStreak])) }] })); notify('Day tucked away. Rest is productive, too.') },
    exportBackup: () => { const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `dayform-backup-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notify('Your backup is ready.') },
    importBackup: async file => { if (file.size > 5 * 1024 * 1024) throw new Error('Choose a Dayform JSON backup smaller than 5 MB.'); let parsed: unknown; try { parsed = JSON.parse(await file.text()) } catch { throw new Error('This file isn’t valid JSON. Your current data is safe.') } if (!validateBackup(parsed)) throw new Error('This backup has missing or invalid data. Nothing was changed.'); setState(maintainState(removeDemoData(parsed))); notify('Backup restored. Welcome back.') },
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
export function useApp() { const context = useContext(AppContext); if (!context) throw new Error('useApp needs AppProvider'); return context }
