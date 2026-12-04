import { createSampleState } from './fixtures/legacy-demo.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import ts from 'typescript'

const code = ts.transpileModule(readFileSync('src/lib/upNext.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
writeFileSync('qa-artifacts/up-next.mjs', code.replace("'../context/AppContext'", "'./state.mjs'"))
const { dayKey, shiftedDay, addQuickTaskState, isValidQuickTask, completeEventState, validateBackup, getDueReminders } = await import(pathToFileURL(resolve('qa-artifacts/state.mjs')).href)
const { getUpNext, widgetSnapshot, EMPTY_UP_NEXT, UP_NEXT_KEY, quickAddLaunch, deadlineText } = await import(pathToFileURL(resolve('qa-artifacts/up-next.mjs')).href)
const sample = createSampleState(), today = dayKey(), tomorrow = shiftedDay(1)
const timestamp = new Date(`${today}T08:00:00`).toISOString(), now = Date.parse(timestamp)
const empty = { ...sample, habits: [], tasks: [], events: [], dailyLogs: [], activityDates: [], memories: [], reminderInbox: [] }
const base = { title: 'A quick thought', priority: 'med' }
const captured = addQuickTaskState(empty, base, 'quick', timestamp)
assert.equal(captured.tasks[0].status, 'today')
assert.equal(captured.tasks[0].dueDate, null, 'A quick task without a deadline stays untimed')
assert.equal(captured.tasks[0].estimatedMinutes, 30)
assert.equal(captured.tasks[0].title, 'A quick thought')
assert.equal(validateBackup(captured), true)
const scheduled = addQuickTaskState(empty, { ...base, dueDate: tomorrow, dueTime: '10:00', priority: 'high' }, 'future', timestamp)
assert.equal(scheduled.tasks[0].status, 'future')
assert.equal(scheduled.tasks[0].dueTime, '10:00')
assert.equal(validateBackup(scheduled), true)
assert.equal(addQuickTaskState(empty, { ...base, dueDate: shiftedDay(-1) }, 'overdue', timestamp).tasks[0].status, 'today')
for (const bad of [{ ...base, title: '   ' }, { ...base, priority: 'urgent' }, { ...base, dueDate: '2026-02-31' }, { ...base, dueTime: '10:00' }, { ...base, dueDate: tomorrow, dueTime: '29:90' }]) {
  assert.equal(isValidQuickTask(bad), false)
  assert.equal(addQuickTaskState(empty, bad, 'bad', timestamp), empty, 'Invalid input must not mutate data')
}
assert.equal(getUpNext(empty, now), null)
assert.deepEqual(widgetSnapshot(null), EMPTY_UP_NEXT)
assert.equal(UP_NEXT_KEY, 'widget_up_next')
const task = (id, priority, dueDate = null, dueTime) => ({ ...captured.tasks[0], id, title: `${priority} task ${id}`, priority, dueDate, dueTime })
const ranked = { ...empty, tasks: [task('low', 'low'), task('med', 'med'), task('high', 'high')] }
assert.equal(getUpNext(ranked, now).id, 'high')
assert.equal(getUpNext({ ...ranked, tasks: ranked.tasks.filter(t => t.priority !== 'high') }, now).id, 'med')
assert.equal(getUpNext({ ...ranked, tasks: [task('med', 'med'), task('urgent-low', 'low', today, '10:00')] }, now).id, 'urgent-low', 'Upcoming deadlines outrank ordinary task priority')
assert.equal(deadlineText(today, '10:00', 'task', now), 'Due in 2h')
assert.match(deadlineText(tomorrow, '10:00', 'event', now), /^Tomorrow 10:00 AM$/)
assert.equal(deadlineText(today, undefined, 'task', now), 'Due today')
assert.equal(deadlineText(tomorrow, undefined, 'task', now), 'Due tomorrow')
const event = { id: 'exam', title: 'Exam', date: today, time: '09:00', type: 'event', message: '', unlockDate: null, reminderEnabled: true }
const withEvent = { ...ranked, events: [event], tasks: [...ranked.tasks, task('deadline', 'high', today, '10:00')] }
assert.equal(getUpNext(withEvent, now).id, 'exam', 'Select the closest upcoming item across tasks and events')
assert.deepEqual(widgetSnapshot(getUpNext(withEvent, now)), { title: 'Exam', priority: null, deadlineText: 'Today 9:00 AM' })
assert.deepEqual(Object.keys(widgetSnapshot(getUpNext(ranked, now))).sort(), ['deadlineText', 'priority', 'title'])
const ended = completeEventState(withEvent, 'exam', timestamp)
assert.equal(ended.events[0].completedAt, timestamp)
assert.equal(ended.events[0].reminderEnabled, false)
assert.equal(getUpNext(ended, now).id, 'deadline')
assert.equal(completeEventState(ended, 'exam', timestamp), ended, 'Event completion is idempotent')
assert.equal(validateBackup(ended), true)
assert.equal(getDueReminders(ended, now + 7200000).some(r => r.kind === 'event'), false)
assert.equal(getUpNext({ ...ranked, events: [{ ...event, type: 'capsule', unlockDate: tomorrow }] }, now).id, 'high', 'Capsules never compete as tasks/events')
const capsuleOnly = { ...empty, events: [{ ...event, type: 'capsule', unlockDate: tomorrow }] }
assert.equal(completeEventState(capsuleOnly, 'exam'), capsuleOnly)
assert.equal(getUpNext({ ...ranked, events: [{ ...event, date: shiftedDay(-1) }] }, now).id, 'high', 'Past events are not upcoming')
assert.equal(getUpNext({ ...ranked, tasks: ranked.tasks.map(t => ({ ...t, status: 'dump' })) }, now), null)
assert.equal(getUpNext({ ...ranked, tasks: ranked.tasks.map(t => ({ ...t, status: 'graveyard' })) }, now), null)
assert.equal(getUpNext({ ...ranked, tasks: ranked.tasks.map(t => ({ ...t, status: 'completed', completedAt: timestamp })) }, now), null)
assert.equal(getUpNext({ ...ranked, ghostMode: true, tasks: [task('low', 'low', today, '09:00'), task('high', 'high')] }, now).id, 'high', 'Ghost Mode keeps nonessential tasks hidden')
const before = JSON.stringify(withEvent)
getUpNext(withEvent, now)
assert.equal(JSON.stringify(withEvent), before)
assert.deepEqual(quickAddLaunch('https://example.com/?action=quick-add'), { requested: true, cleanUrl: '/' })
assert.deepEqual(quickAddLaunch('/?keep=1&action=quick-add#note'), { requested: true, cleanUrl: '/?keep=1#note' })
assert.deepEqual(quickAddLaunch('/?action=dump'), { requested: false, cleanUrl: '/?action=dump' })
writeFileSync('qa-artifacts/quick-add-empty.json', JSON.stringify(empty, null, 2))
writeFileSync('qa-artifacts/up-next-event.json', JSON.stringify({ ...empty, events: [{ ...event, date: tomorrow, time: '10:00' }], tasks: [task('urgent-high', 'high')] }, null, 2))
console.log('PASS: quick task input/routing, Up Next deadlines and priorities, event completion, widget snapshots, Ghost Mode, and shortcut URL handling.')
