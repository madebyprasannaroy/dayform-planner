import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowDownToLine, ArrowUpRight, BookOpen, Check, CheckCheck, ChevronRight, Clock3, Coffee, Dumbbell, Flame, Ghost, Heart, Leaf, LockKeyhole, Minus, MoreHorizontal, Plus, ShieldCheck, Smartphone, Sparkles, Sun, Target, Timer, Wind, Zap } from 'lucide-react'
import { dayKey, elapsedDays, formatMinutes, useApp, type Habit, type Priority, type Task } from '../context/AppContext'
import Modal from '../components/Modal'

const priorities: Priority[] = ['high', 'med', 'low']
const durations = [15, 30, 60, 120] as const
const priorityLabel = { high: 'High', med: 'Med', low: 'Low' }
const moods = [{ id: 'great', label: 'Energized', icon: Zap }, { id: 'good', label: 'Good', icon: Sun }, { id: 'okay', label: 'Steady', icon: Leaf }, { id: 'low', label: 'Low', icon: Coffee }, { id: 'rough', label: 'Drained', icon: Wind }]

function TaskRow({ task, onReward, onDefer }: { task: Task; onReward: (task: Task) => void; onDefer: (id: string) => void }) {
  const { completeTask } = useApp()
  const stale = elapsedDays(dayKey(new Date(task.createdAt)))
  const done = task.status === 'completed'
  const complete = () => { if (done) return; navigator.vibrate?.(10); completeTask(task.id); onReward(task) }
  return <div className="task-swipe-wrap"><div className="swipe-underlay" aria-hidden="true"><span><Check size={20} /> Complete</span><span>Move <ArrowUpRight size={20} /></span></div><motion.article layout className={`task-row ${stale > 3 && !done ? 'stale' : ''} ${done ? 'is-done' : ''}`} drag={done ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.45} dragSnapToOrigin onDragEnd={(_, info) => { if (info.offset.x > 85) complete(); else if (info.offset.x < -85) onDefer(task.id) }}>
    <button className="task-check" aria-label={done ? `${task.title} completed` : `Complete ${task.title}`} disabled={done} onClick={complete}>{done && <Check size={17} strokeWidth={3} />}</button>
    <div className="task-info"><h3>{task.title}</h3><div className="task-meta"><span className={`priority priority-${task.priority}`}><span />{priorityLabel[task.priority]}</span><span><Clock3 size={12} />{formatMinutes(task.estimatedMinutes)}</span>{stale > 3 && !done && <span className="stale-tag">Stale: {stale}d</span>}{task.linkedReward && <LockKeyhole size={12} aria-label="Reward attached" />}</div></div>
    {!done && <button className="icon-button task-more" aria-label={`Move ${task.title}`} onClick={() => onDefer(task.id)}><MoreHorizontal size={21} /></button>}
  </motion.article></div>
}

function HabitCard({ habit, onSlip }: { habit: Habit; onSlip: () => void }) {
  const { checkHabit } = useApp()
  const reduced = useReducedMotion()
  const done = habit.lastCheckInDate === dayKey()
  const Icon = habit.type === 'break' ? Smartphone : habit.id === 'move' ? Dumbbell : BookOpen
  return <motion.article className={`habit-card ${done ? 'habit-done' : ''}`} animate={reduced ? {} : { scale: done ? [1, 1.025, 1] : 1 }} transition={{ duration: 0.4 }}>
    <div className="habit-top"><span className={`habit-icon ${habit.type}`}><Icon size={19} /></span><span className="eyebrow">{habit.type === 'build' ? 'BUILD A LITTLE' : 'BREAK THE LOOP'}</span><span className="habit-streak"><Flame size={14} />{habit.currentStreak}</span></div>
    <h3>{habit.title}</h3><div className="hp-label"><span><Heart size={11} /> HEALTH</span><span>{habit.hp}<span className="muted"> / 100</span></span></div>
    <div className="hp-track" role="progressbar" aria-label={`${habit.title} health`} aria-valuenow={habit.hp} aria-valuemin={0} aria-valuemax={100}><motion.div initial={false} animate={{ width: `${habit.hp}%` }} transition={{ duration: reduced ? 0 : 0.5 }} /></div>
    <div className="habit-actions"><button className="habit-complete" disabled={done} onClick={() => { navigator.vibrate?.(10); checkHabit(habit.id) }}>{done ? <><Check size={14} /> Done for today</> : habit.type === 'build' ? <>Complete <span>+20 HP</span></> : <>Resisted <span>+15 HP</span></>}</button>{habit.type === 'break' && <button className="slip-button" onClick={onSlip}>Slipped <span>−40 HP</span></button>}</div>
    <p className="habit-best">PERSONAL BEST / {habit.bestStreak} DAYS</p>
  </motion.article>
}

function AddHabit({ onClose }: { onClose: () => void }) {
  const { addHabit } = useApp()
  const [title, setTitle] = useState('')
  const [type, setType] = useState<Habit['type']>('build')
  return <Modal title="Start something small." eyebrow="A PROMISE TO YOURSELF" onClose={onClose}><form onSubmit={e => { e.preventDefault(); if (title.trim()) { addHabit(title, type); onClose() } }}><label className="field-label" htmlFor="habit-title">What are you working on?</label><input id="habit-title" autoFocus required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. A 10-minute morning walk" /><div className="choice-grid two"><button type="button" className={`choice ${type === 'build' ? 'selected' : ''}`} aria-pressed={type === 'build'} onClick={() => setType('build')}><Plus size={20} /><strong>Build a habit</strong><span>Make space for the good.</span></button><button type="button" className={`choice ${type === 'break' ? 'selected' : ''}`} aria-pressed={type === 'break'} onClick={() => setType('break')}><Minus size={20} /><strong>Break a pattern</strong><span>Choose a different path.</span></button></div><button className="button primary full" disabled={!title.trim()} type="submit">Add to my rituals <Plus size={18} /></button></form></Modal>
}

function Campfire({ onClose }: { onClose: () => void }) {
  const { state, finishDay } = useApp()
  const existing = state.dailyLogs.find(l => l.date === dayKey())
  const [step, setStep] = useState(1)
  const [destination, setDestination] = useState<'future' | 'dump'>('future')
  const [mood, setMood] = useState(existing?.mood || '')
  const [reflection, setReflection] = useState(existing?.reflectionNote || '')
  const remaining = state.tasks.filter(t => t.status === 'today').length
  return <Modal title={step === 1 ? 'Set down what’s left.' : step === 2 ? 'How are you, really?' : 'A thought to take with you.'} eyebrow={`THE CAMPFIRE / ${step} OF 3`} onClose={onClose}><div className="step-track">{[1, 2, 3].map(s => <span key={s} className={s <= step ? 'active' : ''} />)}</div>{step === 1 ? <><p className="modal-copy">{remaining ? `${remaining} unfinished ${remaining === 1 ? 'task' : 'tasks'}. No guilt. Just a place to land.` : 'Your list is clear. Take a breath and close the day.'}</p><div className="choice-grid two"><button className={`choice ${destination === 'future' ? 'selected' : ''}`} aria-pressed={destination === 'future'} onClick={() => setDestination('future')}><Sun size={24} /><strong>Tomorrow</strong><span>A fresh day, a fresh start.</span></button><button className={`choice ${destination === 'dump' ? 'selected' : ''}`} aria-pressed={destination === 'dump'} onClick={() => setDestination('dump')}><ArrowDownToLine size={24} /><strong>Brain Dump</strong><span>Keep it, without the pressure.</span></button></div></> : step === 2 ? <><p className="modal-copy">There’s no right answer. Meet yourself where you are.</p><div className="mood-grid">{moods.map(({ id, label, icon: Icon }) => <button key={id} className={`mood ${mood === id ? 'selected' : ''}`} aria-pressed={mood === id} onClick={() => setMood(id)}><Icon size={26} /><span>{label}</span></button>)}</div></> : <><label className="field-label" htmlFor="reflection">What’s one thing you want to remember?</label><textarea id="reflection" maxLength={500} rows={4} value={reflection} onChange={e => setReflection(e.target.value)} placeholder="Today, I’m glad I…" /><p className="muted small">One sentence is enough. A blank page is okay, too.</p></>}<div className="modal-footer">{step > 1 && <button className="button" onClick={() => setStep(s => s - 1)}>Back</button>}<button className="button primary" disabled={step === 2 && !mood} onClick={() => { if (step < 3) setStep(s => s + 1); else { finishDay(destination, mood, reflection); onClose() } }}>{step === 3 ? <>Close the day <Flame size={18} /></> : <>Continue <ChevronRight size={18} /></>}</button></div></Modal>
}

export default function TodayTab() {
  const { state, addTask, setCapacity, checkHabit, moveTask } = useApp()
  const [addingHabit, setAddingHabit] = useState(false)
  const [slipHabit, setSlipHabit] = useState<Habit | null>(null)
  const [campfire, setCampfire] = useState(false)
  const [movingTask, setMovingTask] = useState<string | null>(null)
  const [rewardTask, setRewardTask] = useState<Task | null>(null)
  const [capacityOpen, setCapacityOpen] = useState(false)
  const [capacityDraft, setCapacityDraft] = useState(String(state.dailyCapacity))
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState<Priority>('med')
  const [duration, setDuration] = useState<Task['estimatedMinutes']>(30)
  const [reward, setReward] = useState('')
  const [showReward, setShowReward] = useState(false)
  const [showCompleted, setShowCompleted] = useState(false)
  const todayTasks = state.tasks.filter(t => t.status === 'today')
  const visibleTasks = todayTasks.filter(t => !state.ghostMode || t.priority === 'high')
  const completed = state.tasks.filter(t => t.status === 'completed' && t.completedAt && dayKey(new Date(t.completedAt)) === dayKey())
  const visibleCompleted = completed.filter(t => !state.ghostMode || t.priority === 'high')
  const planned = todayTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0) + completed.reduce((sum, t) => sum + t.estimatedMinutes, 0)
  const overbooked = planned > state.dailyCapacity
  const completedMinutes = completed.reduce((sum, t) => sum + t.estimatedMinutes, 0)
  const add = (e: FormEvent) => { e.preventDefault(); if (!title.trim()) return; addTask({ title, priority, estimatedMinutes: duration, linkedReward: reward.trim() }); setTitle(''); setReward(''); setShowReward(false) }
  const now = new Date()
  return <>
    <section className="page-intro"><div><p className="eyebrow date-line"><span className="accent-square" />{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: '2-digit' })}<span className="intro-divider">/</span> A FRESH PAGE</p><h1>Make room for<br />a <span>good day.</span><span className="heading-dot">*</span></h1><p className="intro-copy">A little structure. A little momentum. All yours.</p></div><div className="daily-stamp" aria-hidden="true"><div className="sunburst"><Sun strokeWidth={1.2} /></div><span>SMALL STEPS.<br />REAL PROGRESS.</span><span className="stamp-spark">✳</span></div></section>
    {state.ghostMode && <div className="ghost-banner" role="status"><Ghost size={24} /><div><strong>Just the essentials. You’re doing enough.</strong><p>Habit health is protected. Only high-priority tasks are showing.</p></div><span className="eyebrow">SURVIVAL MODE</span></div>}
    <div className="workspace-grid"><div className="main-column">
      <section className="daily-panel"><div className="section-heading panel-heading"><div className="heading-group"><span className="section-icon"><CheckCheck size={19} /></span><h2>The daily list<span className="heading-period">.</span></h2></div><span className="count-label">{String(visibleTasks.length).padStart(2, '0')} TO GO</span></div>
        <form className="quick-add" onSubmit={add}><div className="add-title-line"><Plus size={21} className="muted shrink-0" /><input aria-label="New task title" placeholder="What needs a little attention?" maxLength={160} value={title} onChange={e => setTitle(e.target.value)} /><button className="quick-submit" aria-label="Add task" type="submit" disabled={!title.trim()}><ArrowUpRight size={22} /></button></div><div className="add-options"><div className="pill-group" aria-label="Task priority">{priorities.map(p => <button key={p} type="button" aria-pressed={priority === p} className={`option-pill priority-${p} ${priority === p ? 'selected' : ''}`} onClick={() => setPriority(p)}><span className="priority-dot" />{priorityLabel[p]}</button>)}</div><span className="options-divider" /><div className="pill-group" aria-label="Estimated duration">{durations.map(d => <button key={d} type="button" aria-pressed={duration === d} className={`option-pill duration ${duration === d ? 'selected' : ''}`} onClick={() => setDuration(d)}>{formatMinutes(d)}</button>)}</div><button type="button" className={`reward-toggle ${showReward ? 'active' : ''}`} aria-label="Attach quick-win reward" aria-expanded={showReward} onClick={() => { setShowReward(!showReward); if (showReward) setReward('') }}><LockKeyhole size={14} /><span>Reward</span><Plus size={12} /></button></div>{showReward && <div className="reward-input"><LockKeyhole size={16} /><input aria-label="Quick-win reward note" maxLength={240} placeholder="A little reward, unlocked when you finish…" value={reward} onChange={e => setReward(e.target.value)} /></div>}</form>
        <div className="tasks-list"><AnimatePresence initial={false}>{visibleTasks.map(task => <TaskRow key={task.id} task={task} onReward={t => { if (t.linkedReward) setRewardTask(t) }} onDefer={setMovingTask} />)}</AnimatePresence>{visibleTasks.length === 0 && <div className="empty-list"><CheckCheck size={32} /><h3>{state.ghostMode && todayTasks.length ? 'Your essentials are clear.' : 'A little breathing room.'}</h3><p>{state.ghostMode && todayTasks.length ? `${todayTasks.length} other tasks are safely hidden.` : 'Add a task above, or enjoy a quieter moment.'}</p></div>}</div>
        <div className="list-footer"><button className="text-button" onClick={() => setShowCompleted(!showCompleted)} aria-expanded={showCompleted}><Check size={14} />{visibleCompleted.length} completed<ChevronRight className={showCompleted ? 'rotate-90' : ''} size={13} /></button><span className="swipe-hint"><span>←</span> MOVE <span>·</span> SWIPE TO COMPLETE <span>→</span></span></div>{showCompleted && <div className="completed-list">{visibleCompleted.length ? visibleCompleted.map(t => <TaskRow key={t.id} task={t} onDefer={setMovingTask} onReward={() => {}} />) : <p className="muted small">Your first little win is waiting.</p>}</div>}
      </section>
      <section className="habits-section"><div className="section-heading"><div><p className="eyebrow">CONSISTENCY OVER PERFECTION</p><h2>Your daily rituals<span className="heading-period">.</span></h2></div><button className="text-button add-habit" onClick={() => setAddingHabit(true)}><Plus size={16} />Add habit</button></div><div className="habit-grid">{state.habits.map(habit => <HabitCard key={habit.id} habit={habit} onSlip={() => setSlipHabit(habit)} />)}</div><p className="section-note"><ShieldCheck size={13} />Show up, build your streak. A missed day is just a day.</p></section>
    </div><aside className="side-column">
      <section className={`time-budget ${overbooked ? 'overbooked' : ''}`}><div className="budget-top"><span className="eyebrow">MAKE SPACE, NOT PRESSURE</span><Timer size={22} /></div><h2>Your time, on purpose.</h2><div className="budget-readout"><strong>{formatMinutes(planned)}</strong><span>/ {formatMinutes(state.dailyCapacity)} planned</span></div><div className="budget-track" role="progressbar" aria-label="Daily time budget" aria-valuenow={planned} aria-valuemin={0} aria-valuemax={Math.max(planned, state.dailyCapacity)}><div style={{ width: `${Math.min(100, planned / state.dailyCapacity * 100)}%` }} /></div><div className="budget-marks"><span>0h</span><span>{formatMinutes(state.dailyCapacity)}</span></div><div className="budget-note"><span className="budget-dot" /><p>{overbooked ? `${formatMinutes(planned - state.dailyCapacity)} over capacity. Give something a tomorrow.` : `${formatMinutes(state.dailyCapacity - planned)} of breathing room. Keep some for you.`}</p></div><button className="budget-edit" onClick={() => { setCapacityDraft(String(state.dailyCapacity)); setCapacityOpen(true) }}>Adjust daily capacity <MoreHorizontal size={18} /></button></section>
      <section className="momentum-note"><div className="note-label"><Target size={16} /><span className="eyebrow">TODAY’S LITTLE WINS</span></div><div className="wins-readout"><span>{String(completed.length).padStart(2, '0')}</span><p>tasks off your mind.<br /><strong>{formatMinutes(completedMinutes)} well spent.</strong></p></div><div className="mini-rule" /><p className="note-copy">“You don’t have to do it all.<br />Just the next right thing.”</p><span className="note-asterisk">✳</span></section>
      <section className="campfire-card"><div className="campfire-icon"><Flame size={27} strokeWidth={1.5} /></div><p className="eyebrow">WHEN THE DAY IS DONE</p><h2>Leave it by<br />the campfire.</h2><p>Set down the unfinished.<br />Keep the good. Start fresh.</p><button className="button campfire-button" onClick={() => setCampfire(true)}>End-of-Day Campfire <ChevronRight size={18} /></button></section>
    </aside></div><footer className="page-footnote"><span>BUILT FOR REAL LIFE. INCLUDING THE MESSY BITS.</span><span>ONE DAY AT A TIME <Sparkles size={13} /></span></footer>
    {addingHabit && <AddHabit onClose={() => setAddingHabit(false)} />}
    {slipHabit && <Modal title="What got in the way?" eyebrow="SLIP AUTOPSY / NO JUDGMENT" onClose={() => setSlipHabit(null)}><p className="modal-copy">A slip is information, not a failure. Notice the trigger for “{slipHabit.title}”.</p><div className="trigger-list">{['Boredom', 'Stress/Tired', 'Late Night', 'Social', 'Other'].map(trigger => <button className="trigger-button" key={trigger} onClick={() => { checkHabit(slipHabit.id, trigger); setSlipHabit(null) }}>{trigger}<ChevronRight size={18} /></button>)}</div><p className="muted small">Logging a slip deducts 40 HP and resets this habit’s streak.</p></Modal>}
    {movingTask && <Modal title="Give it a little space." eyebrow="MOVE THIS TASK" onClose={() => setMovingTask(null)}><p className="modal-copy">It doesn’t all have to happen today.</p><div className="choice-grid two"><button className="choice" onClick={() => { moveTask(movingTask, 'future'); setMovingTask(null) }}><Sun size={25} /><strong>Tomorrow</strong><span>Find a fresh start.</span></button><button className="choice" onClick={() => { moveTask(movingTask, 'dump'); setMovingTask(null) }}><ArrowDownToLine size={25} /><strong>Brain Dump</strong><span>Park it for later.</span></button></div></Modal>}
    {rewardTask && <Modal title="A little win. A little reward." eyebrow="YOU EARNED THIS" onClose={() => setRewardTask(null)}><div className="reward-reveal"><Sparkles size={40} /><p>{rewardTask.linkedReward}</p><span className="eyebrow">{rewardTask.title}</span></div><button className="button primary full" onClick={() => setRewardTask(null)}>Enjoy the moment <Check size={18} /></button></Modal>}
    {capacityOpen && <Modal title="What’s realistic today?" eyebrow="YOUR DAILY CAPACITY" onClose={() => setCapacityOpen(false)}><form onSubmit={e => { e.preventDefault(); const n = Number(capacityDraft); if (Number.isInteger(n) && n >= 15 && n <= 1440) { setCapacity(n); setCapacityOpen(false) } }}><label className="field-label" htmlFor="capacity">Available focus time, in minutes</label><input id="capacity" type="number" min={15} max={1440} step={1} required value={capacityDraft} onChange={e => setCapacityDraft(e.target.value)} /><div className="capacity-presets">{[120, 240, 360, 480].map(n => <button className="button" type="button" key={n} onClick={() => setCapacityDraft(String(n))}>{formatMinutes(n)}</button>)}</div><p className="modal-copy">Leave room for breaks, lunch, and being human.</p><button className="button primary full" type="submit">Save capacity <Check size={18} /></button></form></Modal>}
    {campfire && <Campfire onClose={() => setCampfire(false)} />}
  </>
}

