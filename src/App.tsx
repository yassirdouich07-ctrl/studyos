import { useEffect, useState, type FormEvent } from 'react'
import SectionView from './SectionView'
import { supabase } from './lib/supabase'
import type { User } from '@supabase/supabase-js'
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BookOpen, BrainCircuit, CalendarDays, Check,
  ChevronDown, ChevronRight, CircleHelp, Command, Flame, GraduationCap,
  LayoutDashboard, Library, Menu, MoreHorizontal, Plus, Search, Settings2,
  Sparkles, Target, X, Zap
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
  { label: 'Activity hub', icon: Activity },
]


type LibrarySummaryItem = { id: string; title: string; subject: string | null; semester: string | null; source_type: 'course_pdf' | 'scientific_reference' }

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
function App() {
  const [active, setActive] = useState('Overview')
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('capture') === '1') setActive('Activity hub')
  }, [])
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [tasks, setTasks] = useState<StudyTask[]>([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [libraryItems, setLibraryItems] = useState<LibrarySummaryItem[]>([])
  const [libraryLoading, setLibraryLoading] = useState(false)
  const [recentStudySeconds, setRecentStudySeconds] = useState<number | null>(null)
  const [recentStudySessions, setRecentStudySessions] = useState(0)
  const [taskError, setTaskError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const completed = tasks.filter((task) => task.is_completed).length
  const completionRate = tasks.length ? Math.round(completed / tasks.length * 100) : 0
  const coursePdfCount = libraryItems.filter(item => item.source_type === 'course_pdf').length
  const referenceCount = libraryItems.filter(item => item.source_type === 'scientific_reference').length
  const recentPdfs = libraryItems.filter(item => item.source_type === 'course_pdf').slice(0, 3)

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

  useEffect(() => {
    if (!user) { setRecentStudySeconds(null); setRecentStudySessions(0); return }
    let activeRequest = true
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    supabase.from('study_sessions').select('duration_seconds').eq('user_id', user.id).gte('started_at', since)
      .then(({ data, error }) => {
        if (!activeRequest) return
        if (!error) {
          const rows = data ?? []
          setRecentStudySeconds(rows.reduce((sum, row) => sum + row.duration_seconds, 0))
          setRecentStudySessions(rows.length)
        }
      })
    return () => { activeRequest = false }
  }, [user])

  useEffect(() => {
    if (!user) { setLibraryItems([]); return }
    let activeRequest = true
    setLibraryLoading(true)
    supabase.from('study_library_items')
      .select('id,title,subject,semester,source_type')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!activeRequest) return
        if (!error) setLibraryItems((data ?? []) as LibrarySummaryItem[])
        setLibraryLoading(false)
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
      user_id: user.id, title: title.trim(), detail: 'Personal study task', scheduled_time: 'Unscheduled', task_date: today,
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
          <div><strong>Study streak</strong><p>Available after session tracking is added.</p></div>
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
              <h1>{new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}<span className="wave">✳</span></h1>
              <p className="welcome-subtitle">A new day to learn something meaningful. Let's make it count.</p>
            </div>
            <button className="date-pill"><CalendarDays size={16} /> {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} <ChevronDown size={14} /></button>
          </section>

          {active !== "Overview" && <SectionView active={active} userId={user.id} />}

          {active === "Overview" && <>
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
            <div className="stat-card"><div className="stat-top"><span className="stat-icon teal"><BookOpen size={17} /></span><span className="stat-note">Your account</span></div><div className="stat-value">{libraryLoading ? '—' : coursePdfCount.toString().padStart(2, '0')} <small>PDFs</small></div><div className="stat-label">Course documents uploaded</div></div>
            <div className="stat-card"><div className="stat-top"><span className="stat-icon purple"><Library size={17} /></span><span className="stat-note">External sources</span></div><div className="stat-value">{libraryLoading ? '—' : referenceCount.toString().padStart(2, '0')} <small>refs</small></div><div className="stat-label">Scientific references saved</div></div>
            <div className="stat-card"><div className="stat-top"><span className="stat-icon orange"><Check size={17} /></span><span className="stat-note">Today</span></div><div className="stat-value">{tasksLoading ? '—' : tasks.length.toString().padStart(2, '0')} <small>tasks</small></div><div className="stat-label">{completed} completed · {Math.max(tasks.length - completed, 0)} remaining</div></div>
            <div className="stat-card"><div className="stat-top"><span className="stat-icon blue"><GraduationCap size={17} /></span><span className="stat-note">Study tracker</span></div><div className="stat-value">{recentStudySeconds === null ? "—" : (recentStudySeconds / 3600).toFixed(1)} <small>hrs</small></div><div className="stat-label">Recorded in last 24h · {recentStudySessions} sessions</div></div>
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
              <div className="panel-heading"><div><div className="section-overline">REAL STUDY DATA</div><h3>Study activity</h3></div></div>
              <div className="activity-empty"><div className="activity-empty-icon"><GraduationCap size={24} /></div><strong>{recentStudySeconds === null ? "Loading recorded activity…" : recentStudySessions > 0 ? recentStudySessions + " real sessions recorded" : "No sessions recorded in the last 24 hours"}</strong><p>{recentStudySeconds === null ? "Your saved study sessions will appear here." : (recentStudySeconds / 3600).toFixed(2) + " hours of focused study recorded in the last 24 hours. Only saved timer sessions are counted."}</p><button className="text-button" onClick={() => setActive('Study planner')}>Open study planner <ArrowRight size={14} /></button></div>
            </section>
          </div>

          <div className="content-grid lower-grid">
            <section className="panel continue-panel">
              <div className="panel-heading"><div><div className="section-overline">YOUR UPLOADED MATERIAL</div><h3>Continue learning</h3></div><button className="text-button" onClick={() => setActive('Knowledge library')}>Open library <ArrowRight size={14} /></button></div>
              {libraryLoading ? <p className="tasks-empty">Loading your library…</p> : recentPdfs.length === 0 ? <div className="activity-empty compact"><strong>No course PDFs yet</strong><p>Upload a lesson from Knowledge library and it will appear here. No sample courses are shown.</p><button className="text-button" onClick={() => setActive('Knowledge library')}>Add your first PDF <ArrowRight size={14} /></button></div> : recentPdfs.map(item => (
                <div className="course-card" key={item.id}><div className="course-art course-art-teal"><div className="course-art-circle" /><BookOpen size={25} /></div><div className="course-info"><span className="course-category">{item.semester || 'YOUR COURSE PDF'}</span><strong>{item.title}</strong><small>{item.subject || 'Course material'}</small></div><button className="course-play" aria-label="Open knowledge library" onClick={() => setActive('Knowledge library')}><ArrowRight size={15} /></button></div>
              ))}
            </section>
            <section className="ai-card">
              <div className="ai-card-top"><div className="ai-badge"><Sparkles size={15} /> STUDYOS INTELLIGENCE</div><span className="ai-status"><i /> IN DEVELOPMENT</span></div>
              <div className="ai-illustration"><div className="ai-ring ring-a" /><div className="ai-ring ring-b" /><div className="ai-core"><BrainCircuit size={35} /></div><span className="ai-star star-a">✦</span><span className="ai-star star-b">✧</span></div>
              <h3>Your AI tutor<br />is being built.</h3><p>The next step is connecting explanations and quizzes to your PDFs and separately verified scientific sources.</p>
              <button className="ai-button" onClick={() => setActive('AI tutor')}>View AI tutor workspace <ArrowRight size={15} /></button>
              <div className="ai-footnote"><CircleHelp size={13} /> Not active yet · no AI study answers are being generated.</div>
            </section>
          </div>

          <footer className="page-footer"><span>Made for curious minds.</span><span>STUDYOS <i>·</i> YOUR PERSONAL LEARNING OS</span></footer>
          </>}
        </div>
      </main>
    </div>
  )
}

export default App
