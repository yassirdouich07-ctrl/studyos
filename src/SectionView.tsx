import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Activity, BookOpen, BrainCircuit, CalendarDays, Clock3, Library, Plus, Sparkles, Target, Trash2, Zap, Play, Square, Timer, RefreshCw, RotateCcw, Eye, CheckCircle2 } from 'lucide-react'
import { supabase } from './lib/supabase'
import LibraryView from './LibraryView'
import ActivityHub from './ActivityHub'

type Props = { active: string; userId: string }
type Course = { id: string; title: string; subject: string | null; semester: string | null; color: string; created_at: string }
type Session = { id: string; course_title: string | null; started_at: string; ended_at: string; duration_seconds: number; notes: string | null }
const copy: Record<string, [string, string, string]> = {
 'My courses':['YOUR LEARNING','My courses','Create and organize your real study subjects.'],
 'Study planner':['PLAN WITH INTENTION','Study planner','Plan focused sessions and record the time you actually study.'],
 'AI tutor':['YOUR LEARNING COMPANION','AI tutor','A source-grounded tutor will explain your own lessons and clearly separate external evidence.'],
 'Revision center':['REMEMBER MORE','Revision center','Practice active recall with questions and flashcards from your lessons.'],
 'My skills':['GROW EVERY DAY','My skills','Track the knowledge and practical skills you want to strengthen.'],
 'Knowledge library':['YOUR KNOWLEDGE BASE','Knowledge library','Keep your trusted learning resources in one organized place.'],
 'Performance':['SEE YOUR PROGRESS','Performance','Review study sessions actually recorded by your account.'],
 'Activity hub':['LEARNING ACTIVITY','Activity hub','Bring the useful parts of your AI and research work into one private learning timeline.'],
 'Settings':['YOUR WORKSPACE','Settings','Personalize your StudyOS workspace and account preferences.'],
}
function Courses({userId}:{userId:string}) {
 const [items,setItems]=useState<Course[]>([]),[loading,setLoading]=useState(true),[title,setTitle]=useState(''),[subject,setSubject]=useState(''),[semester,setSemester]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const load=useCallback(async()=>{setLoading(true);const {data,error}=await supabase.from('study_courses').select('id,title,subject,semester,color,created_at').eq('user_id',userId).order('created_at',{ascending:false});if(error)setError(error.message);else setItems((data??[]) as Course[]);setLoading(false)},[userId])
 useEffect(()=>{void load()},[load])
 const add=async(e:FormEvent)=>{e.preventDefault();if(!title.trim())return;setBusy(true);setError('');const {data,error}=await supabase.from('study_courses').insert({user_id:userId,title:title.trim(),subject:subject.trim()||null,semester:semester.trim()||null}).select().single();if(error)setError(error.message);else{setItems(v=>[data as Course,...v]);setTitle('');setSubject('');setSemester('')}setBusy(false)}
 const remove=async(id:string)=>{if(!confirm('Delete this course? Recorded study sessions will remain in your history.'))return;const {error}=await supabase.from('study_courses').delete().eq('id',id);if(error)setError(error.message);else setItems(v=>v.filter(x=>x.id!==id))}
 return <div className="real-section-stack"><form className="real-form" onSubmit={add}><h3>Add a course</h3><div className="real-form-grid"><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course name (e.g. Pharmacologie)" required maxLength={120}/><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Subject / module"/><input value={semester} onChange={e=>setSemester(e.target.value)} placeholder="Semester (e.g. S2)"/></div><button className="library-primary-button" disabled={busy}><Plus size={15}/>{busy?'Saving…':'Add course'}</button></form>{error&&<p className="library-error">{error}</p>}{loading?<p className="real-muted">Loading your courses…</p>:items.length===0?<div className="library-empty"><BookOpen size={25}/><strong>No courses yet</strong><p>Add your real modules above. StudyOS will not invent subjects or progress.</p></div>:<div className="real-course-grid">{items.map(x=><article className="real-course-card" key={x.id}><div className="real-course-icon"><BookOpen size={21}/></div><div><strong>{x.title}</strong><p>{[x.subject,x.semester].filter(Boolean).join(' · ')||'Personal course'}</p></div><button className="real-icon-button" onClick={()=>void remove(x.id)} aria-label="Delete course"><Trash2 size={15}/></button></article>)}</div>}</div>
}
function Planner({userId}:{userId:string}) {
 const [courses,setCourses]=useState<Course[]>([]),[courseId,setCourseId]=useState(''),[seconds,setSeconds]=useState(0),[running,setRunning]=useState(false),[started,setStarted]=useState<number|null>(null),[sessions,setSessions]=useState<Session[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{let alive=true;Promise.all([supabase.from('study_courses').select('id,title,subject,semester,color,created_at').eq('user_id',userId).order('title'),supabase.from('study_sessions').select('id,course_title,started_at,ended_at,duration_seconds,notes').eq('user_id',userId).gte('started_at',new Date(new Date().setHours(0,0,0,0)).toISOString()).order('started_at',{ascending:false})]).then(([c,s])=>{if(!alive)return;if(c.data)setCourses(c.data as Course[]);if(s.data)setSessions(s.data as Session[]);if(c.error)setError(c.error.message);if(s.error)setError(s.error.message);setLoading(false)});return()=>{alive=false}},[userId])
 useEffect(()=>{if(!running)return;const id=window.setInterval(()=>setSeconds(Math.floor((Date.now()-(started??Date.now()))/1000)),1000);return()=>window.clearInterval(id)},[running,started])
 const begin=()=>{setSeconds(0);setStarted(Date.now());setRunning(true);setError('')}
 const finish=async()=>{if(!started)return;const ended=Date.now(),duration=Math.floor((ended-started)/1000);setRunning(false);setBusy(true);if(duration<30){setError('Study sessions shorter than 30 seconds are not saved.');setBusy(false);setSeconds(0);return}const course=courses.find(c=>c.id===courseId);const {data,error}=await supabase.from('study_sessions').insert({user_id:userId,course_id:course?.id??null,course_title:course?.title??'Independent study',started_at:new Date(started).toISOString(),ended_at:new Date(ended).toISOString(),duration_seconds:duration}).select().single();if(error)setError(error.message);else setSessions(v=>[data as Session,...v]);setStarted(null);setSeconds(0);setBusy(false)}
 const fmt=(n:number)=>[Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
 const todaySeconds=sessions.reduce((sum,s)=>sum+s.duration_seconds,0)
 return <div className="real-section-stack"><div className="timer-panel"><div className="section-overline">FOCUS SESSION</div><div className="timer-display">{fmt(seconds)}</div><p>{running?'Your study session is running. Stay focused.':'Start the timer when you begin studying. Only recorded sessions count.'}</p><select value={courseId} onChange={e=>setCourseId(e.target.value)} disabled={running}><option value="">Independent study / no course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select><div className="timer-actions">{!running?<button className="library-primary-button" onClick={begin}><Play size={15}/>Start studying</button>:<button className="library-primary-button timer-stop" onClick={()=>void finish()} disabled={busy}><Square size={14}/>{busy?'Saving…':'Finish & save session'}</button>}</div>{error&&<p className="library-error">{error}</p>}</div><div className="real-summary-row"><div><span>TODAY'S RECORDED TIME</span><strong>{(todaySeconds/3600).toFixed(1)} h</strong></div><div><span>SESSIONS SAVED</span><strong>{sessions.length}</strong></div></div><div className="real-list-heading"><h3>Today's sessions</h3><button className="text-button" onClick={()=>window.location.reload()}><RefreshCw size={13}/> Refresh</button></div>{loading?<p className="real-muted">Loading sessions…</p>:sessions.length===0?<div className="library-empty"><Timer size={24}/><strong>No sessions recorded today</strong><p>Your study time will appear here after you finish a real timer session.</p></div>:<div className="library-item-list">{sessions.map(s=><article className="library-item" key={s.id}><div className="library-item-icon pdf"><Clock3 size={19}/></div><div className="library-item-copy"><strong>{s.course_title||'Independent study'}</strong><p>{new Date(s.started_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})} · {new Date(s.ended_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</p></div><strong>{Math.floor(s.duration_seconds/60)} min</strong></article>)}</div>}</div>
}
function Performance({userId}:{userId:string}) {
 const [sessions,setSessions]=useState<Session[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('')
 useEffect(()=>{supabase.from('study_sessions').select('id,course_title,started_at,ended_at,duration_seconds,notes').eq('user_id',userId).order('started_at',{ascending:false}).limit(100).then(({data,error})=>{if(error)setError(error.message);else setSessions((data??[]) as Session[]);setLoading(false)})},[userId])
 const total=sessions.reduce((n,s)=>n+s.duration_seconds,0)
 return <div className="real-section-stack"><div className="real-summary-row"><div><span>RECORDED STUDY TIME</span><strong>{(total/3600).toFixed(1)} h</strong></div><div><span>SESSIONS</span><strong>{sessions.length}</strong></div></div>{error&&<p className="library-error">{error}</p>}{loading?<p className="real-muted">Loading performance…</p>:sessions.length===0?<div className="library-empty"><Activity size={24}/><strong>Your performance history starts with your first session</strong><p>Use the Study planner timer to record real study time.</p></div>:<div className="library-item-list">{sessions.map(s=><article className="library-item" key={s.id}><div className="library-item-icon reference"><Activity size={19}/></div><div className="library-item-copy"><strong>{s.course_title||'Independent study'}</strong><p>{new Date(s.started_at).toLocaleString()}</p></div><strong>{Math.round(s.duration_seconds/60)} min</strong></article>)}</div>}</div>
}

type Flashcard = { id:string; course_id:string|null; course_title:string|null; front:string; back:string; repetitions:number; interval_days:number; next_review_at:string }
function RevisionCenter({userId}:{userId:string}) {
 const [cards,setCards]=useState<Flashcard[]>([]);
 const [courses,setCourses]=useState<Course[]>([]);
 const [front,setFront]=useState('');
 const [back,setBack]=useState('');
 const [courseId,setCourseId]=useState('');
 const [showAnswer,setShowAnswer]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);
  const [f,c]=await Promise.all([
   supabase.from('study_flashcards').select('id,course_id,course_title,front,back,repetitions,interval_days,next_review_at').eq('user_id',userId).order('next_review_at'),
   supabase.from('study_courses').select('id,title,subject,semester,color,created_at').eq('user_id',userId).order('title')
  ]);
  if(f.error)setError(f.error.message);else setCards((f.data??[]) as Flashcard[]);
  if(c.data)setCourses(c.data as Course[]);
  setLoading(false);
 },[userId]);
 useEffect(()=>{void load()},[load]);
 const due=cards.filter(card=>new Date(card.next_review_at).getTime()<=Date.now());
 const current=due[0];
 const add=async(e:FormEvent)=>{
  e.preventDefault();if(!front.trim()||!back.trim())return;
  setBusy(true);setError('');setNotice('');
  const course=courses.find(item=>item.id===courseId);
  const {error}=await supabase.from('study_flashcards').insert({user_id:userId,course_id:course?.id??null,course_title:course?.title??null,front:front.trim(),back:back.trim()});
  if(error)setError(error.message);else{setFront('');setBack('');setNotice('Flashcard saved. It is now in your review queue.');await load()}
  setBusy(false);
 };
 const rate=async(level:'again'|'hard'|'good'|'easy')=>{
  if(!current)return;setBusy(true);
  const days=level==='again'?1:level==='hard'?2:level==='good'?4:7;
  const {error}=await supabase.from('study_flashcards').update({repetitions:current.repetitions+1,interval_days:days,next_review_at:new Date(Date.now()+days*86400000).toISOString(),last_reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',current.id);
  if(error)setError(error.message);else{setShowAnswer(false);await load()}
  setBusy(false);
 };
 const remove=async(id:string)=>{
  if(!window.confirm('Delete this flashcard?'))return;
  const {error}=await supabase.from('study_flashcards').delete().eq('id',id);
  if(error)setError(error.message);else setCards(value=>value.filter(card=>card.id!==id));
 };
 return <div className="real-section-stack">
  <form className="real-form" onSubmit={add}>
   <h3>Create a flashcard</h3>
   <select value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">No course selected</option>{courses.map(course=><option key={course.id} value={course.id}>{course.title}</option>)}</select>
   <textarea value={front} onChange={e=>setFront(e.target.value)} placeholder="Question / concept to remember" required maxLength={2000} rows={3}/>
   <textarea value={back} onChange={e=>setBack(e.target.value)} placeholder="Answer / explanation" required maxLength={4000} rows={4}/>
   <button className="library-primary-button" disabled={busy}><Plus size={15}/>{busy?'Saving…':'Save flashcard'}</button>
  </form>
  {error&&<p className="library-error">{error}</p>}{notice&&<p className="library-notice">{notice}</p>}
  <div className="real-summary-row"><div><span>TOTAL FLASHCARDS</span><strong>{cards.length}</strong></div><div><span>DUE FOR REVIEW</span><strong>{due.length}</strong></div></div>
  <div className="revision-review-panel">
   <div className="real-list-heading"><h3>Active recall session</h3><span className="real-muted">{due.length} due</span></div>
   {loading?<p className="real-muted">Loading your cards…</p>:!current?<div className="library-empty"><CheckCircle2 size={25}/><strong>You're up to date</strong><p>No flashcards are due right now. Add a card or return when your next review is scheduled.</p></div>:<>
    <div className="revision-card"><span className="section-overline">{current.course_title||'GENERAL REVIEW'}</span><h3>{current.front}</h3>{showAnswer?<div className="revision-answer"><span>ANSWER</span><p>{current.back}</p></div>:<button className="library-primary-button" onClick={()=>setShowAnswer(true)}><Eye size={15}/>Reveal answer</button>}</div>
    {showAnswer&&<div className="revision-ratings"><p>How well did you remember?</p><div><button disabled={busy} onClick={()=>void rate('again')}>Again · 1d</button><button disabled={busy} onClick={()=>void rate('hard')}>Hard · 2d</button><button disabled={busy} onClick={()=>void rate('good')}>Good · 4d</button><button disabled={busy} onClick={()=>void rate('easy')}>Easy · 7d</button></div></div>}
   </>}
  </div>
  <div className="real-list-heading"><h3>All flashcards</h3><button className="text-button" onClick={()=>void load()}><RotateCcw size={13}/> Refresh</button></div>
  {cards.length>0&&<div className="library-item-list">{cards.map(card=><article className="library-item" key={card.id}><div className="library-item-icon reference"><BookOpen size={18}/></div><div className="library-item-copy"><strong>{card.front}</strong><p>{card.course_title||'General'} · {new Date(card.next_review_at).toLocaleDateString()}</p></div><button className="real-icon-button" onClick={()=>void remove(card.id)} aria-label="Delete flashcard"><Trash2 size={15}/></button></article>)}</div>}
 </div>;
}


type StudyNote = {id:string;course_id:string|null;course_title:string|null;title:string;content:string;updated_at:string}
function NotesPanel({userId}:{userId:string}) {
 const [notes,setNotes]=useState<StudyNote[]>([]);
 const [courses,setCourses]=useState<Course[]>([]);
 const [title,setTitle]=useState('');
 const [content,setContent]=useState('');
 const [courseId,setCourseId]=useState('');
 const [editing,setEditing]=useState<string|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);
  const [n,c]=await Promise.all([
   supabase.from('study_notes').select('id,course_id,course_title,title,content,updated_at').eq('user_id',userId).order('updated_at',{ascending:false}),
   supabase.from('study_courses').select('id,title,subject,semester,color,created_at').eq('user_id',userId).order('title')
  ]);
  if(n.error)setError(n.error.message);else setNotes((n.data??[]) as StudyNote[]);
  if(c.data)setCourses(c.data as Course[]);
  setLoading(false);
 },[userId]);
 useEffect(()=>{void load()},[load]);
 const reset=()=>{setTitle('');setContent('');setCourseId('');setEditing(null)};
 const save=async(e:FormEvent)=>{
  e.preventDefault();if(!title.trim())return;setBusy(true);setError('');
  const course=courses.find(item=>item.id===courseId);
  const payload={title:title.trim(),content,course_id:course?.id??null,course_title:course?.title??null,updated_at:new Date().toISOString()};
  const result=editing
   ? await supabase.from('study_notes').update(payload).eq('id',editing).eq('user_id',userId)
   : await supabase.from('study_notes').insert({...payload,user_id:userId});
  if(result.error)setError(result.error.message);else{reset();await load()}
  setBusy(false);
 };
 const edit=(note:StudyNote)=>{setEditing(note.id);setTitle(note.title);setContent(note.content);setCourseId(note.course_id??'');window.scrollTo({top:0,behavior:'smooth'})};
 const remove=async(id:string)=>{if(!window.confirm('Delete this note?'))return;const {error}=await supabase.from('study_notes').delete().eq('id',id);if(error)setError(error.message);else setNotes(value=>value.filter(note=>note.id!==id))};
 return <div className="notes-panel">
  <form className="real-form" onSubmit={save}><h3>{editing?'Edit study note':'Quick study notes'}</h3>
   <select value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">No course selected</option>{courses.map(course=><option key={course.id} value={course.id}>{course.title}</option>)}</select>
   <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Note title (e.g. Pharmacocinétique)" required maxLength={180}/>
   <textarea value={content} onChange={e=>setContent(e.target.value)} placeholder="Write your explanation, definitions, examples or questions…" rows={5}/>
   <div className="notes-actions"><button className="library-primary-button" disabled={busy}><Plus size={15}/>{busy?'Saving…':editing?'Update note':'Save note'}</button>{editing&&<button type="button" className="text-button" onClick={reset}>Cancel</button>}</div>
  </form>
  {error&&<p className="library-error">{error}</p>}
  <div className="real-list-heading"><h3>Your notes</h3><span className="real-muted">{notes.length} saved</span></div>
  {loading?<p className="real-muted">Loading notes…</p>:notes.length===0?<div className="library-empty"><BookOpen size={24}/><strong>No notes saved yet</strong><p>Keep your own explanations and summaries here, linked to the relevant course.</p></div>:<div className="notes-grid">{notes.map(note=><article className="note-card" key={note.id}><div className="note-card-meta">{note.course_title||'GENERAL NOTE'} · {new Date(note.updated_at).toLocaleDateString()}</div><h4>{note.title}</h4><p>{note.content||'No content yet.'}</p><div><button className="text-button" onClick={()=>edit(note)}>Edit</button><button className="text-button note-delete" onClick={()=>void remove(note.id)}>Delete</button></div></article>)}</div>}
 </div>
}
\nexport default function SectionView({active,userId}:Props) {
 const [eyebrow,title,description]=copy[active]??copy['My courses']
 const Icon=active==='Study planner'?CalendarDays:active==='AI tutor'?BrainCircuit:active==='Revision center'?Target:active==='My skills'?Zap:active==='Knowledge library'?Library:active==='Performance'||active==='Activity hub'?Activity:BookOpen
 return <section className="section-workspace"><div className="section-page-heading"><div className="section-page-icon"><Icon size={22}/></div><div><div className="section-overline">{eyebrow}</div><h2>{title}</h2><p>{description}</p></div></div>
 {active==='My courses'&&<Courses userId={userId}/>}
 {active==='Study planner'&&<Planner userId={userId}/>}
 {active==='AI tutor'&&<div className="section-card tutor-card"><div className="tutor-orb"><Sparkles size={28}/></div><h3>Your AI study companion</h3><p>The next stage will connect the tutor to your own course PDFs and retrieve external scientific sources separately, with clear citations. It is not active yet.</p><small>IN DEVELOPMENT · NO GENERATED ANSWERS YET</small></div>}
 {active==='Revision center'&&<RevisionCenter userId={userId} />}
 {active==='My skills'&&<div className="section-card"><Zap size={24}/><h3>Skills tracker</h3><p>Skill checklists will be added after courses and study sessions are fully working.</p></div>}
 {active==='Knowledge library'&&<><NotesPanel userId={userId}/><LibraryView userId={userId}/></>}
 {active==='Performance'&&<Performance userId={userId}/>}
 {active==='Activity hub'&&<ActivityHub userId={userId}/>}
 {active==='Settings'&&<div className="section-card"><Sparkles size={24}/><h3>Account settings</h3><p>Sign-in and sign-out are available from your profile menu. More preferences are coming.</p></div>}
 </section>
}
