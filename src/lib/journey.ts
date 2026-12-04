import { dayKey, shiftedDay } from '../context/AppContext'
import type { AppState, CapsuleMemory, DailyLog, Habit, Priority, Task } from '../context/AppContext'

export type JourneyScope = 'today' | 'week'
export interface Milestone { id: string; title: string; description: string; kind: 'start' | 'task' | 'clean' | 'build' | 'capsule' }
export interface JourneyDay { date: string; tasksCompleted: number; tasks: Task[]; resistedHabits: number; buildHabits: number; slips: number; log?: DailyLog; streakSnapshot: Record<string, number>; memories: CapsuleMemory[]; milestones: Milestone[]; isStart: boolean; isToday: boolean }
export interface CompletionStats { completed: number; pending: number; rate: number; priorities: Record<Priority, number>; priorityTotal: number }
export interface Flashback { label: string; day: JourneyDay }
export interface JourneyData { today: string; startDate: string; days: JourneyDay[]; wave: JourneyDay[]; todayStats: CompletionStats; weekStats: CompletionStats; buildStreak: number; buildBest: number; buildHabit?: Habit; cleanStreak: number; cleanBest: number; cleanHabit?: Habit; totalCompleted: number; activeDays: number; milestoneCount: number; flashbacks: Flashback[]; triggers: { title: string; count: number; percent: number }[]; totalSlips: number }

const localDate = (timestamp: string) => dayKey(new Date(timestamp))
export function anniversaryDate(today: string): string {
  const date = new Date(`${today}T12:00:00`)
  const year = date.getFullYear() - 1
  return dayKey(new Date(year, date.getMonth(), Math.min(date.getDate(), new Date(year, date.getMonth() + 1, 0).getDate()), 12))
}
export function getOpenedMemories(state: AppState, now: number): CapsuleMemory[] {
  const memories = new Map<string, CapsuleMemory>()
  for (const event of state.events) if (event.type === 'capsule' && event.openedAt && event.unlockDate) memories.set(event.id, { id: event.id, title: event.title, message: event.message, unlockDate: event.unlockDate, openedAt: event.openedAt })
  for (const memory of state.memories ?? []) memories.set(memory.id, memory)
  return [...memories.values()].filter(m => Date.parse(m.openedAt) <= now && m.unlockDate <= localDate(m.openedAt)).sort((a, b) => a.openedAt.localeCompare(b.openedAt))
}

export function deriveJourney(state: AppState, now = Date.now()): JourneyData {
  const today = dayKey(new Date(now)), weekStart = shiftedDay(-6, new Date(now))
  const byDate = new Map<string, JourneyDay>()
  const day = (date: string): JourneyDay => {
    if (!byDate.has(date)) byDate.set(date, { date, tasksCompleted: 0, tasks: [], resistedHabits: 0, buildHabits: 0, slips: 0, streakSnapshot: {}, memories: [], milestones: [], isStart: false, isToday: date === today })
    return byDate.get(date)!
  }
  const evidenceDates = [today]
  const consider = (date: string) => { if (date <= today) evidenceDates.push(date) }
  state.activityDates.forEach(consider)
  for (const task of state.tasks) {
    consider(localDate(task.createdAt))
    if (task.status === 'completed' && task.completedAt && Date.parse(task.completedAt) <= now) { const entry = day(localDate(task.completedAt)); entry.tasks.push(task); entry.tasksCompleted++ }
  }
  for (const log of state.dailyLogs) {
    if (log.date > today) continue
    const entry = day(log.date)
    entry.log = log
    // Daily summaries and task records describe the same work; never add them together.
    entry.tasksCompleted = Math.max(entry.tasksCompleted, log.tasksCompleted)
    entry.streakSnapshot = { ...log.streakSnapshot }
    consider(log.date)
  }
  const triggerCounts = new Map<string, { title: string; count: number }>()
  let totalSlips = 0
  for (const habit of state.habits) {
    if (habit.createdAt) consider(localDate(habit.createdAt))
    const checks = new Map((habit.checkIns ?? []).filter(c => c.date <= today && Date.parse(c.timestamp) <= now).map(c => [c.date, c]))
    // A legacy last-check-in is dated evidence; a streak alone is not an activity history.
    if (habit.lastCheckInDate && habit.lastCheckInDate <= today && !checks.has(habit.lastCheckInDate)) checks.set(habit.lastCheckInDate, { date: habit.lastCheckInDate, timestamp: `${habit.lastCheckInDate}T00:00:00`, outcome: habit.type === 'break' ? 'resisted' : 'completed', streak: habit.currentStreak })
    for (const check of checks.values()) { const entry = day(check.date); if (check.outcome === 'resisted') entry.resistedHabits++; else entry.buildHabits++; if (!entry.log) entry.streakSnapshot[habit.id] = check.streak; consider(check.date) }
    if (habit.type !== 'break') continue
    for (const slip of habit.slipLogs) {
      if (Date.parse(slip.timestamp) > now) continue
      day(localDate(slip.timestamp)).slips++
      consider(localDate(slip.timestamp))
      const title = slip.trigger.trim() || 'Other', key = title.toLowerCase()
      const existing = triggerCounts.get(key)
      triggerCounts.set(key, { title: existing?.title ?? title, count: (existing?.count ?? 0) + 1 }); totalSlips++
    }
  }
  for (const memory of getOpenedMemories(state, now)) { const key = localDate(memory.openedAt); day(key).memories.push(memory); consider(key) }
  for (const key of byDate.keys()) consider(key)
  const startDate = evidenceDates.sort()[0]
  day(startDate).isStart = true
  if (state.tasks.length || state.habits.length || state.activityDates.length || state.dailyLogs.length || getOpenedMemories(state, now).length) day(startDate).milestones.push({ id: 'day-one', title: 'A small beginning.', description: 'The first recorded page of your story.', kind: 'start' })
  if (!day(today).log) day(today).streakSnapshot = Object.fromEntries(state.habits.map(h => [h.id, h.currentStreak]))
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
  let totalCompleted = 0
  const thresholds = [1, 10, 25, 50, 100, 250, 500, 1000]
  const crossedTasks = new Set<number>(), crossedBuild = new Set<number>(), crossedClean = new Set<number>()
  const buildIds = new Set(state.habits.filter(h => h.type === 'build').map(h => h.id))
  const cleanIds = new Set(state.habits.filter(h => h.type === 'break').map(h => h.id))
  for (const entry of days) {
    totalCompleted += entry.tasksCompleted
    for (const threshold of thresholds) if (totalCompleted >= threshold && !crossedTasks.has(threshold)) {
      crossedTasks.add(threshold)
      entry.milestones.push({ id: `tasks-${threshold}`, title: threshold === 1 ? 'First task cleared.' : `${threshold} tasks completed.`, description: threshold === 1 ? 'One less thing on your mind. The first of many little wins.' : `${threshold} recorded completions. Small efforts, adding up.`, kind: 'task' })
    }
    for (const [ids, crossed, kind] of [[buildIds, crossedBuild, 'build'], [cleanIds, crossedClean, 'clean']] as const) {
      const longest = Math.max(0, ...Object.entries(entry.streakSnapshot).filter(([id]) => ids.has(id)).map(([, value]) => value))
      for (const threshold of [7, 14, 30, 60, 100]) if (longest >= threshold && !crossed.has(threshold)) { crossed.add(threshold); entry.milestones.push({ id: `${kind}-${threshold}`, title: `${threshold}-day ${kind === 'clean' ? 'clean' : 'habit'} streak.`, description: `A saved snapshot recorded at least ${threshold} consecutive days.`, kind }) }
    }
    for (const memory of entry.memories) entry.milestones.push({ id: `capsule-${memory.id}`, title: memory.title, description: 'A time capsule, opened. A little message from past you.', kind: 'capsule' })
    entry.tasks.sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''))
  }
  const stats = (start: string): CompletionStats => {
    const completed = days.filter(d => d.date >= start).reduce((n, d) => n + d.tasksCompleted, 0)
    const pending = state.tasks.filter(t => t.status === 'today' || (t.status === 'future' && t.dueDate && t.dueDate >= start && t.dueDate <= today)).length
    const priorities: Record<Priority, number> = { high: 0, med: 0, low: 0 }
    for (const entry of days.filter(d => d.date >= start)) for (const task of entry.tasks) priorities[task.priority]++
    return { completed, pending, rate: completed + pending ? Math.round(completed / (completed + pending) * 100) : 0, priorities, priorityTotal: priorities.high + priorities.med + priorities.low }
  }
  const strongest = (type: Habit['type']) => state.habits.filter(h => h.type === type).sort((a, b) => b.currentStreak - a.currentStreak || a.title.localeCompare(b.title))[0]
  const buildHabit = strongest('build'), cleanHabit = strongest('break')
  const remembered = days.filter(d => !!d.log || d.tasksCompleted > 0 || d.memories.length > 0)
  const targets = [{ date: shiftedDay(-7, new Date(now)), label: '7 days ago' }, { date: shiftedDay(-30, new Date(now)), label: '30 days ago' }, { date: anniversaryDate(today), label: '1 year ago' }]
  const flashbacks: Flashback[] = targets.flatMap(target => { const found = remembered.find(d => d.date === target.date); return found ? [{ label: target.label, day: found }] : [] })
  if (!flashbacks.length && remembered.length) flashbacks.push({ label: remembered[0].date === today ? 'Your first page' : 'Where it started', day: remembered[0] })
  return { today, startDate, days, wave: Array.from({ length: 7 }, (_, i) => byDate.get(shiftedDay(i, new Date(`${weekStart}T12:00:00`))) ?? { date: shiftedDay(i, new Date(`${weekStart}T12:00:00`)), tasksCompleted: 0, resistedHabits: 0, buildHabits: 0, slips: 0, tasks: [], memories: [], milestones: [], streakSnapshot: {}, isStart: false, isToday: i === 6 }), todayStats: stats(today), weekStats: stats(weekStart), buildStreak: buildHabit?.currentStreak ?? 0, buildBest: Math.max(0, ...state.habits.filter(h => h.type === 'build').map(h => h.bestStreak)), buildHabit, cleanStreak: cleanHabit?.currentStreak ?? 0, cleanBest: Math.max(0, ...state.habits.filter(h => h.type === 'break').map(h => h.bestStreak)), cleanHabit, totalCompleted, activeDays: new Set([...state.activityDates.filter(d => d <= today), ...days.filter(d => d.tasksCompleted || d.log || d.buildHabits || d.resistedHabits || d.memories.length).map(d => d.date)]).size, milestoneCount: days.reduce((n, d) => n + d.milestones.length, 0), flashbacks, totalSlips, triggers: [...triggerCounts.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)).map(t => ({ ...t, percent: Math.round(t.count / totalSlips * 100) })) }
}

export function wavePath(points: { x: number; y: number }[]): string {
  if (!points.length) return ''
  return points.slice(1).reduce((path, point, i) => { const previous = points[i], mid = (previous.x + point.x) / 2; return `${path} C ${mid} ${previous.y}, ${mid} ${point.y}, ${point.x} ${point.y}` }, `M ${points[0].x} ${points[0].y}`)
}
