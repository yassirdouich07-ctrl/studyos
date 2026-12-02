import { useEffect, useState, type FormEvent } from 'react'
import SectionView from './SectionView'
import { supabase } from './lib/supabase'
import type { User } from '@supabase/supabase-js'
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BookOpen,
  BrainCircuit, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp,
  Clock3, Command, Flame, GraduationCap, LayoutDashboard, Library,
  Menu, MoreHorizontal, Play, Plus, Search, Settings2, Sparkles, Target,
  X, Zap
} from 'lucide-react'

type NavItem = { label: string; icon: typeof LayoutDashboard }

const mainNav: NavItem[] = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'My courses', icon: BookOpen },
  { label: 'Study planner', icon: CalendarDays },
  { label: 'AI tutor', icon: BrainCircuit },
]
const progressNav: NavItem[] = [
  { label: 'Revision center', icon: Target },
  { label: 'My skills', icon: Zap },
  { label: 'Knowledge library', icon: Library },
  { label: 'Performance', icon: Activity },
]


type StudyTask = {
  id: string
  user_id: string
  title: string
  detail: string
  scheduled_time: string
  is_completed: boolean
}

function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { display_name: displayName.trim() }, emailRedirectTo: window.location.origin },
        })
        if (signUpError) throw signUpError
        if (data.user && displayName.trim()) {
          await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('id', data.user.id)
        }
        if (!data.session) setMessage('Account created. Check your email to confirm your account, then sign in.')
        else setMessage('Your account is ready. Welcome to StudyOS!')
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (signInError) throw signInError
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand"><span className="auth-brand-mark"><Command size={21} /></span><strong>study<span>OS</span></strong></div>
        <div className="eyebrow"><span className="eyebrow-dot" /> YOUR PERSONAL LEARNING SPACE</div>
        <h1>{mode === 'signin' ? 'Welcome back.' : 'Create your workspace.'}</h1>
        <p className="auth-subtitle">{mode === 'signin' ? 'Sign in to continue your learning journey.' : 'Your study tasks and progress, all in one place.'}</p>
        {mode === 'signup' && <label className="auth-label">Your name<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="e.g. Yassir" autoComplete="name" /></label>}
        <label className="auth-label">Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
        <label className="auth-label">Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={6} required /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-message" role="status">{message}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'} <ArrowRight size={16} /></button>
        <p className="auth-switch">{mode === 'signin' ? 'New to StudyOS?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage('') }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
        <p className="auth-privacy">Your tasks are private and only visible to your account.</p>
      </form>
    </main>
  )
}
const days = [
  { day: 'Mon', date: '24', hours: 2.5 },
  { day: 'Tue', date: '25', hours: 3.5 },
  { day: 'Wed', date: '26', hours: 1.5 },
  { day: 'Thu', date: '27', hours: 4 },
  { day: 'Fri', date: '28', hours: 2.8 },
  { day: 'Sat', date: '29', hours: 1.2 },
  { day: 'Sun', date: '30', hours: 0.6 },
]

function App() {
  const [active, setActive] = useState('Overview')
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [tasks, setTasks] = useState<StudyTask[]>([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [taskError, setTaskError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const completed = tasks.filter((task) => task.is_completed).length
  const completionRate = tasks.length ? Math.round(completed / tasks.length * 100) : 0

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) { setUser(data.session?.user ?? null); setAuthLoading(false) }
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setAuthLoading(false)
    })
    return () => { mounted = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!user) { setTasks([]); return }
    let activeRequest = true
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' })
    setTasksLoading(true)
    setTaskError('')
    supabase.from('study_tasks').select('id,user_id,title,detail,scheduled_time,is_completed').eq('task_date', today).order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!activeRequest) return
        if (error) setTaskError(error.message)
        else setTasks((data ?? []) as StudyTask[])
        setTasksLoading(false)
      })
    return () => { activeRequest = false }
  }, [user])

  const toggleTask = async (task: StudyTask) => {
    setTaskError('')
    const nextValue = !task.is_completed
    const { error } = await supabase.from('study_tasks').update({ is_completed: nextValue }).eq('id', task.id)
    if (error) { setTaskError(error.message); return }
    setTasks(current => current.map(item => item.id === task.id ? { ...item, is_completed: nextValue } : item))
  }

  const addTask = async () => {
    const title = window.prompt('What would you like to study today?')
    if (!title?.trim() || !user) return
    setTaskError('')
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' })
    const { data, error } = await supabase.from('study_tasks').insert({
      user_id: user.id, title: title.trim(), detail: 'Personal study · 25 min', scheduled_time: 'Later', task_date: today,
    }).select('id,user_id,title,detail,scheduled_time,is_completed').single()
    if (error) { setTaskError(error.message); return }
    setTasks(current => [...current, data as StudyTask])
  }

  if (authLoading) return <main className="auth-screen"><div className="auth-loading">Preparing your learning space…</div></main>
  if (!user) return <AuthScreen />

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Command size={19} strokeWidth={2.5} /></div>
          <span>study<span className="brand-light">OS</span></span>
          <button className="mobile-close icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>

        <div className="workspace-switch">
          <div className="workspace-avatar">S</div>
          <div className="workspace-copy"><strong>My workspace</strong><span>Personal learning</span></div>
          <ChevronDown size={15} className="muted-icon" />
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="nav-list">
          {mainNav.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? 'active' : ''}`} onClick={() => { setActive(label); setMenuOpen(false) }}>
              <Icon size={18} /><span>{label}</span>{label === 'AI tutor' && <span className="nav-new">AI</span>}
            </button>
          ))}
        </nav>

        <div className="nav-label progress-label">YOUR PROGRESS</div>
        <nav className="nav-list">
          {progressNav.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${active === label ? 'active' : ''}`} onClick={() => { setActive(label); setMenuOpen(false) }}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="streak-card">
          <div className="streak-icon"><Flame size={17} /></div>
          <div><strong>Keep your streak alive</strong><p>You're building a great habit.</p></div>
          <ArrowUpRight size={15} className="streak-arrow" />
        </div>
        <button className="nav-item settings-item" onClick={() => setActive('Settings')}><Settings2 size={18} /><span>Settings</span></button>
        <div className="profile-mini">
          <div className="profile-avatar">YD</div>
          <div className="profile-copy"><strong>{user.email?.split('@')[0] || 'My profile'}</strong><span>Personal account</span></div>
          <button className="profile-signout" onClick={() => supabase.auth.signOut()} title="Sign out" aria-label="Sign out"><MoreHorizontal size={19} /></button>
        </div>
      </aside>

      {menuOpen && <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
            <div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>{active}</strong></div>
          </div>
          <div className="topbar-actions">
            <button className="search-trigger"><Search size={16} /><span>Search anything...</span><kbd>⌘ K</kbd></button>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <button className="top-avatar top-avatar-button" onClick={() => supabase.auth.signOut()} title="Sign out">{(user.email?.[0] || 'S').toUpperCase()}</button>
          </div>
        </header>

        <div className={`page-content ${active !== "Overview" ? "section-mode" : ""}`}>
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> YOUR LEARNING SPACE</div>
              <h1>Good morning<span className="wave">✳</span></h1>
              <p className="welcome-subtitle">A new day to learn something meaningful. Let's make it count.</p>
            </div>
            <button className="date-pill"><CalendarDays size={16} /> {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} <ChevronDown size={14} /></button>
          </section>

          {active !== "Overview" && <SectionView active={active} userId={user.id} />}

          <section className="hero-card">
            <div className="hero-content">
              <div className="hero-kicker"><Sparkles size={14} /> YOUR DAILY MOMENTUM</div>
              <h2>Small steps.<br /><span>Remarkable progress.</span></h2>
              <p>Consistency is your superpower. Keep showing up, and let every focused session move you forward.</p>
              <button className="hero-button" onClick={() => setActive('Study planner')}>Plan my study day <ArrowRight size={16} /></button>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="orbit orbit-one" /><div className="orbit orbit-two" />
              <div className="hero-glow" />
              <div className="hero-symbol"><GraduationCap size={76} strokeWidth={1.15} /></div>
              <div className="floating-chip chip-one"><span className="chip-icon"><Check size={13} /></span> Focus mode</div>
              <div className="floating-chip chip-two"><Flame size={15} /> One day at a time</div>
              <div className="spark spark-one">✦</div><div className="spark spark-two">✧</div>
            </div>
            <div className="hero-index">01 <span>/ 04</span></div>
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon teal"><Clock3 size={17} /></span><span className="stat-trend positive"><ArrowUpRight size={13} /> 12%</span></div>
              <div className="stat-value">18.5 <small>hrs</small></div>
              <div className="stat-label">Study time this week</div>
              <div className="mini-bars">{[24, 42, 33, 66, 49, 82, 57, 72, 44, 91, 65, 78].map((h, i) => <i key={i} style={{ height: h + '%' }} />)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon purple"><BookOpen size={17} /></span><span className="stat-note">This month</span></div>
              <div className="stat-value">06 <small>courses</small></div>
              <div className="stat-label">Learning in progress</div>
              <div className="stat-bottom-line"><span style={{ width: '68%' }} /></div>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon orange"><Flame size={17} /></span><span className="stat-trend positive"><ArrowUpRight size={13} /> +2 days</span></div>
              <div className="stat-value">07 <small>days</small></div>
              <div className="stat-label">Current learning streak</div>
              <div className="streak-dots">{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < 6 ? 'filled' : ''} />)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon blue"><Target size={17} /></span><span className="stat-note">Weekly goal</span></div>
              <div className="stat-value">74<small>%</small></div>
              <div className="stat-label">Goal completion</div>
              <div className="goal-track"><span /></div>
            </div>
          </section>

          <div className="content-grid">
            <section className="panel tasks-panel">
              <div className="panel-heading">
                <div><div className="section-overline">STAY ON TRACK</div><h3>Today's focus</h3></div>
                <button className="text-button" onClick={() => setActive('Study planner')}>View planner <ArrowRight size={14} /></button>
              </div>
              <div className="task-progress-row"><span>{tasksLoading ? 'Loading your tasks…' : `${completed} of ${tasks.length} tasks completed`}</span><span>{completionRate}%</span></div>
              <div className="task-progress"><span style={{ width: completionRate + '%' }} /></div>
              {taskError && <p className="task-error" role="alert">{taskError}</p>}
              <div className="task-list">
                {tasks.map((task) => (
                  <button key={task.id} className={'task-row ' + (task.is_completed ? 'task-done' : '')} onClick={() => toggleTask(task)} disabled={tasksLoading}>
                    <span className={'task-check ' + (task.is_completed ? 'checked' : '')}>{task.is_completed && <Check size={13} />}</span>
                    <span className="task-copy"><strong>{task.title}</strong><small>{task.detail}</small></span>
                    <span className="task-time">{task.scheduled_time}</span>
                    <ChevronRight size={15} className="task-chevron" />
                  </button>
                ))}
                {!tasksLoading && tasks.length === 0 && <p className="tasks-empty">No study tasks yet. Add your first task and make today count.</p>}
              </div>
              <button className="add-task" onClick={addTask}><Plus size={15} /> Add a task</button>
            </section>

            <section className="panel week-panel">
              <div className="panel-heading">
                <div><div className="section-overline">YOUR CONSISTENCY</div><h3>Weekly activity</h3></div>
                <button className="select-period">This week <ChevronDown size={13} /></button>
              </div>
              <div className="week-total"><strong>18.5h</strong><span className="positive"><ArrowUpRight size={13} /> 12%</span><small>vs. last week</small></div>
              <div className="weekly-chart">
                {days.map((day) => <div className="chart-column" key={day.day}>
                  <div className="chart-bar-wrap"><div className={`chart-bar ${day.day === 'Thu' ? 'bar-highlight' : ''}`} style={{ height: (day.hours / 4.5 * 100) + '%' }}><span>{day.hours}h</span></div></div>
                  <span className="chart-day">{day.day}</span>
                </div>)}
              </div>
              <div className="chart-footnote"><span><i /> Daily study hours</span><span>Goal: 3h / day</span></div>
            </section>
          </div>

          <div className="content-grid lower-grid">
            <section className="panel continue-panel">
              <div className="panel-heading">
                <div><div className="section-overline">PICK UP WHERE YOU LEFT OFF</div><h3>Continue learning</h3></div>
                <button className="icon-button subtle-icon" aria-label="More courses"><MoreHorizontal size={19} /></button>
              </div>
              <div className="course-card">
                <div className="course-art course-art-teal"><div className="course-art-circle" /><Activity size={31} /></div>
                <div className="course-info"><span className="course-category">HEALTH SCIENCES</span><strong>Human physiology</strong><small>Chapter 04 · Cardiovascular system</small><div className="course-progress"><span style={{ width: '62%' }} /></div><small className="course-progress-label">62% completed</small></div>
                <button className="course-play" aria-label="Continue course" onClick={() => setActive('My courses')}><Play size={16} fill="currentColor" /></button>
              </div>
              <div className="course-card">
                <div className="course-art course-art-purple"><div className="course-art-circle" /><BrainCircuit size={31} /></div>
                <div className="course-info"><span className="course-category purple-text">PHARMACOLOGY</span><strong>General pharmacology</strong><small>Chapter 02 · Drug absorption</small><div className="course-progress"><span className="purple-progress" style={{ width: '34%' }} /></div><small className="course-progress-label">34% completed</small></div>
                <button className="course-play" aria-label="Continue course" onClick={() => setActive('My courses')}><Play size={16} fill="currentColor" /></button>
              </div>
            </section>

            <section className="ai-card">
              <div className="ai-card-top"><div className="ai-badge"><Sparkles size={15} /> STUDYOS INTELLIGENCE</div><span className="ai-status"><i /> READY TO HELP</span></div>
              <div className="ai-illustration"><div className="ai-ring ring-a" /><div className="ai-ring ring-b" /><div className="ai-core"><BrainCircuit size={35} /></div><span className="ai-star star-a">✦</span><span className="ai-star star-b">✧</span></div>
              <h3>A little help goes<br />a long way.</h3>
              <p>Ask questions, simplify complex topics, or build a study plan with your personal AI tutor.</p>
              <button className="ai-button" onClick={() => setActive('AI tutor')}>Meet your AI tutor <ArrowRight size={15} /></button>
              <div className="ai-footnote"><CircleHelp size={13} /> Your learning companion, whenever you need it.</div>
            </section>
          </div>

          <footer className="page-footer"><span>Made for curious minds.</span><span>STUDYOS <i>·</i> YOUR PERSONAL LEARNING OS</span></footer>
        </div>
      </main>
    </div>
  )
}

export default App
