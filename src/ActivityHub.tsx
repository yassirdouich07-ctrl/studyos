import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Activity, ArrowUpRight, BookOpen, Check, ClipboardPaste, ExternalLink, Link2, Plus, Trash2 } from 'lucide-react'
import { supabase } from './lib/supabase'

type Course = { id:string; title:string }
type ActivityItem = {
  id:string; source_app:string; activity_type:string; capture_method:string;
  title:string; content:string; source_url:string|null; course_title:string|null;
  storage_path:string|null; file_name:string|null; file_size_bytes:number|null;
  occurred_at:string; created_at:string
}
type PendingShare = { id:string; title?:string; text?:string; url?:string; file?:File }
function readPendingShare(id:string):Promise<PendingShare|null>{
  return new Promise((resolve)=>{
    const request=indexedDB.open('studyos-share-inbox',1)
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('shares'))request.result.createObjectStore('shares',{keyPath:'id'})}
    request.onerror=()=>resolve(null)
    request.onsuccess=()=>{const db=request.result;const tx=db.transaction('shares','readonly');const get=tx.objectStore('shares').get(id);get.onsuccess=()=>resolve((get.result as PendingShare|undefined)??null);get.onerror=()=>resolve(null);tx.oncomplete=()=>db.close()}
  })
}
function deletePendingShare(id:string){
  const request=indexedDB.open('studyos-share-inbox',1)
  request.onsuccess=()=>{const db=request.result;const tx=db.transaction('shares','readwrite');tx.objectStore('shares').delete(id);tx.oncomplete=()=>db.close()}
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
  const [shareId,setShareId]=useState<string|null>(null)
  const [selectedFile,setSelectedFile]=useState<File|null>(null)

  const load=useCallback(async()=>{
    setLoading(true)
    const [a,c]=await Promise.all([
      supabase.from('study_activities').select('id,source_app,activity_type,capture_method,title,content,source_url,course_title,storage_path,file_name,file_size_bytes,occurred_at,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(100),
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
    if(params.get('shareError')==='1'){setError('The shared item could not be received. Open Activity hub and paste or attach it manually.');window.history.replaceState({},'',window.location.pathname);return}
    if(params.get('capture')!=='1')return
    setReceivedShare(true)
    const sharedId=params.get('shareId')
    if(sharedId){
      setReceivedShare(true);setShareId(sharedId)
      void readPendingShare(sharedId).then(shared=>{
        if(!shared)return
        const sharedTitle=shared.title??'';const sharedText=shared.text??'';const sharedUrl=shared.url??''
        setTitle(sharedTitle || shared.file?.name || sharedText.trim().slice(0,90) || 'Shared study resource')
        setContent(sharedText);setUrl(sharedUrl);if(shared.file)setSelectedFile(shared.file)
        setKind(shared.file?'document_link':sharedUrl?'document_link':'conversation')
        setNotice('Shared content received. Confirm the source and course, then save it to your activity history.')
      })
      window.history.replaceState({},'',window.location.pathname)
    }
  },[])

  const sourceCounts=useMemo(()=>sources.map(name=>({name,count:items.filter(item=>item.source_app===name).length})).filter(x=>x.count>0),[items])
  const save=async(event:FormEvent)=>{
    event.preventDefault()
    if(!title.trim()||(!content.trim()&&!url.trim()&&!selectedFile))return
    if(selectedFile && ((selectedFile.type!=='application/pdf' && !selectedFile.name.toLowerCase().endsWith('.pdf')) || selectedFile.size>25*1024*1024)){setError('Choose a PDF smaller than 25 MB.');return}
    setSaving(true);setError('');setNotice('')
    const course=courses.find(item=>item.id===courseId)
    let storagePath:string|null=null
    if(selectedFile){
      const cleanName=selectedFile.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-')
      storagePath=userId+'/'+crypto.randomUUID()+'-'+cleanName
      const upload=await supabase.storage.from('study-pdfs').upload(storagePath,selectedFile,{contentType:'application/pdf',upsert:false})
      if(upload.error){setError(upload.error.message);setSaving(false);return}
    }
    const {data,error}=await supabase.from('study_activities').insert({
      user_id:userId,source_app:source,activity_type:kind,
      capture_method:receivedShare?'share':'manual',
      title:title.trim(),content:content.trim(),source_url:url.trim()||null,
      course_id:course?.id??null,course_title:course?.title??null,
      storage_path:storagePath,file_name:selectedFile?.name??null,file_size_bytes:selectedFile?.size??null,
      occurred_at:new Date().toISOString()
    }).select('id,source_app,activity_type,capture_method,title,content,source_url,course_title,storage_path,file_name,file_size_bytes,occurred_at,created_at').single()
    if(error){setError(error.message);if(storagePath)await supabase.storage.from('study-pdfs').remove([storagePath])}
    else {
      setItems(current=>[data as ActivityItem,...current])
      if(shareId)deletePendingShare(shareId)
      setTitle('');setContent('');setUrl('');setCourseId('');setSelectedFile(null);setReceivedShare(false);setShareId(null)
      setNotice('Saved. This activity is now part of your StudyOS learning history.')
    }
    setSaving(false)
  }
  const remove=async(id:string)=>{
    if(!window.confirm('Delete this captured activity?'))return
    const {error}=await supabase.from('study_activities').delete().eq('id',id)
    if(error)setError(error.message);else setItems(current=>current.filter(item=>item.id!==id))
  }
  const openFile=async(item:ActivityItem)=>{
    if(!item.storage_path)return
    const {data,error}=await supabase.storage.from('study-pdfs').createSignedUrl(item.storage_path,600)
    if(error)setError(error.message);else window.open(data.signedUrl,'_blank','noopener,noreferrer')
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
      <label>Attach a PDF (optional)<input type="file" accept="application/pdf,.pdf" onChange={e=>setSelectedFile(e.target.files?.[0]??null)}/>{selectedFile&&<small className="activity-file-selected">Selected: {selectedFile.name} · {(selectedFile.size/1024/1024).toFixed(1)} MB <button type="button" className="text-button" onClick={()=>setSelectedFile(null)}>Remove</button></small>}</label>
      <div className="activity-form-actions"><button type="button" className="text-button" onClick={()=>void paste()}><ClipboardPaste size={14}/> Paste from clipboard</button><button className="library-primary-button" disabled={saving||(!content.trim()&&!url.trim()&&!selectedFile)}><Plus size={15}/>{saving?'Saving…':'Save activity'}</button></div>
    </form>
    {error&&<p className="library-error">{error}</p>}
    {notice&&<p className="library-notice">{notice}</p>}
    <div className="activity-history-heading"><div><div className="section-overline">YOUR PERSONAL KNOWLEDGE TRAIL</div><h3>Recent activity</h3></div><button className="text-button" onClick={()=>void load()}>Refresh</button></div>
    {sourceCounts.length>0&&<div className="activity-source-chips">{sourceCounts.map(item=><span key={item.name}>{item.name}<b>{item.count}</b></span>)}</div>}
    {loading?<p className="real-muted">Loading your captured activity…</p>:items.length===0?<div className="library-empty"><BookOpen size={25}/><strong>Your learning history starts here</strong><p>Share an explanation, summary or useful link into StudyOS. Nothing is imported from other accounts without your action.</p></div>:<div className="activity-timeline">{items.map(item=><article className="activity-entry" key={item.id}>
      <div className="activity-entry-marker"><Activity size={15}/></div>
      <div className="activity-entry-main"><div className="activity-entry-meta"><span>{item.source_app}</span><span>{labelFor(item.activity_type)}</span><time>{new Date(item.created_at).toLocaleString()}</time></div><h4>{item.title}</h4>{item.course_title&&<div className="activity-entry-course"><BookOpen size={12}/>{item.course_title}</div>}{item.content&&<p>{item.content}</p>}{item.source_url&&<a href={item.source_url} target="_blank" rel="noreferrer"><Link2 size={13}/> Open original source <ExternalLink size={11}/></a>}{item.storage_path&&<button type="button" className="activity-file-link" onClick={()=>void openFile(item)}><BookOpen size={13}/> {item.file_name||'Open attached PDF'} · {(Number(item.file_size_bytes||0)/1024/1024).toFixed(1)} MB</button>}<div className="activity-entry-footer"><small>{item.capture_method==='share'?'Received via Share':'Added manually'} · saved privately</small><button className="real-icon-button" onClick={()=>void remove(item.id)} aria-label="Delete activity"><Trash2 size={14}/></button></div></div>
    </article>)}</div>}
    <div className="activity-hub-note"><Check size={15}/><p><strong>What this data means:</strong> captured content proves exposure or research activity, not mastery. StudyOS should only assess understanding from your quiz answers, flashcard recall and practical skill checks.</p></div>
    <div className="activity-next-step"><ArrowUpRight size={17}/><p><strong>Next stage</strong> — use these saved activities to build a course-by-course evidence map, then generate a weekly report of repeated questions, missing concepts and revision priorities.</p></div>
  </div>
}
