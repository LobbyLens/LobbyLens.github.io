import { useRef, useState } from 'react';
import { ArrowRight, Camera, Download, Plus, Trash2, Upload } from 'lucide-react';
import type { AppData, Page } from '../App';
import type { ApplicationSettings, CourierConfig, Parcel, Resident } from '../types';
import { defaultSettings, parseValidUnits } from '../config/building';
import { defaultCouriers } from '../config/couriers/defaults';
import { classifyCourier, safeRegex, validateCouriers } from '../services/courierClassification';
import { storage } from '../services/storage';
import { APPLE_OCR_PATH, APPLE_SHORTCUT_INSTALL_URL, APPLE_SHORTCUT_URL } from '../config/appleShortcut';
import { AppDialog } from '../components/AppDialog';
import { getStorageLocations, parseStorageLocations } from '../config/storageLocations';
import { ManualParcelDialog } from '../components/ManualParcelDialog';
import { newId } from '../utils/id';
import { downloadCsv, downloadJson, parseCsv } from '../utils/download';
import { prepareResidentImport, residentImportColumns, type ResidentImportPlan } from '../services/residentDirectoryImport';
type Update = <K extends keyof AppData>(key: K, value: AppData[K]) => Promise<void>;
const day = (v: string) => new Date(v).toLocaleDateString();
const today = () => new Date().toLocaleDateString();
const dateTime = (v?: string) => v ? new Date(v).toLocaleString() : '—';

export function DashboardPage({ data, navigate }: { data: AppData; navigate: (p: Page) => void }) {
  const shortcutReturnPrefix = `${window.location.origin}${APPLE_OCR_PATH}/#ocr=`;
  const [shortcutOpen, setShortcutOpen] = useState(() => {
    try { return localStorage.getItem('lobbylens-shortcut-setup-hidden') !== 'true'; }
    catch { return true; }
  });
  function showShortcutSetup(open: boolean) {
    setShortcutOpen(open);
    try { localStorage.setItem('lobbylens-shortcut-setup-hidden', String(!open)); } catch { /* The setup can still be toggled on this page. */ }
  }
  const received = data.parcels.filter(p => day(p.receivedAt) === today()).length;
  const awaiting = data.parcels.filter(p => p.status === 'Awaiting collection').length;
  const collected = data.parcels.filter(p => p.status === 'Collected' && p.collectedAt && day(p.collectedAt) === today()).length;
  const appleScans = data.parcels.filter(p => p.ocrSource === 'apple-shortcuts').length;
  const corrections = data.parcels.filter(p => p.manualCorrection).length;
  const distribution = Object.entries(data.parcels.reduce<Record<string, number>>((a, p) => (a[p.courier] = (a[p.courier] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]);
  return <><div className="page-head dashboard-head"><div><div className="eyebrow">Overview</div><h1>Good day, concierge</h1><p>Parcel activity for {data.settings.buildingName}. All figures come from this browser.</p></div></div>
    <section className="card shortcut-setup" aria-labelledby="shortcut-setup-title"><div className="shortcut-setup-heading"><div><div className="eyebrow">iPhone setup</div><h2 id="shortcut-setup-title">LobbyLens shortcut</h2></div><div className="actions"><a className="button primary" href={APPLE_SHORTCUT_URL}><Camera size={15}/> Scan Parcel</a><button className="button small" type="button" aria-expanded={shortcutOpen} aria-controls="shortcut-setup-details" onClick={() => showShortcutSetup(!shortcutOpen)}>{shortcutOpen ? 'Hide setup' : 'Show setup'}</button></div></div>{shortcutOpen && <div id="shortcut-setup-details"><p>Apple OCR scanning currently works only on iPhones. Add the shortcut below. To return automatically in Safari, URL Encode the recognized text, append it to <code>{shortcutReturnPrefix}</code>, and pass the combined text to Open URLs.</p><div className="actions"><a className="button" href={APPLE_SHORTCUT_INSTALL_URL} target="_blank" rel="noopener noreferrer">Add the iPhone shortcut</a><button className="button" type="button" onClick={() => showShortcutSetup(false)}>I’ve installed it</button></div></div>}</section>
    <div className="three-col">{[['Received today', received, 'Confirmed registrations'], ['Awaiting collection', awaiting, 'Current open parcels'], ['Collected today', collected, 'Marked as collected'], ['Apple OCR parcels', appleScans, 'Registered from Shortcuts'], ['Manual corrections', corrections, 'Registered parcels'], ['Total parcels', data.parcels.length, 'Stored on this device']].map(([label, value, hint]) => <div className="card metric" key={label}><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-hint">{hint}</div></div>)}</div>
    <div className="two-col" style={{ marginTop: 20 }}><div className="card"><div className="card-header"><h2 className="m-0">Recent activity</h2><button className="button small ghost" onClick={() => navigate('register')}>View register <ArrowRight size={13}/></button></div>{data.parcels.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Resident</th><th>Courier</th><th>Status</th><th>Received</th></tr></thead><tbody>{data.parcels.slice(0, 6).map(p => <tr key={p.id}><td><strong>{p.recipientName}</strong><br/><span className="muted">Unit {p.unit}</span></td><td>{p.courier}</td><td><Status status={p.status}/></td><td>{dateTime(p.receivedAt)}</td></tr>)}</tbody></table></div> : <div className="empty">No parcels registered yet. Scan a label to begin.</div>}</div>
      <div className="card"><div className="card-header"><h2 className="m-0">Courier distribution</h2><span className="badge">{data.parcels.length} PARCELS</span></div><div className="card-body stack">{distribution.length ? distribution.map(([name, count]) => <div key={name}><div className="detail-row"><span>{name}</span><strong>{count}</strong></div><div className="progress-track" style={{ marginTop: 7 }}><div style={{ width: `${count / data.parcels.length * 100}%` }}/></div></div>) : <div className="empty">Distribution will appear after registration.</div>}<div className="callout">Apple OCR text is processed locally. Resident notifications are simulated in this pilot.</div></div></div></div></>;
}
function Status({ status }: { status: Parcel['status'] }) { return <span className={`badge ${status === 'Awaiting collection' ? 'amber' : status === 'Collected' ? 'green' : 'red'}`}>{status}</span>; }

export function RegisterPage({ data, update }: { data: AppData; update: Update }) {
  const [search, setSearch] = useState(''); const [status, setStatus] = useState('All statuses'); const [courier, setCourier] = useState('All couriers'); const [date, setDate] = useState('');
  const [selected, setSelected] = useState<Parcel | null>(null); const [draft, setDraft] = useState<Parcel | null>(null);
  const [storageChoice, setStorageChoice] = useState(''); const [editError, setEditError] = useState(''); const [adding, setAdding] = useState(false);
  const storageTiles = getStorageLocations(data.settings);
  const filtered = data.parcels.filter(p => `${p.recipientName} ${p.unit} ${p.trackingNumber}`.toLowerCase().includes(search.toLowerCase()) && (status === 'All statuses' || p.status === status) && (courier === 'All couriers' || p.courier === courier) && (!date || p.receivedAt.slice(0, 10) === date));
  async function save(p: Parcel) { await update('parcels', data.parcels.map(x => x.id === p.id ? p : x)); setSelected(p); setDraft(null); }
  function editParcel(p: Parcel) {
    setDraft(p);
    setStorageChoice(storageTiles.some(tile => tile === p.storageLocation) ? p.storageLocation : p.storageLocation ? 'Other' : '');
    setEditError('');
  }
  async function saveDraft() {
    if (!draft) return;
    if (storageChoice === 'Other' && !draft.storageLocation.trim()) { setEditError('Enter the other storage location before saving.'); return; }
    await save({ ...draft, corrected: { ...draft.corrected, recipientName: draft.recipientName, unit: draft.unit, courier: draft.courier, trackingNumber: draft.trackingNumber }, manualCorrection: true });
    setEditError('');
  }
  async function setStatusFor(p: Parcel, next: Parcel['status']) {
    const updated = { ...p, status: next, collectedAt: next === 'Collected' ? new Date().toISOString() : undefined };
    await update('parcels', data.parcels.map(parcel => parcel.id === p.id ? updated : parcel));
    setSelected(null);
    setDraft(null);
  }
  return <><div className="page-head"><div><div className="eyebrow">Operations</div><h1>Parcel register</h1><p>Search, update and export confirmed parcel records.</p></div><div className="actions"><button className="button primary" onClick={() => setAdding(true)}><Plus size={15}/> Add parcel</button><button className="button" onClick={() => downloadCsv('lobbylens-parcels.csv', ['ID','Recipient','Unit','Courier','Tracking','Received','Status','Collected','Storage','Notes','OCR Source'], filtered.map(p => [p.id,p.recipientName,p.unit,p.courier,p.trackingNumber,p.receivedAt,p.status,p.collectedAt,p.storageLocation,p.notes,p.ocrSource || 'legacy']))}><Download size={15}/> Export CSV</button></div></div>
    <div className="card"><div className="card-body field-grid four"><div className="field"><label htmlFor="parcel-search">Search</label><input id="parcel-search" className="input" placeholder="Name, unit or tracking" value={search} onChange={e => setSearch(e.target.value)}/></div><div className="field"><label htmlFor="status-filter">Status</label><select id="status-filter" className="select" value={status} onChange={e => setStatus(e.target.value)}>{['All statuses','Awaiting collection','Collected','Returned'].map(s => <option key={s}>{s}</option>)}</select></div><div className="field"><label htmlFor="courier-filter">Courier</label><select id="courier-filter" className="select" value={courier} onChange={e => setCourier(e.target.value)}><option>All couriers</option>{[...new Set(data.parcels.map(p => p.courier))].map(s => <option key={s}>{s}</option>)}</select></div><div className="field date-filter-field"><label htmlFor="date-filter">Received date</label><input id="date-filter" className="input date-filter-input" type="date" value={date} onChange={e => setDate(e.target.value)}/></div></div></div>
    <div className="card desktop-table" style={{ marginTop: 16 }}><div className="table-wrap"><table className="table"><thead><tr><th>Recipient</th><th>Courier</th><th>Tracking</th><th>Received</th><th>Storage</th><th>Status</th><th>Collected</th><th></th></tr></thead><tbody>{filtered.map(p => <tr key={p.id}><td><strong>{p.recipientName}</strong><br/><span className="muted">Unit {p.unit}</span></td><td>{p.courier}</td><td>{p.trackingNumber || '—'}</td><td>{dateTime(p.receivedAt)}</td><td>{p.storageLocation || '—'}</td><td><Status status={p.status}/></td><td>{dateTime(p.collectedAt)}</td><td><div className="actions"><button className="button small" onClick={() => { setSelected(p); setDraft(null); }}>Details</button>{p.status !== 'Collected' && <button className="button small primary" onClick={() => setStatusFor(p, 'Collected')}>Mark collected</button>}</div></td></tr>)}</tbody></table>{!filtered.length && <div className="empty">No parcels match these filters.</div>}</div></div>
    <div className="mobile-cards" style={{ marginTop: 16 }}>{filtered.map(p => <div className="card" key={p.id}><div className="card-body"><div className="detail-row"><strong>{p.recipientName} · {p.unit}</strong><Status status={p.status}/></div><div className="parcel-card-meta small muted"><div className="parcel-card-identifiers"><span>{p.courier}</span><span aria-hidden="true">·</span><span>{p.trackingNumber || 'No tracking'}</span></div><div>Received {dateTime(p.receivedAt)}</div><div>Storage {p.storageLocation || '—'}</div></div><div className="actions parcel-card-actions"><button className="button" onClick={() => { setSelected(p); setDraft(null); }}>View details</button>{p.status !== 'Collected' && <button className="button primary" onClick={() => setStatusFor(p, 'Collected')}>Mark collected</button>}</div></div></div>)}{!filtered.length && <div className="empty">No parcels match these filters.</div>}</div>
    {adding && <ManualParcelDialog data={data} onClose={() => setAdding(false)} saveParcels={parcels => update('parcels', parcels)}/>}
    {selected && <AppDialog title={`Parcel details · ${selected.id.slice(0, 8)}`} onClose={() => { setSelected(null); setDraft(null); }}>
      {draft ? <>
        {editError && <div className="alert danger" role="alert">{editError}</div>}
        <div className="field-grid three">{(['recipientName','unit','courier','trackingNumber','notes'] as const).map(k => <div className="field" key={k}><label htmlFor={`parcel-${k}`}>{k}</label><input id={`parcel-${k}`} className="input" value={draft[k]} onChange={e => setDraft(d => d ? { ...d, [k]: e.target.value } : d)}/></div>)}</div>
        <fieldset className="storage-field"><legend>Storage location</legend><div className="storage-tiles">{[...storageTiles, 'Other'].map(tile => <button key={tile} className={`storage-tile ${storageChoice === tile ? 'selected' : ''}`} type="button" aria-pressed={storageChoice === tile} onClick={() => { setStorageChoice(tile); setDraft(current => current ? { ...current, storageLocation: tile === 'Other' ? '' : tile } : current); setEditError(''); }}>{tile}</button>)}</div>
          {storageChoice === 'Other' && <div className="field"><label htmlFor="parcel-storage-other">Other storage location</label><input id="parcel-storage-other" className="input" value={draft.storageLocation} onChange={e => setDraft(current => current ? { ...current, storageLocation: e.target.value } : current)} placeholder="Enter storage location"/></div>}
        </fieldset>
        <div className="actions"><button className="button primary" onClick={saveDraft}>Save changes</button><button className="button" onClick={() => { setDraft(null); setEditError(''); }}>Cancel</button></div>
      </> : <>
        <div className="field-grid three parcel-detail-grid"><Info label="Recipient" value={`${selected.recipientName} · Unit ${selected.unit}`}/><Info label="Courier" value={selected.courier}/><Info label="Tracking" value={selected.trackingNumber || '—'}/><Info label="Received" value={dateTime(selected.receivedAt)}/><Info label="Collected" value={dateTime(selected.collectedAt)}/><Info label="Storage" value={selected.storageLocation || '—'}/><Info label="Notes" value={selected.notes || '—'}/><Info label="OCR source" value={selected.ocrSource === 'apple-shortcuts' ? 'Apple Shortcuts' : selected.ocrSource === 'browser-tesseract' ? 'Browser OCR' : selected.ocrSource === 'manual' ? 'Manual entry' : 'Legacy record'}/><Info label="OCR duration" value={selected.ocrProcessingMs ? `${(selected.ocrProcessingMs / 1000).toFixed(2)} s` : '—'}/><Info label="Manual correction" value={selected.manualCorrection ? 'Yes' : 'No'}/></div>
        <div className="actions"><button className="button" onClick={() => editParcel(selected)}>Edit details</button>{selected.status !== 'Collected' && <button className="button primary" onClick={() => setStatusFor(selected, 'Collected')}>Mark collected</button>}{selected.status !== 'Returned' && <button className="button" onClick={() => setStatusFor(selected, 'Returned')}>Mark returned</button>}</div>
      </>}
    </AppDialog>}
  </>;
}
function Info({ label, value }: { label: string; value: string }) { return <div className="detail-list"><span className="small muted">{label}</span><strong className="small">{value}</strong></div>; }

const emptyResident = (): Resident => ({ id: newId(), firstName: '', lastName: '', fullName: '', unit: '', aliases: [], email: '', active: true });
export function DirectoryPage({ data, update, importResidents, saveResident }: { data: AppData; update: Update; importResidents: (incoming: Resident[], newUnits: string[]) => Promise<void>; saveResident: (resident: Resident) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [unit, setUnit] = useState('All units');
  const [draft, setDraft] = useState<Resident | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [importPlan, setImportPlan] = useState<ResidentImportPlan | null>(null);
  const [readingImport, setReadingImport] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const filtered = data.residents.filter(r => `${r.fullName} ${r.unit} ${r.aliases.join(' ')}`.toLowerCase().includes(search.toLowerCase()) && (unit === 'All units' || r.unit === unit));
  const allVisibleSelected = filtered.length > 0 && filtered.every(r => selectedIds.has(r.id));
  const linkedParcels = data.parcels.filter(parcel => selectedIds.has(parcel.residentId)).length;

  function toggleSelected(id: string) {
    setSelectedIds(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function toggleVisible() {
    setSelectedIds(current => {
      const next = new Set(current);
      filtered.forEach(resident => { if (allVisibleSelected) next.delete(resident.id); else next.add(resident.id); });
      return next;
    });
  }
  async function save() {
    if (!draft) return;
    const firstName = draft.firstName.trim();
    const lastName = draft.lastName.trim();
    const unit = draft.unit.trim();
    if (!firstName || !lastName || !unit) { setError('Enter a first name, last name and unit.'); return; }
    try {
      await saveResident({ ...draft, firstName, lastName, fullName: `${firstName} ${lastName}`, unit });
      setDraft(null); setError('');
    } catch { setError('Could not save the resident. Check available browser storage and try again.'); }
  }
  async function readImport(file: File) {
    setError(''); setMessage('');
    setReadingImport(true);
    try {
      let rows: unknown[][];
      if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import('read-excel-file/browser');
        rows = await readSheet(file, { worker: false });
      } else if (/\.csv$/i.test(file.name)) {
        rows = parseCsv(await file.text());
      } else throw new Error('Choose an Excel .xlsx or CSV .csv file.');
      setImportPlan(prepareResidentImport(rows, data.residents, data.settings.validUnits));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Resident import failed.'); }
    finally { setReadingImport(false); }
  }
  async function confirmImport() {
    if (!importPlan?.incoming.length) return;
    setImporting(true);
    try {
      await importResidents(importPlan.incoming, importPlan.newUnits);
      setMessage(`Imported ${importPlan.incoming.length} resident${importPlan.incoming.length === 1 ? '' : 's'}${importPlan.skipped ? `; skipped ${importPlan.skipped} duplicate${importPlan.skipped === 1 ? '' : 's'}` : ''}.`);
      setImportPlan(null);
    } catch { setError('Could not save the resident import. Please try again.'); }
    finally { setImporting(false); }
  }
  async function deleteSelected() {
    if (!selectedIds.size) return;
    setDeleting(true);
    try {
      const count = selectedIds.size;
      await update('residents', data.residents.filter(resident => !selectedIds.has(resident.id)));
      setSelectedIds(new Set()); setDeleteOpen(false); setMessage(`Deleted ${count} resident${count === 1 ? '' : 's'}.`); setError('');
    } catch { setError('Could not delete the selected residents. Please try again.'); }
    finally { setDeleting(false); }
  }

  return <>
    <div className="page-head"><div><div className="eyebrow">Building directory</div><h1>Residents</h1><p>{data.residents.filter(r => r.active).length} active residents across {new Set(data.residents.map(r => r.unit)).size} units.</p></div><button className="button primary" onClick={() => { setDraft(emptyResident()); setError(''); }}><Plus size={15}/> Add resident</button></div>
    {error && !draft && <div className="alert danger" role="alert">{error}</div>}
    {message && <div className="alert success" role="status">{message}<button className="icon-button" aria-label="Dismiss message" onClick={() => setMessage('')}>×</button></div>}
    <div className="card"><div className="card-body field-grid three"><div className="field"><label htmlFor="resident-filter">Search</label><input id="resident-filter" className="input" placeholder="Name, alias or unit" value={search} onChange={e => setSearch(e.target.value)}/></div><div className="field"><label htmlFor="unit-filter">Unit</label><select id="unit-filter" className="select" value={unit} onChange={e => setUnit(e.target.value)}><option>All units</option>{data.settings.validUnits.map(u => <option key={u}>{u}</option>)}</select></div><div className="actions resident-import-actions"><button className="button" onClick={() => downloadCsv('lobbylens-residents.csv', [...residentImportColumns], data.residents.map(r => [r.firstName,r.lastName,r.unit,r.aliases.join('|'),r.email,r.active]))}><Download size={14}/> Export CSV</button><button className="button" disabled={readingImport} onClick={() => importRef.current?.click()}><Upload size={14}/> {readingImport ? 'Reading file…' : 'Import residents'}</button><a className="button" href={`${import.meta.env.BASE_URL}resident-import-sample.xlsx`} download><Download size={14}/> Sample Excel</a><input ref={importRef} hidden type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void readImport(file); }}/></div></div></div>
    <p className="small muted" style={{ margin: '8px 0 0' }}>In the sample Excel file, fill the Residents tab. The Examples tab only shows the format.</p>
    <div className="resident-bulk-toolbar"><label className="check"><input type="checkbox" checked={allVisibleSelected} disabled={!filtered.length} onChange={toggleVisible} aria-label="Select all visible residents"/> Select all visible ({filtered.length})</label><span className="small muted">{selectedIds.size} selected</span>{selectedIds.size > 0 && <><button className="button small" onClick={() => setSelectedIds(new Set())}>Clear selection</button><button className="button small danger" onClick={() => setDeleteOpen(true)}><Trash2 size={14}/> Delete selected</button></>}</div>
    <div className="card desktop-table"><div className="table-wrap"><table className="table"><thead><tr><th><span className="sr-only">Select</span></th><th>Resident</th><th>Unit</th><th>Aliases</th><th>Email</th><th>Status</th><th></th></tr></thead><tbody>{filtered.map(r => <tr key={r.id}><td><input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelected(r.id)} aria-label={`Select ${r.fullName}, unit ${r.unit}`}/></td><td><strong>{r.fullName}</strong></td><td>{r.unit}</td><td>{r.aliases.join(', ') || '—'}</td><td>{r.email || '—'}</td><td><span className={`badge ${r.active ? 'green' : 'red'}`}>{r.active ? 'Active' : 'Inactive'}</span></td><td><div className="actions"><button className="button small" onClick={() => { setDraft(r); setError(''); }}>Edit</button><button className="button small" onClick={() => update('residents', data.residents.map(x => x.id === r.id ? { ...x, active: !x.active } : x))}>{r.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}</tbody></table>{!filtered.length && <div className="empty">{data.residents.length ? 'No residents match.' : 'No residents yet. Import a directory or add a resident.'}</div>}</div></div>
    <div className="mobile-cards" style={{ marginTop: 16 }}>{filtered.map(r => <div className="card" key={r.id}><div className="card-body stack resident-mobile-card"><div className="resident-card-top"><input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelected(r.id)} aria-label={`Select ${r.fullName}, unit ${r.unit}`}/><div className="detail-row"><strong>{r.fullName}</strong><span className={`badge ${r.active ? 'green' : 'red'}`}>{r.active ? 'Active' : 'Inactive'}</span></div></div><div className="small muted resident-card-unit">Unit {r.unit}{r.aliases.length ? ` · ${r.aliases.join(', ')}` : ''}</div><div className="actions resident-mobile-actions"><button className="button" onClick={() => { setDraft(r); setError(''); }}>Edit</button><button className="button" onClick={() => update('residents', data.residents.map(x => x.id === r.id ? { ...x, active: !x.active } : x))}>{r.active ? 'Deactivate' : 'Activate'}</button></div></div></div>)}{!filtered.length && <div className="empty">{data.residents.length ? 'No residents match.' : 'No residents yet. Import a directory or add a resident.'}</div>}</div>
    {importPlan && <AppDialog title="Review resident import" onClose={() => setImportPlan(null)}><p className="small" style={{ margin: 0 }}>{importPlan.incoming.length} new resident{importPlan.incoming.length === 1 ? '' : 's'} ready to import. {importPlan.skipped} duplicate{importPlan.skipped === 1 ? '' : 's'} will be skipped.{importPlan.newUnits.length > 0 && ` New units: ${importPlan.newUnits.join(', ')}.`}</p>{importPlan.incoming.length > 0 && <div className="import-preview small">{importPlan.incoming.slice(0, 6).map(resident => <div key={resident.id}>{resident.fullName} · Unit {resident.unit}</div>)}{importPlan.incoming.length > 6 && <div className="muted">and {importPlan.incoming.length - 6} more</div>}</div>}<div className="actions"><button className="button primary" disabled={importing || !importPlan.incoming.length} onClick={confirmImport}>{importing ? 'Importing…' : `Import ${importPlan.incoming.length} residents`}</button><button className="button" onClick={() => setImportPlan(null)}>Cancel</button></div></AppDialog>}
    {deleteOpen && <AppDialog title="Delete selected residents" onClose={() => setDeleteOpen(false)}><p style={{ margin: 0 }}>Delete {selectedIds.size} selected resident{selectedIds.size === 1 ? '' : 's'} from this directory?{linkedParcels > 0 && ` ${linkedParcels} existing parcel record${linkedParcels === 1 ? '' : 's'} will keep their saved recipient details.`}</p><div className="actions"><button className="button danger" disabled={deleting} onClick={deleteSelected}><Trash2 size={14}/>{deleting ? 'Deleting…' : `Delete ${selectedIds.size} residents`}</button><button className="button" onClick={() => setDeleteOpen(false)}>Cancel</button></div></AppDialog>}
    {draft && <AppDialog title={data.residents.some(r => r.id === draft.id) ? 'Edit resident' : 'Add resident'} onClose={() => { setDraft(null); setError(''); }}>
      {error && <div className="alert danger" role="alert">{error}</div>}
      <div className="field-grid three resident-editor-grid">{(['firstName','lastName','unit','email'] as const).map(k => <div className="field" key={k}><label htmlFor={`edit-${k}`}>{k}</label><input id={`edit-${k}`} className="input" value={draft[k]} onChange={e => setDraft(d => d ? { ...d, [k]: e.target.value } : d)}/></div>)}<div className="field resident-alias-field"><label htmlFor="aliases">Aliases (separate with |)</label><input id="aliases" className="input" value={draft.aliases.join('|')} onChange={e => setDraft(d => d ? { ...d, aliases: e.target.value.split('|') } : d)}/></div></div>
      <div className="actions"><button className="button primary" onClick={save}>Save resident</button><button className="button" onClick={() => { setDraft(null); setError(''); }}>Cancel</button></div>
    </AppDialog>}
  </>;
}

export function RulesPage({ data, update }: { data: AppData; update: Update }) {
  const [selectedId, setSelectedId] = useState(data.couriers[0]?.id || ''); const [draft, setDraft] = useState<CourierConfig[] | null>(null);
  const [testText, setTestText] = useState(''); const [error, setError] = useState(''); const importRef = useRef<HTMLInputElement>(null);
  const list = draft || data.couriers; const selected = list.find(c => c.id === selectedId) || list[0];
  function editCourier(patch: Partial<CourierConfig>) { setDraft(list.map(c => c.id === selected.id ? { ...c, ...patch } : c)); }
  async function save() { if (!validateCouriers(list)) { setError('Invalid rule configuration. Check regular expressions, weights and field lengths.'); return; } await update('couriers', list); setDraft(null); setError(''); }
  async function importRules(file: File) { try { const parsed: unknown = JSON.parse(await file.text()); if (!validateCouriers(parsed)) throw new Error('Invalid courier rules JSON.'); await update('couriers', parsed); setDraft(null); setSelectedId(parsed[0]?.id || ''); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'Rules import failed.'); } }
  const classification = classifyCourier(testText, list, data.settings.courierThreshold, data.settings.courierMargin);
  return <><div className="page-head"><div><div className="eyebrow">Deterministic configuration</div><h1>Courier rules</h1><p>Teach LobbyLens new label formats with weighted rules.</p></div><div className="actions"><button className="button" onClick={() => downloadJson('lobbylens-courier-rules.json', list)}><Download size={14}/> Export JSON</button><button className="button" onClick={() => importRef.current?.click()}><Upload size={14}/> Import JSON</button><input ref={importRef} hidden type="file" accept="application/json,.json" onChange={e => e.target.files?.[0] && importRules(e.target.files[0])}/></div></div>
    {error && <div className="alert danger">{error}</div>}
    <div className="two-col"><div className="card"><div className="card-header"><h2 className="m-0">Supported couriers</h2><button className="button small" onClick={() => { const id = `custom-${Date.now()}`; setDraft([...list, { id, displayName: 'New courier', rules: [], recipientAnchors: ['SHIP TO'], trackingPatterns: [], templates: [] }]); setSelectedId(id); }}><Plus size={13}/> Add</button></div><div className="card-body stack" style={{ gap: 6 }}>{list.map(c => <button className={`button ${selected?.id === c.id ? 'primary' : ''}`} style={{ justifyContent: 'space-between' }} key={c.id} onClick={() => setSelectedId(c.id)}><span>{c.displayName}</span><span>{c.rules.filter(r => r.enabled).length} rules</span></button>)}</div></div>
      <div className="card"><div className="card-header"><h2 className="m-0">{selected?.displayName || 'Courier'} configuration</h2><span className="badge">HEURISTIC SCORES</span></div><div className="card-body stack">{selected && <><div className="field"><label htmlFor="courier-name">Display name</label><input id="courier-name" className="input" value={selected.displayName} onChange={e => editCourier({ displayName: e.target.value })}/></div><div className="field"><label htmlFor="recipient-anchors">Recipient anchors (one per line)</label><textarea id="recipient-anchors" className="textarea" value={selected.recipientAnchors.join('\n')} onChange={e => editCourier({ recipientAnchors: e.target.value.split('\n').map(x => x.trim()).filter(Boolean) })}/></div><div className="field"><label htmlFor="sender-anchors">Sender anchors to exclude (one per line)</label><textarea id="sender-anchors" className="textarea" value={(selected.senderAnchors || []).join('\n')} onChange={e => editCourier({ senderAnchors: e.target.value.split('\n').map(x => x.trim()).filter(Boolean) })}/></div><RecipientLayoutEditor courier={selected} onChange={editCourier}/><div className="field"><label htmlFor="tracking-patterns">Tracking patterns (one regex per line)</label><textarea id="tracking-patterns" className="textarea" value={selected.trackingPatterns.join('\n')} onChange={e => editCourier({ trackingPatterns: e.target.value.split('\n').map(x => x.trim()).filter(Boolean) })}/></div><div className="section-title" style={{ margin: 0 }}><h2>Identification rules</h2><button className="button small" onClick={() => editCourier({ rules: [...selected.rules, { type: 'keyword', value: '', weight: 30, enabled: true }] })}><Plus size={13}/> Add rule</button></div>{selected.rules.map((rule, i) => <div className="card" key={i}><div className="card-body stack" style={{ padding: 13 }}><div className="field-grid three"><div className="field"><label>Type</label><select className="select" value={rule.type} onChange={e => editCourier({ rules: selected.rules.map((r, j) => j === i ? { ...r, type: e.target.value as 'keyword' | 'regex' } : r) })}><option value="keyword">Keyword</option><option value="regex">Regex</option></select></div><div className="field"><label>Value</label><input className="input" aria-label={`Rule ${i + 1} value`} value={rule.value} onChange={e => editCourier({ rules: selected.rules.map((r, j) => j === i ? { ...r, value: e.target.value } : r) })}/></div><div className="field"><label>Weight</label><input className="input" aria-label={`Rule ${i + 1} weight`} type="number" min="0" max="100" value={rule.weight} onChange={e => editCourier({ rules: selected.rules.map((r, j) => j === i ? { ...r, weight: +e.target.value } : r) })}/></div></div><div className="actions"><label className="check"><input type="checkbox" checked={rule.enabled} onChange={e => editCourier({ rules: selected.rules.map((r, j) => j === i ? { ...r, enabled: e.target.checked } : r) })}/> Enabled</label><button className="button small danger" onClick={() => editCourier({ rules: selected.rules.filter((_, j) => j !== i) })}><Trash2 size={13}/> Remove</button>{rule.type === 'regex' && rule.value && !safeRegex(rule.value) && <span className="badge red">Invalid or unsafe regex</span>}</div></div></div>)}<div className="actions"><button className="button primary" disabled={!draft} onClick={save}>Save rules</button><button className="button" onClick={() => { setDraft(null); setError(''); }}>Discard changes</button><button className="button danger" onClick={() => { if (confirm('Reset all courier rules to defaults?')) { update('couriers', defaultCouriers); setDraft(null); setSelectedId(defaultCouriers[0].id); } }}>Reset defaults</button></div></>}</div></div></div>
    <div className="section-title"><h2>Test classification</h2></div><div className="card"><div className="card-body stack"><div className="field"><label htmlFor="test-rules">Paste sample OCR text</label><textarea id="test-rules" className="textarea" value={testText} onChange={e => setTestText(e.target.value)} placeholder="Paste raw label text here…"/></div><div className="callout"><strong>{classification.courier}</strong> · score {classification.score}. {classification.explanation}</div><pre>{JSON.stringify({ alternatives: classification.alternatives, matchedRules: classification.matchedRules }, null, 2)}</pre></div></div></>;
}

export function SettingsPage({ data, update, reload }: { data: AppData; update: Update; reload: () => Promise<void> }) {
  const [draft, setDraft] = useState<ApplicationSettings>({ ...data.settings, image: { ...data.settings.image } }); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const importRef = useRef<HTMLInputElement>(null);
  const [unitsText, setUnitsText] = useState(data.settings.validUnits.join(', '));
  const [storageText, setStorageText] = useState(getStorageLocations(data.settings).join(', '));
  const change = (k: keyof ApplicationSettings, value: ApplicationSettings[typeof k]) => setDraft(v => ({ ...v, [k]: value }));
  async function save() {
    const validUnits = parseValidUnits(unitsText);
    const storageLocations = parseStorageLocations(storageText);
    if (!draft.buildingName.trim() || !draft.street.trim() || !validUnits.length || !storageLocations.length || storageLocations.some(location => location.toLowerCase() === 'other') || draft.courierThreshold < 0 || draft.fuzzyThreshold < 0 || draft.fuzzyThreshold > 1) {
      setError('Enter a building name, street, valid units and at least one storage location. Storage location names cannot be “Other”. Check numeric thresholds.'); return;
    }
    const saved = { ...draft, validUnits, storageLocations };
    try {
      await update('settings', saved);
      setDraft(saved); setUnitsText(validUnits.join(', ')); setStorageText(storageLocations.join(', ')); setMessage('Settings saved on this device.'); setError('');
    } catch { setError('Could not save settings to this browser. Try again.'); }
  }
  async function importData(file: File) { try { const parsed = JSON.parse(await file.text()); if (!parsed?.settings?.buildingName || !validateCouriers(parsed.couriers) || !Array.isArray(parsed.residents) || !Array.isArray(parsed.parcels) || !Array.isArray(parsed.tests)) throw new Error('Invalid LobbyLens export.');
      if (!confirm('Replace all local LobbyLens data with this import?')) return; await storage.importAll(parsed); await reload(); setDraft({ ...parsed.settings, image: { ...parsed.settings.image } }); setUnitsText(parsed.settings.validUnits.join(', ')); setStorageText(getStorageLocations(parsed.settings).join(', ')); setMessage('Local data imported.'); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Import failed.'); } }
  async function clear(key: 'parcels' | 'tests', label: string) { if (!confirm(`Clear all ${label} on this device?`)) return; await update(key, []); setMessage(`${label} cleared.`); }
  return <><div className="page-head"><div><div className="eyebrow">Local configuration</div><h1>Settings</h1><p>Configure the building and label matching.</p></div><button className="button primary" onClick={save}>Save settings</button></div>{error && <div className="alert danger">{error}</div>}{message && <div className="alert success">{message}</div>}
    <div className="two-col"><div className="stack"><div className="card"><div className="card-header"><h2 className="m-0">Building</h2></div><div className="card-body stack"><div className="field-grid">{(['buildingName','street','city','province','postalCode'] as const).map(k => <div className="field" key={k}><label htmlFor={`setting-${k}`}>{k}</label><input id={`setting-${k}`} className="input" value={draft[k]} onChange={e => change(k, e.target.value)}/></div>)}</div><div className="field"><label htmlFor="valid-units">Valid units (comma separated)</label><textarea id="valid-units" className="textarea" value={unitsText} onChange={e => setUnitsText(e.target.value)}/></div><div className="field"><label htmlFor="storage-locations">Storage locations (comma separated)</label><textarea id="storage-locations" className="textarea" value={storageText} onChange={e => setStorageText(e.target.value)} aria-describedby="storage-locations-help"/><span id="storage-locations-help" className="small muted">These labels appear as storage tiles when you register or edit a parcel. Other is always available.</span></div></div></div>
      <div className="card"><div className="card-header"><h2 className="m-0">Courier and matching thresholds</h2></div><div className="card-body field-grid"><NumberField label="Courier minimum score" value={draft.courierThreshold} onChange={v => change('courierThreshold', v)}/><NumberField label="Score difference" value={draft.courierMargin} onChange={v => change('courierMargin', v)}/><NumberField label="Resident fuzzy threshold" value={draft.fuzzyThreshold} onChange={v => change('fuzzyThreshold', v)} step="0.01"/></div></div></div>
      <div className="stack">
      <div className="card"><div className="card-header"><h2 className="m-0">Data and maintenance</h2></div><div className="card-body stack"><div className="callout">Application data is stored only in the current browser and device. Export a backup before clearing browser storage.</div><div className="actions"><button className="button" onClick={async () => downloadJson('lobbylens-local-data.json', await storage.exportAll())}><Download size={14}/> Export local data</button><button className="button" onClick={() => importRef.current?.click()}><Upload size={14}/> Import local data</button><input ref={importRef} hidden type="file" accept="application/json,.json" onChange={e => e.target.files?.[0] && importData(e.target.files[0])}/></div><div className="divider"/><div className="actions"><button className="button danger" onClick={() => clear('parcels','parcel records')}>Clear parcels</button></div><button className="button danger" onClick={async () => { if (!confirm('Reset settings, residents, courier rules and parcels to building defaults?')) return; await storage.importAll({ settings: defaultSettings, residents: [], couriers: defaultCouriers, parcels: [], tests: [] }); await reload(); setDraft({ ...defaultSettings, image: { ...defaultSettings.image } }); setUnitsText(defaultSettings.validUnits.join(', ')); setStorageText(getStorageLocations(defaultSettings).join(', ')); setMessage('Building data reset.'); }}>Reset all building data</button></div></div></div></div>
  </>;
}
function NumberField({ label, value, onChange, step = '1' }: { label: string; value: number; onChange: (v: number) => void; step?: string }) { const id = label.toLowerCase().replace(/\W/g, '-'); return <div className="field"><label htmlFor={id}>{label}</label><input id={id} className="input" type="number" step={step} value={value} onChange={e => onChange(+e.target.value)}/></div>; }
function RecipientLayoutEditor({ courier, onChange }: { courier: CourierConfig; onChange: (patch: Partial<CourierConfig>) => void }) {
  const layout = courier.recipientLayout;
  if (!layout) return <button className="button" onClick={() => onChange({ recipientLayout: { nameLine: 1, unitAddressLine: 2, postalCityLine: 3, headerKeywords: [] } })}>Add three-line recipient layout</button>;
  const updateLine = (key: 'nameLine' | 'unitAddressLine' | 'postalCityLine', value: number) => onChange({ recipientLayout: { ...layout, [key]: value } });
  return <div className="card"><div className="card-header"><h3 className="m-0">Recipient block line order</h3><button className="button small danger" onClick={() => onChange({ recipientLayout: undefined })}>Remove layout</button></div><div className="card-body stack"><p className="small muted" style={{ margin: 0 }}>Line numbers describe the recipient block. The address and postal line locate it even when OCR misses the courier header.</p><div className="field-grid three"><NumberField label="Resident name line" value={layout.nameLine} onChange={v => updateLine('nameLine', v)}/><NumberField label="Unit and address line" value={layout.unitAddressLine} onChange={v => updateLine('unitAddressLine', v)}/><NumberField label="Postal code and city line" value={layout.postalCityLine} onChange={v => updateLine('postalCityLine', v)}/></div><div className="field"><label htmlFor="layout-headers">Courier headers (one per line)</label><textarea id="layout-headers" className="textarea" value={layout.headerKeywords.join('\n')} onChange={e => onChange({ recipientLayout: { ...layout, headerKeywords: e.target.value.split('\n').map(x => x.trim()).filter(Boolean) } })}/></div></div></div>;
}
