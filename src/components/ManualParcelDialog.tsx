import { useState } from 'react';
import type { AppData } from '../App';
import type { ExtractedLabelFields, Parcel } from '../types';
import { getStorageLocations } from '../config/storageLocations';
import { potentialDuplicate } from '../services/parcelManagement';
import { newId } from '../utils/id';
import { AppDialog } from './AppDialog';

function localDateTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function ManualParcelDialog({ data, onClose, saveParcels }: {
  data: AppData;
  onClose: () => void;
  saveParcels: (parcels: Parcel[]) => Promise<void>;
}) {
  const [residentId, setResidentId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualUnit, setManualUnit] = useState('');
  const [courierChoice, setCourierChoice] = useState('Unknown courier');
  const [otherCourier, setOtherCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [receivedAt, setReceivedAt] = useState(localDateTime);
  const [storageChoice, setStorageChoice] = useState('');
  const [otherStorage, setOtherStorage] = useState('');
  const [notes, setNotes] = useState('');
  const [duplicateApproved, setDuplicateApproved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const locations = getStorageLocations(data.settings);
  const resident = data.residents.find(item => item.id === residentId && item.active);
  const recipientName = resident?.fullName || manualName.trim();
  const unit = resident?.unit || manualUnit.trim();
  const courier = courierChoice === 'Other' ? otherCourier.trim() : courierChoice;
  const storageLocation = storageChoice === 'Other' ? otherStorage.trim() : storageChoice;
  const duplicate = potentialDuplicate(data.parcels, courier, trackingNumber);

  async function register() {
    if (saving) return;
    if (!recipientName || !unit) { setError('Enter a recipient name and unit, or select a resident.'); return; }
    if (!courier) { setError('Enter the courier company.'); return; }
    if (!storageLocation) { setError('Select or enter a storage location.'); return; }
    const date = new Date(receivedAt);
    if (!receivedAt || Number.isNaN(date.getTime())) { setError('Enter a valid received date and time.'); return; }
    if (duplicate && !duplicateApproved) { setError('Review the duplicate warning before registering.'); return; }
    const fields: ExtractedLabelFields = {
      recipientName, unit, street: data.settings.street,
      city: data.settings.city, province: data.settings.province, postalCode: data.settings.postalCode,
      courier, trackingNumber: trackingNumber.trim(), warnings: []
    };
    const parcel: Parcel = {
      id: newId(), residentId: resident?.id || '', recipientName, unit,
      courier, trackingNumber: trackingNumber.trim(), receivedAt: date.toISOString(),
      status: 'Awaiting collection', storageLocation, notes: notes.trim(),
      ocrProcessingMs: 0, ocrSource: 'manual', original: fields, corrected: fields, manualCorrection: true
    };
    setSaving(true);
    try { await saveParcels([parcel, ...data.parcels]); onClose(); }
    catch { setError('Parcel could not be saved. Please retry.'); setSaving(false); }
  }

  return <AppDialog title="Add parcel manually" onClose={onClose}>
    <div className="stack">
      {error && <div className="alert danger" role="alert" style={{ margin: 0 }}>{error}</div>}
      <div className="field"><label htmlFor="manual-resident">Resident (optional)</label><select id="manual-resident" className="select" value={residentId} onChange={event => { setResidentId(event.target.value); setError(''); }}><option value="">Enter recipient manually</option>{data.residents.filter(item => item.active).sort((a, b) => a.fullName.localeCompare(b.fullName)).map(item => <option key={item.id} value={item.id}>{item.fullName} · Unit {item.unit}</option>)}</select></div>
      {!resident && <div className="field-grid"><div className="field"><label htmlFor="manual-recipient-name">Recipient name</label><input id="manual-recipient-name" className="input" value={manualName} onChange={event => { setManualName(event.target.value); setError(''); }}/></div><div className="field"><label htmlFor="manual-unit">Unit</label><input id="manual-unit" className="input" value={manualUnit} onChange={event => { setManualUnit(event.target.value); setError(''); }}/></div></div>}
      <div className="field-grid"><div className="field"><label htmlFor="manual-courier">Courier company</label><select id="manual-courier" className="select" value={courierChoice} onChange={event => { setCourierChoice(event.target.value); setDuplicateApproved(false); }}><option>Unknown courier</option>{data.couriers.map(item => <option key={item.id}>{item.displayName}</option>)}<option>Other</option></select></div>{courierChoice === 'Other' && <div className="field"><label htmlFor="manual-other-courier">Other courier company</label><input id="manual-other-courier" className="input" value={otherCourier} onChange={event => setOtherCourier(event.target.value)}/></div>}<div className="field"><label htmlFor="manual-tracking">Tracking number (optional)</label><input id="manual-tracking" className="input" value={trackingNumber} onChange={event => { setTrackingNumber(event.target.value); setDuplicateApproved(false); }}/></div><div className="field date-filter-field"><label htmlFor="manual-received">Received date and time</label><input id="manual-received" className="input date-filter-input" type="datetime-local" value={receivedAt} onChange={event => setReceivedAt(event.target.value)}/></div></div>
      <fieldset className="storage-field"><legend>Storage location (required)</legend><div className="storage-tiles">{[...locations, 'Other'].map(location => <button key={location} className={`storage-tile ${storageChoice === location ? 'selected' : ''}`} type="button" aria-pressed={storageChoice === location} onClick={() => { setStorageChoice(location); setError(''); }}>{location}</button>)}</div>{storageChoice === 'Other' && <div className="field"><label htmlFor="manual-other-storage">Other storage location</label><input id="manual-other-storage" className="input" value={otherStorage} onChange={event => setOtherStorage(event.target.value)}/></div>}</fieldset>
      <div className="field"><label htmlFor="manual-notes">Notes (optional)</label><textarea id="manual-notes" className="textarea" value={notes} onChange={event => setNotes(event.target.value)}/></div>
      {duplicate && <label className="check alert warning" style={{ margin: 0 }}><input type="checkbox" checked={duplicateApproved} onChange={event => setDuplicateApproved(event.target.checked)}/> Potential duplicate of parcel {duplicate.id.slice(0, 8)}. I reviewed it.</label>}
      <div className="actions"><button className="button primary" type="button" disabled={saving} onClick={() => void register()}>{saving ? 'Saving…' : 'Register parcel'}</button><button className="button" type="button" onClick={onClose}>Cancel</button></div>
    </div>
  </AppDialog>;
}
