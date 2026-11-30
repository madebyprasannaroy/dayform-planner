import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bell, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock3, Inbox, LockKeyhole, MailOpen, Plus, Sparkles, Sun } from 'lucide-react'
import { dayKey, elapsedDays, formatMinutes, haptic, shiftedDay, useApp, type CalendarEvent, type Priority, type Task } from '../context/AppContext'
import Modal from '../components/Modal'
import ReminderToggle from '../components/ReminderToggle'

type Layer = 'all' | 'events' | 'tasks'
type EntryType = 'event' | 'task' | 'capsule'
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const asDate = (key: string) => new Date(`${key}T12:00:00`)
const fullDate = (key: string) => asDate(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const capsuleDate = (event: CalendarEvent) => event.unlockDate || event.date
const monthShift = (key: string, offset: number) => { const d = asDate(key); return dayKey(new Date(d.getFullYear(), d.getMonth() + offset, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + offset + 1, 0).getDate()), 12)) }

function NewEntryModal({ selectedDate, initialType, onClose, onCreated }: { selectedDate: string; initialType: EntryType; onClose: () => void; onCreated: (date: string) => void }) {
  const { addFutureTask, addEvent } = useApp()
  const [type, setType] = useState<EntryType>(initialType)
  const [title, setTitle] = useState('')
  const minimumInitialDate = initialType === 'capsule' ? shiftedDay(1) : dayKey()
  const [date, setDate] = useState(selectedDate < minimumInitialDate ? minimumInitialDate : selectedDate)
  const [time, setTime] = useState('09:00')
  const [message, setMessage] = useState('')
  const [priority, setPriority] = useState<Priority>('med')
  const [duration, setDuration] = useState<Task['estimatedMinutes']>(30)
  const [reminder, setReminder] = useState(false)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || (type === 'capsule' && (!message.trim() || date <= dayKey()))) return
    haptic()
    if (type === 'task') addFutureTask({ title, dueDate: date, dueTime: time || undefined, priority, estimatedMinutes: duration, reminderEnabled: reminder })
    else addEvent({ title, type, date, time: type === 'capsule' ? '00:00' : time, message, unlockDate: type === 'capsule' ? date : null, reminderEnabled: type === 'event' && reminder })
    onCreated(date)
  }
  return <Modal title={type === 'capsule' ? 'A letter to later.' : 'Give it a place in your day.'} eyebrow="A LITTLE SOMETHING AHEAD" onClose={onClose}><form className="planner-form" onSubmit={save}>
    <div className="entry-types" aria-label="Entry type">{([{ id: 'event', label: 'Important Event', icon: CalendarDays }, { id: 'task', label: 'Future Task', icon: Check }, { id: 'capsule', label: 'Time Capsule', icon: LockKeyhole }] as const).map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={type === id} className={type === id ? 'selected' : ''} onClick={() => { haptic(); setType(id); if (id === 'capsule' && date <= dayKey()) setDate(shiftedDay(1)) }}><Icon size={18} /><span>{label}</span></button>)}</div>
    <label className="field-label" htmlFor="entry-title">{type === 'capsule' ? 'A title for future you' : 'What’s coming up?'}</label><input id="entry-title" autoFocus required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} placeholder={type === 'capsule' ? 'Open when you need a little courage' : type === 'task' ? 'e.g. Plan the next little adventure' : 'e.g. Dinner with the people I love'} />
    <div className={`form-fields ${type === 'capsule' ? 'single' : ''}`}><div><label className="field-label" htmlFor="entry-date">{type === 'capsule' ? 'Unlock date' : type === 'task' ? 'Due date' : 'Date'}</label><input id="entry-date" type="date" required min={type === 'capsule' ? shiftedDay(1) : dayKey()} max="9999-12-31" value={date} onChange={e => setDate(e.target.value)} /></div>{type !== 'capsule' && <div><label className="field-label" htmlFor="entry-time">{type === 'task' && !reminder ? 'Time (optional)' : 'Time'}</label><input id="entry-time" type="time" required={type === 'event' || reminder} value={time} onChange={e => setTime(e.target.value)} /></div>}</div>
    {type === 'task' && <><fieldset className="planner-fieldset"><legend>Priority</legend><div className="form-pills">{(['high', 'med', 'low'] as const).map(p => <button key={p} type="button" className={`form-pill priority-${p} ${priority === p ? 'selected' : ''}`} aria-pressed={priority === p} onClick={() => { haptic(); setPriority(p) }}><span className="priority-dot" />{p === 'high' ? 'High' : p === 'med' ? 'Med' : 'Low'}</button>)}</div></fieldset><fieldset className="planner-fieldset"><legend>Estimated duration</legend><div className="form-pills">{([15, 30, 60, 120] as const).map(d => <button type="button" className={`form-pill ${duration === d ? 'selected' : ''}`} aria-pressed={duration === d} key={d} onClick={() => { haptic(); setDuration(d) }}>{formatMinutes(d)}</button>)}</div></fieldset></>}
    {type !== 'task' && <div className="planner-message"><label className="field-label" htmlFor="entry-message">{type === 'capsule' ? 'Your secret message' : 'A little note (optional)'}</label><textarea id="entry-message" rows={4} maxLength={2000} required={type === 'capsule'} value={message} onChange={e => setMessage(e.target.value)} placeholder={type === 'capsule' ? 'Dear future me, here’s what I hope you remember…' : 'Anything you’d like to remember.'} />{type === 'capsule' && <p className="form-hint"><LockKeyhole size={13} />Sealed in the app until your chosen day. Your JSON backup contains the message.</p>}</div>}
    {type !== 'capsule' && <ReminderToggle enabled={reminder} onChange={setReminder} />}
    <button className="button primary full" type="submit" disabled={!title.trim() || !date || (type === 'capsule' && (!message.trim() || date <= dayKey()))}>{type === 'capsule' ? <>Seal time capsule <LockKeyhole size={18} /></> : <>Save {type === 'task' ? 'task' : 'event'} <Check size={18} /></>}</button>
  </form></Modal>
}

function CapsuleCard({ event }: { event: CalendarEvent }) {
  const { openCapsule, now } = useApp()
  const reduced = useReducedMotion()
  const unlock = capsuleDate(event)
  const ready = unlock <= dayKey(new Date(now))
  const opened = !!event.openedAt
  const [celebrating, setCelebrating] = useState(false)
  return <motion.article layout className={`capsule-card ${ready || opened ? 'ready' : 'sealed'} ${opened ? 'opened' : ''}`}>
    <div className="capsule-card-top"><span className="eyebrow">{opened ? 'A MEMORY UNSEALED' : 'A NOTE TO FUTURE YOU'}</span>{opened ? <MailOpen size={18} /> : <LockKeyhole size={18} />}</div>
    <div className="capsule-seal" aria-hidden="true">{opened ? <MailOpen size={28} strokeWidth={1.4} /> : <LockKeyhole size={28} strokeWidth={1.4} />}</div><h3>{event.title}</h3>
    {!opened && <p className="capsule-countdown">{ready ? 'Your little piece of the past is here.' : `Unlocks in ${elapsedDays(dayKey(new Date(now)), unlock)} ${elapsedDays(dayKey(new Date(now)), unlock) === 1 ? 'day' : 'days'}`}</p>}
    {!opened && !ready && <span className="sealed-label"><LockKeyhole size={12} />SEALED UNTIL {asDate(unlock).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
    {!opened && ready && <motion.button className="button primary full" animate={reduced ? {} : { filter: ['brightness(1)', 'brightness(1.12)', 'brightness(1)'] }} transition={{ repeat: Infinity, duration: 3 }} onClick={() => { haptic(); setCelebrating(true); openCapsule(event.id) }}><Sparkles size={17} />Ready to Open</motion.button>}
    <AnimatePresence>{opened && <motion.div className="capsule-message" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={{ duration: reduced ? 0 : .5 }}><p>{event.message}</p><span><Check size={13} />Saved to your Journey</span></motion.div>}</AnimatePresence>
    {celebrating && !reduced && <div className="capsule-confetti" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <motion.span key={i} initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: Math.cos(i / 12 * Math.PI * 2) * 100, y: Math.sin(i / 12 * Math.PI * 2) * 85 - 20, opacity: 0, rotate: i * 70 }} transition={{ duration: 1, ease: 'easeOut' }} onAnimationComplete={() => { if (i === 11) setCelebrating(false) }} />)}</div>}
  </motion.article>
}

export default function CalendarTab() {
  const { state, moveTask, now } = useApp()
  const today = dayKey(new Date(now))
  const [selected, setSelected] = useState(today)
  const [mode, setMode] = useState<'month' | 'week'>('month')
  const [layer, setLayer] = useState<Layer>('all')
  const [adding, setAdding] = useState<EntryType | null>(null)
  const pendingFocus = useRef<string | null>(null)
  const focusSelectedDay = () => { if (!pendingFocus.current) return; const cell = document.querySelector<HTMLButtonElement>(`[data-selected-date="${selected}"] #cal-${pendingFocus.current}`); if (cell) { cell.focus(); pendingFocus.current = null } }
  useEffect(() => { const frame = requestAnimationFrame(focusSelectedDay); return () => cancelAnimationFrame(frame) }, [selected])
  const selectedDate = asDate(selected)
  const month = selectedDate.getMonth()
  const year = selectedDate.getFullYear()
  const scheduledTasks = state.tasks.filter(t => (t.status === 'future' || t.status === 'today') && t.dueDate)
  const days = useMemo(() => {
    const anchor = mode === 'month' ? new Date(year, month, 1, 12) : asDate(selected)
    const mondayOffset = (anchor.getDay() + 6) % 7
    const start = new Date(anchor); start.setDate(start.getDate() - mondayOffset)
    return Array.from({ length: mode === 'month' ? 42 : 7 }, (_, i) => shiftedDay(i, start))
  }, [selected, mode, year, month])
  const indicators = new Map<string, Set<'event' | 'task' | 'capsule'>>()
  const dot = (date: string, type: 'event' | 'task' | 'capsule') => { if (!indicators.has(date)) indicators.set(date, new Set()); indicators.get(date)!.add(type) }
  if (layer !== 'tasks') state.events.forEach(e => dot(e.type === 'capsule' ? capsuleDate(e) : e.date, e.type))
  if (layer !== 'events') scheduledTasks.forEach(t => dot(t.dueDate!, 'task'))
  const events = layer === 'tasks' ? [] : state.events.filter(e => (e.type === 'capsule' ? capsuleDate(e) : e.date) === selected)
  const tasks = layer === 'events' ? [] : scheduledTasks.filter(t => t.dueDate === selected)
  const agenda = [...events.map(event => ({ id: event.id, time: event.time, event, task: null })), ...tasks.map(task => ({ id: task.id, time: task.dueTime || '', task, event: null }))].sort((a, b) => a.time.localeCompare(b.time))
  const shelfCapsules = state.events.filter(e => e.type === 'capsule' && capsuleDate(e) !== selected).sort((a, b) => Number(!!a.openedAt) - Number(!!b.openedAt) || capsuleDate(a).localeCompare(capsuleDate(b)))
  const select = (key: string) => { haptic(); setSelected(key) }
  const navigate = (offset: number) => select(mode === 'month' ? monthShift(selected, offset) : shiftedDay(offset * 7, selectedDate))
  const keyboard = (e: KeyboardEvent<HTMLButtonElement>, key: string) => {
    const d = asDate(key), weekday = (d.getDay() + 6) % 7
    let next: string | undefined
    if (e.key === 'ArrowLeft') next = shiftedDay(-1, d)
    if (e.key === 'ArrowRight') next = shiftedDay(1, d)
    if (e.key === 'ArrowUp') next = shiftedDay(-7, d)
    if (e.key === 'ArrowDown') next = shiftedDay(7, d)
    if (e.key === 'Home') next = shiftedDay(-weekday, d)
    if (e.key === 'End') next = shiftedDay(6 - weekday, d)
    if (e.key === 'PageUp') next = monthShift(key, -1)
    if (e.key === 'PageDown') next = monthShift(key, 1)
    if (next) { e.preventDefault(); pendingFocus.current = next; select(next) }
  }
  return <section className="planner-page">
    <header className="tab-intro"><div><p className="eyebrow"><span className="accent-square" />A LITTLE PERSPECTIVE</p><h1>Good things<br /><span>ahead.</span></h1><p>A place for your plans. A little hope for your future.</p></div><span className="tab-intro-art" aria-hidden="true"><CalendarDays size={72} strokeWidth={1.2} /><span>LEAVE ROOM<br />FOR WHAT’S NEXT.</span></span></header>
    <div className="planner-toolbar"><div className="layer-filters" aria-label="Calendar layers">{([{ id: 'all', label: 'All' }, { id: 'events', label: 'Events Only' }, { id: 'tasks', label: 'Tasks Only' }] as const).map(({ id, label }) => <button key={id} aria-pressed={layer === id} className={layer === id ? 'selected' : ''} onClick={() => { haptic(); setLayer(id) }}>{label}</button>)}</div><button className="button primary add-plan" onClick={() => { haptic(); setAdding('event') }}><Plus size={18} />Add a plan</button></div>
    <div className="calendar-layout"><div className="calendar-main"><section className="calendar-panel" aria-label="Interactive calendar"><div className="calendar-navigation"><div><p className="eyebrow">YOUR LITTLE BIG PICTURE</p><h2 aria-live="polite">{selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2></div><div className="calendar-navigation-actions"><button className="icon-button" aria-label={`Previous ${mode}`} onClick={() => navigate(-1)}><ChevronLeft size={20} /></button><button className="calendar-today" onClick={() => select(today)}>Today</button><button className="icon-button" aria-label={`Next ${mode}`} onClick={() => navigate(1)}><ChevronRight size={20} /></button></div></div>
      <div className="calendar-view-row"><div className="calendar-legend"><span><i className="dot-event" />Events</span><span><i className="dot-task" />Tasks</span><span><i className="dot-capsule" />Capsules</span></div><div className="view-toggle" aria-label="Calendar view">{(['month', 'week'] as const).map(v => <button key={v} aria-pressed={mode === v} className={mode === v ? 'selected' : ''} onClick={() => { haptic(); setMode(v) }}>{v === 'month' ? 'Month' : 'Week'}</button>)}</div></div>
      <div role="grid" aria-label={`${selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} ${mode} calendar`} className="calendar-grid"><div role="row" className="calendar-week-row weekday-row">{weekdays.map(day => <span key={day} role="columnheader">{day}</span>)}</div><motion.div key={`${mode}-${mode === 'month' ? `${year}-${month}` : days[0]}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .13 }} role="rowgroup" data-selected-date={selected}>{Array.from({ length: days.length / 7 }, (_, i) => <div role="row" className="calendar-week-row" key={days[i * 7]}>{days.slice(i * 7, i * 7 + 7).map(key => { const types = [...(indicators.get(key) ?? [])]; const currentMonth = asDate(key).getMonth() === month; return <button role="gridcell" key={key} id={`cal-${key}`} aria-selected={selected === key} aria-current={key === today ? 'date' : undefined} aria-label={`${fullDate(key)}${types.length ? `, ${types.map(t => t === 'capsule' ? 'time capsule' : t).join(', ')}` : ', no plans'}`} tabIndex={key === selected ? 0 : -1} className={`calendar-day ${key === selected ? 'selected' : ''} ${key === today ? 'is-today' : ''} ${!currentMonth ? 'outside-month' : ''}`} onClick={() => select(key)} onKeyDown={e => keyboard(e, key)}><span>{asDate(key).getDate()}</span><span className="day-dots" aria-hidden="true">{types.map(type => <i key={type} className={`dot-${type}`} />)}</span></button> })}</div>)}</motion.div></div><p className="calendar-footnote"><Sun size={13} />A full calendar isn’t the goal. A good day is.</p>
    </section><section className="capsule-shelf"><div className="section-heading"><div><p className="eyebrow">SOMETHING TO LOOK FORWARD TO</p><h2>Letters to later<span className="heading-period">.</span></h2></div><button className="text-button" onClick={() => { haptic(); setAdding('capsule') }}><Plus size={16} />Seal a note</button></div>{layer === 'tasks' ? <p className="shelf-empty">Capsules are hidden by the Tasks Only filter.</p> : shelfCapsules.length ? <div className="capsule-shelf-grid">{shelfCapsules.map(event => <CapsuleCard event={event} key={event.id} />)}</div> : <div className="shelf-empty"><MailOpen size={24} /><p>{events.some(e => e.type === 'capsule') ? 'Your selected day has a letter waiting in the agenda.' : 'Write a small note. Give your future self something to open.'}</p></div>}</section></div>
    <aside className="agenda-panel"><header className="agenda-header"><p className="eyebrow">{selected === today ? 'YOUR DAY, AT A GLANCE' : 'A DAY WITH A LITTLE INTENTION'}</p><div><h2>{selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}<span>{selectedDate.toLocaleDateString('en-US', { weekday: 'long' })}</span></h2><span className="count-label">{agenda.length} {agenda.length === 1 ? 'PLAN' : 'PLANS'}</span></div></header><AnimatePresence mode="wait" initial={false}><motion.div key={`${selected}-${layer}`} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .15 }} className="agenda-list">{agenda.map(item => item.event?.type === 'capsule' ? <CapsuleCard key={item.id} event={item.event} /> : item.event ? <article className={`agenda-entry event-entry ${item.event.completedAt ? 'completed-event' : ''}`} key={item.id}><div className="agenda-entry-meta"><span><i className="dot-event" />IMPORTANT EVENT</span><span>{item.event.time}{item.event.reminderEnabled && <Bell size={12} aria-label="Reminder enabled" />}</span></div><h3>{item.event.title}</h3>{item.event.message && <p>{item.event.message}</p>}{item.event.completedAt && <span className="in-today"><Check size={14} />Completed</span>}</article> : item.task ? <article className="agenda-entry" key={item.id}><div className="agenda-entry-meta"><span><i className="dot-task" />{item.task.status === 'today' ? 'TODAY’S TASK' : 'FUTURE TASK'}</span><span>{item.task.dueTime || 'ANYTIME'}{item.task.reminderEnabled && <Bell size={12} aria-label="Reminder enabled" />}</span></div><h3>{item.task.title}</h3><div className="agenda-task-details"><span className={`priority-${item.task.priority}`}><i className="priority-dot" />{item.task.priority === 'med' ? 'Med' : item.task.priority === 'high' ? 'High' : 'Low'}</span><span><Clock3 size={13} />{formatMinutes(item.task.estimatedMinutes)}</span></div>{item.task.status === 'future' ? <button className="button full" onClick={() => { haptic(); moveTask(item.task!.id, 'today') }}><Sun size={15} />Move to Today</button> : <span className="in-today"><Check size={14} />Already in Today</span>}</article> : null)}{!agenda.length && <div className="agenda-empty"><Inbox size={34} strokeWidth={1.2} /><h3>A little breathing room.</h3><p>{layer === 'all' ? 'No plans for this day yet. Leave it open, or add something that matters.' : `No ${layer} on this day. Try another layer or add a plan.`}</p><button className="button full" onClick={() => { haptic(); setAdding(layer === 'tasks' ? 'task' : 'event') }}><CalendarPlus size={17} />Add to this day</button></div>}</motion.div></AnimatePresence><footer className="agenda-footer"><Bell size={14} /><p>Reminders check while Dayform is open, and when you return.</p></footer></aside></div>
    {adding && <NewEntryModal selectedDate={selected} initialType={adding} onClose={() => setAdding(null)} onCreated={date => { setSelected(date); setLayer('all'); setAdding(null) }} />}
  </section>
}
