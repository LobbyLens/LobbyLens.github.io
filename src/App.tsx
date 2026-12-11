import { lazy, Suspense, useEffect, useState } from 'react';
import { Boxes, Camera, ClipboardList, FlaskConical, LayoutDashboard, Settings2, SlidersHorizontal, Users, Menu, X } from 'lucide-react';
import { APP_NAME } from './config/app';
import { storage } from './services/storage';
import type { ApplicationSettings, CourierConfig, OCRTestResult, Parcel, Resident } from './types';
const ScanPage = lazy(() => import('./pages/Scan').then(module => ({ default: module.ScanPage })));
const OCRLabPage = lazy(() => import('./pages/OCRLab').then(module => ({ default: module.OCRLabPage })));
const DashboardPage = lazy(() => import('./pages/Management').then(module => ({ default: module.DashboardPage })));
const RegisterPage = lazy(() => import('./pages/Management').then(module => ({ default: module.RegisterPage })));
const DirectoryPage = lazy(() => import('./pages/Management').then(module => ({ default: module.DirectoryPage })));
const RulesPage = lazy(() => import('./pages/Management').then(module => ({ default: module.RulesPage })));
const SettingsPage = lazy(() => import('./pages/Management').then(module => ({ default: module.SettingsPage })));

export type Page = 'dashboard' | 'scan' | 'register' | 'residents' | 'rules' | 'lab' | 'settings';
export interface AppData { settings: ApplicationSettings; couriers: CourierConfig[]; residents: Resident[]; parcels: Parcel[]; tests: OCRTestResult[] }
const navigation = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }, { id: 'scan', label: 'Scan Parcel', icon: Camera },
  { id: 'register', label: 'Parcel Register', icon: ClipboardList }, { id: 'residents', label: 'Resident Directory', icon: Users },
  { id: 'rules', label: 'Courier Rules', icon: SlidersHorizontal }, { id: 'lab', label: 'OCR Lab', icon: FlaskConical }, { id: 'settings', label: 'Settings', icon: Settings2 }
] as const;
export default function App() {
  const [data, setData] = useState<AppData | null>(null); const [page, setPage] = useState<Page>('dashboard');
  const [menu, setMenu] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  useEffect(() => { Promise.all([storage.settings(), storage.couriers(), storage.residents(), storage.parcels(), storage.tests()])
    .then(([settings, couriers, residents, parcels, tests]) => setData({ settings, couriers, residents, parcels, tests }))
    .catch(() => setError('Browser storage could not be opened. Check private browsing or storage permissions.')); }, []);
  async function update<K extends keyof AppData>(key: K, value: AppData[K]) {
    try {
      if (key === 'settings') await storage.saveSettings(value as ApplicationSettings);
      if (key === 'couriers') await storage.saveCouriers(value as CourierConfig[]);
      if (key === 'residents') await storage.saveResidents(value as Resident[]);
      if (key === 'parcels') await storage.saveParcels(value as Parcel[]);
      if (key === 'tests') await storage.saveTests(value as OCRTestResult[]);
      setData(d => d ? { ...d, [key]: value } : d); setError('');
    } catch { setError('Could not save to this browser. Check available storage.'); throw new Error('Storage failed.'); }
  }
  function navigate(next: Page) { setPage(next); setMenu(false); setMessage(''); window.scrollTo(0, 0); }
  return <div className="app-shell">
    <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`}>
      <div className="brand"><span className="brand-mark"><Boxes size={21}/></span><span><strong>{APP_NAME}</strong><small>Concierge workspace</small></span><button className="icon-button mobile-only ml-auto" aria-label="Close menu" onClick={() => setMenu(false)}><X size={19}/></button></div>
      <nav aria-label="Main navigation">{navigation.map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><item.icon size={18}/><span>{item.label}</span></button>)}</nav>
      <div className="sidebar-foot"><span className="status-dot"/> Local pilot <small>Data stays in this browser</small></div>
    </aside>
    {menu && <button className="menu-backdrop" aria-label="Close menu" onClick={() => setMenu(false)}/>}
    <div className="main-area"><header className="topbar"><button className="icon-button mobile-only" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={21}/></button><div className="topbar-title">{navigation.find(n => n.id === page)?.label}</div><div className="topbar-right"><span className="topbar-building">{data?.settings.buildingName || 'Loading building'}</span><span className="demo-chip">V0 DEMO</span></div></header>
      <main className="content">{error && <div className="alert danger" role="alert">{error}</div>}{message && <div className="alert success" role="status">{message}<button onClick={() => setMessage('')} aria-label="Dismiss message">×</button></div>}
        {!data ? <div className="card p-8">Opening local workspace…</div> : <Suspense fallback={<div className="card p-8">Opening page…</div>}>
          {page === 'dashboard' && <DashboardPage data={data} navigate={navigate}/>}
          {page === 'scan' && <ScanPage data={data} update={update} notify={setMessage}/>}
          {page === 'register' && <RegisterPage data={data} update={update}/>}
          {page === 'residents' && <DirectoryPage data={data} update={update}/>}
          {page === 'rules' && <RulesPage data={data} update={update}/>}
          {page === 'lab' && <OCRLabPage data={data} update={update}/>}
          {page === 'settings' && <SettingsPage data={data} update={update} reload={async () => { const [settings, couriers, residents, parcels, tests] = await Promise.all([storage.settings(), storage.couriers(), storage.residents(), storage.parcels(), storage.tests()]); setData({ settings, couriers, residents, parcels, tests }); }}/>}
        </Suspense>}
      </main>
    </div>
  </div>;
}
