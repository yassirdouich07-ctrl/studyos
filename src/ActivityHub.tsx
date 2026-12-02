import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Activity, ArrowUpRight, BookOpen, Check, ClipboardPaste, ExternalLink, Link2, Plus, Trash2 } from 'lucide-react'
import { supabase } from './lib/supabase'

type Course = { id:string; title:string }
type ActivityItem = {
  id:string; source_app:string; activity_type:string; capture_method:string;
  title:string; content:string; source_url:string|null; course_title:string|null;
  occurred_at:string; created_at:string
}
const sources = ['ChatGPT','Claude','Gemini','NotebookLM','Browser','Other']
const types = [
  {value:'conversation',label:'AI conversation'},
  {value:'summary',label:'Summary / synthesis'},
  {value:'research',label:'Research'},
  {value:'note',label:'Study note'},
  {value:'document_link',label:'Document / resource'},
  {value:'question',label:'Question to revisit'},
  {value:'other',label:'Other activity'},
]
const labelFor = (value:string) => types.find(item=>item.value===value)?.label ?? value

export default function ActivityHub({userId}:{userId:string}) {
  const [items,setItems]=useState<ActivityItem[]>([])
  const [courses,setCourses]=useState<Course[]>([])
  const [source,setSource]=useState('ChatGPT')
  const [kind,setKind]=useState('conversation')
  const [title,setTitle]=useState('')
  const [content,setContent]=useState('')
  const [url,setUrl]=useState('')
  const [courseId,setCourseId]=useState('')
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [receivedShare,setReceivedShare]=useState(false)

  const load=useCallback(async()=>{
    setLoading(true)
    const [a,c]=await Promise.all([
      supabase.from('study_activities').select('id,source_app,activity_type,capture_method,title,content,source_url,course_title,occurred_at,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(100),
      supabase.from('study_courses').select('id,title').eq('user_id',userId).order('title')
    ])
    if(a.error)setError(a.error.message);else setItems((a.data??[]) as ActivityItem[])
    if(c.error)setError(c.error.message);else setCourses((c.data??[]) as Course[])
    setLoading(false)
  },[userId])

  useEffect(()=>{void load()},[load])

  // Android / installed-PWA share target: ?capture=1&title=...&text=...&url=...
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search)
    if(params.get('capture')!=='1')return
    setReceivedShare(true)
    const sharedTitle=params.get('title')??''
    const sharedText=params.get('text')??''
    const sharedUrl=params.get('url')??''
    setTitle(sharedTitle || sharedText.trim().slice(0,90) || 'Shared study resource')
    setContent([sharedText,sharedUrl].filter(Boolean).join('\n\n'))
    setUrl(sharedUrl)
    setKind(sharedUrl?'document_link':'conversation')
    setNotice('Shared content received. Choose its source and course, then save it to your activity history.')
    window.history.replaceState({},'',window.location.pathname)
  },[])

  const sourceCounts=useMemo(()=>sources.map(name=>({name,count:items.filter(item=>item.source_app===name).length})).filter(x=>x.count>0),[items])
  const save=async(event:FormEvent)=>{
    event.preventDefault()
    if(!title.trim()||(!content.trim()&&!url.trim()))return
    setSaving(true);setError('');setNotice('')
    const course=courses.find(item=>item.id===courseId)
    const {data,error}=await supabase.from('study_activities').insert({
      user_id:userId,source_app:source,activity_type:kind,
      capture_method:receivedShare?'share':'manual',
      title:title.trim(),content:content.trim(),source_url:url.trim()||null,
      course_id:course?.id??null,course_title:course?.title??null,
      occurred_at:new Date().toISOString()
    }).select('id,source_app,activity_type,capture_method,title,content,source_url,course_title,occurred_at,created_at').single()
    if(error)setError(error.message)
    else {
      setItems(current=>[data as ActivityItem,...current])
      setTitle('');setContent('');setUrl('');setCourseId('');setReceivedShare(false)
      setNotice('Saved. This activity is now part of your StudyOS learning history.')
    }
    setSaving(false)
  }
  const remove=async(id:string)=>{
    if(!window.confirm('Delete this captured activity?'))return
    const {error}=await supabase.from('study_activities').delete().eq('id',id)
    if(error)setError(error.message);else setItems(current=>current.filter(item=>item.id!==id))
  }
  const paste=async()=>{
    try {
      const value=await navigator.clipboard.readText()
      if(value)setContent(current=>current?current+'\n\n'+value:value)
      else setNotice('Clipboard is empty.')
    } catch {setNotice('Clipboard access is blocked by the browser. Paste directly into the content field instead.')}
  }

  return <div className="activity-hub real-section-stack">
    <div className="activity-hub-intro">
      <div className="activity-hub-intro-icon"><Activity size={22}/></div>
      <div><strong>One timeline for your learning</strong><p>Save the useful parts you choose to share from ChatGPT, Claude, Gemini, NotebookLM or your browser. StudyOS keeps the source visible.</p></div>
    </div>
    <div className="activity-hub-stats">
      <div><span>CAPTURED ACTIVITIES</span><strong>{items.length}</strong></div>
      <div><span>AI & WEB SOURCES</span><strong>{sourceCounts.length}</strong></div>
      <div><span>LINKED TO COURSES</span><strong>{items.filter(item=>item.course_title).length}</strong></div>
    </div>
    <form className="real-form activity-capture-form" onSubmit={save}>
      <div className="activity-form-heading"><div><div className="section-overline">QUICK CAPTURE</div><h3>Save a learning activity</h3></div><span className="activity-capture-tag"><ClipboardPaste size={13}/> Share / paste</span></div>
      <div className="activity-form-grid">
        <label>Source app<select value={source} onChange={e=>setSource(e.target.value)}>{sources.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Activity type<select value={kind} onChange={e=>setKind(e.target.value)}>{types.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Related course<select value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Not linked yet</option>{courses.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      </div>
      <label>Title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Explication de la pharmacocinétique" maxLength={240} required/></label>
      <label>Content / shared text<textarea value={content} onChange={e=>setContent(e.target.value)} placeholder="Paste the useful explanation, answer, notes or excerpt here…" rows={6} maxLength={100000}/></label>
      <label>Source link (optional)<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label>
      <div className="activity-form-actions"><button type="button" className="text-button" onClick={()=>void paste()}><ClipboardPaste size={14}/> Paste from clipboard</button><button className="library-primary-button" disabled={saving||(!content.trim()&&!url.trim())}><Plus size={15}/>{saving?'Saving…':'Save activity'}</button></div>
    </form>
    {error&&<p className="library-error">{error}</p>}
    {notice&&<p className="library-notice">{notice}</p>}
    <div className="activity-history-heading"><div><div className="section-overline">YOUR PERSONAL KNOWLEDGE TRAIL</div><h3>Recent activity</h3></div><button className="text-button" onClick={()=>void load()}>Refresh</button></div>
    {sourceCounts.length>0&&<div className="activity-source-chips">{sourceCounts.map(item=><span key={item.name}>{item.name}<b>{item.count}</b></span>)}</div>}
    {loading?<p className="real-muted">Loading your captured activity…</p>:items.length===0?<div className="library-empty"><BookOpen size={25}/><strong>Your learning history starts here</strong><p>Share an explanation, summary or useful link into StudyOS. Nothing is imported from other accounts without your action.</p></div>:<div className="activity-timeline">{items.map(item=><article className="activity-entry" key={item.id}>
      <div className="activity-entry-marker"><Activity size={15}/></div>
      <div className="activity-entry-main"><div className="activity-entry-meta"><span>{item.source_app}</span><span>{labelFor(item.activity_type)}</span><time>{new Date(item.created_at).toLocaleString()}</time></div><h4>{item.title}</h4>{item.course_title&&<div className="activity-entry-course"><BookOpen size={12}/>{item.course_title}</div>}{item.content&&<p>{item.content}</p>}{item.source_url&&<a href={item.source_url} target="_blank" rel="noreferrer"><Link2 size={13}/> Open original source <ExternalLink size={11}/></a>}<div className="activity-entry-footer"><small>{item.capture_method==='share'?'Received via Share':'Added manually'} · saved privately</small><button className="real-icon-button" onClick={()=>void remove(item.id)} aria-label="Delete activity"><Trash2 size={14}/></button></div></div>
    </article>)}</div>}
    <div className="activity-hub-note"><Check size={15}/><p><strong>What this data means:</strong> captured content proves exposure or research activity, not mastery. StudyOS should only assess understanding from your quiz answers, flashcard recall and practical skill checks.</p></div>
    <div className="activity-next-step"><ArrowUpRight size={17}/><p><strong>Next stage</strong> — use these saved activities to build a course-by-course evidence map, then generate a weekly report of repeated questions, missing concepts and revision priorities.</p></div>
  </div>
}
