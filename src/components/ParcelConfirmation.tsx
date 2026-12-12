import { useEffect, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { AppData } from '../App';
import type { ExtractedLabelFields, Parcel } from '../types';
import { matchResident } from '../services/residentMatching';
import { potentialDuplicate } from '../services/parcelManagement';
import { newId } from '../utils/id';

export interface ConfirmationDraft {
  fields: ExtractedLabelFields;
  residentId: string;
  residentSearch: string;
  storageLocation: string;
  storageChoice?: string;
  notes: string;
  duplicateApproved: boolean;
}

type IntakeData = Pick<AppData, 'settings' | 'couriers' | 'residents' | 'parcels'>;
type Source = NonNullable<Parcel['ocrSource']>;
const storageTiles = ['B1', 'B2', 'B3', 'CB', 'BW', 'GN', 'PH'] as const;

export function ParcelConfirmation({ data, original, rawText, source, ocrProcessingMs = 0, image, initialDraft, onDraftChange, saveParcels, onRegistered, notify, actions, onCancel }: {
  data: IntakeData;
  original: ExtractedLabelFields;
  rawText?: string;
  source: Source;
  ocrProcessingMs?: number;
  image?: Blob | null;
  initialDraft?: ConfirmationDraft;
  onDraftChange?: (draft: ConfirmationDraft) => void;
  saveParcels: (parcels: Parcel[]) => Promise<void>;
  onRegistered: (parcel: Parcel) => void;
  notify: (message: string) => void;
  actions?: ReactNode;
  onCancel: () => void;
}) {
  const [fields, setFields] = useState(initialDraft?.fields || original);
  const [residentId, setResidentId] = useState(initialDraft?.residentId ?? (() => {
    const initialMatch = matchResident(original, data.residents, data.settings);
    return initialMatch.status === 'verified' ? initialMatch.suggested?.id || '' : '';
  })());
  const [residentSearch, setResidentSearch] = useState(initialDraft?.residentSearch || '');
  const [storageLocation, setStorageLocation] = useState(initialDraft?.storageLocation || '');
  const [storageChoice, setStorageChoice] = useState(initialDraft?.storageChoice || (storageTiles.some(tile => tile === initialDraft?.storageLocation) ? initialDraft?.storageLocation || '' : initialDraft?.storageLocation ? 'Other' : ''));
  const [notes, setNotes] = useState(initialDraft?.notes || '');
  const [showNotes, setShowNotes] = useState(!!initialDraft?.notes);
  const [showOcrText, setShowOcrText] = useState(false);
  const [showExtractedDetails, setShowExtractedDetails] = useState(false);
  const [duplicateApproved, setDuplicateApproved] = useState(initialDraft?.duplicateApproved || false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const match = matchResident(fields, data.residents, data.settings);
  const chosen = data.residents.find(resident => resident.id === residentId);
  const duplicate = potentialDuplicate(data.parcels, fields.courier, fields.trackingNumber);

  useEffect(() => {
    onDraftChange?.({ fields, residentId, residentSearch, storageLocation, storageChoice, notes, duplicateApproved });
  }, [fields, residentId, residentSearch, storageLocation, storageChoice, notes, duplicateApproved]);

  function edit(key: keyof ExtractedLabelFields, value: string) {
    const next = { ...fields, [key]: value };
    setFields(next);
    if (['recipientName', 'unit', 'street', 'postalCode', 'city', 'province'].includes(key)) {
      const updated = matchResident(next, data.residents, data.settings);
      setResidentId(updated.status === 'verified' ? updated.suggested?.id || '' : '');
    }
    setDuplicateApproved(false);
  }

  async function register() {
    if (saving) return;
    if (!chosen) { setError('Select and confirm a resident before registering.'); return; }
    if (storageChoice === 'Other' && !storageLocation.trim()) { setError('Enter the other storage location before registering.'); return; }
    if (duplicate && !duplicateApproved) { setError('Potential duplicate: confirm the duplicate warning before registering.'); return; }
    const corrected = { ...fields, recipientName: fields.recipientName || chosen.fullName, unit: fields.unit || chosen.unit };
    const manualCorrection = source === 'manual' || (Object.keys(corrected) as (keyof ExtractedLabelFields)[]).some(key => key !== 'warnings' && corrected[key] !== original[key]);
    const parcel: Parcel = {
      id: newId(), trackingNumber: corrected.trackingNumber, courier: corrected.courier,
      residentId: chosen.id, recipientName: corrected.recipientName, unit: corrected.unit,
      receivedAt: new Date().toISOString(), status: 'Awaiting collection', storageLocation, notes,
      ocrProcessingMs, ocrSource: source, original, corrected, manualCorrection,
      ...(data.settings.retainImages && image ? { image } : {})
    };
    setSaving(true);
    try {
      await saveParcels([parcel, ...data.parcels]);
      onRegistered(parcel);
      notify('Parcel registered. Resident notification simulated. No email or SMS was sent.');
    } catch { setError('Parcel could not be saved. Please retry.'); }
    finally { setSaving(false); }
  }

  return <div className="stack">
    {error && <div className="alert danger" role="alert">{error}</div>}
    <div className="card"><div className="card-header"><h2 className="m-0">Resident match</h2><span className={`badge ${match.status === 'verified' ? 'green' : match.status === 'possible' ? 'amber' : 'red'}`}>{match.status.toUpperCase()}</span></div>
      <div className="card-body stack">
        <p className="small muted" style={{ margin: 0 }}>{match.explanation}</p>
        {match.conflicts.length > 0 && <div className="alert danger" style={{ margin: 0 }}>{match.conflicts.join(' · ')}</div>}
        {match.candidates.length > 0 && <div className="stack" style={{ gap: 6 }}>{match.candidates.map(candidate => <button key={candidate.resident.id} type="button" aria-pressed={residentId === candidate.resident.id} className={`button resident-candidate ${residentId === candidate.resident.id ? 'selected' : ''}`} onClick={() => { setResidentSearch(''); setResidentId(candidate.resident.id); }}><span>{candidate.resident.fullName} · Unit {candidate.resident.unit}</span><span className="small muted">{candidate.evidence.join(', ')}</span></button>)}</div>}
        <div className="field"><label htmlFor="resident-search">Search and confirm resident</label><input id="resident-search" className="input" placeholder="Name or unit" value={residentSearch} onChange={event => { const next = event.target.value; setResidentSearch(next); if (chosen && !`${chosen.fullName} ${chosen.unit}`.toLowerCase().includes(next.toLowerCase())) setResidentId(''); }}/>
          <select className="select" aria-label="Confirmed resident" value={residentId} onChange={event => setResidentId(event.target.value)}><option value="">Select a resident…</option>{data.residents.filter(resident => resident.active && `${resident.fullName} ${resident.unit}`.toLowerCase().includes(residentSearch.toLowerCase())).map(resident => <option key={resident.id} value={resident.id}>{resident.fullName} · Unit {resident.unit}</option>)}</select>
        </div>
        <div className="small muted">{fields.courier}{fields.trackingNumber ? ` · Tracking ${fields.trackingNumber}` : ''}</div>
        <fieldset className="storage-field"><legend>Storage location</legend><div className="storage-tiles">{[...storageTiles, 'Other'].map(tile => <button key={tile} className={`storage-tile ${storageChoice === tile ? 'selected' : ''}`} type="button" aria-pressed={storageChoice === tile} onClick={() => { setStorageChoice(tile); setStorageLocation(tile === 'Other' ? '' : tile); }}>{tile}</button>)}</div>
          {storageChoice === 'Other' && <div className="field"><label htmlFor="storage-other">Other storage location</label><input id="storage-other" className="input" value={storageLocation} onChange={event => setStorageLocation(event.target.value)} placeholder="Enter storage location"/></div>}
        </fieldset>
        <div><button className="button ghost small" type="button" aria-expanded={showNotes} onClick={() => setShowNotes(value => !value)}>{showNotes ? 'Hide notes' : notes ? 'View notes' : 'Add notes'}</button></div>
        {showNotes && <div className="field"><label htmlFor="parcel-notes">Notes</label><textarea id="parcel-notes" className="textarea" value={notes} onChange={event => setNotes(event.target.value)} placeholder="Optional parcel notes"/></div>}
        {duplicate && <label className="check alert warning" style={{ margin: 0 }}><input type="checkbox" checked={duplicateApproved} onChange={event => setDuplicateApproved(event.target.checked)}/> Potential duplicate of parcel {duplicate.id.slice(0, 8)}. I reviewed it.</label>}
        <button className="button primary" disabled={saving || !residentId || (!!duplicate && !duplicateApproved)} onClick={register}><Check size={16}/> {saving ? 'Saving…' : 'Confirm & Register Parcel'}</button>
        <div className="actions">{actions}<button className="button ghost" onClick={onCancel}>Cancel</button></div>
      </div>
    </div>
    <div className="actions review-toggles">
      {rawText && <button className="button" type="button" aria-expanded={showOcrText} onClick={() => setShowOcrText(value => !value)}>{showOcrText ? 'Hide OCR text' : 'View OCR text'}</button>}
      <button className="button" type="button" aria-expanded={showExtractedDetails} onClick={() => setShowExtractedDetails(value => !value)}>{showExtractedDetails ? 'Hide extracted details' : 'View extracted details'}</button>
    </div>
    {showOcrText && rawText && <div className="card"><div className="card-header"><h2 className="m-0">Apple OCR text</h2></div><div className="card-body"><pre className="apple-ocr-raw">{rawText}</pre></div></div>}
    {showExtractedDetails && <div className="card"><div className="card-header"><h2 className="m-0">Review extracted details</h2></div>
      <div className="card-body stack">
        {fields.warnings.map(warning => <div className="alert warning" key={warning} style={{ marginBottom: 0 }}>{warning}</div>)}
        <div className="field-grid">
          <Field label="Courier" value={fields.courier} onChange={value => edit('courier', value)} list={['Unknown courier', ...data.couriers.map(c => c.displayName)]}/>
          <Field label="Tracking number" value={fields.trackingNumber} onChange={value => edit('trackingNumber', value)}/>
          <Field label="Recipient name" value={fields.recipientName} onChange={value => edit('recipientName', value)}/>
          <Field label="Unit" value={fields.unit} onChange={value => edit('unit', value)}/>
          <Field label="Street address" value={fields.street} onChange={value => edit('street', value)}/>
          <Field label="Postal code" value={fields.postalCode} onChange={value => edit('postalCode', value)}/>
          <Field label="City" value={fields.city} onChange={value => edit('city', value)}/>
          <Field label="Province" value={fields.province} onChange={value => edit('province', value)}/>
        </div>
      </div>
    </div>}
  </div>;
}

function Field({ label, value, onChange, list }: { label: string; value: string; onChange: (value: string) => void; list?: string[] }) {
  const id = label.toLowerCase().replace(/\W/g, '-');
  return <div className="field"><label htmlFor={id}>{label}</label>{list ? <select id={id} className="select" value={value} onChange={event => onChange(event.target.value)}>{list.map(item => <option key={item}>{item}</option>)}</select> : <input id={id} className="input" value={value} onChange={event => onChange(event.target.value)}/>}</div>;
}
