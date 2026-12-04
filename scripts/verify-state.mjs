import { createSampleState } from './fixtures/legacy-demo.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

mkdirSync('qa-artifacts', { recursive: true })
const transpile = path => ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText
writeFileSync('qa-artifacts/notifications.mjs', transpile('src/lib/notifications.ts'))
writeFileSync('qa-artifacts/state.mjs', transpile('src/context/AppContext.tsx').replace("'../lib/notifications'", "'./notifications.mjs'"))
const { createInitialState, removeDemoData, initialState, validateBackup, maintainState, dayKey, shiftedDay, comboFor, elapsedDays, scheduleTaskState, buryTaskState, convertDumpState, deleteBuriedTaskState, openCapsuleState, getDueReminders, checkRemindersState, rolloverTodayTasks } = await import(pathToFileURL(resolve('qa-artifacts/state.mjs')).href)
const sample = createSampleState()
const defaults = createInitialState()
assert.equal(validateBackup(defaults), true)
for (const key of ['tasks', 'habits', 'events', 'dailyLogs', 'activityDates', 'memories', 'reminderInbox']) assert.deepEqual(defaults[key], [], `Fresh ${key} must be empty`)
assert.equal(defaults.theme, 'paper')
assert.equal(defaults.ghostMode, false)
assert.equal(defaults.dailyCapacity, 360)
assert.equal(comboFor(defaults.tasks), 1)
const sampleBeforeCleanup = structuredClone(sample)
assert.deepEqual(removeDemoData(sample), defaults, 'Existing demo-only installs migrate to completely clean defaults')
assert.deepEqual(sample, sampleBeforeCleanup, 'Cleanup must not mutate its input')
assert.equal(removeDemoData(defaults), defaults, 'Cleanup runs once')
const personalTask = { ...sample.tasks[0], id: 'personal-task', title: 'My actual work', status: 'completed', completedAt: new Date().toISOString() }
const personalHabit = { ...sample.habits[0], id: 'personal-habit', title: 'My own habit', lastCheckInDate: dayKey() }
const personalEvent = { ...sample.events[0], id: 'personal-event', title: 'My appointment' }
const personalMemory = { id: 'personal-memory', title: 'My memory', message: 'My words', unlockDate: dayKey(), openedAt: new Date().toISOString() }
const mixed = { ...sample, tasks: [...sample.tasks, personalTask], habits: [...sample.habits, personalHabit], events: [...sample.events, personalEvent], memories: [{ ...personalMemory, id: 'capsule' }, personalMemory], dailyLogs: [...sample.dailyLogs, { date: dayKey(), mood: 'good', reflectionNote: 'My real reflection', tasksCompleted: 1, streakSnapshot: { read: 7, 'personal-habit': 2 } }], reminderInbox: [{ id: 'demo-reminder', sourceId: 'proposal', kind: 'task', title: 'Demo', scheduledAt: personalTask.completedAt, receivedAt: personalTask.completedAt }, { id: 'real-reminder', sourceId: 'personal-event', kind: 'event', title: 'Mine', scheduledAt: personalTask.completedAt, receivedAt: personalTask.completedAt }] }
const migrated = removeDemoData(mixed)
assert.deepEqual(migrated.tasks, [personalTask])
assert.deepEqual(migrated.habits, [personalHabit])
assert.deepEqual(migrated.events, [personalEvent])
assert.deepEqual(migrated.memories, [personalMemory])
assert.deepEqual(migrated.activityDates, [dayKey()], 'The fake seven-day activity streak is removed')
assert.equal(migrated.dailyLogs[0].reflectionNote, 'My real reflection')
assert.deepEqual(migrated.dailyLogs[0].streakSnapshot, { 'personal-habit': 2 })
assert.deepEqual(migrated.reminderInbox, [mixed.reminderInbox[1]])
assert.equal(validateBackup(migrated), true)
const finishedDemo = { ...mixed, tasks: mixed.tasks.map(t => t.id === 'proposal' ? { ...t, status: 'completed', completedAt: personalTask.completedAt } : t), dailyLogs: mixed.dailyLogs.map(l => l.reflectionNote === 'My real reflection' ? { ...l, tasksCompleted: 2 } : l) }
assert.equal(removeDemoData(finishedDemo).dailyLogs[0].tasksCompleted, 1, 'Remove demo task completions from otherwise personal daily summaries')
const personalOnly = { ...defaults, demoCleanupVersion: undefined, theme: 'terminal', tasks: [personalTask], activityDates: [dayKey()] }
assert.deepEqual(removeDemoData(personalOnly), { ...personalOnly, demoCleanupVersion: 1 }, 'Unrelated saved data and preferences remain intact')
assert.equal(validateBackup({ ...defaults, demoCleanupVersion: 2 }), false)
const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
try {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => JSON.stringify(sample) } })
  assert.deepEqual(initialState(), defaults, 'The startup path cleans already-persisted demo data')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } })
  assert.deepEqual(initialState(), defaults, 'The first launch never seeds demo content')
} finally { if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor); else delete globalThis.localStorage }
assert.equal(validateBackup(sample), true, 'Sample state must round-trip through backup validation')
for (const corrupt of [null, {}, { ...sample, dailyCapacity: 0 }, { ...sample, theme: 'unknown' }, { ...sample, habits: [{ ...sample.habits[0], hp: 101 }] }, { ...sample, tasks: [{ ...sample.tasks[0], estimatedMinutes: 45 }] }, { ...sample, events: [{ ...sample.events[0], date: '2026-02-31' }] }, { ...sample, dailyLogs: [{ ...sample.dailyLogs[0], streakSnapshot: { read: -1 } }] }, { ...sample, tasks: [sample.tasks[0], sample.tasks[0]] }]) assert.equal(validateBackup(corrupt), false, 'Reject corrupt backups')
const missed = { ...structuredClone(sample), lastDecayDate: shiftedDay(-4) }
assert.equal(maintainState(missed).habits[0].hp, 40, 'Four missed days cost 40 HP')
assert.equal(maintainState({ ...missed, ghostMode: true }).habits[0].hp, 80, 'Ghost Mode freezes HP decay')
assert.equal(maintainState({ ...missed, ghostMode: true }).habits[0].currentStreak, 7, 'Ghost Mode preserves streaks')
const decayed = maintainState(missed)
assert.deepEqual(maintainState(decayed), decayed, 'Daily maintenance is idempotent')
assert.equal(maintainState({ ...missed, habits: [{ ...sample.habits[0], hp: 5 }] }).habits[0].hp, 0, 'HP never falls below zero')
const due = { ...missed, tasks: [{ ...sample.tasks[0], status: 'future', dueDate: dayKey() }] }
assert.equal(maintainState(due).tasks[0].status, 'today', 'Deferred tasks return on their due date')
assert.equal(elapsedDays(shiftedDay(-4)), 4, 'Aging uses calendar days')
const now = Date.now()
const completion = minutes => ({ ...sample.tasks[0], status: 'completed', completedAt: new Date(now - minutes * 60000).toISOString() })
assert.equal(comboFor([], now), 1)
assert.equal(comboFor([completion(1)], now), 1)
assert.equal(comboFor([completion(1), completion(30)], now), 1.2)
assert.equal(comboFor([completion(1), completion(30), completion(60)], now), 1.5)
assert.equal(comboFor([completion(1), completion(30), completion(60), completion(90)], now), 2)
assert.equal(comboFor([completion(121), completion(140)], now), 1, 'Combos expire after two hours')
assert.equal(comboFor([completion(1), completion(130)], now), 1, 'A two-hour gap breaks the chain')
writeFileSync('qa-artifacts/sample-backup.json', JSON.stringify(sample, null, 2))
const legacy = structuredClone(sample); delete legacy.memories; delete legacy.reminderInbox
assert.equal(validateBackup(legacy), true, 'Original v1 backups remain valid')
const scheduled = scheduleTaskState(sample, 'idea', shiftedDay(2))
assert.equal(scheduled.tasks.find(t => t.id === 'idea').status, 'future')
assert.equal(scheduled.tasks.find(t => t.id === 'idea').dueDate, shiftedDay(2))
assert.equal(scheduleTaskState(sample, 'idea', shiftedDay(-1)), sample, 'Do not schedule in the past')
const buried = buryTaskState(sample, 'idea')
assert.equal(buried.tasks.find(t => t.id === 'idea').status, 'graveyard')
assert.ok(buried.tasks.find(t => t.id === 'idea').buriedAt)
assert.equal(deleteBuriedTaskState(sample, 'idea').tasks.length, sample.tasks.length, 'Permanent deletion only touches graveyard items')
assert.equal(deleteBuriedTaskState(buried, 'idea').tasks.some(t => t.id === 'idea'), false)
const converted = convertDumpState(sample, 'idea', 'break', 'new-habit')
assert.equal(converted.habits.at(-1).type, 'break')
assert.equal(converted.tasks.some(t => t.id === 'idea'), false)
assert.equal(convertDumpState(converted, 'idea', 'break', 'duplicate'), converted, 'Conversion is atomic and cannot duplicate habits')
assert.equal(openCapsuleState(sample, 'capsule'), sample, 'Future capsules cannot be opened early')
const unlockTime = new Date(`${shiftedDay(7)}T12:00:00`).toISOString()
const opened = openCapsuleState(sample, 'capsule', unlockTime)
assert.equal(opened.memories.length, 1)
assert.equal(opened.memories[0].message, sample.events.find(e => e.id === 'capsule').message)
assert.equal(openCapsuleState(opened, 'capsule', unlockTime), opened, 'Reopening does not duplicate a Journey memory')
assert.equal(validateBackup(opened), true)
const reminderDate = dayKey()
const reminderTime = new Date(`${reminderDate}T09:00:00`).getTime()
const reminderState = { ...sample, tasks: [{ ...sample.tasks[0], dueDate: reminderDate, dueTime: '09:00', reminderEnabled: true }], events: [{ ...sample.events[0], date: reminderDate, time: '09:00', reminderEnabled: true }] }
assert.equal(getDueReminders(reminderState, reminderTime - 1).length, 0, 'Reminders never arrive early')
assert.equal(getDueReminders(reminderState, reminderTime).length, 2, 'Tasks and events fire exactly when due')
const reminded = checkRemindersState(reminderState, reminderTime + 1000)
assert.equal(reminded.reminderInbox.length, 2)
assert.equal(getDueReminders(reminded, reminderTime + 999999).length, 0, 'Due reminders persist as delivered and do not repeat')
assert.equal(checkRemindersState(reminded, reminderTime + 999999), reminded)
assert.equal(getDueReminders({ ...reminderState, tasks: [{ ...reminderState.tasks[0], status: 'completed' }], events: [] }, reminderTime).length, 0, 'Completed tasks do not trigger reminders')
assert.equal(validateBackup(reminded), true)
const rolled = rolloverTodayTasks(reminded, 'future')[0]
assert.equal(rolled.dueDate, shiftedDay(1))
assert.equal(rolled.reminderEnabled, true)
assert.equal(rolled.reminderFiredAt, undefined, 'Campfire rollover rearms the reminder for the new day')
assert.equal(rolloverTodayTasks(reminded, 'dump')[0].reminderEnabled, false, 'Dumping a task disables its reminder')
for (const corrupt of [{ ...sample, tasks: [{ ...sample.tasks[0], dueTime: '25:00' }] }, { ...sample, events: [{ ...sample.events[0], reminderEnabled: 'yes' }] }, { ...sample, memories: [{ id: 'bad' }] }, { ...sample, reminderInbox: [{ id: 'bad' }] }, { ...sample, tasks: [{ ...sample.tasks[0], buriedAt: 'yesterday' }] }]) assert.equal(validateBackup(corrupt), false)
writeFileSync('qa-artifacts/planner-backup.json', JSON.stringify({ ...sample, events: [...sample.events, { id: 'ready-capsule', title: 'A small reminder from past you', date: shiftedDay(-1), time: '00:00', type: 'capsule', message: 'You kept going. That is worth remembering.', unlockDate: shiftedDay(-1) }, { id: 'due-reminder', title: 'A gentle reminder for today', date: dayKey(), time: '00:00', type: 'event', message: 'A reminder check.', unlockDate: null, reminderEnabled: true }], tasks: [...sample.tasks, { ...sample.tasks[4], id: 'old-thought', title: 'The idea that can rest', createdAt: new Date(`${shiftedDay(-5)}T09:00:00`).toISOString(), status: 'graveyard', buriedAt: new Date().toISOString() }] }, null, 2))
const { requestReminderPermission, showLocalNotification } = await import(pathToFileURL(resolve('qa-artifacts/notifications.mjs')).href)
const globals = Object.fromEntries(['window', 'navigator', 'Notification'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
try {
  let permissionRequests = 0
  const systemNotifications = []
  class FakeNotification {
    static permission = 'default'
    static async requestPermission() { permissionRequests++; this.permission = 'granted'; return 'granted' }
    constructor(title, options) { systemNotifications.push({ title, options, transport: 'constructor' }) }
  }
  Object.defineProperties(globalThis, { window: { value: { isSecureContext: true, Notification: FakeNotification }, writable: true, configurable: true }, Notification: { value: FakeNotification, configurable: true }, navigator: { value: { serviceWorker: { getRegistration: async () => ({ active: true, showNotification: async (title, options) => systemNotifications.push({ title, options, transport: 'service-worker' }) }) } }, writable: true, configurable: true } })
  assert.match(await requestReminderPermission(), /Browser and in-app/)
  assert.equal(permissionRequests, 1)
  await requestReminderPermission()
  assert.equal(permissionRequests, 1, 'Granted permission is not requested again')
  await showLocalNotification(reminded.reminderInbox[0])
  assert.equal(systemNotifications[0].transport, 'service-worker', 'Use Android-compatible service worker notification delivery')
  globalThis.navigator = {}
  await showLocalNotification(reminded.reminderInbox[0])
  assert.equal(systemNotifications[1].transport, 'constructor', 'Desktop notification fallback works without an active service worker')
  FakeNotification.permission = 'denied'
  assert.match(await requestReminderPermission(), /In-app reminders are on/)
  await showLocalNotification(reminded.reminderInbox[0])
  assert.equal(systemNotifications.length, 2, 'Denied permissions do not attempt system notifications')
  globalThis.window = {}
  assert.match(await requestReminderPermission(), /In-app reminders are on/)
} finally {
  for (const [key, descriptor] of Object.entries(globals)) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key] }
}
console.log('PASS: backups (including legacy), habit maintenance, combo tiers, scheduling, conversion, graveyard, capsule locks/memories, and reminder delivery/deduplication.')
