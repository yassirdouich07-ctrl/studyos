import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import { BookOpen, FileText, ExternalLink, Plus, Search, UploadCloud, Trash2, LoaderCircle, Library, ShieldCheck } from 'lucide-react'

type LibraryItem = {
  id: string
  source_type: 'course_pdf' | 'scientific_reference'
  title: string
  subject: string | null
  semester: string | null
  source_name: string | null
  authors: string | null
  publication_year: number | null
  doi: string | null
  external_url: string | null
  storage_path: string | null
  description: string | null
  created_at: string
}

type Props = { userId: string }

const MAX_PDF_BYTES = 25 * 1024 * 1024

export default function LibraryView({ userId }: Props) {
  const [items, setItems] = useState<LibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<'course_pdf' | 'scientific_reference'>('course_pdf')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [semester, setSemester] = useState('')
  const [sourceName, setSourceName] = useState('')
  const [authors, setAuthors] = useState('')
  const [year, setYear] = useState('')
  const [doi, setDoi] = useState('')
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')

  const loadItems = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error: loadError } = await supabase
      .from('study_library_items')
      .select('id,source_type,title,subject,semester,source_name,authors,publication_year,doi,external_url,storage_path,description,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setItems((data ?? []) as LibraryItem[])
    setLoading(false)
  }, [userId])

  useEffect(() => { void loadItems() }, [loadItems])

  const resetForm = () => {
    setTitle(''); setSubject(''); setSemester(''); setSourceName('')
    setAuthors(''); setYear(''); setDoi(''); setUrl(''); setDescription('')
    setShowForm(false)
  }

  const uploadPdf = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please choose a PDF file.')
      return
    }
    if (file.size > MAX_PDF_BYTES) {
      setError('This PDF is larger than 25 MB. Please choose a smaller file.')
      return
    }
    const cleanName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-')
    const path = userId + '/' + crypto.randomUUID() + '-' + cleanName
    setBusy(true); setError(''); setNotice('')
    const { error: uploadError } = await supabase.storage.from('study-pdfs').upload(path, file, {
      contentType: 'application/pdf', upsert: false,
    })
    if (uploadError) {
      setError(uploadError.message); setBusy(false); return
    }
    const { error: rowError } = await supabase.from('study_library_items').insert({
      user_id: userId, source_type: 'course_pdf',
      title: file.name.replace(/\.pdf$/i, ''), subject: null, semester: null,
      storage_path: path, subject: subject.trim() || null, semester: semester.trim() || null, description: 'Uploaded course document',
    })
    if (rowError) {
      await supabase.storage.from('study-pdfs').remove([path])
      setError(rowError.message)
    } else {
      setNotice('Your course PDF has been saved privately.')
      await loadItems()
    }
    setBusy(false)
  }

  const addReference = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    let parsedUrl: URL
    try {
      parsedUrl = new URL(url.trim())
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') throw new Error('Invalid protocol')
    } catch {
      setError('Enter a valid scientific source URL beginning with https:// or http://.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    const { error: insertError } = await supabase.from('study_library_items').insert({
      user_id: userId, source_type: 'scientific_reference',
      title: title.trim(), source_name: sourceName.trim() || null,
      authors: authors.trim() || null, publication_year: year ? Number(year) : null,
      doi: doi.trim() || null, external_url: parsedUrl.toString(),
      description: description.trim() || null,
    })
    if (insertError) setError(insertError.message)
    else { setNotice('Scientific reference added. Its source details are kept separate from your course PDFs.'); resetForm(); await loadItems() }
    setBusy(false)
  }

  const openPdf = async (item: LibraryItem) => {
    if (!item.storage_path) return
    setError('')
    const preview = window.open('about:blank', '_blank')
    if (!preview) { setError('Allow pop-ups for StudyOS to open your private PDF.'); return }
    const { data, error: signedError } = await supabase.storage.from('study-pdfs').createSignedUrl(item.storage_path, 600)
    if (signedError) { preview.close(); setError(signedError.message); return }
    preview.location.href = data.signedUrl
  }

  const removeItem = async (item: LibraryItem) => {
    if (!window.confirm('Delete this item from your StudyOS library?')) return
    setBusy(true); setError(''); setNotice('')
    if (item.storage_path) {
      const { error: fileError } = await supabase.storage.from('study-pdfs').remove([item.storage_path])
      if (fileError) { setError(fileError.message); setBusy(false); return }
    }
    const { error: rowError } = await supabase.from('study_library_items').delete().eq('id', item.id)
    if (rowError) setError(rowError.message)
    else { setItems(current => current.filter(entry => entry.id !== item.id)); setNotice('Item deleted.') }
    setBusy(false)
  }

  const visibleItems = items.filter(item => item.source_type === tab && (item.title.toLowerCase().includes(search.toLowerCase()) || (item.subject ?? '').toLowerCase().includes(search.toLowerCase()) || (item.source_name ?? '').toLowerCase().includes(search.toLowerCase()) || (item.authors ?? '').toLowerCase().includes(search.toLowerCase())))

  return (
    <section className="library-view">
      <div className="library-intro">
        <div className="library-intro-icon"><Library size={22} /></div>
        <div><div className="section-overline">TWO DISTINCT KNOWLEDGE SOURCES</div><h3>Your learning library</h3><p>Keep your teachers' course material separate from external scientific references. StudyOS will always label which source an explanation comes from.</p></div>
      </div>
      <div className="library-source-note"><ShieldCheck size={17} /><span><strong>Source transparency:</strong> course PDFs are your own learning material; external references retain their publisher, authors, year and original link. A saved link is not automatically certified or peer-reviewed.</span></div>
      <div className="library-toolbar">
        <div className="library-tabs">
          <button className={tab === 'course_pdf' ? 'selected' : ''} onClick={() => { setTab('course_pdf'); setShowForm(false); setError(''); setNotice('') }}><BookOpen size={15} /> Course PDFs <span>{items.filter(i => i.source_type === 'course_pdf').length}</span></button>
          <button className={tab === 'scientific_reference' ? 'selected' : ''} onClick={() => { setTab('scientific_reference'); setShowForm(false); setError(''); setNotice('') }}><ShieldCheck size={15} /> Scientific references <span>{items.filter(i => i.source_type === 'scientific_reference').length}</span></button>
        </div>
        <label className="library-search"><Search size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your library…" /></label>
      </div>
      <div className="library-actions">
        {tab === 'course_pdf' ? <div className="pdf-upload-controls"><input aria-label="Subject" value={subject} onChange={e => setSubject(e.target.value)} placeholder="Subject (optional)" /><input aria-label="Semester" value={semester} onChange={e => setSemester(e.target.value)} placeholder="Semester (e.g. S2)" /><label className="library-primary-button"><UploadCloud size={16} /> {busy ? 'Working…' : 'Choose PDF'}<input type="file" accept="application/pdf,.pdf" onChange={uploadPdf} disabled={busy} /></label></div> : <button className="library-primary-button" onClick={() => setShowForm(value => !value)}><Plus size={16} /> Add scientific reference</button>}
        <span>Private to your account · PDFs up to 25 MB</span>
      </div>
      {showForm && tab === 'scientific_reference' && <form className="reference-form" onSubmit={addReference}>
        <h4>Add a scientific reference</h4>
        <p>Record the original publication details so the source can be identified later.</p>
        <label>Publication or resource title<input value={title} onChange={e => setTitle(e.target.value)} required maxLength={240} placeholder="e.g. WHO guideline title" /></label>
        <div className="reference-form-grid">
          <label>Publisher / organization<input value={sourceName} onChange={e => setSourceName(e.target.value)} placeholder="WHO, PubMed, Cochrane…" /></label>
          <label>Authors<input value={authors} onChange={e => setAuthors(e.target.value)} placeholder="Author names" /></label>
          <label>Publication year<input type="number" min="1500" max="2200" value={year} onChange={e => setYear(e.target.value)} placeholder="2025" /></label>
          <label>DOI (optional)<input value={doi} onChange={e => setDoi(e.target.value)} placeholder="10.xxxx/xxxxx" /></label>
        </div>
        <label>Original URL<input type="url" value={url} onChange={e => setUrl(e.target.value)} required placeholder="https://…" /></label>
        <label>Notes (optional)<textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Why is this source useful?" /></label>
        <div className="reference-form-actions"><button type="button" className="library-secondary-button" onClick={resetForm}>Cancel</button><button type="submit" className="library-primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save reference'}</button></div>
      </form>}
      {tab === 'scientific_reference' && <div className="trusted-source-panel">
        <div><div className="section-overline">START WITH RECOGNIZED SOURCES</div><h4>Scientific research portals</h4><p>These are established databases and institutional portals. Check each publication's date, design and quality before relying on it.</p></div>
        <div className="trusted-source-grid">
          <a href="https://pubmed.ncbi.nlm.nih.gov/" target="_blank" rel="noreferrer"><strong>PubMed</strong><span>Biomedical literature search · NLM</span><ExternalLink size={14} /></a>
          <a href="https://www.ncbi.nlm.nih.gov/books/" target="_blank" rel="noreferrer"><strong>NCBI Bookshelf</strong><span>Biomedical books and documents</span><ExternalLink size={14} /></a>
          <a href="https://www.cochrane.org/" target="_blank" rel="noreferrer"><strong>Cochrane</strong><span>Evidence synthesis and systematic reviews</span><ExternalLink size={14} /></a>
          <a href="https://www.who.int/library" target="_blank" rel="noreferrer"><strong>WHO Library</strong><span>WHO publications and health information</span><ExternalLink size={14} /></a>
        </div>
      </div>}
      {error && <p className="library-error" role="alert">{error}</p>}
      {notice && <p className="library-notice" role="status">{notice}</p>}
      {loading ? <div className="library-loading"><LoaderCircle size={18} /> Loading your library…</div> : visibleItems.length === 0 ? <div className="library-empty"><FileText size={25} /><strong>{search ? 'No matching items' : tab === 'course_pdf' ? 'Your course PDF library is empty' : 'No scientific references yet'}</strong><p>{tab === 'course_pdf' ? 'Upload the PDFs provided by your teachers. They will stay private to your account.' : 'Add links to guidelines, systematic reviews and scientific publications, keeping their original source details.'}</p></div> : <div className="library-item-list">
        {visibleItems.map(item => <article className="library-item" key={item.id}>
          <div className={'library-item-icon ' + (item.source_type === 'course_pdf' ? 'pdf' : 'reference')}>{item.source_type === 'course_pdf' ? <FileText size={20} /> : <ShieldCheck size={20} />}</div>
          <div className="library-item-copy"><div className="library-item-type">{item.source_type === 'course_pdf' ? 'YOUR COURSE MATERIAL' : 'EXTERNAL SCIENTIFIC SOURCE'}</div><strong>{item.title}</strong><p>{item.source_type === 'course_pdf' ? [item.subject, item.semester].filter(Boolean).join(' · ') || 'Teacher-provided PDF' : [item.source_name, item.authors, item.publication_year].filter(Boolean).join(' · ') || 'Publication details not provided'}</p>{item.doi && <small>DOI: {item.doi}</small>}{item.description && <small>{item.description}</small>}</div>
          <div className="library-item-actions">{item.source_type === 'course_pdf' ? <button onClick={() => openPdf(item)} aria-label="Open PDF"><ExternalLink size={16} /></button> : <a href={item.external_url ?? '#'} target="_blank" rel="noreferrer" aria-label="Open scientific source"><ExternalLink size={16} /></a>}<button onClick={() => removeItem(item)} disabled={busy} aria-label="Delete item"><Trash2 size={16} /></button></div>
        </article>)}
      </div>}
      <div className="library-footnote">StudyOS keeps course material and external references in separate records. AI-assisted source-based study will be connected in the next stage.</div>
    </section>
  )
}
