import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { PackageSearch, Camera, ClipboardList, LayoutDashboard, Settings2, SlidersHorizontal, Users, Menu, X } from 'lucide-react';
import { APP_NAME } from './config/app';
import { APPLE_OCR_PATH } from './config/appleShortcut';
import { storage } from './services/storage';
import { defaultSettings } from './config/building';
import type { ApplicationSettings, CourierConfig, OCRTestResult, Parcel, Resident } from './types';
const ScanPage = lazy(() => import('./pages/Scan').then(module => ({ default: module.ScanPage })));
// Browser OCR and OCR Lab remain in the repository but are disconnected during the Apple OCR pilot.
const DashboardPage = lazy(() => import('./pages/Management').then(module => ({ default: module.DashboardPage })));
const RegisterPage = lazy(() => import('./pages/Management').then(module => ({ default: module.RegisterPage })));
const DirectoryPage = lazy(() => import('./pages/Management').then(module => ({ default: module.DirectoryPage })));
const RulesPage = lazy(() => import('./pages/Management').then(module => ({ default: module.RulesPage })));
const SettingsPage = lazy(() => import('./pages/Management').then(module => ({ default: module.SettingsPage })));

export type Page = 'dashboard' | 'scan' | 'apple-ocr' | 'register' | 'residents' | 'rules' | 'settings';
export interface AppData { settings: ApplicationSettings; couriers: CourierConfig[]; residents: Resident[]; parcels: Parcel[]; tests: OCRTestResult[] }
const navigation = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }, { id: 'scan', label: 'Scan Parcel', icon: Camera },
  { id: 'register', label: 'Parcel Register', icon: ClipboardList }, { id: 'residents', label: 'Resident Directory', icon: Users },
  { id: 'rules', label: 'Courier Rules', icon: SlidersHorizontal }, { id: 'settings', label: 'Settings', icon: Settings2 }
] as const;
const isAppleRoute = () => window.location.pathname.replace(/\/(?:index\.html)?\/?$/, '') === APPLE_OCR_PATH;

export default function App({ renderAppleRoute }: { renderAppleRoute?: (onCancel: () => void) => ReactNode }) {
  const [data, setData] = useState<AppData | null>(null); const [page, setPage] = useState<Page>(isAppleRoute() ? 'apple-ocr' : 'dashboard');
  const [menu, setMenu] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => {
    const onUpdateReady = () => setUpdateReady(true);
    window.addEventListener('lobbylens:update-ready', onUpdateReady);
    return () => window.removeEventListener('lobbylens:update-ready', onUpdateReady);
  }, []);
  useEffect(() => {
    if (page === 'apple-ocr' || data) return;
    let active = true;
    Promise.all([storage.settings(), storage.couriers(), storage.residents(), storage.parcels(), storage.tests()])
      .then(([settings, couriers, residents, parcels, tests]) => { if (active) setData({ settings, couriers, residents, parcels, tests }); })
      .catch(() => { if (active) setError('Browser storage could not be opened. Check private browsing or storage permissions.'); });
    return () => { active = false; };
  }, [page, data]);
  useEffect(() => {
    const onPopState = () => setPage(isAppleRoute() ? 'apple-ocr' : 'dashboard');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  useEffect(() => { document.title = page === 'apple-ocr' ? `Apple OCR · ${APP_NAME}` : APP_NAME; }, [page]);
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
  async function saveResidentDirectory(residents: Resident[], newUnits: string[]) {
    if (!data) throw new Error('Workspace is not ready.');
    const settings = { ...data.settings, validUnits: [...new Set([...data.settings.validUnits, ...newUnits])] };
    try {
      await storage.saveResidentDirectory(residents, settings);
      setData(current => current ? { ...current, residents, settings } : current);
      setError('');
    } catch {
      setError('Could not save the resident directory to this browser. Check available storage.');
      throw new Error('Storage failed.');
    }
  }
  async function importResidents(incoming: Resident[], newUnits: string[]) {
    if (!data || !incoming.length) return;
    await saveResidentDirectory([...data.residents, ...incoming], newUnits);
  }
  async function saveResident(resident: Resident) {
    if (!data) throw new Error('Workspace is not ready.');
    const residents = data.residents.some(current => current.id === resident.id)
      ? data.residents.map(current => current.id === resident.id ? resident : current)
      : [...data.residents, resident];
    await saveResidentDirectory(residents, [resident.unit]);
  }
  function navigate(next: Page) {
    if (isAppleRoute() && next !== 'apple-ocr') history.pushState(history.state, '', import.meta.env.BASE_URL);
    setPage(next); setMenu(false); setMessage(''); window.scrollTo(0, 0);
  }
  return <div className="app-shell">
    <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`}>
      <div className="brand"><span className="brand-mark"><PackageSearch size={21}/></span><span><strong>{APP_NAME}</strong><small>Concierge workspace</small></span><button className="icon-button mobile-only ml-auto" aria-label="Close menu" onClick={() => setMenu(false)}><X size={19}/></button></div>
      <nav aria-label="Main navigation">{navigation.map(item => <button key={item.id} className={`nav-item ${page === item.id || (page === 'apple-ocr' && item.id === 'scan') ? 'active' : ''}`} onClick={() => navigate(item.id)}><item.icon size={18}/><span>{item.label}</span></button>)}</nav>
      <div className="sidebar-foot"><span className="status-dot"/> Local pilot <small>Data stays in this browser</small></div>
    </aside>
    {menu && <button className="menu-backdrop" aria-label="Close menu" onClick={() => setMenu(false)}/>}
    <div className="main-area"><header className="topbar"><button className="icon-button mobile-only" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={21}/></button><div className="topbar-title">{page === 'apple-ocr' ? 'Apple OCR parcel scan' : navigation.find(n => n.id === page)?.label}</div><div className="topbar-right"><span className="topbar-building">{data?.settings.buildingName || (page === 'apple-ocr' ? defaultSettings.buildingName : 'Loading building')}</span></div></header>
      <main className="content">{updateReady && <div className="alert success update-ready" role="status"><span>A new LobbyLens version has downloaded. Refresh when you are ready to use it.</span><button className="button small primary" type="button" onClick={() => window.location.reload()}>Refresh app</button></div>}{error && <div className="alert danger" role="alert">{error}</div>}{message && <div className="alert success" role="status">{message}<button onClick={() => setMessage('')} aria-label="Dismiss message">×</button></div>}
        {page === 'apple-ocr' && renderAppleRoute ? renderAppleRoute(() => navigate('dashboard')) : !data ? <div className="card p-8">Opening local workspace…</div> : <Suspense fallback={<div className="card p-8">Opening page…</div>}>
          {page === 'dashboard' && <DashboardPage data={data} navigate={navigate}/>}
          {page === 'scan' && <ScanPage/>}
          {page === 'register' && <RegisterPage data={data} update={update}/>}
          {page === 'residents' && <DirectoryPage data={data} update={update} importResidents={importResidents} saveResident={saveResident}/>}
          {page === 'rules' && <RulesPage data={data} update={update}/>}
          {page === 'settings' && <SettingsPage data={data} update={update} reload={async () => { const [settings, couriers, residents, parcels, tests] = await Promise.all([storage.settings(), storage.couriers(), storage.residents(), storage.parcels(), storage.tests()]); setData({ settings, couriers, residents, parcels, tests }); }}/>}
        </Suspense>}
      </main>
    </div>
  </div>;
}
