import { createSampleState } from './fixtures/legacy-demo.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const transpile = path => ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
writeFileSync('qa-artifacts/journey.mjs', transpile('src/lib/journey.ts').replace("'../context/AppContext'", "'./state.mjs'"))
const { checkHabitState, dayKey, shiftedDay, validateBackup } = await import(pathToFileURL(resolve('qa-artifacts/state.mjs')).href)
const { deriveJourney, anniversaryDate, getOpenedMemories, wavePath } = await import(pathToFileURL(resolve('qa-artifacts/journey.mjs')).href)
const sample = createSampleState(), today = dayKey(), now = new Date(`${today}T18:00:00`).getTime()
const at = (offset, hour = '09:00') => new Date(`${shiftedDay(offset)}T${hour}:00`).toISOString()
const empty = { ...sample, tasks: [], habits: [], events: [], dailyLogs: [], activityDates: [], memories: [] }
const blank = deriveJourney(empty, now)
assert.equal(blank.totalCompleted, 0)
assert.equal(blank.milestoneCount, 0, 'An empty app must not award a milestone before the user starts')
assert.equal(blank.activeDays, 0)
assert.equal(blank.buildStreak, 0)
assert.equal(blank.cleanStreak, 0)
assert.equal(blank.weekStats.rate, 0)
assert.equal(blank.wave.length, 7)
assert.equal(blank.days.length, 1)
assert.equal(blank.days[0].isStart, true)
assert.equal(blank.flashbacks.length, 0)
assert.equal(blank.wave.every(d => d.tasksCompleted === 0 && d.resistedHabits === 0), true)

const completedTask = { ...sample.tasks[0], status: 'completed', completedAt: at(0), createdAt: at(-2) }
const overlap = { ...empty, tasks: [completedTask], dailyLogs: [{ date: today, mood: 'good', reflectionNote: 'A little progress.', tasksCompleted: 3, streakSnapshot: {} }] }
const counted = deriveJourney(overlap, now)
assert.equal(counted.todayStats.completed, 3, 'Task records and DailyLogs must never be double-counted')
assert.equal(counted.todayStats.priorityTotal, 1, 'Never invent priorities for summary-only completions')
assert.equal(counted.days.find(d => d.date === today).tasks.length, 1)
const pending = deriveJourney({ ...overlap, tasks: [...overlap.tasks, { ...sample.tasks[1], dueDate: shiftedDay(-15), status: 'today' }, { ...sample.tasks[2], id: 'not-yet', status: 'future', dueDate: shiftedDay(2) }, { ...sample.tasks[3], id: 'dumped', status: 'dump', dueDate: today }] }, now)
assert.equal(pending.todayStats.pending, 1, 'Overdue Today tasks count; future days and Dump items do not')
assert.equal(pending.todayStats.rate, 75)
assert.equal(deriveJourney({ ...empty, tasks: [{ ...completedTask, completedAt: at(1) }] }, now).totalCompleted, 0, 'Future timestamps do not count')

const built = checkHabitState(sample, 'read', undefined, at(0))
assert.equal(built.habits[0].checkIns[0].outcome, 'completed')
assert.equal(built.habits[0].hp, 100)
assert.equal(checkHabitState(built, 'read', undefined, at(0)), built, 'Check-ins are idempotent per day')
const resisted = checkHabitState(sample, 'scroll', undefined, at(0))
assert.equal(deriveJourney(resisted, now).wave[6].resistedHabits, 1)
const slipped = checkHabitState(resisted, 'scroll', 'Late Night', at(0, '12:00'))
assert.equal(deriveJourney(slipped, now).wave[6].resistedHabits, 0, 'A later slip revokes that day’s successful check-in')
assert.equal(slipped.habits.find(h => h.id === 'scroll').checkIns.length, 0)
assert.equal(validateBackup(resisted), true)
assert.equal(validateBackup({ ...sample, habits: [{ ...sample.habits[0], checkIns: [{ date: today, timestamp: at(0), streak: -1, outcome: 'completed' }] }] }), false)
assert.equal(deriveJourney(sample, now).wave.reduce((n, d) => n + d.resistedHabits, 0), 0, 'A streak alone must not fabricate a dated action history')
assert.equal(deriveJourney({ ...sample, habits: [{ ...sample.habits[2], lastCheckInDate: today }] }, now).wave[6].resistedHabits, 1, 'Use dated legacy check-ins when available')

const counts = [1, 2, 3, 2, 4, 4, 2, 5, 3, 4, 2]
const moods = ['okay', 'good', 'great', 'low', 'good', 'okay', 'rough', 'great', 'good', 'okay', 'good']
const notes = ['I made room for a beginning.', 'The walk helped more than I expected.', 'A little structure gave me a lot of calm.', 'A slower day. Still a day worth keeping.', 'Kept the small promises to myself.', 'One task at a time was enough.', 'Let go of what could wait.', 'Found my rhythm again. Felt good.', 'Made space for what matters.', 'A quiet kind of progress.', 'Small choices. A day that feels like mine.']
const fixture = structuredClone(empty)
fixture.habits = [{ ...sample.habits[0], currentStreak: 14, bestStreak: 21, lastCheckInDate: today, checkIns: [] }, { ...sample.habits[2], currentStreak: 9, bestStreak: 12, lastCheckInDate: today, checkIns: [], slipLogs: [] }]
fixture.dailyLogs = counts.map((count, i) => ({ date: shiftedDay(i - 10), mood: moods[i], reflectionNote: notes[i], tasksCompleted: count, streakSnapshot: { read: i + 4, scroll: Math.max(0, i - 1) } }))
fixture.activityDates = fixture.dailyLogs.map(d => d.date)
let taskIndex = 0
fixture.tasks = counts.flatMap((count, i) => Array.from({ length: count }, (_, j) => ({ ...completedTask, id: `journey-task-${taskIndex++}`, title: ['Make time for the important work', 'Get outside and clear my head', 'Finish the small thing I kept putting off', 'Read a few pages with a coffee'][j % 4], priority: ['high', 'med', 'low'][(taskIndex - 1) % 3], dueDate: shiftedDay(i - 10), createdAt: at(i - 11), completedAt: at(i - 10, `${String(9 + j).padStart(2, '0')}:00`) })))
fixture.tasks.push({ ...sample.tasks[0], id: 'pending-one' }, { ...sample.tasks[1], id: 'pending-two' }, { ...sample.tasks[3], id: 'later-task' }, { ...sample.tasks[4], id: 'loose-thought' })
fixture.habits[0].checkIns = fixture.dailyLogs.map((d, i) => ({ date: d.date, timestamp: at(i - 10), outcome: 'completed', streak: i + 4 }))
fixture.habits[1].checkIns = fixture.dailyLogs.slice(2).map((d, i) => ({ date: d.date, timestamp: at(i - 8), outcome: 'resisted', streak: i + 1 }))
fixture.habits[1].slipLogs = Array.from({ length: 10 }, (_, i) => ({ trigger: i < 6 ? 'Late Night' : i < 9 ? 'Stress/Tired' : 'Other', timestamp: at(-10, `${String(i + 1).padStart(2, '0')}:00`) }))
fixture.events = [{ id: 'sealed', title: 'A note for next month', type: 'capsule', date: shiftedDay(30), time: '00:00', unlockDate: shiftedDay(30), message: 'This message must remain hidden.' }]
fixture.memories = [{ id: 'memory-week', title: 'A letter from past me', message: 'Look at you. You kept going, even when the progress was quiet.', unlockDate: shiftedDay(-7), openedAt: at(-7) }, { id: 'memory-month', title: 'Keep choosing the small good things', message: 'You don’t need a perfect day to make a little progress.', unlockDate: shiftedDay(-30), openedAt: at(-30) }]
assert.equal(validateBackup(fixture), true)
const before = JSON.stringify(fixture), result = deriveJourney(fixture, now)
assert.equal(JSON.stringify(fixture), before, 'Deriving charts must not mutate saved data')
assert.equal(result.totalCompleted, counts.reduce((a, b) => a + b, 0))
assert.equal(result.weekStats.completed, counts.slice(-7).reduce((a, b) => a + b, 0))
assert.equal(result.todayStats.rate, 50)
assert.equal(result.wave[6].resistedHabits, 1)
assert.equal(result.buildStreak, 14)
assert.equal(result.cleanStreak, 9)
assert.equal(result.triggers[0].title, 'Late Night')
assert.equal(result.triggers[0].percent, 60)
assert.equal(result.flashbacks[0].label, '7 days ago')
assert.equal(result.flashbacks[1].label, '30 days ago')
assert.equal(result.days.flatMap(d => d.milestones).filter(m => m.id === 'tasks-25').length, 1)
assert.equal(result.days.flatMap(d => d.milestones).filter(m => m.id === 'clean-7').length, 1)
assert.equal(result.days.flatMap(d => d.memories).length, 2)
assert.equal(result.days.some(d => d.memories.some(m => m.id === 'sealed')), false)
assert.equal(result.days.every((d, i, list) => !i || list[i - 1].date < d.date), true)
const anniversary = anniversaryDate(today)
assert.equal(anniversaryDate('2024-02-29'), '2023-02-28')
assert.equal(deriveJourney({ ...empty, dailyLogs: [{ ...fixture.dailyLogs[0], date: anniversary }] }, now).flashbacks[0].label, '1 year ago')
assert.equal(deriveJourney({ ...empty, dailyLogs: [{ ...fixture.dailyLogs[0], date: shiftedDay(-2) }] }, now).flashbacks[0].label, 'Where it started')
assert.equal(getOpenedMemories({ ...fixture, events: [{ ...fixture.events[0], id: fixture.memories[0].id, unlockDate: shiftedDay(-7), openedAt: at(-7) }] }, now).length, 2, 'Capsule event/memory records are deduplicated')
assert.equal(wavePath([]), '')
assert.equal(wavePath([{ x: 0, y: 0 }, { x: 1, y: 2 }]).includes('NaN'), false)
writeFileSync('qa-artifacts/journey-backup.json', JSON.stringify(fixture, null, 2))
writeFileSync('qa-artifacts/journey-empty.json', JSON.stringify(empty, null, 2))
writeFileSync('qa-artifacts/journey-invalid.json', JSON.stringify({ version: 99 }))
console.log('PASS: Journey accounting, empty/legacy data, check-in history, priority balance, trigger insights, milestones, flashbacks, capsule privacy, and backups.')
