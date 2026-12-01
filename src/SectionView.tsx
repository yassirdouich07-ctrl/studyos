import { Activity, BookOpen, BrainCircuit, CalendarDays, CheckCircle2, Clock3, Library, Sparkles, Target, Zap } from 'lucide-react'

type Props = { active: string }

const copy: Record<string, [string, string, string]> = {
  'My courses': ['YOUR LEARNING', 'My courses', 'Organize the subjects you are learning and keep track of your progress.'],
  'Study planner': ['PLAN WITH INTENTION', 'Study planner', 'Turn your goals into focused study sessions, one day at a time.'],
  'AI tutor': ['YOUR LEARNING COMPANION', 'AI tutor', 'A dedicated space for explanations and guided revision. AI connection will be added in a later phase.'],
  'Revision center': ['REMEMBER MORE', 'Revision center', 'Build a repeatable revision routine with flashcards and practice questions.'],
  'My skills': ['GROW EVERY DAY', 'My skills', 'Track the knowledge and practical skills you want to strengthen.'],
  'Knowledge library': ['YOUR KNOWLEDGE BASE', 'Knowledge library', 'Keep your trusted learning resources in one organized place.'],
  Performance: ['SEE YOUR PROGRESS', 'Performance', 'Understand your consistency and make better study decisions.'],
  Settings: ['YOUR WORKSPACE', 'Settings', 'Personalize your StudyOS workspace. Account settings arrive with authentication.'],
}

export default function SectionView({ active }: Props) {
  const [eyebrow, title, description] = copy[active] ?? copy['My courses']
  const Icon = active === 'Study planner' ? CalendarDays : active === 'AI tutor' ? BrainCircuit : active === 'Revision center' ? Target : active === 'My skills' ? Zap : active === 'Knowledge library' ? Library : active === 'Performance' ? Activity : BookOpen
  return <section className="section-workspace">
    <div className="section-page-heading"><div className="section-page-icon"><Icon size={22} /></div><div><div className="section-overline">{eyebrow}</div><h2>{title}</h2><p>{description}</p></div></div>
    {active === 'My courses' && <div className="section-cards">
      <article className="section-card"><BookOpen size={20} /><h3>Human physiology</h3><p>Health sciences · Learning path</p><span className="section-progress"><i style={{width:'62%'}} /></span><small>62% progress</small></article>
      <article className="section-card"><BrainCircuit size={20} /><h3>General pharmacology</h3><p>Pharmacology · Learning path</p><span className="section-progress"><i style={{width:'34%'}}} /></span><small>34% progress</small></article>
    </div>}
    {active === 'Study planner' && <div className="section-card planner-card"><Clock3 size={22} /><h3>Make time for focused learning</h3><p>Your dashboard checklist is saved on this device and stays available after refresh. Add and complete tasks from Overview.</p><div className="planner-note"><CheckCircle2 size={17} /> Your daily tasks are stored locally on this device.</div></div>}
    {active === 'AI tutor' && <div className="section-card tutor-card"><div className="tutor-orb"><Sparkles size={28} /></div><h3>Your AI study companion</h3><p>The tutor interface will be connected to a secure AI service after the core study tools and authentication are tested.</p><small>AI CONNECTION · PLANNED</small></div>}
    {active === 'Revision center' && <div className="section-cards"><article className="section-card"><Target size={20} /><h3>Flashcards</h3><p>Short active-recall sessions.</p><small>Deck creation is planned.</small></article><article className="section-card"><CheckCircle2 size={20} /><h3>Practice questions</h3><p>Test understanding, not just memorization.</p><small>Question sets are planned.</small></article></div>}
    {active === 'My skills' && <div className="section-cards"><article className="section-card"><Zap size={20} /><h3>Knowledge skills</h3><p>Track topics you understand confidently.</p></article><article className="section-card"><Activity size={20} /><h3>Practical skills</h3><p>Keep a record of skills to practice.</p></article></div>}
    {active === 'Knowledge library' && <div className="section-card"><Library size={25} /><h3>Your library starts here</h3><p>PDFs, notes and trusted references will be organized here. Upload and search are planned for a later phase.</p></div>}
    {active === 'Performance' && <div className="section-card"><Activity size={24} /><h3>Progress analytics</h3><p>Study time and learning trends will become reliable analytics once study sessions are recorded consistently.</p></div>}
    {active === 'Settings' && <div className="section-card"><Sparkles size={24} /><h3>Personal workspace</h3><p>Language, profile and preferences will be editable after secure sign-in is implemented.</p></div>}
  </section>
}
