'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Activity, ArrowDownToLine, ArrowUpRight, Bell, Bookmark, BriefcaseBusiness,
  Check, ChevronDown, CircleHelp, Clock3, ExternalLink, FileSearch, Filter,
  Globe2, HeartPulse, LayoutDashboard, Link2, LoaderCircle, LogOut, Menu,
  MoreHorizontal, Plus, RefreshCw, Rss, Search, Settings2, ShieldCheck,
  SlidersHorizontal, Sparkles, Star, Trash2, UserRound, Users, X, Zap,
  Pencil, Eye, EyeOff, MapPin, CalendarDays, CheckCircle2, AlertCircle,
} from 'lucide-react';

const SUPABASE_PUBLIC_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_READY = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && SUPABASE_PUBLIC_KEY);
const STORAGE_KEY = 'sp-consultancy-lead-desk-v1';

const CATEGORIES = [
  { value: 'insurance_career', label: 'Insurance careers' },
  { value: 'remote_work', label: 'Work from home' },
  { value: 'health_insurance', label: 'Health insurance interest' },
  { value: 'insurance_comparison', label: 'Insurance comparison' },
  { value: 'other', label: 'Other opportunity' },
];
const STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'relevant', label: 'Relevant' },
  { value: 'contacted', label: 'Contacted with permission' },
  { value: 'not_relevant', label: 'Not relevant' },
];
const PLATFORMS = ['Google News', 'LinkedIn', 'Instagram', 'Facebook', 'Policybazaar', 'Website', 'Referral', 'Other'];
const SUGGESTED_FEEDS = [
  {
    name: 'Insurance advisor careers – India',
    feed_url: 'https://news.google.com/rss/search?q=insurance+advisor+jobs+India&hl=en-IN&gl=IN&ceid=IN:en',
    platform: 'Google News', category: 'insurance_career',
  },
  {
    name: 'Insurance company recruitment – India',
    feed_url: 'https://news.google.com/rss/search?q=insurance+company+recruitment+India&hl=en-IN&gl=IN&ceid=IN:en',
    platform: 'Google News', category: 'insurance_career',
  },
  {
    name: 'Health insurance advice – India',
    feed_url: 'https://news.google.com/rss/search?q=health+insurance+advice+India&hl=en-IN&gl=IN&ceid=IN:en',
    platform: 'Google News', category: 'health_insurance',
  },
  {
    name: 'Work from home jobs – India',
    feed_url: 'https://news.google.com/rss/search?q=work+from+home+jobs+India&hl=en-IN&gl=IN&ceid=IN:en',
    platform: 'Google News', category: 'remote_work',
  },
];

const emptyProfile = {
  display_name: '', headline: '', organization: '', category: 'insurance_career',
  platform: 'Other', source_url: '', excerpt: '', location: 'India', status: 'new',
  relevance_score: 50, is_saved: false, is_watched: false, follow_up_date: '',
  notes: '', contact_permission: false,
};
const emptySource = { name: '', feed_url: '', platform: 'Google News', category: 'insurance_career', is_active: true, scan_interval_minutes: 15 };

function categoryLabel(value) { return CATEGORIES.find((x) => x.value === value)?.label || 'Other opportunity'; }
function statusLabel(value) { return STATUSES.find((x) => x.value === value)?.label || value; }
function prettyDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function timeAgo(value) {
  if (!value) return 'Not scanned yet';
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} days ago`;
}
function safeHost(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}
function createId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function Home() {
  const supabase = useMemo(() => SUPABASE_READY ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, SUPABASE_PUBLIC_KEY) : null, []);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(!SUPABASE_READY);
  const [profiles, setProfiles] = useState([]);
  const [sources, setSources] = useState([]);
  const [view, setView] = useState('overview');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [profileModal, setProfileModal] = useState(false);
  const [sourceModal, setSourceModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState(null);
  const [profileForm, setProfileForm] = useState(emptyProfile);
  const [sourceForm, setSourceForm] = useState(emptySource);
  const [showFilters, setShowFilters] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!SUPABASE_READY) {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        setProfiles(Array.isArray(saved.profiles) ? saved.profiles : []);
        setSources(Array.isArray(saved.sources) ? saved.sources : []);
      } catch { setProfiles([]); setSources([]); }
      setDemoMode(true);
      setReady(true);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setUser(data.session?.user || null); setDemoMode(false); setReady(true); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      setDemoMode(false);
      setReady(true);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase]);

  useEffect(() => {
    if (ready && demoMode) localStorage.setItem(STORAGE_KEY, JSON.stringify({ profiles, sources }));
  }, [ready, demoMode, profiles, sources]);

  useEffect(() => {
    if (!ready || demoMode || !user) return;
    let cancelled = false;
    async function load() {
      setBusy(true);
      const [p, s] = await Promise.all([
        supabase.from('lead_profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('monitor_sources').select('*').order('created_at', { ascending: false }),
      ]);
      if (!cancelled) {
        if (!p.error) setProfiles(p.data || []); else notify(p.error.message, 'error');
        if (!s.error) setSources(s.data || []); else notify(s.error.message, 'error');
        setBusy(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [ready, demoMode, user, supabase]);

  function notify(text, type = 'success') {
    setMessage({ text, type });
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setMessage(null), 4200);
  }

  async function handleLogin(event) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword(loginForm);
    setBusy(false);
    if (error) notify(error.message, 'error');
    else notify('Signed in successfully.');
  }
  async function handleLogout() {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
  }

  function openNewProfile() { setEditingProfile(null); setProfileForm(emptyProfile); setProfileModal(true); }
  function openEditProfile(profile) {
    setEditingProfile(profile);
    setProfileForm({ ...emptyProfile, ...profile, follow_up_date: profile.follow_up_date || '' });
    setProfileModal(true);
  }
  async function saveProfile(event) {
    event.preventDefault();
    if (!profileForm.display_name.trim() || !profileForm.headline.trim()) { notify('Add a display name and headline.', 'error'); return; }
    if (profileForm.source_url && !/^https:\/\//i.test(profileForm.source_url)) { notify('Source link must start with https://', 'error'); return; }
    setBusy(true);
    const payload = {
      display_name: profileForm.display_name.trim(),
      headline: profileForm.headline.trim(),
      organization: profileForm.organization?.trim() || null,
      category: profileForm.category,
      platform: profileForm.platform,
      source_url: profileForm.source_url?.trim() || null,
      excerpt: profileForm.excerpt?.trim() || null,
      location: profileForm.location?.trim() || null,
      status: profileForm.status,
      relevance_score: Number(profileForm.relevance_score) || 0,
      is_saved: Boolean(profileForm.is_saved),
      is_watched: Boolean(profileForm.is_watched),
      follow_up_date: profileForm.follow_up_date || null,
      notes: profileForm.notes?.trim() || null,
      contact_permission: Boolean(profileForm.contact_permission),
    };
    if (demoMode) {
      if (editingProfile) setProfiles((rows) => rows.map((row) => row.id === editingProfile.id ? { ...row, ...payload, updated_at: new Date().toISOString() } : row));
      else setProfiles((rows) => [{ ...payload, id: createId(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, ...rows]);
      notify(editingProfile ? 'Profile updated.' : 'Profile saved in this browser.');
    } else {
      const result = editingProfile
        ? await supabase.from('lead_profiles').update(payload).eq('id', editingProfile.id).select().single()
        : await supabase.from('lead_profiles').insert({ ...payload, created_by: user.id }).select().single();
      if (result.error) { setBusy(false); notify(result.error.message, 'error'); return; }
      if (editingProfile) setProfiles((rows) => rows.map((row) => row.id === editingProfile.id ? result.data : row));
      else setProfiles((rows) => [result.data, ...rows]);
      notify(editingProfile ? 'Profile updated.' : 'Profile added to shared workspace.');
    }
    setBusy(false); setProfileModal(false);
  }
  async function deleteProfile(profile) {
    if (!window.confirm(`Delete “${profile.headline || profile.display_name}”? This cannot be undone.`)) return;
    if (demoMode) setProfiles((rows) => rows.filter((row) => row.id !== profile.id));
    else {
      const { error } = await supabase.from('lead_profiles').delete().eq('id', profile.id);
      if (error) { notify(error.message, 'error'); return; }
      setProfiles((rows) => rows.filter((row) => row.id !== profile.id));
    }
    notify('Profile deleted.');
  }
  async function toggleProfileFlag(profile, field) {
    const payload = { [field]: !profile[field] };
    if (demoMode) setProfiles((rows) => rows.map((row) => row.id === profile.id ? { ...row, ...payload } : row));
    else {
      const { data, error } = await supabase.from('lead_profiles').update(payload).eq('id', profile.id).select().single();
      if (error) { notify(error.message, 'error'); return; }
      setProfiles((rows) => rows.map((row) => row.id === profile.id ? data : row));
    }
  }
  async function changeStatus(profile, status) {
    if (demoMode) setProfiles((rows) => rows.map((row) => row.id === profile.id ? { ...row, status } : row));
    else {
      const { data, error } = await supabase.from('lead_profiles').update({ status }).eq('id', profile.id).select().single();
      if (error) { notify(error.message, 'error'); return; }
      setProfiles((rows) => rows.map((row) => row.id === profile.id ? data : row));
    }
  }

  async function addSource(payload) {
    if (!payload.name.trim() || !payload.feed_url.trim()) { notify('Enter a feed name and URL.', 'error'); return; }
    let parsed;
    try { parsed = new URL(payload.feed_url); } catch { notify('Enter a valid RSS URL.', 'error'); return; }
    if (parsed.protocol !== 'https:') { notify('RSS feeds must use HTTPS.', 'error'); return; }
    setBusy(true);
    if (demoMode) {
      if (sources.some((s) => s.feed_url === payload.feed_url)) { setBusy(false); notify('This feed is already added.', 'error'); return; }
      setSources((rows) => [{ ...payload, id: createId(), created_at: new Date().toISOString(), last_scanned_at: null, last_error: null }, ...rows]);
      notify('RSS source saved in this browser.');
    } else {
      const { data, error } = await supabase.from('monitor_sources').insert({ ...payload, created_by: user.id }).select().single();
      if (error) { setBusy(false); notify(error.message, 'error'); return; }
      setSources((rows) => [data, ...rows]);
      notify('RSS source added to monitoring list.');
    }
    setBusy(false); setSourceModal(false); setSourceForm(emptySource);
  }
  async function toggleSource(source) {
    const patch = { is_active: !source.is_active };
    if (demoMode) setSources((rows) => rows.map((row) => row.id === source.id ? { ...row, ...patch } : row));
    else {
      const { data, error } = await supabase.from('monitor_sources').update(patch).eq('id', source.id).select().single();
      if (error) { notify(error.message, 'error'); return; }
      setSources((rows) => rows.map((row) => row.id === source.id ? data : row));
    }
  }
  async function deleteSource(source) {
    if (!window.confirm(`Remove RSS source “${source.name}”?`)) return;
    if (demoMode) setSources((rows) => rows.filter((row) => row.id !== source.id));
    else {
      const { error } = await supabase.from('monitor_sources').delete().eq('id', source.id);
      if (error) { notify(error.message, 'error'); return; }
      setSources((rows) => rows.filter((row) => row.id !== source.id));
    }
    notify('RSS source removed.');
  }
  async function addSuggestedFeed(feed) {
    if (sources.some((s) => s.feed_url === feed.feed_url)) { notify('This suggested feed is already in your list.', 'error'); return; }
    await addSource({ ...emptySource, ...feed, scan_interval_minutes: 15, is_active: true });
  }
  async function runScan() {
    if (demoMode) { notify('Connect Supabase and deploy the scan endpoint to run live RSS scans.', 'error'); return; }
    setScanBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch('/api/scan', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token || ''}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Scan failed.');
      notify(`Scan complete: ${result.added || 0} new items from ${result.scanned || 0} feeds.`);
      const { data } = await supabase.from('lead_profiles').select('*').order('created_at', { ascending: false });
      setProfiles(data || []);
      const { data: updatedSources } = await supabase.from('monitor_sources').select('*').order('created_at', { ascending: false });
      setSources(updatedSources || []);
    } catch (error) { notify(error.message || 'Unable to run scan.', 'error'); }
    setScanBusy(false);
  }

  const visibleProfiles = useMemo(() => {
    return profiles.filter((profile) => {
      if (view === 'saved' && !profile.is_saved) return false;
      if (view === 'watchlist' && !profile.is_watched) return false;
      if (categoryFilter !== 'all' && profile.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && profile.status !== statusFilter) return false;
      if (platformFilter !== 'all' && profile.platform !== platformFilter) return false;
      const haystack = [profile.display_name, profile.headline, profile.organization, profile.excerpt, profile.location, profile.platform, profile.notes].join(' ').toLowerCase();
      return haystack.includes(query.toLowerCase());
    });
  }, [profiles, view, categoryFilter, statusFilter, platformFilter, query]);

  function exportCsv() {
    const cols = ['display_name', 'headline', 'organization', 'category', 'platform', 'source_url', 'location', 'status', 'relevance_score', 'is_saved', 'is_watched', 'contact_permission', 'follow_up_date', 'notes'];
    const lines = [cols.join(','), ...visibleProfiles.map((p) => cols.map((c) => `"${String(p[c] ?? '').replace(/"/g, '""')}"`).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'sp-consultancy-profiles.csv'; a.click(); URL.revokeObjectURL(url);
  }

  const savedCount = profiles.filter((p) => p.is_saved).length;
  const watchCount = profiles.filter((p) => p.is_watched).length;
  const newCount = profiles.filter((p) => p.status === 'new').length;
  const relevantCount = profiles.filter((p) => ['relevant', 'contacted'].includes(p.status)).length;

  if (!ready) return <div className="boot"><div className="brand-mark">SP</div><LoaderCircle className="spin" size={20}/><span>Opening your workspace…</span></div>;
  if (!demoMode && !user) {
    return <main className="auth-shell"><div className="auth-visual"><div className="auth-brand"><div className="brand-mark">SP</div><div><strong>SP Consultancy</strong><span>Lead intelligence workspace</span></div></div><div className="auth-copy"><div className="eyebrow light"><Sparkles size={14}/> YOUR LEAD DESK</div><h1>Find the signal.<br/><em>Build relationships.</em></h1><p>A focused workspace for publicly shared career opportunities and insurance enquiries across India.</p><div className="auth-feature"><ShieldCheck size={18}/><span>Private team workspace with database-level access controls</span></div></div><span className="auth-bottom">SP CONSULTANCY · INDIA</span></div><div className="auth-panel"><form className="auth-card" onSubmit={handleLogin}><div className="eyebrow">TEAM ACCESS</div><h2>Welcome back</h2><p>Sign in with the account created by your workspace administrator.</p><label>Email address<input autoComplete="username" type="email" required value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="you@company.com"/></label><label>Password<div className="password-wrap"><input autoComplete="current-password" type={showPassword ? 'text' : 'password'} required value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} placeholder="Enter your password"/><button type="button" className="icon-button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></label><button className="primary-button full" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17}/> : 'Sign in'} <ArrowUpRight size={16}/></button><div className="auth-note"><ShieldCheck size={15}/> New team accounts are created in Supabase by an administrator. Public sign-up is not enabled.</div></form></div>{message && <Toast message={message}/>}</main>;
  }

  const nav = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profiles', label: 'All profiles', icon: Users, count: profiles.length },
    { id: 'saved', label: 'Saved profiles', icon: Bookmark, count: savedCount },
    { id: 'watchlist', label: 'Watchlist', icon: Eye, count: watchCount },
    { id: 'sources', label: 'RSS monitoring', icon: Rss, count: sources.length },
  ];
  const title = nav.find((n) => n.id === view)?.label || (view === 'settings' ? 'Workspace settings' : 'Overview');

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><div className="brand-mark">SP</div><div><strong>SP Consultancy</strong><span>Lead intelligence</span></div></div>
        <div className="workspace-chip"><div className="workspace-avatar">SC</div><div><b>India workspace</b><small>{demoMode ? 'Local demo mode' : 'Connected workspace'}</small></div><ChevronDown size={15}/></div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav">
          {nav.map((item) => { const Icon = item.icon; return <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} onClick={() => setView(item.id)}><Icon size={17}/><span>{item.label}</span>{item.count !== undefined && <small>{item.count}</small>}</button>; })}
        </nav>
        <div className="sidebar-spacer"/>
        <div className="monitor-mini"><div className="mini-icon"><Activity size={16}/></div><div><b>Monitoring cadence</b><span>Every 15 minutes</span></div><span className="live-dot"/></div>
        <button className={`nav-item ${view === 'settings' ? 'active' : ''}`} onClick={() => setView('settings')}><Settings2 size={17}/><span>Settings & setup</span></button>
        <div className="sidebar-user"><div className="user-avatar">{demoMode ? 'D' : (user?.email?.[0] || 'U').toUpperCase()}</div><div className="user-meta"><b>{demoMode ? 'Demo workspace' : (user?.email || 'Team member')}</b><span>{demoMode ? 'This browser only' : 'Authenticated team member'}</span></div>{!demoMode && <button className="icon-button" title="Sign out" onClick={handleLogout}><LogOut size={16}/></button>}</div>
      </aside>

      <section className="main-area">
        <header className="topbar"><div className="mobile-brand"><div className="brand-mark">SP</div><b>SP Consultancy</b></div><div className="breadcrumb"><span>Workspace</span><span className="slash">/</span><b>{title}</b></div><div className="top-actions"><div className={`connection-pill ${demoMode ? 'demo' : ''}`}><span className="live-dot"/>{demoMode ? 'Local demo' : 'Database connected'}</div><button className="icon-button notification-button" title="Notifications"><Bell size={17}/><i/></button><div className="top-avatar">{demoMode ? 'D' : (user?.email?.[0] || 'U').toUpperCase()}</div></div></header>

        <div className="page-content">
          {demoMode && <div className="demo-banner"><AlertCircle size={16}/><span><b>Demo mode:</b> changes are saved only in this browser. Connect Supabase to enable secure shared profiles across your team.</span><button onClick={() => setView('settings')}>Connect database <ArrowUpRight size={14}/></button></div>}

          {view === 'overview' && <>
            <div className="page-heading"><div><div className="eyebrow">YOUR DAILY WORKSPACE</div><h1>Good to see you<span className="heading-period">.</span></h1><p>Here's what's happening across your India-wide discovery workspace.</p></div><button className="primary-button" onClick={openNewProfile}><Plus size={17}/> Add profile</button></div>
            <div className="metric-grid">
              <Metric icon={Users} label="Total profiles" value={profiles.length} helper="All saved discoveries" tint="blue"/>
              <Metric icon={Sparkles} label="New to review" value={newCount} helper="Awaiting your review" tint="violet"/>
              <Metric icon={Bookmark} label="Saved profiles" value={savedCount} helper="Kept for quick access" tint="amber"/>
              <Metric icon={CheckCircle2} label="Relevant" value={relevantCount} helper="Marked relevant / contacted" tint="green"/>
            </div>
            <div className="overview-grid">
              <div className="panel recent-panel"><div className="panel-heading"><div><h2>Recent profiles</h2><p>Latest opportunities added to your workspace</p></div><button className="text-button" onClick={() => setView('profiles')}>View all <ArrowUpRight size={14}/></button></div><ProfileTable profiles={profiles.slice(0, 5)} onEdit={openEditProfile} onDelete={deleteProfile} onFlag={toggleProfileFlag} onStatus={changeStatus}/>{profiles.length === 0 && <EmptyState icon={FileSearch} title="Your profile desk is ready" text="Add a public opportunity or connect RSS sources to start building your review queue." action="Add your first profile" onAction={openNewProfile}/>}</div>
              <div className="panel side-panel"><div className="panel-heading"><div><h2>Discovery sources</h2><p>Feeds configured for monitoring</p></div><button className="icon-button" title="Manage feeds" onClick={() => setView('sources')}><ArrowUpRight size={16}/></button></div><div className="source-summary"><div className="source-summary-icon"><Rss size={19}/></div><div><b>{sources.length} sources added</b><span>{sources.filter((s) => s.is_active).length} active · {sources.filter((s) => !s.is_active).length} paused</span></div></div><div className="cadence-row"><div><Clock3 size={15}/><span>Scan cadence</span></div><b>Every 15 min</b></div><div className="cadence-row"><div><Globe2 size={15}/><span>Coverage</span></div><b>India</b></div><button className="outline-button full" onClick={() => setView('sources')}><Settings2 size={15}/> Manage RSS sources</button><div className="privacy-callout"><ShieldCheck size={16}/><span>Review public content before contacting anyone. Record contact permission only when explicitly given.</span></div></div>
            </div>
            <div className="bottom-tip"><div className="tip-icon"><Zap size={17}/></div><div><b>Keep your pipeline useful</b><span>Save relevant profiles, add a follow-up date, and record consent before any direct outreach.</span></div><button className="text-button" onClick={() => setView('watchlist')}>Open watchlist <ArrowUpRight size={14}/></button></div>
          </>}

          {(view === 'profiles' || view === 'saved' || view === 'watchlist') && <>
            <div className="page-heading compact"><div><div className="eyebrow">PROFILE MANAGEMENT</div><h1>{title}<span className="heading-period">.</span></h1><p>Review public opportunities, organize useful profiles and track next steps.</p></div><button className="primary-button" onClick={openNewProfile}><Plus size={17}/> Add profile</button></div>
            <div className="toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names, roles, companies, notes…"/><kbd>⌘ K</kbd></div><button className={`filter-button ${showFilters ? 'selected' : ''}`} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16}/> Filters {(categoryFilter !== 'all' || statusFilter !== 'all' || platformFilter !== 'all') && <i/>}</button><button className="outline-button" onClick={exportCsv}><ArrowDownToLine size={15}/> Export</button></div>
            {showFilters && <div className="filter-panel"><label>Category<select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label><label>Status<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option>{STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label><label>Source<select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)}><option value="all">All sources</option>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></label><button className="text-button" onClick={() => { setCategoryFilter('all'); setStatusFilter('all'); setPlatformFilter('all'); setQuery(''); }}>Clear filters</button></div>}
            <div className="list-toolbar"><span><b>{visibleProfiles.length}</b> {visibleProfiles.length === 1 ? 'profile' : 'profiles'} shown</span><span>Sorted by recently added</span></div>
            <div className="panel table-panel"><ProfileTable profiles={visibleProfiles} onEdit={openEditProfile} onDelete={deleteProfile} onFlag={toggleProfileFlag} onStatus={changeStatus}/>{visibleProfiles.length === 0 && <EmptyState icon={FileSearch} title="No matching profiles" text={profiles.length ? 'Try changing your search or filters.' : 'Add your first public opportunity to start building your profile library.'} action={profiles.length ? 'Clear filters' : 'Add a profile'} onAction={profiles.length ? () => { setQuery(''); setCategoryFilter('all'); setStatusFilter('all'); setPlatformFilter('all'); } : openNewProfile}/>}</div>
          </>}

          {view === 'sources' && <>
            <div className="page-heading compact"><div><div className="eyebrow">AUTOMATED DISCOVERY</div><h1>RSS monitoring<span className="heading-period">.</span></h1><p>Manage public RSS feeds that the scanner is allowed to read.</p></div><div className="heading-actions"><button className="outline-button" onClick={runScan} disabled={scanBusy || demoMode}><RefreshCw size={15} className={scanBusy ? 'spin' : ''}/> {scanBusy ? 'Scanning…' : 'Run scan now'}</button><button className="primary-button" onClick={() => { setSourceForm(emptySource); setSourceModal(true); }}><Plus size={17}/> Add source</button></div></div>
            <div className="monitor-status"><div className="monitor-status-icon"><Activity size={20}/></div><div className="monitor-status-copy"><b>Monitoring schedule configured</b><span>Target interval: 15 minutes · Geographic focus: India · New discoveries enter the review queue.</span></div><div className="schedule-chip"><span className="live-dot"/> 15 MIN</div></div>
            <div className="panel sources-panel"><div className="panel-heading"><div><h2>Your feeds</h2><p>{sources.length} feed sources configured</p></div><span className="muted-label">{sources.filter((s) => s.is_active).length} active</span></div>
              {sources.length === 0 ? <EmptyState icon={Rss} title="No feeds connected yet" text="Add a public RSS feed URL or use one of the suggested Google News searches below." action="Add RSS source" onAction={() => setSourceModal(true)}/> : <div className="feed-list">{sources.map((source) => <div className="feed-row" key={source.id}><div className="feed-icon"><Rss size={17}/></div><div className="feed-main"><b>{source.name}</b><span>{safeHost(source.feed_url)} · {categoryLabel(source.category)}</span>{source.last_error && <small className="feed-error">Last scan: {source.last_error}</small>}<a href={source.feed_url} target="_blank" rel="noreferrer">View feed <ExternalLink size={11}/></a></div><div className="feed-last"><span className={`status-dot ${source.is_active ? 'on' : ''}`}/><b>{source.is_active ? 'Active' : 'Paused'}</b><small>{timeAgo(source.last_scanned_at)}</small></div><div className="feed-actions"><button className="small-action" onClick={() => toggleSource(source)}>{source.is_active ? <><EyeOff size={14}/> Pause</> : <><Eye size={14}/> Activate</>}</button><button className="small-action danger-text" onClick={() => deleteSource(source)}><Trash2 size={14}/></button></div></div>)}</div>}
            </div>
            <div className="suggested-heading"><div><h2>Suggested public feeds</h2><p>India-focused Google News RSS searches to add with one click.</p></div></div>
            <div className="suggested-grid">{SUGGESTED_FEEDS.map((feed) => { const exists = sources.some((s) => s.feed_url === feed.feed_url); return <div className="suggested-card" key={feed.feed_url}><div className="suggested-icon"><Globe2 size={17}/></div><div><b>{feed.name}</b><span>{categoryLabel(feed.category)}</span></div><button className="suggested-add" disabled={exists} onClick={() => addSuggestedFeed(feed)}>{exists ? <Check size={15}/> : <Plus size={15}/>}</button></div>; })}</div>
            <div className="notice-card"><ShieldCheck size={17}/><div><b>Source access and privacy</b><span>Only add feeds you are authorized to read. RSS discovery captures public listing/post details and source links; it does not harvest phone numbers, email addresses, private profiles or login-only content.</span></div></div>
          </>}

          {view === 'settings' && <>
            <div className="page-heading compact"><div><div className="eyebrow">WORKSPACE CONFIGURATION</div><h1>Settings & setup<span className="heading-period">.</span></h1><p>Connect shared storage and configure the scheduled scanner.</p></div></div>
            <div className="settings-grid"><div className="panel settings-panel"><div className="settings-title"><div className="settings-icon"><DatabaseIcon/></div><div><h2>Supabase database</h2><p>Shared team profiles and RSS sources</p></div><span className={`tag ${demoMode ? 'warning' : 'good'}`}>{demoMode ? 'Not connected' : 'Connected'}</span></div>{demoMode ? <><p className="settings-description">This deployment is currently using browser storage. Connect Supabase to sync profiles across your devices and team members.</p><ol className="setup-steps"><li>Create a Supabase project.</li><li>Run <code>supabase/schema.sql</code> in SQL Editor.</li><li>Add the public URL and anon key to Vercel environment variables.</li><li>Redeploy the latest GitHub commit.</li></ol><a className="outline-button inline-button" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase <ExternalLink size={14}/></a></> : <div className="connected-note"><CheckCircle2 size={17}/> Supabase credentials detected. Your profiles are stored in the shared database with Row Level Security.</div>}</div>
              <div className="panel settings-panel"><div className="settings-title"><div className="settings-icon purple"><Clock3/></div><div><h2>15-minute scanner</h2><p>Scheduled feed ingestion</p></div><span className="tag warning">Setup required</span></div><p className="settings-description">The scan endpoint is included. Configure an external scheduler to call it every 15 minutes on the free Vercel plan, or use an eligible Vercel Schedules configuration in your account.</p><div className="code-line"><code>POST /api/scan</code><span>Bearer token required</span></div><p className="settings-footnote">Set <code>SCAN_SECRET</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code> and <code>RSS_ALLOWED_HOSTS</code> in Vercel. Keep all server secrets private.</p><a className="outline-button inline-button" href="https://cron-job.org/" target="_blank" rel="noreferrer">Open cron-job.org <ExternalLink size={14}/></a></div>
              <div className="panel settings-panel"><div className="settings-title"><div className="settings-icon amber"><ShieldCheck/></div><div><h2>Team access & privacy</h2><p>Controlled access to the lead desk</p></div></div><ul className="privacy-list"><li>Disable public sign-ups in Supabase Auth.</li><li>Create team users from the Supabase dashboard.</li><li>Use Row Level Security; the app does not expose service-role keys.</li><li>Store public post references, not private or sensitive personal data.</li><li>Record permission before direct contact and honour opt-outs.</li></ul></div>
              <div className="panel settings-panel"><div className="settings-title"><div className="settings-icon green"><FileSearch/></div><div><h2>Workspace data</h2><p>Export your current profile view</p></div></div><p className="settings-description">Download a CSV of profiles currently stored in the workspace.</p><button className="outline-button inline-button" onClick={exportCsv}><ArrowDownToLine size={15}/> Export profiles CSV</button></div></div>
          </>}
        </div>
      </section>
      {profileModal && <Modal title={editingProfile ? 'Edit profile' : 'Add a profile'} onClose={() => setProfileModal(false)}><form className="record-form" onSubmit={saveProfile}><div className="form-grid"><FormField label="Public display name / listing name" required><input value={profileForm.display_name} onChange={(e) => setProfileForm({ ...profileForm, display_name: e.target.value })} placeholder="Name shown publicly, or listing name"/></FormField><FormField label="Role / post headline" required full><input value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} placeholder="e.g. Looking for insurance advisor opportunities"/></FormField><FormField label="Company / organization"><input value={profileForm.organization || ''} onChange={(e) => setProfileForm({ ...profileForm, organization: e.target.value })} placeholder="Optional"/></FormField><FormField label="Category"><select value={profileForm.category} onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></FormField><FormField label="Source platform"><select value={profileForm.platform} onChange={(e) => setProfileForm({ ...profileForm, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></FormField><FormField label="Location"><input value={profileForm.location || ''} onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })} placeholder="City / State / India"/></FormField><FormField label="Public source URL" full><input type="url" value={profileForm.source_url || ''} onChange={(e) => setProfileForm({ ...profileForm, source_url: e.target.value })} placeholder="https://…"/><small>Link to the public post or listing. Do not paste private profile data.</small></FormField><FormField label="Status"><select value={profileForm.status} onChange={(e) => setProfileForm({ ...profileForm, status: e.target.value })}>{STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></FormField><FormField label="Relevance (0–100)"><input type="number" min="0" max="100" value={profileForm.relevance_score} onChange={(e) => setProfileForm({ ...profileForm, relevance_score: e.target.value })}/></FormField><FormField label="Follow-up date"><input type="date" value={profileForm.follow_up_date || ''} onChange={(e) => setProfileForm({ ...profileForm, follow_up_date: e.target.value })}/></FormField><FormField label="Public excerpt / context" full><textarea rows="3" value={profileForm.excerpt || ''} onChange={(e) => setProfileForm({ ...profileForm, excerpt: e.target.value })} placeholder="Brief summary of what was publicly shared…"/></FormField><FormField label="Internal notes" full><textarea rows="3" value={profileForm.notes || ''} onChange={(e) => setProfileForm({ ...profileForm, notes: e.target.value })} placeholder="Follow-up context for your team…"/></FormField></div><div className="check-options"><label><input type="checkbox" checked={!!profileForm.is_saved} onChange={(e) => setProfileForm({ ...profileForm, is_saved: e.target.checked })}/> Save to saved profiles</label><label><input type="checkbox" checked={!!profileForm.is_watched} onChange={(e) => setProfileForm({ ...profileForm, is_watched: e.target.checked })}/> Add to watchlist</label><label className="consent-check"><input type="checkbox" checked={!!profileForm.contact_permission} onChange={(e) => setProfileForm({ ...profileForm, contact_permission: e.target.checked })}/> Person has explicitly consented to be contacted</label></div><div className="form-footer"><span><ShieldCheck size={14}/> No phone/email fields are collected by this form.</span><div><button type="button" className="outline-button" onClick={() => setProfileModal(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin"/> : <Check size={16}/>} {editingProfile ? 'Save changes' : 'Add profile'}</button></div></div></form></Modal>}
      {sourceModal && <Modal title="Add RSS monitoring source" onClose={() => setSourceModal(false)}><form className="record-form" onSubmit={(e) => { e.preventDefault(); addSource(sourceForm); }}><div className="form-grid"><FormField label="Source name" required full><input value={sourceForm.name} onChange={(e) => setSourceForm({ ...sourceForm, name: e.target.value })} placeholder="e.g. Insurance careers – India"/></FormField><FormField label="RSS feed URL" required full><input type="url" value={sourceForm.feed_url} onChange={(e) => setSourceForm({ ...sourceForm, feed_url: e.target.value })} placeholder="https://example.com/feed.xml"/><small>Use a public HTTPS RSS/Atom feed.</small></FormField><FormField label="Platform"><select value={sourceForm.platform} onChange={(e) => setSourceForm({ ...sourceForm, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></FormField><FormField label="Opportunity category"><select value={sourceForm.category} onChange={(e) => setSourceForm({ ...sourceForm, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></FormField></div><div className="feed-frequency"><Clock3 size={15}/><span>Target scan frequency</span><b>Every 15 minutes</b></div><div className="form-footer"><span><ShieldCheck size={14}/> Only add feeds you're permitted to access.</span><div><button type="button" className="outline-button" onClick={() => setSourceModal(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin"/> : <Plus size={16}/>} Add source</button></div></div></form></Modal>}
      {message && <Toast message={message}/>}
    </main>
  );
}

function Metric({ icon: Icon, label, value, helper, tint }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><div className={`metric-icon ${tint}`}><Icon size={18}/></div></div><div className="metric-value">{value}</div><div className="metric-helper">{helper}</div></div>;
}
function ProfileTable({ profiles, onEdit, onDelete, onFlag, onStatus }) {
  if (!profiles.length) return null;
  return <div className="table-scroll"><table className="profile-table"><thead><tr><th>PROFILE / OPPORTUNITY</th><th>CATEGORY</th><th>SOURCE</th><th>STATUS</th><th>FOLLOW-UP</th><th>QUICK ACTIONS</th></tr></thead><tbody>{profiles.map((p) => <tr key={p.id}><td><div className="profile-cell"><div className="profile-initial">{(p.display_name || 'P').trim().slice(0, 1).toUpperCase()}</div><div className="profile-text"><b>{p.headline || p.display_name}</b><span>{p.display_name}{p.organization ? ` · ${p.organization}` : ''}</span><small>{p.location || 'India'}{p.contact_permission ? ' · Contact permission recorded' : ''}</small></div></div></td><td><span className={`category-tag ${p.category}`}>{categoryLabel(p.category)}</span></td><td><span className="platform-name">{p.platform || 'Other'}</span></td><td><select className={`status-select ${p.status}`} value={p.status || 'new'} onChange={(e) => onStatus(p, e.target.value)}>{STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></td><td><span className="date-cell">{p.follow_up_date ? <><CalendarDays size={13}/>{prettyDate(p.follow_up_date)}</> : '—'}</span></td><td><div className="row-actions"><button className={`row-icon ${p.is_saved ? 'marked' : ''}`} title={p.is_saved ? 'Remove saved' : 'Save profile'} onClick={() => onFlag(p, 'is_saved')}><Bookmark size={15} fill={p.is_saved ? 'currentColor' : 'none'}/></button><button className={`row-icon ${p.is_watched ? 'marked' : ''}`} title={p.is_watched ? 'Remove from watchlist' : 'Add to watchlist'} onClick={() => onFlag(p, 'is_watched')}><Eye size={15}/></button>{p.source_url && <a className="row-icon" href={p.source_url} target="_blank" rel="noreferrer" title="Open source"><ExternalLink size={15}/></a>}<button className="row-icon" title="Edit profile" onClick={() => onEdit(p)}><Pencil size={15}/></button><button className="row-icon danger" title="Delete profile" onClick={() => onDelete(p)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>;
}
function EmptyState({ icon: Icon, title, text, action, onAction }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={22}/></div><h3>{title}</h3><p>{text}</p>{action && <button className="outline-button" onClick={onAction}><Plus size={15}/>{action}</button>}</div>;
}
function Modal({ title, children, onClose }) {
  useEffect(() => { const onKey = (event) => { if (event.key === 'Escape') onClose(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className="modal-card"><div className="modal-heading"><div><div className="eyebrow">SP CONSULTANCY</div><h2>{title}</h2></div><button className="icon-button" onClick={onClose}><X size={19}/></button></div>{children}</div></div>;
}
function FormField({ label, required, full, children }) { return <label className={`form-field ${full ? 'full' : ''}`}><span>{label}{required && <i>*</i>}</span>{children}</label>; }
function Toast({ message }) { return <div className={`toast ${message.type === 'error' ? 'error' : ''}`}>{message.type === 'error' ? <AlertCircle size={17}/> : <CheckCircle2 size={17}/>}<span>{message.text}</span></div>; }
function DatabaseIcon() { return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>; }
