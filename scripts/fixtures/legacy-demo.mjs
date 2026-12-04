// Test-only legacy seed for migration and regression checks. Never bundled into the app.
const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const shiftedDay = offset => { const date = new Date(); date.setDate(date.getDate() + offset); return dayKey(date) }
const stamp = offset => new Date(new Date(`${shiftedDay(offset)}T09:00:00`).getTime()).toISOString()
export const createSampleState = () => ({
  version: 1, theme: 'paper', ghostMode: false, dailyCapacity: 360, lastDecayDate: dayKey(), memories: [], reminderInbox: [],
  activityDates: Array.from({ length: 7 }, (_, i) => shiftedDay(-i - 1)),
  habits: [
    { id: 'read', title: 'Read a few pages', type: 'build', hp: 80, currentStreak: 7, bestStreak: 12, slipLogs: [] },
    { id: 'move', title: 'Move your body', type: 'build', hp: 60, currentStreak: 4, bestStreak: 9, slipLogs: [] },
    { id: 'scroll', title: 'Skip the endless scroll', type: 'break', hp: 75, currentStreak: 3, bestStreak: 8, slipLogs: [] },
  ],
  tasks: [
    { id: 'proposal', title: 'Finish the project proposal', priority: 'high', estimatedMinutes: 60, status: 'today', dueDate: dayKey(), createdAt: stamp(0), completedAt: null, linkedReward: 'A coffee from your favorite place. You earned it.' },
    { id: 'walk', title: 'Get outside for a proper walk', priority: 'med', estimatedMinutes: 30, status: 'today', dueDate: dayKey(), createdAt: stamp(0), completedAt: null, linkedReward: '' },
    { id: 'desk', title: 'Give the desk a fresh start', priority: 'low', estimatedMinutes: 15, status: 'today', dueDate: dayKey(), createdAt: stamp(-4), completedAt: null, linkedReward: 'Put on that album you saved.' },
    { id: 'plan', title: 'Map out next week', priority: 'med', estimatedMinutes: 30, status: 'future', dueDate: shiftedDay(1), createdAt: stamp(0), completedAt: null, linkedReward: '' },
    { id: 'idea', title: 'A tiny herb garden for the kitchen', priority: 'low', estimatedMinutes: 30, status: 'dump', dueDate: null, createdAt: stamp(-1), completedAt: null, linkedReward: '' },
  ],
  events: [{ id: 'review', title: 'A moment to reset', date: shiftedDay(2), time: '18:00', type: 'event', message: 'A quiet weekly review.', unlockDate: null }, { id: 'capsule', title: 'A note to future you', date: shiftedDay(7), time: '09:00', type: 'capsule', message: 'Keep choosing the small, good things.', unlockDate: shiftedDay(7) }],
  dailyLogs: [{ date: shiftedDay(-1), mood: 'good', reflectionNote: 'A slow start, but I found my rhythm. Small steps still count.', tasksCompleted: 4, streakSnapshot: { read: 7, move: 4, scroll: 3 } }],
})
