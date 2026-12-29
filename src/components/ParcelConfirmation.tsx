import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import type { AppData } from '../App';
import type { ExtractedLabelFields, Parcel } from '../types';
import { matchResident } from '../services/residentMatching';
import { potentialDuplicate, prepareParcelConfirmation } from '../services/parcelManagement';
import { newId } from '../utils/id';
import { getStorageLocations } from '../config/storageLocations';

export interface ConfirmationDraft {
  fields: ExtractedLabelFields;
  residentId: string;
  residentSearch: string;
  courierChoice?: string;
  storageLocation: string;
  storageChoice?: string;
  notes: string;
  duplicateApproved: boolean;
}

type IntakeData = Pick<AppData, 'settings' | 'couriers' | 'residents' | 'parcels'>;
type Source = NonNullable<Parcel['ocrSource']>;
const residentLabel = (resident: AppData['residents'][number]) => `${resident.fullName} · Unit ${resident.unit}`;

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
  const storageTiles = getStorageLocations(data.settings);
  const initialMatch = matchResident(original, data.residents, data.settings);
  const defaultResidentId = initialMatch.status === 'verified' ? initialMatch.suggested?.id || '' : '';
  const [residentId, setResidentId] = useState(initialDraft?.residentId ?? defaultResidentId);
  const [residentSearch, setResidentSearch] = useState(() => {
    const selected = data.residents.find(resident => resident.id === residentId);
    return selected ? residentLabel(selected) : initialDraft?.residentSearch || '';
  });
  const [residentOptionsOpen, setResidentOptionsOpen] = useState(false);
  const residentPickerRef = useRef<HTMLDivElement>(null);
  const residentOptionsRef = useRef<HTMLDivElement>(null);
  const courierNames = ['Unknown courier', ...data.couriers.map(courier => courier.displayName)];
  const [courierChoice, setCourierChoice] = useState(initialDraft?.courierChoice || (courierNames.includes(fields.courier) ? fields.courier : fields.courier ? 'Other' : 'Unknown courier'));
  const [storageLocation, setStorageLocation] = useState(initialDraft?.storageLocation || '');
  const [storageChoice, setStorageChoice] = useState(initialDraft?.storageChoice || (storageTiles.some(tile => tile === initialDraft?.storageLocation) ? initialDraft?.storageLocation || '' : initialDraft?.storageLocation ? 'Other' : ''));
  const [notes, setNotes] = useState(initialDraft?.notes || '');
  const [showNotes, setShowNotes] = useState(!!initialDraft?.notes);
  const [showOcrText, setShowOcrText] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [showExtractedDetails, setShowExtractedDetails] = useState(false);
  const [duplicateApproved, setDuplicateApproved] = useState(initialDraft?.duplicateApproved || false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const match = matchResident(fields, data.residents, data.settings);
  const chosen = data.residents.find(resident => resident.id === residentId);
  const residentOverridden = !!chosen && chosen.id !== defaultResidentId;
  const residentQuery = residentId ? '' : residentSearch.trim().toLowerCase();
  const residentOptions = data.residents.filter(resident => resident.active && `${resident.fullName} ${resident.unit}`.toLowerCase().includes(residentQuery));
  const duplicate = potentialDuplicate(data.parcels, fields.courier, fields.trackingNumber);

  useEffect(() => {
    onDraftChange?.({ fields, residentId, residentSearch, courierChoice, storageLocation, storageChoice, notes, duplicateApproved });
  }, [fields, residentId, residentSearch, courierChoice, storageLocation, storageChoice, notes, duplicateApproved]);

  useEffect(() => {
    function closePicker(event: Event) {
      if (!residentPickerRef.current?.contains(event.target as Node)) setResidentOptionsOpen(false);
    }
    document.addEventListener('pointerdown', closePicker);
    document.addEventListener('focusin', closePicker);
    return () => {
      document.removeEventListener('pointerdown', closePicker);
      document.removeEventListener('focusin', closePicker);
    };
  }, []);

  function selectResident(resident: AppData['residents'][number]) {
    setResidentId(resident.id);
    setResidentSearch(residentLabel(resident));
    setResidentOptionsOpen(false);
    setError('');
  }

  function edit(key: keyof ExtractedLabelFields, value: string) {
    const next = { ...fields, [key]: value };
    setFields(next);
    if (['recipientName', 'unit', 'street', 'postalCode', 'city', 'province'].includes(key)) {
      const updated = matchResident(next, data.residents, data.settings);
      const verified = updated.status === 'verified' ? updated.suggested : null;
      setResidentId(verified?.id || '');
      setResidentSearch(verified ? residentLabel(verified) : '');
    }
    setDuplicateApproved(false);
  }

  async function copyOcrText() {
    if (!rawText) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopyStatus('OCR text copied to clipboard.');
    } catch {
      setCopyStatus('Could not copy automatically. Press and hold the text below to copy it.');
    }
  }

  async function register() {
    if (saving) return;
    if (!chosen) { setError('Select and confirm a resident before registering.'); return; }
    if (!fields.courier.trim()) { setError('Enter the courier company before registering, or select Unknown courier.'); return; }
    if (storageChoice === 'Other' && !storageLocation.trim()) { setError('Enter the other storage location before registering.'); return; }
    if (!storageChoice || !storageLocation.trim()) { setError('Select a storage location before registering.'); return; }
    if (duplicate && !duplicateApproved) { setError('Potential duplicate: confirm the duplicate warning before registering.'); return; }
    const { corrected, manualCorrection } = prepareParcelConfirmation(fields, original, chosen, defaultResidentId, source);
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
    <div className="card resident-match" id="resident-match"><div className="card-header"><h2 className="m-0">Resident match</h2><span className={`badge ${residentOverridden ? 'amber' : match.status === 'verified' ? 'green' : match.status === 'possible' ? 'amber' : 'red'}`}>{residentOverridden ? 'MANUAL SELECTION' : match.status.toUpperCase()}</span></div>
      <div className="card-body stack">
        <p className="small muted" style={{ margin: 0 }}>{residentOverridden ? `${residentLabel(chosen)} will be used for this parcel instead of the extracted recipient.` : match.explanation}</p>
        {match.conflicts.length > 0 && <div className="alert danger" style={{ margin: 0 }}>{match.conflicts.join(' · ')}</div>}
        {match.candidates.length > 0 && <div className="stack" style={{ gap: 6 }}>{match.candidates.map(candidate => <button key={candidate.resident.id} type="button" aria-pressed={residentId === candidate.resident.id} className={`button resident-candidate ${residentId === candidate.resident.id ? 'selected' : ''}`} onClick={() => selectResident(candidate.resident)}><span>{residentLabel(candidate.resident)}</span><span className="small muted">{candidate.evidence.join(', ')}</span></button>)}</div>}
        <div className="field resident-picker" ref={residentPickerRef}><label htmlFor="resident-search">Search and confirm resident</label><div className="resident-picker-input"><input id="resident-search" className="input" role="combobox" aria-autocomplete="list" aria-expanded={residentOptionsOpen} aria-controls="resident-options" placeholder="Search by name or unit" value={residentSearch} onFocus={event => { setResidentOptionsOpen(true); if (residentId) event.currentTarget.select(); }} onChange={event => { setResidentSearch(event.target.value); setResidentId(''); setResidentOptionsOpen(true); }} onKeyDown={event => { if (event.key === 'Escape') setResidentOptionsOpen(false); if (event.key === 'ArrowDown' && residentOptionsOpen) { event.preventDefault(); residentOptionsRef.current?.querySelector('button')?.focus(); } if (event.key === 'Enter' && residentOptionsOpen && residentOptions.length === 1) { event.preventDefault(); selectResident(residentOptions[0]); } }}/><ChevronDown size={16} aria-hidden="true"/></div>
          {residentOptionsOpen && <div className="resident-options" id="resident-options" role="listbox" ref={residentOptionsRef}>{residentOptions.length ? residentOptions.map(resident => <button key={resident.id} type="button" role="option" aria-selected={resident.id === residentId} className="resident-option" onClick={() => selectResident(resident)}>{residentLabel(resident)}</button>) : <div className="resident-option-empty">No residents found</div>}</div>}
        </div>
        <Field label="Courier company" value={courierChoice} onChange={value => { setCourierChoice(value); edit('courier', value === 'Other' ? '' : value); }} list={[...courierNames, 'Other']}/>
        {courierChoice === 'Other' && <Field label="Other courier company" value={fields.courier} onChange={value => edit('courier', value)}/>}
        {fields.trackingNumber && <div className="small muted">Tracking {fields.trackingNumber}</div>}
        <fieldset className="storage-field"><legend>Storage location <span className="muted">(required)</span></legend><div className="storage-tiles">{[...storageTiles, 'Other'].map(tile => <button key={tile} className={`storage-tile ${storageChoice === tile ? 'selected' : ''}`} type="button" aria-pressed={storageChoice === tile} onClick={() => { setStorageChoice(tile); setStorageLocation(tile === 'Other' ? '' : tile); setError(''); }}>{tile}</button>)}</div>
          {storageChoice === 'Other' && <div className="field"><label htmlFor="storage-other">Other storage location</label><input id="storage-other" className="input" value={storageLocation} onChange={event => { setStorageLocation(event.target.value); setError(''); }} placeholder="Enter storage location"/></div>}
        </fieldset>
        <div><button className="button ghost small" type="button" aria-expanded={showNotes} onClick={() => setShowNotes(value => !value)}>{showNotes ? 'Hide notes' : notes ? 'View notes' : 'Add notes'}</button></div>
        {showNotes && <div className="field"><label htmlFor="parcel-notes">Notes</label><textarea id="parcel-notes" className="textarea" value={notes} onChange={event => setNotes(event.target.value)} placeholder="Optional parcel notes"/></div>}
        {duplicate && <label className="check alert warning" style={{ margin: 0 }}><input type="checkbox" checked={duplicateApproved} onChange={event => setDuplicateApproved(event.target.checked)}/> Potential duplicate of parcel {duplicate.id.slice(0, 8)}. I reviewed it.</label>}
        {error && <div className="alert danger" role="alert" style={{ margin: 0 }}>{error}</div>}
        <button className="button primary" disabled={saving || !residentId || (!!duplicate && !duplicateApproved)} onClick={register}><Check size={16}/> {saving ? 'Saving…' : 'Confirm & Register Parcel'}</button>
        <div className="actions confirmation-actions"><button className="button confirmation-cancel" type="button" onClick={onCancel}>Cancel</button>{actions}</div>
      </div>
    </div>
    <div className="actions review-toggles">
      {rawText && <button className="button" type="button" aria-expanded={showOcrText} onClick={() => setShowOcrText(value => !value)}>{showOcrText ? 'Hide OCR text' : 'View OCR text'}</button>}
      <button className="button" type="button" aria-expanded={showExtractedDetails} onClick={() => setShowExtractedDetails(value => !value)}>{showExtractedDetails ? 'Hide extracted details' : 'View extracted details'}</button>
    </div>
    {showOcrText && rawText && <div className="card"><div className="card-header"><h2 className="m-0">Apple OCR text</h2><button className="button small" type="button" onClick={() => void copyOcrText()}><Copy size={14}/> Copy</button></div><div className="card-body">{copyStatus && <div className={`alert ${copyStatus.startsWith('Could') ? 'danger' : 'success'}`} role="status">{copyStatus}</div>}<pre className="apple-ocr-raw">{rawText}</pre></div></div>}
    {showExtractedDetails && <div className="card"><div className="card-header"><h2 className="m-0">Review extracted details</h2></div>
      <div className="card-body stack">
        {fields.warnings.map(warning => <div className="alert warning" key={warning} style={{ marginBottom: 0 }}>{warning}</div>)}
        <div className="field-grid">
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
